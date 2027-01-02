/*
 * Decides whether the hosted play flows run in this job (#1598), and writes `run` to the step's outputs and the reason to its summary.
 * `.github/actions/play-closure` runs it: on a pull request it reads the changed files, and on the daily run main's history.
 * Whatever GitHub cannot say runs the flows, so no API error skips or fails them; any other failure fails the step, and so the shard.
 * Run: `EVENT=pull_request BASE=<sha> HEAD=<sha> GITHUB_REPOSITORY=ndelangen/dunezone GITHUB_TOKEN=... bun scripts/hosted-play-closure.ts`
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Environment } from './lib/github-actions';
import { addSummary, GitHubRepository, required, setOutput } from './lib/github-actions';
import { ART_FILES, decideHostedPlay, onlyAddsArt } from './lib/hosted-play-closure';
import { describeError } from './retry-transient';

type Decision = { run: boolean; reason: string; files?: string[] };

/** GitHub lists at most this many files of a comparison, so a list this long may be cut short. */
const MOST_FILES = 300;

type Comparison = { files?: { filename: string; previous_filename?: string }[] };

/** The files a comparison changed; a renamed file counts under both its names, so a file moved out of the closure still reaches. */
function filesOf({ files }: Comparison): string[] {
  const changed = files?.flatMap(({ filename, previous_filename: previous }) =>
    previous === undefined ? [filename] : [filename, previous]
  );
  if (!changed || changed.length >= MOST_FILES) {
    throw new Error('the changed files could not be read in full from the compare API');
  }
  return changed;
}

/** One version of an art file as `onlyAddsArt` reads it, or nothing when it cannot be read, which counts the file as reaching the flows. */
async function artVersion(repository: GitHubRepository, file: string, ref: string): Promise<unknown> {
  let directory: string | undefined;
  try {
    const text = await repository.rawFile(file, ref);
    if (file.endsWith('.json')) {
      return JSON.parse(text);
    }
    directory = mkdtempSync(path.join(tmpdir(), 'art-version-'));
    const module = path.join(directory, path.basename(file));
    writeFileSync(module, text);
    return { ...(await import(module)) };
  } catch (error) {
    console.log(`::warning::${file} at ${ref} could not be read: ${describeError(error)}`);
    return undefined;
  } finally {
    if (directory) {
      rmSync(directory, { recursive: true, force: true });
    }
  }
}

/** The closure's decision for a diff, with both versions of each changed art file read so that new art alone does not reach the flows. */
async function decideDiff(
  repository: GitHubRepository,
  changed: string[],
  from: string,
  to: string
): Promise<Decision> {
  const art = await Promise.all(
    ART_FILES.filter((file) => changed.includes(file)).map(async (file) => {
      const [before, after] = await Promise.all([from, to].map((ref) => artVersion(repository, file, ref)));
      return onlyAddsArt(file, before, after) ? [file] : [];
    })
  );
  const newArtOnly = new Set(art.flat());
  const { run, reason, reaching } = decideHostedPlay(changed, newArtOnly);
  const files = [
    ...reaching.map((file) => `\`${file}\``),
    ...[...newArtOnly].map((file) => `\`${file}\` only gained new art`),
  ];
  return { run, reason, files };
}

function compare(repository: GitHubRepository, from: string, to: string) {
  /* Three dots: the files changed since the merge base, so the base's own later commits do not count. */
  return repository.call('GET /repos/{owner}/{repo}/compare/{basehead}', { basehead: `${from}...${to}` });
}

async function decidePullRequest(repository: GitHubRepository, base: string, head: string): Promise<Decision> {
  const comparison = await compare(repository, base, head);
  /* Against the merge base, as the files are, so art main gained since the branch does not read as removed. */
  return decideDiff(repository, filesOf(comparison), comparison.merge_base_commit.sha, head);
}

/**
 * The daily run on main: the shards run unless this tree already had them.
 * It had them from the last run of the calling workflow when that checked this commit, or from the run of the pull request that merged as this commit when that merge was up to date (the API says ahead) and its diff reached the closure.
 */
async function decideMain(
  repository: GitHubRepository,
  { commit, workflow, mergedPullRequestCounts }: { commit: string; workflow: string; mergedPullRequestCounts: boolean }
): Promise<Decision> {
  const { workflow_runs: runs } = await repository.call(
    'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs',
    { workflow_id: workflow, branch: 'main', status: 'success', per_page: 1 }
  );
  if (runs[0]?.head_sha === commit) {
    return { run: false, reason: `main has not moved since the last ${workflow} run checked ${commit}.` };
  }
  if (!mergedPullRequestCounts) {
    return {
      run: true,
      reason: `A pull request runs less of this job than the daily run, so only an earlier daily run of ${commit} stands for it.`,
    };
  }
  const { parents } = await repository.call('GET /repos/{owner}/{repo}/commits/{ref}', { ref: commit });
  const [first, second] = parents.map(({ sha }) => sha);
  if (!first || !second) {
    return { run: true, reason: `${commit} is not a merge commit, so no pull request run stands for its tree.` };
  }
  const comparison = await compare(repository, first, second);
  if (comparison.status !== 'ahead') {
    return {
      run: true,
      reason: `The pull request that merged as ${commit} was not up to date with main (${comparison.status}), so its run checked another tree.`,
    };
  }
  return (await decideDiff(repository, filesOf(comparison), first, second)).run
    ? {
        run: false,
        reason: `The pull request that merged as ${commit} was up to date and its diff reached the closure, so its run executed the shards on this tree.`,
      }
    : {
        run: true,
        reason: `The pull request that merged as ${commit} skipped the shards, so no run has executed them on this tree.`,
      };
}

/** Runs the shards when GitHub's answers cannot be read or lack what the decision needs, so no API error skips or fails them. */
async function orRun(decision: Promise<Decision>): Promise<Decision> {
  try {
    return await decision;
  } catch (error) {
    return {
      run: true,
      reason: `The API did not say what this run needs, so the shards run (${describeError(error)}).`,
    };
  }
}

/** What the hosted play shards do for the event in this environment, and why. */
export async function decideShards(repository: GitHubRepository, env: Environment): Promise<Decision> {
  const event = required(env, 'EVENT');
  switch (event) {
    case 'pull_request':
      return orRun(decidePullRequest(repository, required(env, 'BASE'), required(env, 'HEAD')));
    case 'schedule':
    case 'workflow_dispatch':
      return env.FORCE === 'true'
        ? { run: true, reason: "A dispatch asked for them whatever main's tree had." }
        : orRun(
            decideMain(repository, {
              commit: required(env, 'GITHUB_SHA'),
              /* The calling workflow's file, from owner/repo/.github/workflows/<file>@<ref>. */
              workflow: path.basename(required(env, 'GITHUB_WORKFLOW_REF').replace(/@.*$/, '')),
              mergedPullRequestCounts: env.MERGED_PULL_REQUEST_COUNTS !== 'false',
            })
          );
    default:
      return { run: true, reason: `Every other event runs them; this is a ${event} run.` };
  }
}

if (import.meta.main) {
  const { run, reason, files = [] } = await decideShards(new GitHubRepository(process.env), process.env);
  const title = `Hosted play shards ${run ? 'run' : 'skipped'}`;
  console.log(`${title}: ${reason}`);
  addSummary(`### ${title}\n\n${reason}\n\n${files.map((file) => `- ${file}`).join('\n')}`);
  setOutput('run', run);
}
