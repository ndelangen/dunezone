/*
 * Fetches what the last good run of a scheduled report kept as an artifact, so the next run can compare with it.
 * `bun scripts/previous-report.ts convex-usage` writes previous/report.json.
 * `bun scripts/previous-report.ts table-files` writes $RUNNER_TEMP/previous.json, or sets the output `missing` to the run whose inventory is gone.
 * With no earlier run to compare with, neither writes a file.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { GitHubRepository, required, setOutput } from './lib/github-actions';

const PAGE = 100;

/** The newest unexpired Convex usage report a run on main uploaded; a fork's run has a branch named main too. */
export async function previousUsageReport(repository: GitHubRepository): Promise<string | undefined> {
  const { artifacts } = await repository.call('GET /repos/{owner}/{repo}/actions/artifacts', {
    name: 'convex-usage-report',
    per_page: PAGE,
  });
  const newest = newestOf(
    artifacts.filter(
      ({ workflow_run: run }) =>
        run?.head_branch === 'main' &&
        run.head_repository_id !== undefined &&
        run.head_repository_id === run.repository_id
    )
  );
  return newest && repository.artifactFile(newest.id, 'report.json');
}

function newestOf<A extends { expired: boolean; created_at: string | null }>(artifacts: readonly A[]): A | undefined {
  return artifacts
    .filter((artifact) => !artifact.expired)
    .toSorted((a, b) => Date.parse(b.created_at ?? '') - Date.parse(a.created_at ?? ''))[0];
}

async function* mainRuns(repository: GitHubRepository, workflow: string): AsyncGenerator<number> {
  for (let page = 1; ; page += 1) {
    const { workflow_runs: runs } = await repository.call(
      'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs',
      { workflow_id: workflow, branch: 'main', per_page: PAGE, page }
    );
    for (const run of runs) {
      if (run.head_repository?.id === run.repository.id) {
        yield run.id;
      }
    }
    if (runs.length < PAGE) {
      return;
    }
  }
}

/** Whether any attempt of the run passed the table audit. */
async function passedTableAudit(repository: GitHubRepository, run: number): Promise<boolean> {
  for (let page = 1; ; page += 1) {
    const { jobs } = await repository.call('GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs', {
      run_id: run,
      filter: 'all',
      per_page: PAGE,
      page,
    });
    if (jobs.some((job) => job.name === 'table-files' && job.conclusion === 'success')) {
      return true;
    }
    if (jobs.length < PAGE) {
      return false;
    }
  }
}

type Inventory = { status: 'found'; json: string } | { status: 'missing'; run: number } | { status: 'first' };

/**
 * The inventory of the last successful table audit.
 * The media report predates that job, so only a run whose audit passed establishes a baseline.
 * When that run's inventory is gone, an older one does not stand in for it, because it would hide the files recorded since.
 */
export async function previousTableInventory(repository: GitHubRepository): Promise<Inventory> {
  for await (const run of mainRuns(repository, 'media-gc-report.yml')) {
    if (!(await passedTableAudit(repository, run))) {
      continue;
    }
    const { artifacts } = await repository.call('GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts', {
      run_id: run,
      name: 'table-file-inventory',
    });
    const newest = newestOf(artifacts);
    return newest
      ? { status: 'found', json: await repository.artifactFile(newest.id, 'table-files.json') }
      : { status: 'missing', run };
  }
  return { status: 'first' };
}

if (import.meta.main) {
  const repository = new GitHubRepository(process.env);
  switch (process.argv[2]) {
    case 'convex-usage': {
      const report = await previousUsageReport(repository);
      if (report !== undefined) {
        mkdirSync('previous', { recursive: true });
        writeFileSync('previous/report.json', report);
      }
      break;
    }
    case 'table-files': {
      const inventory = await previousTableInventory(repository);
      if (inventory.status === 'found') {
        writeFileSync(path.join(required(process.env, 'RUNNER_TEMP'), 'previous.json'), inventory.json);
      } else if (inventory.status === 'missing') {
        setOutput('missing', inventory.run);
        console.log(
          `::warning::Run ${inventory.run} has no available inventory. This audit cannot check paths known only to that inventory.`
        );
      } else {
        console.log('::notice::This is the first table file inventory.');
      }
      break;
    }
    default:
      throw new Error('Choose convex-usage or table-files');
  }
}
