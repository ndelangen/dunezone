import { expect, test, vi } from 'vite-plus/test';

import { fakeGitHub } from './lib/github-actions.fixture';
import { previousTableInventory, previousUsageReport } from './previous-report';

const own = { head_branch: 'main', repository_id: 1, head_repository_id: 1 };

test('the usage baseline is the newest unexpired report of a run on main of this repository', async () => {
  const artifact = (id: number, day: number, rest: object = {}) => ({
    id,
    expired: false,
    created_at: `2027-01-0${day}T00:00:00Z`,
    workflow_run: own,
    ...rest,
  });
  const { repository } = fakeGitHub({
    'GET /actions/artifacts': () => ({
      artifacts: [
        artifact(1, 1),
        artifact(2, 2),
        artifact(3, 3, { expired: true }),
        artifact(4, 4, { workflow_run: { ...own, head_branch: 'topic' } }),
        artifact(5, 5, { workflow_run: { ...own, head_repository_id: 2 } }),
      ],
    }),
  });
  const read = vi.spyOn(repository, 'artifactFile').mockResolvedValue('{}');
  expect(await previousUsageReport(repository)).toBe('{}');
  expect(read).toHaveBeenCalledWith(2, 'report.json');
});

const mine = { id: 1 };
const run = (id: number, head: object = mine) => ({ id, repository: mine, head_repository: head });
const RUNS = 'GET /actions/workflows/media-gc-report.yml/runs';

test('the table baseline comes from the last run whose table audit passed', async () => {
  const { repository } = fakeGitHub({
    [RUNS]: () => ({ workflow_runs: [run(30, { id: 2 }), run(20), run(10)] }),
    'GET /actions/runs/20/jobs': () => ({ jobs: [{ name: 'table-files', conclusion: 'failure' }] }),
    'GET /actions/runs/10/jobs': () => ({ jobs: [{ name: 'table-files', conclusion: 'success' }] }),
    'GET /actions/runs/10/artifacts': () => ({
      artifacts: [{ id: 8, expired: false, created_at: '2027-01-01T00:00:00Z' }],
    }),
  });
  const read = vi.spyOn(repository, 'artifactFile').mockResolvedValue('{}');
  expect(await previousTableInventory(repository)).toEqual({ status: 'found', json: '{}' });
  expect(read).toHaveBeenCalledWith(8, 'table-files.json');
});

test('an expired inventory is reported missing instead of falling back to an older one', async () => {
  const { repository } = fakeGitHub({
    [RUNS]: () => ({ workflow_runs: [run(20), run(10)] }),
    'GET /actions/runs/20/jobs': () => ({ jobs: [{ name: 'table-files', conclusion: 'success' }] }),
    'GET /actions/runs/20/artifacts': () => ({ artifacts: [{ id: 8, expired: true, created_at: null }] }),
  });
  expect(await previousTableInventory(repository)).toEqual({ status: 'missing', run: 20 });
});

test('the search reads every page of runs before calling this the first inventory', async () => {
  const { repository, calls } = fakeGitHub({
    [RUNS]: ({ query }) =>
      Response.json(
        { workflow_runs: [run(1, { id: 2 })] },
        { headers: query.page === '1' ? { link: '<https://api.github.com/x?page=2>; rel="next"' } : {} }
      ),
  });
  expect(await previousTableInventory(repository)).toEqual({ status: 'first' });
  expect(calls).toHaveLength(2);
});
