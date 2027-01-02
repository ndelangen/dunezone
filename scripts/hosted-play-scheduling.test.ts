import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { data, Evaluator, Lexer, Parser } from '@actions/expressions';
import { describe, expect, onTestFinished, test, vi } from 'vite-plus/test';
import { parse } from 'yaml';

import { decideShards } from './hosted-play-closure';
import { fakeGitHub } from './lib/github-actions.fixture';

/* Operational workflow contract under ADR-0002: run the real action and evaluate the scheduler's expressions. */
interface Step {
  id?: string;
  uses?: string;
  run?: string;
  with?: Record<string, string>;
  env?: Record<string, string>;
  'continue-on-error'?: boolean;
}

interface Job {
  if: string;
  needs?: string | string[];
  'runs-on': string;
  'continue-on-error'?: boolean;
  outputs?: Record<string, string>;
  steps: Step[];
}

const root = resolve(import.meta.dirname, '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/reusable-verify.yml'), 'utf8')) as {
  jobs: Record<string, Job>;
};
const decisionJob = workflow.jobs.hosted_play_webgpu_decision!;
const webgpuJob = workflow.jobs.hosted_play_webgpu!;
const validation = decisionJob.steps.find((step) => step.env?.RUN_WEBGPU)!;

/** Evaluate the checked-in workflow expressions with GitHub's expression engine. */
function render(template: string, values: Record<string, unknown>): string {
  return template.replace(/\$\{\{([\s\S]*?)\}\}/gu, (_, expression: string) => {
    const ast = new Parser(new Lexer(expression).lex().tokens, Object.keys(values), []).parse();
    const dictionary = JSON.parse(JSON.stringify(values), data.reviver) as data.Dictionary;
    return new Evaluator(ast, dictionary).evaluate().coerceString();
  });
}

function validate(run: string) {
  const values = { steps: { closure: { outputs: { run } } } };
  return spawnSync('bash', ['-eo', 'pipefail', '-c', validation.run!], {
    env: { ...process.env, RUN_WEBGPU: render(validation.env!.RUN_WEBGPU!, values) },
    encoding: 'utf8',
  });
}

function requestsMac(run: string, result = 'success', draft = false) {
  const output = render(decisionJob.outputs!.run!, { steps: { closure: { outputs: { run } } } });
  return (
    render(webgpuJob.if, {
      inputs: { draft },
      needs: { hosted_play_webgpu_decision: { result, outputs: { run: output } } },
    }) === 'true'
  );
}

/** Decides as the action does, with the fake's answers for GitHub's; a route it does not name answers 404. */
async function decide(event: string, responses: Record<string, unknown> = {}, settings: Record<string, string> = {}) {
  const warning = vi.spyOn(console, 'log').mockImplementation(() => {});
  onTestFinished(() => warning.mockRestore());
  const answers = Object.entries(responses).map(([route, response]) => [route, () => response] as const);
  const { run } = await decideShards(fakeGitHub(Object.fromEntries(answers)).repository, {
    EVENT: event,
    BASE: 'base',
    HEAD: 'head',
    GITHUB_SHA: 'tip',
    GITHUB_WORKFLOW_REF: 'owner/repo/.github/workflows/hosted-play-daily.yml@refs/heads/main',
    ...settings,
  });
  return String(run);
}

const comparison = 'GET /compare/base...head';
const dailyRuns = 'GET /actions/workflows/hosted-play-daily.yml/runs';
const files = (filename: string) => ({ files: [{ filename }], merge_base_commit: { sha: 'base' } });

describe('WebGPU output trial', () => {
  const pr = parse(readFileSync(join(root, '.github/workflows/ci-pr.yml'), 'utf8')) as typeof workflow;
  const trial = pr.jobs.webgpu_comparison!;

  test('the comparison cannot block the required job or change the Mac decision', () => {
    expect(trial['runs-on']).toMatch(/^ubuntu-/u);
    expect(trial['continue-on-error']).toBe(true);
    expect(trial.needs).toBe('verify');
    expect(pr.jobs.ci_ok?.needs).toBe('verify');
    expect(webgpuJob.needs).toBe('hosted_play_webgpu_decision');
    expect(webgpuJob.outputs?.result).toBe('${{ job.status }}');
    expect(trial.steps.find((step) => step.uses?.startsWith('actions/checkout@'))?.with?.['fetch-depth']).toBe(2);
  });

  test.each([
    ['success', false, true, 'true'],
    ['failure', false, true, 'true'],
    ['skipped', false, true, 'false'],
    ['success', true, true, 'false'],
    ['success', false, false, 'false'],
  ] as const)('Mac %s, draft %s, same repository %s', (result, draft, same, expected) => {
    const repository = 'owner/repo';
    const github = {
      event_name: 'pull_request',
      repository,
      event: {
        pull_request: { draft, head: { repo: { full_name: same ? repository : 'fork/repo' } } },
      },
    };
    const needs = { verify: { outputs: { webgpu_result: result } } };
    expect(render(trial.if.replace('!cancelled()', 'true'), { github, needs })).toBe(expected);
  });
});

