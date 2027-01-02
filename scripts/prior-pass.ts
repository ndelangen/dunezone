/*
 * Lets a pull request job reuse an earlier run's pass: computes the job's input key (`scripts/lib/ci-job-inputs.ts`) and restores the record a run with the same key left.
 * `.github/actions/prior-pass` runs it before any dependency is installed, as `bun --no-install scripts/prior-pass.ts <job> <record>`.
 * It sets the output `reuse`, and CI_PASS_NAME and CI_PASS_REUSE for record-pass at the end of the job.
 * Without a record to restore, an API error included, `reuse` is false and the job runs in full.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { isReusableJob, jobKey, parseLsTree } from './lib/ci-job-inputs';
import { addSummary, GitHubRepository, required, setOutput, setVariable } from './lib/github-actions';
import { describeError } from './retry-transient';

/** The record's place for the address of the run that passed; record-pass writes it. */
export const RUN_URL_FILE = '.ci-pass/run-url';

type Lookup = { reuse: true; passed: string } | { reuse: false; why: string };

/** Restores the newest unexpired record of this name into the workspace. */
export async function restorePass(repository: GitHubRepository, name: string, workspace: string): Promise<Lookup> {
  let record: number | undefined;
  try {
    const { artifacts } = await repository.call('GET /repos/{owner}/{repo}/actions/artifacts', { name, per_page: 20 });
    /* A fork's run uploads from code nobody reviewed, so only records from this repository's own branches count. */
    record = artifacts.find(
      ({ expired, workflow_run: run }) =>
        !expired && run?.repository_id !== undefined && run.head_repository_id === run.repository_id
    )?.id;
  } catch (error) {
    return { reuse: false, why: `the earlier records could not be listed (${describeError(error)}).` };
  }
  if (record === undefined) {
    return { reuse: false, why: `no earlier run passed this job with the same inputs (${name}).` };
  }
  try {
    await repository.unpackArtifact(record, workspace);
  } catch (error) {
    return { reuse: false, why: `the earlier record ${record} could not be restored (${describeError(error)}).` };
  }
  const source = path.join(workspace, RUN_URL_FILE);
  return { reuse: true, passed: existsSync(source) ? readFileSync(source, 'utf8').trim() : 'An earlier run' };
}

if (import.meta.main) {
  const [job = '', record = ''] = process.argv.slice(2);
  if (!isReusableJob(job) || !record) {
    throw new Error('Name a job of scripts/lib/ci-job-inputs.ts and its record');
  }
  const { env } = process;
  const tree = execFileSync('git', ['ls-tree', '-r', '-z', 'HEAD'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const name = `ci-pass-${record}-${jobKey(job, parseLsTree(tree))}`;
  setVariable('CI_PASS_NAME', name);

  const event = required(env, 'GITHUB_EVENT_NAME');
  const lookup: Lookup =
    event === 'pull_request'
      ? await restorePass(new GitHubRepository(env), name, required(env, 'GITHUB_WORKSPACE'))
      : { reuse: false, why: `only pull request runs reuse an earlier pass; this is a ${event} run.` };
  setOutput('reuse', lookup.reuse);
  setVariable('CI_PASS_REUSE', lookup.reuse);
  if (lookup.reuse) {
    console.log(`Reused: ${lookup.passed} passed this job with the same inputs.`);
    addSummary(
      `### Reused an earlier pass\n\n${lookup.passed} passed this job with the same inputs (${name}), so its checks are not run again and its recorded coverage is uploaded.`
    );
  } else {
    console.log(`The job runs in full: ${lookup.why}`);
    addSummary(`### Runs in full\n\n${lookup.why}`);
  }
}
