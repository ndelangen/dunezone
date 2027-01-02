import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, onTestFinished, test } from 'vite-plus/test';

import { browserFlows, flowsInShard } from './verify-hosted-flows';

const [flow] = Object.keys(browserFlows);
const SHARD = Object.values(browserFlows)[0].shard;

const report = {
  flow,
  startedAt: '2027-01-01T00:00:00.900Z',
  finishedAt: '2027-01-01T00:01:05.100Z',
  milestones: { play: 12.5 },
  renderer: { kind: 'webgpu' },
  chromium: { build: 'full' },
};

/** Runs the script as the action does, in a directory where only the shard's first flow left a log and this report. */
function summarize(written?: object | string, env: Record<string, string> = {}) {
  const directory = mkdtempSync(path.join(tmpdir(), 'hosted-play-summary-'));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  if (written) {
    const out = path.join(directory, 'test-results/hosted-play');
    mkdirSync(out, { recursive: true });
    writeFileSync(path.join(out, 'report.json'), typeof written === 'string' ? written : JSON.stringify(written));
    writeFileSync(path.join(out, `${flow}.log`), `starting\nREPORT ${path.join(out, 'report.json')}\n`);
  }
  const { status, stdout } = spawnSync('bun', [path.resolve('scripts/hosted-play-summary.ts')], {
    cwd: directory,
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      HEADING: 'Flows',
      SHARD,
      GITHUB_STEP_SUMMARY: path.join(directory, 'summary.md'),
      ...env,
    },
  });
  const rows = stdout.trim().split('\n').slice(4);
  return { status, rows, row: rows.find((line) => line.startsWith(`| ${flow} |`)) };
}

test('a passing flow shows its times, renderer and browser', () => {
  expect(summarize(report)).toMatchObject({ status: 0, row: `| ${flow} | pass | 65 | 12.5 | webgpu | full |  |  |` });
  const { renderer: _renderer, chromium: _chromium, ...early } = report;
  expect(summarize({ ...early, milestones: {} }).row).toBe(`| ${flow} | pass | 65 |  | not read |  |  |  |`);
});

test('a failing flow names the source line, the last check, and its message on one short line', () => {
  const failure = {
    name: 'AssertionError',
    at: 'check (/work/scripts/verify-hosted-play-browser.ts:120:5)',
    afterCheck: 'Turn 1 | ready',
    message: `Expected\n  a | b ${'x'.repeat(300)}`,
  };
  const cells = summarize({ ...report, failure }).row?.split(' | ') ?? [];
  expect(cells[1]).toBe('fail');
  expect(cells[6]).toBe('scripts/verify-hosted-play-browser.ts:120, after "Turn 1 / ready"');
  expect(cells[7]).toMatch(/^Expected a \/ b x+\.\.\. \|$/);
  expect(cells[7]).toHaveLength(202);
});

test('every flow of the shard and the protocol verifier keep a row when the run stopped before them', () => {
  const { status, rows } = summarize(undefined, { PROTOCOL_VERIFIER: 'true' });
  expect(status).toBe(0);
  expect(rows).toHaveLength(flowsInShard(SHARD).length + 1);
  expect(rows.every((line) => line.includes('| did not run |'))).toBe(true);
});

test('an unreadable report keeps its row and fails the step', () => {
  expect(summarize('{')).toMatchObject({ status: 1, row: expect.stringContaining('unreadable report') });
});