describe('WebGPU scheduling', () => {
  test.each([
    ['.github/workflows/reusable-verify.yml', 'true'],
    ['src/app/routes/_app/tutorial/Welcome.tsx', 'false'],
    ['docs/deployment.md', 'false'],
  ])('a change to %s decides run=%s before allocating macOS', async (filename, expected) => {
    const decision = await decide('pull_request', { [comparison]: files(filename) });
    expect(decision).toBe(expected);
    expect(validate(decision).status).toBe(0);
    expect(requestsMac(decision)).toBe(expected === 'true');
  });

  test.each([
    ['an unavailable comparison', {}],
    ['an unreadable comparison', { [comparison]: {} }],
    ['an empty comparison', { [comparison]: { files: [] } }],
    ['a truncated comparison', { [comparison]: { files: Array.from({ length: 300 }, () => ({ filename: 'a.md' })) } }],
    [
      'a rename out of the closure',
      {
        [comparison]: {
          ...files('other.ts'),
          files: [{ filename: 'other.ts', previous_filename: 'workers/game/index.ts' }],
        },
      },
    ],
  ])('%s still requests WebGPU', async (_, responses) => {
    const decision = await decide('pull_request', responses);
    expect(decision).toBe('true');
    expect(requestsMac(decision)).toBe(true);
  });

  test('a decision that cannot be made fails instead of skipping verification', async () => {
    await expect(decide('pull_request', {}, { HEAD: '' })).rejects.toThrow('HEAD must be set');
    expect(requestsMac('', 'failure')).toBe(false);
    expect(decisionJob['continue-on-error']).not.toBe(true);
    expect(decisionJob.steps.every((step) => step['continue-on-error'] !== true)).toBe(true);
  });

  test.each(['', 'unknown', 'TRUE', 'false\ntrue'])('a missing or invalid decision %j fails verification', (run) => {
    expect(validate(run).status).toBe(1);
    expect(validate(run).stdout).toContain('::error::');
  });

  test.each(['failure', 'cancelled', 'skipped'])(
    'a %s decision cannot allocate a Mac even with a true output',
    (result) => {
      expect(requestsMac('true', result)).toBe(false);
    }
  );

  test('Linux shards stay independent and drafts allocate neither the decision nor a Mac', () => {
    expect(workflow.jobs.hosted_play!.needs).toBeUndefined();
    expect(decisionJob.needs).toBeUndefined();
    expect(decisionJob['runs-on']).toBe('ubuntu-26.04');
    expect(webgpuJob.needs).toBe('hosted_play_webgpu_decision');
    expect(decisionJob.steps.some((step) => step.uses === './.github/actions/play-closure')).toBe(true);
    expect(webgpuJob.steps.some((step) => step.uses === './.github/actions/play-closure')).toBe(false);
    expect(render(decisionJob.if, { inputs: { draft: false, hosted_only: true } })).toBe('true');
    expect(render(decisionJob.if, { inputs: { draft: true } })).toBe('false');
    expect(requestsMac('true', 'success', true)).toBe(false);
  });
});

describe('daily and forced WebGPU scheduling', () => {
  test('a forced dispatch runs even when the same tree already passed', async () => {
    expect(
      await decide('workflow_dispatch', { [dailyRuns]: { workflow_runs: [{ head_sha: 'tip' }] } }, { FORCE: 'true' })
    ).toBe('true');
  });

  test.each(['schedule', 'workflow_dispatch'])('%s skips a tree the daily workflow already checked', async (event) => {
    expect(await decide(event, { [dailyRuns]: { workflow_runs: [{ head_sha: 'tip' }] } })).toBe('false');
  });

  test.each([
    ['workers/game/index.ts', 'false'],
    ['docs/deployment.md', 'true'],
  ])('a merge changing %s keeps the existing daily decision run=%s', async (filename, run) => {
    expect(
      await decide('schedule', {
        [dailyRuns]: { workflow_runs: [] },
        'GET /commits/tip': { parents: [{ sha: 'base' }, { sha: 'head' }] },
        [comparison]: { ...files(filename), status: 'ahead' },
      })
    ).toBe(run);
  });

  test.each([
    ['runs', { [dailyRuns]: {} }],
    ['parents', { [dailyRuns]: { workflow_runs: [] }, 'GET /commits/tip': {} }],
  ])('a daily answer without its %s runs the shards', async (_, responses) => {
    expect(await decide('schedule', responses)).toBe('true');
  });

  test('a merge that was behind main runs the shards, whatever it changed', async () => {
    const responses = {
      [dailyRuns]: { workflow_runs: [] },
      'GET /commits/tip': { parents: [{ sha: 'base' }, { sha: 'head' }] },
      [comparison]: { ...files('workers/game/index.ts'), status: 'diverged' },
    };
    expect(await decide('schedule', responses)).toBe('true');
  });

  /* A pull request draws only the webgpu shard's render check, so its run does not stand for the daily run's regular shard. */
  test('the WebGPU decision runs the daily regular shard after a merge that reached the closure', async () => {
    const step = decisionJob.steps.find((candidate) => candidate.uses === './.github/actions/play-closure');
    expect(step?.with?.['merged-pull-request-counts']).toBe('false');
    const merged = {
      [dailyRuns]: { workflow_runs: [] },
      'GET /commits/tip': { parents: [{ sha: 'base' }, { sha: 'head' }] },
      [comparison]: { ...files('workers/game/index.ts'), status: 'ahead' },
    };
    expect(await decide('schedule', merged, { MERGED_PULL_REQUEST_COUNTS: 'false' })).toBe('true');
    expect(
      await decide(
        'schedule',
        { [dailyRuns]: { workflow_runs: [{ head_sha: 'tip' }] } },
        { MERGED_PULL_REQUEST_COUNTS: 'false' }
      )
    ).toBe('false');
  });

  test('an unreadable daily history and merge-group events still run', async () => {
    expect(await decide('schedule')).toBe('true');
    expect(await decide('merge_group')).toBe('true');
  });
});
