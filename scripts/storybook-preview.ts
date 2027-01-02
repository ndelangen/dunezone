/*
 * The branch Storybooks' lifecycle, run from main by visual-review-publish.yml and storybook-preview-cleanup.yml.
 * `find` reads what a finished PR CI run left to publish, `deploy` puts its Storybook up as the Worker Preview pr-<number>,
 * `closed` lists the pull requests closed in the last day, and `delete` removes their Previews.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

import { addSummary, GitHubRepository, required, setOutput } from './lib/github-actions';
import { describeError } from './retry-transient';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whether the pull request is open and still on this commit; a run for an older commit publishes nothing. */
async function stillCurrent(repository: GitHubRepository, pull: number, commit: string): Promise<boolean> {
  const { state, head } = await repository.call('GET /repos/{owner}/{repo}/pulls/{pull_number}', { pull_number: pull });
  return state === 'open' && head.sha === commit;
}

type Found = { pr: number; results: boolean; storybook: boolean };

/** What the run uploaded for a visual review, or nothing when its pull request closed or moved past the commit. */
export async function findUploads(
  repository: GitHubRepository,
  run: { id: number; pull: number; commit: string }
): Promise<Found | undefined> {
  if (!(await stillCurrent(repository, run.pull, run.commit))) {
    return undefined;
  }
  const names: string[] = [];
  for await (const { artifacts } of repository.pages('GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts', {
    run_id: run.id,
  })) {
    names.push(...artifacts.filter((artifact) => !artifact.expired).map((artifact) => artifact.name));
  }
  return {
    pr: run.pull,
    results: names.some((name) => /^visual-results-\d*$/.test(name)),
    storybook: names.includes('storybook-head'),
  };
}

/** This repository's pull requests closed since the given time; a fork's pull request never gets a Preview. */
export async function closedSince(repository: GitHubRepository, since: Date): Promise<number[]> {
  const numbers: number[] = [];
  const listing = { state: 'closed', sort: 'updated', direction: 'desc' } as const;
  for await (const pulls of repository.pages('GET /repos/{owner}/{repo}/pulls', listing)) {
    for (const pull of pulls) {
      /* Closing updates a pull request, so none updated before then closed since. */
      if (Date.parse(pull.updated_at) < since.getTime()) {
        return numbers;
      }
      const closed = pull.closed_at !== null && Date.parse(pull.closed_at) >= since.getTime();
      if (closed && pull.head.repo?.full_name === repository.name) {
        numbers.push(pull.number);
      }
    }
  }
  return numbers;
}

/** One `wrangler preview` command: whether it succeeded and what it printed. */
export type Wrangler = (args: readonly string[]) => Promise<{ ok: boolean; output: string }>;

/* The output is shown as it comes, so a deploy that hangs until the job's time limit still leaves a log. */
const wrangler: Wrangler = (args) =>
  new Promise((resolve, reject) => {
    const command = ['preview', ...args, '--config', 'workers/storybook/wrangler.jsonc'];
    const child = spawn('./node_modules/.bin/wrangler', command, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', (chunk: string) => {
        output += chunk;
        process.stdout.write(chunk);
      });
    }
    child.on('error', reject).on('close', (code) => resolve({ ok: code === 0, output }));
  });

/** Deploys the branch's Storybook and returns its address, or nothing when the pull request moved on meanwhile. */
export async function deployPreview(
  repository: GitHubRepository,
  pull: number,
  commit: string,
  run: Wrangler
): Promise<string | undefined> {
  if (!(await stillCurrent(repository, pull, commit))) {
    return undefined;
  }
  const name = `pr-${pull}`;
  const { ok, output } = await run(['--name', name, '--tag', commit, '--message', `Pull request Storybook ${commit}`]);
  if (!ok) {
    throw new Error(`wrangler could not deploy the Preview ${name}`);
  }
  const url = new RegExp(`https://${name}-dune-zone-storybook\\.[a-z0-9-]+\\.workers\\.dev`).exec(output)?.[0];
  if (!url) {
    throw new Error(`wrangler preview printed no Preview URL for ${name}`);
  }
  return url;
}

/** Deletes the closed pull requests' Previews and returns the names of those that would not go. */
export async function deletePreviews(
  repository: GitHubRepository,
  pulls: readonly number[],
  run: Wrangler
): Promise<string[]> {
  const failed: string[] = [];
  for (const pull of pulls) {
    const name = `pr-${pull}`;
    /* A pull request reopened since the listing keeps its Preview, and so does one GitHub could not answer for, until the next sweep. */
    const state = await repository.call('GET /repos/{owner}/{repo}/pulls/{pull_number}', { pull_number: pull }).then(
      (answer) => answer.state,
      (error: unknown) => {
        console.log(`::warning::${describeError(error)}`);
        return 'unread';
      }
    );
    if (state !== 'closed') {
      console.log(`Pull request #${pull} is ${state}; keeping ${name}.`);
      continue;
    }
    const { ok, output } = await run(['delete', '--name', name, '--skip-confirmation']);
    if (ok) {
      console.log(`Deleted Storybook Preview ${name}.`);
    } else if (/not (?:be )?found|does not exist/i.test(output)) {
      /* A draft, a pull request that changed no story input, or one an earlier sweep cleared has no Preview. */
      console.log(`No Storybook Preview ${name}.`);
    } else {
      console.log(`::error::Could not delete Storybook Preview ${name}.`);
      failed.push(name);
    }
  }
  return failed;
}

function pullNumber(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`${value} is not a pull request number`);
  }
  return Number(value);
}

async function main(command: string | undefined): Promise<void> {
  const { env } = process;
  const repository = new GitHubRepository(env);
  switch (command) {
    case 'find': {
      if (!env.PR) {
        console.log('The run names no pull request, so there is nothing to publish.');
        return;
      }
      const commit = required(env, 'HEAD_SHA');
      const pull = pullNumber(env.PR);
      const found = await findUploads(repository, { id: Number(required(env, 'RUN_ID')), pull, commit });
      if (!found) {
        console.log(`Pull request #${pull} is closed or has moved past ${commit}.`);
        return;
      }
      setOutput('pr', found.pr);
      setOutput('results', found.results);
      setOutput('storybook', found.storybook);
      return;
    }
    case 'deploy': {
      const commit = required(env, 'HEAD_SHA');
      const pull = pullNumber(required(env, 'PR'));
      const url = await deployPreview(repository, pull, commit, wrangler);
      if (!url) {
        console.log(`::notice::Pull request #${pull} is closed or has moved past ${commit}; no Preview deployed.`);
        return;
      }
      setOutput('url', url);
      console.log(`Storybook for this branch: ${url}`);
      addSummary(`Storybook for this branch: ${url}`);
      return;
    }
    case 'closed': {
      const since = new Date(Date.now() - DAY_MS);
      const numbers = (await closedSince(repository, since)).join(' ');
      console.log(`Closed since ${since.toISOString()}: ${numbers || 'none'}`);
      setOutput('numbers', numbers);
      return;
    }
    case 'delete': {
      /* The config names the build's directory, which wrangler wants to exist even to delete. */
      mkdirSync('storybook-static', { recursive: true });
      const pulls = required(env, 'NUMBERS').split(' ').map(pullNumber);
      const failed = await deletePreviews(repository, pulls, wrangler);
      process.exitCode = failed.length > 0 ? 1 : 0;
      return;
    }
    default:
      throw new Error('Choose find, deploy, closed or delete');
  }
}

if (import.meta.main) {
  await main(process.argv[2]);
}
