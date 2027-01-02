import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vite-plus/test';

import { failureIssues, reportFailure, reportRecovery } from './failure-issue';
import { ACTIONS_ENV, fakeGitHub } from './lib/github-actions.fixture';

const RUN = 'https://github.com/owner/repo/actions/runs/7';
const openIssue = () => [{ number: 4, pull_request: {} }, { number: 5 }];

describe('reporting a failure', () => {
  test('opens a labelled issue that names the commit and the run', async () => {
    const { repository, calls } = fakeGitHub({
      'POST /labels': () => ({}),
      'GET /issues': () => [],
      'POST /issues': () => ({ number: 9 }),
    });
    expect(await reportFailure(repository, 'release-train', ACTIONS_ENV)).toBe('Opened #9.');
    expect(calls[1]?.query).toMatchObject({ labels: 'release-train', state: 'open' });
    expect(calls[2]?.body).toEqual({
      title: 'A scheduled production release failed',
      labels: ['release-train', 'needs-triage'],
      body: `The scheduled production release of ${ACTIONS_ENV.GITHUB_SHA} failed: ${RUN}. docs/deployment.md says how to finish or retry it.`,
    });
  });

  test('comments on the open issue, never on a pull request with the label', async () => {
    const { repository, calls } = fakeGitHub({
      'POST /labels': () => ({}),
      'GET /issues': openIssue,
      'POST /issues/5/comments': () => ({}),
    });
    const env = { ...ACTIONS_ENV, RESULT: 'cancelled' };
    expect(await reportFailure(repository, 'hosted-play-daily', env)).toBe('Commented on #5.');
    expect(calls.at(-1)?.body).toEqual({ body: expect.stringContaining(`ended with cancelled on ${env.GITHUB_SHA}`) });
  });

  test('restores a label that already exists', async () => {
    const { repository, calls } = fakeGitHub({
      'POST /labels': () => new Response('already_exists', { status: 422 }),
      'PATCH /labels/release-train': () => ({}),
      'GET /issues': openIssue,
      'POST /issues/5/comments': () => ({}),
    });
    await reportFailure(repository, 'release-train', ACTIONS_ENV);
    expect(calls[1]).toMatchObject({ route: 'PATCH /labels/release-train', body: { color: 'B60205' } });
  });

  test('a repeated collection failure leaves the open issue alone', async () => {
    const { repository, calls } = fakeGitHub({ 'POST /labels': () => ({}), 'GET /issues': openIssue });
    expect(await reportFailure(repository, 'convex-usage-collection', ACTIONS_ENV)).toBe('#5 is already open.');
    expect(calls).toHaveLength(2);
  });

  test('fails when GitHub refuses, so the run shows it', async () => {
    const { repository } = fakeGitHub({ 'POST /labels': () => new Response('', { status: 403 }) });
    await expect(reportFailure(repository, 'release-train', ACTIONS_ENV)).rejects.toThrow('HTTP 403');
  });
});

describe('reporting a recovery', () => {
  test('comments on the open issue and closes it', async () => {
    const { repository, calls } = fakeGitHub({
      'GET /issues': openIssue,
      'POST /issues/5/comments': () => ({}),
      'PATCH /issues/5': () => ({}),
    });
    expect(await reportRecovery(repository, 'convex-usage-collection', ACTIONS_ENV)).toBe('Closed #5.');
    expect(calls.slice(1).map(({ body }) => body)).toEqual([
      { body: `Usage collection and report delivery recovered: ${RUN}` },
      { state: 'closed' },
    ]);
  });

  test('does nothing without an open issue', async () => {
    const { repository, calls } = fakeGitHub({ 'GET /issues': () => [] });
    await reportRecovery(repository, 'convex-usage-collection', ACTIONS_ENV);
    expect(calls).toHaveLength(1);
  });
});

test('workflows open every kind and no other, and close only a kind that reports its recovery', () => {
  const directory = path.resolve(import.meta.dirname, '../.github/workflows');
  const workflows = readdirSync(directory).map((file) => readFileSync(path.join(directory, file), 'utf8'));
  const named = (action: string) =>
    workflows.flatMap((text) =>
      [...text.matchAll(new RegExp(`failure-issue\\.ts ${action} (\\S+)`, 'g'))].map(([, kind]) => kind)
    );
  const kinds = Object.entries(failureIssues);
  expect(new Set(named('open'))).toEqual(new Set(kinds.map(([kind]) => kind)));
  expect(new Set(named('close'))).toEqual(
    new Set(kinds.flatMap(([kind, issue]) => ('recovered' in issue ? kind : [])))
  );
});
