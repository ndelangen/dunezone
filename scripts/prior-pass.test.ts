import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vite-plus/test';

import { fakeGitHub } from './lib/github-actions.fixture';
import { restorePass } from './prior-pass';
import { stagePass } from './record-pass';

const LIST = 'GET /actions/artifacts';
const own = { repository_id: 1, head_repository_id: 1 };
let workspace = '';

beforeEach(() => {
  workspace = mkdtempSync(path.join(tmpdir(), 'prior-pass-'));
  onTestFinished(() => rmSync(workspace, { recursive: true, force: true }));
});

describe('looking for an earlier pass', () => {
  test('restores the newest unexpired record of this repository’s own branches', async () => {
    const { repository, calls } = fakeGitHub({
      [LIST]: () => ({
        artifacts: [
          { id: 1, expired: false, workflow_run: { ...own, head_repository_id: 2 } },
          { id: 2, expired: true, workflow_run: own },
          { id: 3, expired: false, workflow_run: null },
          { id: 4, expired: false, workflow_run: own },
          { id: 5, expired: false, workflow_run: own },
        ],
      }),
    });
    const unpack = vi.spyOn(repository, 'unpackArtifact').mockImplementation(async (_, directory) => {
      stagePass([], 'https://github.com/owner/repo/actions/runs/7', directory, directory);
    });
    expect(await restorePass(repository, 'ci-pass-test-key', workspace)).toEqual({
      reuse: true,
      passed: 'https://github.com/owner/repo/actions/runs/7',
    });
    expect(calls[0]?.query.name).toBe('ci-pass-test-key');
    expect(unpack).toHaveBeenCalledWith(4, workspace);
  });

  test.each([
    ['no record', { [LIST]: () => ({ artifacts: [] }) }, 'no earlier run passed'],
    ['an unreadable listing', {}, 'could not be listed'],
    [
      'a record that cannot be downloaded',
      { [LIST]: () => ({ artifacts: [{ id: 4, expired: false, workflow_run: own }] }) },
      'record 4 could not be restored',
    ],
  ])('%s runs the job in full', async (_, answers, why) => {
    const lookup = await restorePass(fakeGitHub(answers).repository, 'ci-pass-test-key', workspace);
    expect(lookup).toEqual({ reuse: false, why: expect.stringContaining(why) });
  });
});

test('the record keeps each file at its workspace path and warns about one the run did not write', () => {
  const warning = vi.spyOn(console, 'log').mockImplementation(() => {});
  onTestFinished(() => warning.mockRestore());
  mkdirSync(path.join(workspace, 'coverage/unit'), { recursive: true });
  writeFileSync(path.join(workspace, 'coverage/unit/lcov.info'), 'lines');
  const record = path.join(workspace, 'record');
  stagePass(['coverage/unit/lcov.info', 'coverage/gone.info'], 'https://run', workspace, record);
  expect(readFileSync(path.join(record, 'coverage/unit/lcov.info'), 'utf8')).toBe('lines');
  expect(readFileSync(path.join(record, '.ci-pass/run-url'), 'utf8')).toBe('https://run\n');
  expect(warning).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('coverage/gone.info'));
});
