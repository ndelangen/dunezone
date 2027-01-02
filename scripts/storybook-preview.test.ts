import { describe, expect, test, vi } from 'vite-plus/test';

import { fakeGitHub } from './lib/github-actions.fixture';
import { closedSince, deletePreviews, deployPreview, findUploads } from './storybook-preview';

const HEAD = 'a'.repeat(40);
const pull = (state = 'open', sha = HEAD) => ({ state, head: { sha } });
const URL = 'https://pr-12-dune-zone-storybook.ndelangen.workers.dev';

describe('finding what a run left to publish', () => {
  const run = { id: 7, pull: 12, commit: HEAD };
  const artifacts = (...names: string[]) => ({ artifacts: names.map((name) => ({ name, expired: name === 'gone' })) });

  test('names the captures and the Storybook it uploaded', async () => {
    const { repository } = fakeGitHub({
      'GET /pulls/12': () => pull(),
      'GET /actions/runs/7/artifacts': () => artifacts('visual-results-2', 'storybook-head-old'),
    });
    expect(await findUploads(repository, run)).toEqual({ pr: 12, results: true, storybook: false });
  });

  test.each([
    ['closed', pull('closed')],
    ['on a later commit', pull('open', 'b'.repeat(40))],
  ])('publishes nothing for a pull request that is %s', async (_, answer) => {
    const { repository } = fakeGitHub({ 'GET /pulls/12': () => answer });
    expect(await findUploads(repository, run)).toBeUndefined();
  });
});

describe('deploying a Preview', () => {
  const { repository } = fakeGitHub({ 'GET /pulls/12': () => pull() });

  test('returns the address wrangler printed for this pull request', async () => {
    const wrangler = vi.fn(async () => ({
      ok: true,
      output: `https://pr-1-dune-zone-storybook.x.workers.dev\n  ${URL} (new)`,
    }));
    expect(await deployPreview(repository, 12, HEAD, wrangler)).toBe(URL);
    expect(wrangler).toHaveBeenCalledWith(expect.arrayContaining(['pr-12', HEAD]));
  });

  test('fails when wrangler fails or prints no address', async () => {
    await expect(deployPreview(repository, 12, HEAD, async () => ({ ok: false, output: URL }))).rejects.toThrow(
      'could not'
    );
    await expect(deployPreview(repository, 12, HEAD, async () => ({ ok: true, output: '' }))).rejects.toThrow(
      'no Preview URL'
    );
  });

  test('deploys nothing once the pull request has closed', async () => {
    const closed = fakeGitHub({ 'GET /pulls/12': () => pull('closed') });
    const wrangler = vi.fn();
    expect(await deployPreview(closed.repository, 12, HEAD, wrangler)).toBeUndefined();
    expect(wrangler).not.toHaveBeenCalled();
  });
});

describe('cleaning up Previews', () => {
  test('lists only this repository’s pull requests closed since the given time', async () => {
    const closed = (number: number, closed_at: string, repo: object | null = { full_name: 'owner/repo' }) => ({
      number,
      closed_at,
      updated_at: '2027-01-02T12:00:00Z',
      head: { repo },
    });
    const { repository } = fakeGitHub({
      'GET /pulls': () => [
        closed(1, '2027-01-02T12:00:00Z'),
        closed(2, '2026-12-31T12:00:00Z'),
        closed(3, '2027-01-02T12:00:00Z', { full_name: 'fork/repo' }),
        closed(4, '2027-01-02T12:00:00Z', null),
      ],
    });
    expect(await closedSince(repository, new Date('2027-01-01T13:00:00Z'))).toEqual([1]);
  });

  test('keeps reopened and unread ones, accepts a missing one, and goes on after a failure', async () => {
    const { repository } = fakeGitHub({
      'GET /pulls/1': () => pull('open'),
      'GET /pulls/3': () => pull('closed'),
      'GET /pulls/4': () => pull('closed'),
      'GET /pulls/5': () => pull('closed'),
    });
    const answers: Record<string, { ok: boolean; output: string }> = {
      'pr-3': { ok: false, output: 'Authentication error' },
      'pr-4': { ok: false, output: 'Preview could not be found' },
      'pr-5': { ok: true, output: '' },
    };
    const asked: string[] = [];
    const failed = await deletePreviews(repository, [1, 2, 3, 4, 5], async (args) => {
      const name = args[2] ?? '';
      asked.push(name);
      return answers[name] ?? { ok: true, output: '' };
    });
    expect(asked).toEqual(['pr-3', 'pr-4', 'pr-5']);
    expect(failed).toEqual(['pr-3']);
  });
});
