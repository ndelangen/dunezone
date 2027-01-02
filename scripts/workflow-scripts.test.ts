import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, expect, onTestFinished, test } from 'vite-plus/test';

import { ACTIONS_ENV } from './lib/github-actions.fixture';

/*
 * Runs the workflow scripts the way a job without a dependency install does: scripts/ alone, outside any node_modules, with --no-install.
 * A package import added to one of them fails here instead of in the job that reports a failure.
 */
const checkout = mkdtempSync(path.join(tmpdir(), 'workflow-scripts-'));
beforeAll(() => cpSync(import.meta.dirname, path.join(checkout, 'scripts'), { recursive: true }));
afterAll(() => rmSync(checkout, { recursive: true, force: true }));

async function step(command: string, answers: Record<string, unknown>, env: Record<string, string> = {}) {
  const asked: string[] = [];
  const server = createServer((request, response) => {
    const route = `${request.method} ${request.url?.replace('/repos/owner/repo', '').split('?')[0]}`;
    asked.push(route);
    response.statusCode = route in answers ? 200 : 404;
    const answer = answers[route] ?? {};
    response.end(typeof answer === 'string' ? answer : JSON.stringify(answer));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => void server.close());
  const output = path.join(mkdtempSync(path.join(checkout, 'step-')), 'output');
  const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const { code, stderr } = await new Promise<{ code: unknown; stderr: string }>((resolve) => {
    const options = {
      cwd: checkout,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        ...ACTIONS_ENV,
        GITHUB_API_URL: api,
        GITHUB_OUTPUT: output,
        ...env,
      },
    };
    execFile('bun', ['--no-install', ...command.split(' ')], options, (error, _, text) =>
      resolve({ code: error ? error.code : 0, stderr: text })
    );
  });
  return { code, stderr, asked, outputs: existsSync(output) ? readFileSync(output, 'utf8').trim().split('\n') : [] };
}

const HEAD_SHA = 'b'.repeat(40);

test('the failure report opens an issue', async () => {
  const answers = { 'POST /labels': {}, 'GET /issues': [], 'POST /issues': { number: 1 } };
  const { code, asked } = await step('scripts/failure-issue.ts open release-train', answers);
  expect({ code, asked }).toEqual({ code: 0, asked: Object.keys(answers) });
  expect((await step('scripts/failure-issue.ts open unknown', answers)).code).toBe(1);
});

test('the search for visual review uploads sets the outputs the later jobs read', async () => {
  const answers = {
    'GET /pulls/12': { state: 'open', head: { sha: HEAD_SHA } },
    'GET /actions/runs/7/artifacts': { artifacts: [{ name: 'storybook-head', expired: false }] },
  };
  const env = { PR: '12', RUN_ID: '7', HEAD_SHA };
  const found = await step('scripts/storybook-preview.ts find', answers, env);
  expect(found).toMatchObject({ code: 0, outputs: ['pr=12', 'results=false', 'storybook=true'] });
  expect(await step('scripts/storybook-preview.ts find', {}, { ...env, PR: '' })).toMatchObject({ code: 0, asked: [] });
});

test('the cleanup lists the closed pull requests for the delete job', async () => {
  const closed = {
    number: 3,
    closed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    head: { repo: { full_name: 'owner/repo' } },
  };
  const { code, outputs } = await step('scripts/storybook-preview.ts closed', {
    'GET /pulls': [closed, { ...closed, number: 4 }],
  });
  expect({ code, outputs }).toEqual({ code: 0, outputs: ['numbers=3 4'] });
});

test('an expired table inventory sets the output that asks for approval', async () => {
  const own = { id: 1 };
  const { code, outputs } = await step('scripts/previous-report.ts table-files', {
    'GET /actions/workflows/media-gc-report.yml/runs': {
      workflow_runs: [{ id: 9, repository: own, head_repository: own }],
    },
    'GET /actions/runs/9/jobs': { jobs: [{ name: 'table-files', conclusion: 'success' }] },
    'GET /actions/runs/9/artifacts': { artifacts: [] },
  });
  expect({ code, outputs }).toEqual({ code: 0, outputs: ['missing=9'] });
});

test('the advisory scanners that need no packages start without them', async () => {
  const { stderr } = await step('scripts/advisory-review.ts unknown', {}, { RUNNER_TEMP: checkout });
  expect(stderr).toContain('Choose trees, zizmor');
});

test('the hosted play decision sets the output its shard reads, and sets none when it fails', async () => {
  const answers = { 'GET /compare/b...h': { merge_base_commit: { sha: 'b' }, files: [{ filename: 'docs/a.md' }] } };
  const env = { EVENT: 'pull_request', BASE: 'b', HEAD: 'h' };
  const decided = await step('scripts/hosted-play-closure.ts', answers, env);
  expect(decided).toMatchObject({ code: 0, outputs: ['run=false'] });
  const failed = await step('scripts/hosted-play-closure.ts', answers, { ...env, HEAD: '' });
  expect(failed).toMatchObject({ code: 1, outputs: [] });
});

test('the hosted play decision loads both versions of the media map', async () => {
  const map = 'src/shared/media/map.generated.ts';
  const answers = {
    'GET /compare/b...h': { merge_base_commit: { sha: 'b' }, files: [{ filename: map }] },
    [`GET /contents/${map}`]: "export const MEDIA_MAP: Record<string, string> = { a: 'b' };",
  };
  const decided = await step('scripts/hosted-play-closure.ts', answers, {
    EVENT: 'pull_request',
    BASE: 'b',
    HEAD: 'h',
  });
  expect(decided.outputs).toEqual(['run=false']);
});

test('the lookup of an earlier pass and its record start without packages', async () => {
  const env = { GITHUB_EVENT_NAME: 'pull_request', GITHUB_WORKSPACE: checkout, GIT_DIR: path.resolve('.git') };
  const lookup = await step(
    'scripts/prior-pass.ts game_release unit',
    { 'GET /actions/artifacts': { artifacts: [] } },
    env
  );
  expect(lookup).toMatchObject({ code: 0, outputs: ['reuse=false'] });
  expect(
    await step(
      'scripts/record-pass.ts',
      {},
      { RUNNER_TEMP: checkout, RUN_URL: 'https://run', FILES: 'scripts/failure-issue.ts' }
    )
  ).toMatchObject({
    code: 0,
  });
});
