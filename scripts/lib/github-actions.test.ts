import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, onTestFinished, test, vi } from 'vite-plus/test';

import { GitHubError, GitHubRepository, required } from './github-actions';
import { ACTIONS_ENV, fakeGitHub } from './github-actions.fixture';

test('a route takes its path values from the parameters and sends the rest as the query or the body', async () => {
  const { repository, calls } = fakeGitHub({
    'GET /issues': () => [],
    'PATCH /labels/needs%20care': () => ({}),
  });
  await repository.call('GET /repos/{owner}/{repo}/issues', { labels: 'a b', per_page: 5 });
  await repository.call('PATCH /repos/{owner}/{repo}/labels/{name}', { name: 'needs care', color: 'B60205' });
  expect(calls).toEqual([
    { route: 'GET /issues', query: { labels: 'a b', per_page: '5' }, body: undefined },
    { route: 'PATCH /labels/needs%20care', query: {}, body: { color: 'B60205' } },
  ]);
});

test('a refusal throws with its status', async () => {
  const { repository } = fakeGitHub({ 'GET /issues': () => new Response('Bad credentials', { status: 401 }) });
  const refused = repository.call('GET /repos/{owner}/{repo}/issues', {});
  await expect(refused).rejects.toThrow(GitHubError);
  await expect(refused).rejects.toMatchObject({ status: 401 });
});

test('a read is retried while GitHub is unreachable, and a write is sent once', async () => {
  const outage = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => outage.mockRestore());
  const answers = [new Response('', { status: 502 }), Response.json([])];
  const { repository, calls } = fakeGitHub({
    'GET /issues': () => answers.shift(),
    'POST /labels': () => new Response('', { status: 502 }),
  });
  expect(await repository.call('GET /repos/{owner}/{repo}/issues', {})).toEqual([]);
  await expect(repository.call('POST /repos/{owner}/{repo}/labels', { name: 'a' })).rejects.toThrow('HTTP 502');
  expect(calls.map(({ route }) => route)).toEqual(['GET /issues', 'GET /issues', 'POST /labels']);
});

test('a missing or empty workflow value fails with its name', () => {
  expect(required({ RESULT: 'failure' }, 'RESULT')).toBe('failure');
  expect(() => required({ RESULT: '' }, 'RESULT')).toThrow('RESULT must be set');
  expect(() => new GitHubRepository({ GITHUB_REPOSITORY: 'owner/repo' })).toThrow('GITHUB_TOKEN must be set');
});

test('an artifact is read from its storage address without the GitHub token', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'artifact-test-'));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(path.join(directory, 'report.json'), '{"ok":true}');
  expect(spawnSync('zip', ['-q', 'a.zip', 'report.json'], { cwd: directory }).status).toBe(0);
  const zip = readFileSync(path.join(directory, 'a.zip'));
  const storage: (RequestInit | undefined)[] = [];
  const repository = new GitHubRepository(ACTIONS_ENV, async (url, init) => {
    if (url === 'https://storage.example/a.zip') {
      storage.push(init);
      return new Response(new Uint8Array(zip));
    }
    return new Response(null, { status: 302, headers: { location: 'https://storage.example/a.zip' } });
  });
  expect(await repository.artifactFile(3, 'report.json')).toBe('{"ok":true}');
  expect(storage[0]?.headers).toBeUndefined();
  await repository.unpackArtifact(3, path.join(directory, 'unpacked'));
  expect(readFileSync(path.join(directory, 'unpacked/report.json'), 'utf8')).toBe('{"ok":true}');
  await expect(repository.artifactFile(3, 'other.json')).rejects.toThrow('unzip');
});
