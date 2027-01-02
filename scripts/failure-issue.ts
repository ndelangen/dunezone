/*
 * Writes a scheduled workflow's failure down as a GitHub issue, because nobody started the run and so nobody reads it.
 * Each kind has one label, and its one open issue carries every failure until it is closed.
 * `bun scripts/failure-issue.ts open <kind>` opens or extends the issue and `close <kind>` closes it after a recovery.
 * The job needs GITHUB_TOKEN with issues: write. This script imports no packages, so the job can skip the dependency install.
 */
import { readFileSync } from 'node:fs';

import { GitHubError, GitHubRepository, required } from './lib/github-actions';

type Environment = Readonly<Record<string, string | undefined>>;
type Kind = {
  title: string;
  /** The label's description, which GitHub caps at 100 characters. */
  description: string;
  /** What a further failure does while the issue is open: most say so in a comment, the rest stay quiet. */
  repeat: 'comment' | 'quiet';
  body: (run: string, env: Environment) => string;
  recovered?: (run: string) => string;
};

export const failureIssues = {
  'release-train': {
    title: 'A scheduled production release failed',
    description: 'A scheduled production release failed',
    repeat: 'comment',
    body: (run, env) =>
      `The scheduled production release of ${required(env, 'GITHUB_SHA')} failed: ${run}. docs/deployment.md says how to finish or retry it.`,
  },
  'hosted-play-daily': {
    title: 'The daily hosted play run on main failed',
    description: 'The daily hosted play run on main failed',
    repeat: 'comment',
    body: (run, env) =>
      `The daily hosted play run on main ended with ${required(env, 'RESULT')} on ${required(env, 'GITHUB_SHA')}: ${run}. When a shard failed, its step summary names the flow and its hosted-play-evidence artifact holds the log, the report and the captures; when a shard's closure decision failed, that shard's log says which reading of the API broke.`,
  },
  'convex-usage': {
    title: 'Convex usage needs attention',
    description: 'Convex usage crossed a reference threshold or collection failed',
    repeat: 'comment',
    body: (run) => `${readFileSync('usage/report.md', 'utf8')}\nRun: ${run}\n`,
  },
  'convex-usage-collection': {
    title: 'Convex usage collection failed',
    description: 'Convex usage collection or notification is failing',
    repeat: 'quiet',
    body: (run) =>
      `Convex usage collection or notification failed. No new baseline was saved. Inspect the failing step and retry the run: ${run}`,
    recovered: (run) => `Usage collection and report delivery recovered: ${run}`,
  },
} satisfies Record<string, Kind>;

type KindName = keyof typeof failureIssues;

export function isKind(name: string | undefined): name is KindName {
  return name !== undefined && Object.hasOwn(failureIssues, name);
}

function runUrl(env: Environment): string {
  return `${required(env, 'GITHUB_SERVER_URL')}/${required(env, 'GITHUB_REPOSITORY')}/actions/runs/${required(env, 'GITHUB_RUN_ID')}`;
}

async function openIssue(repository: GitHubRepository, label: string): Promise<number | undefined> {
  const issues = await repository.call('GET /repos/{owner}/{repo}/issues', {
    labels: label,
    state: 'open',
    per_page: 100,
  });
  /* GitHub lists pull requests as issues too. */
  return issues.find((issue) => issue.pull_request === undefined)?.number;
}

/** Creates the label, or restores its description and colour when it exists. */
async function ensureLabel(repository: GitHubRepository, name: string, description: string): Promise<void> {
  const label = { name, description, color: 'B60205' };
  try {
    await repository.call('POST /repos/{owner}/{repo}/labels', label);
  } catch (error) {
    if (!(error instanceof GitHubError && error.status === 422)) {
      throw error;
    }
    await repository.call('PATCH /repos/{owner}/{repo}/labels/{name}', label);
  }
}

/** Opens the kind's issue, or extends the one already open. */
export async function reportFailure(repository: GitHubRepository, name: KindName, env: Environment): Promise<string> {
  const kind: Kind = failureIssues[name];
  const body = kind.body(runUrl(env), env);
  await ensureLabel(repository, name, kind.description);
  const open = await openIssue(repository, name);
  if (open === undefined) {
    const issue = await repository.call('POST /repos/{owner}/{repo}/issues', {
      title: kind.title,
      body,
      labels: [name, 'needs-triage'],
    });
    return `Opened #${issue.number}.`;
  }
  if (kind.repeat === 'quiet') {
    return `#${open} is already open.`;
  }
  await repository.call('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', { issue_number: open, body });
  return `Commented on #${open}.`;
}

/** Closes the kind's open issue, if there is one, with a comment that names the run that recovered. */
export async function reportRecovery(repository: GitHubRepository, name: KindName, env: Environment): Promise<string> {
  const kind: Kind = failureIssues[name];
  if (!kind.recovered) {
    throw new Error(`A person closes the ${name} issue`);
  }
  const open = await openIssue(repository, name);
  if (open === undefined) {
    return `No open ${name} issue.`;
  }
  const body = kind.recovered(runUrl(env));
  await repository.call('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', { issue_number: open, body });
  await repository.call('PATCH /repos/{owner}/{repo}/issues/{issue_number}', { issue_number: open, state: 'closed' });
  return `Closed #${open}.`;
}

if (import.meta.main) {
  const [action, name] = process.argv.slice(2);
  if ((action !== 'open' && action !== 'close') || !isKind(name)) {
    throw new Error(`Use open or close with one of: ${Object.keys(failureIssues).join(', ')}`);
  }
  const report = action === 'open' ? reportFailure : reportRecovery;
  console.log(await report(new GitHubRepository(process.env), name, process.env));
}
