import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, onTestFinished, test, vi } from 'vite-plus/test';

import { fakeGitHub } from './lib/github-actions.fixture';
import { compare, fingerprint, passingBaseline, runtimeInputs } from './webgpu-output';
import { recordRuntime } from './webgpu-runtime';

const files = [
  { path: 'convex/schema.ts', blob: 'schema' },
  { path: 'src/app/play/table.tsx', blob: 'before' },
];

const environment = { files, platform: 'mac', imports: new Set<string>() };

function build() {
  const root = mkdtempSync(join(tmpdir(), 'webgpu-output-'));
  onTestFinished(() => rmSync(root, { force: true, recursive: true }));
  for (const file of [
    'workers/publisher/dist/index.html',
    'workers/publisher/dist/assets/renderer.js',
    'workers/publisher/dist/assets/board.webp',
    'dist/server/server.js',
    'workers/publisher/runtime-generated/rulebook-html-renderer.mjs',
  ]) {
    const path = join(root, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, file);
  }
  return root;
}

test('the trial would skip only with matching outputs, runtime inputs and environment', () => {
  const root = build();
  const base = fingerprint({ root, ...environment });
  const current = fingerprint({
    ...environment,
    root,
    files: [files[0]!, { path: 'src/app/play/table.tsx', blob: 'refactor' }],
  });
  expect(compare(current, base)).toContain('Would skip');
  expect(compare(fingerprint({ root, ...environment, platform: 'new Chromium' }), base)).toContain('environment');
  expect(compare(current, undefined)).toContain('Would run');
  expect(compare(current, { ...base, server: undefined })).toContain('Would run');
  expect(compare(current, { ...base, browser: 'bad' })).toContain('Would run');
});

test.each([
  ['workers/publisher/dist/assets/renderer.js', 'browser'],
  ['workers/publisher/dist/assets/board.webp', 'browser'],
  ['dist/server/server.js', 'server'],
  ['workers/publisher/runtime-generated/rulebook-html-renderer.mjs', 'server'],
])('a change to %s would keep the Mac run', (file, group) => {
  const root = build();
  const base = fingerprint({ root, ...environment });
  writeFileSync(join(root, file), 'changed');
  expect(compare(fingerprint({ root, ...environment }), base)).toContain(group);
});

test('a renamed file changes the digest even with identical bytes', () => {
  const root = build();
  const base = fingerprint({ root, ...environment });
  const asset = join(root, 'workers/publisher/dist/assets/renderer.js');
  renameSync(asset, asset + '.old');
  expect(compare(fingerprint({ root, ...environment }), base)).toContain('browser');
});

test('a missing build entry cannot produce evidence', () => {
  const root = build();
  rmSync(join(root, 'dist/server/server.js'));
  expect(() => fingerprint({ root, ...environment })).toThrow();
});

test.each([
  'bun.lock',
  'scripts/verify-hosted-play-browser.ts',
  'scripts/webgpu-output.ts',
  'scripts/webgpu-runtime.ts',
  'workers/game/index.ts',
  '.github/actions/setup/action.yml',
  'convex/schema.ts',
])('%s stays in the comparison even if the build is the same', (path) => {
  expect(runtimeInputs([...files, { path, blob: 'change' }], new Set())).not.toEqual(runtimeInputs(files, new Set()));
});

test('a matching artifact has to come from a passing same-repo PR run on the base tree', async () => {
  const name = 'webgpu-output-v1-base';
  const record = (id: number) => ({
    id,
    name,
    expired: false,
    workflow_run: { id, repository_id: 1, head_repository_id: 1 },
  });
  const { repository, calls } = fakeGitHub({
    'GET /actions/artifacts': () => ({
      artifacts: [
        { ...record(1), expired: true },
        { ...record(2), name: 'wrong-tree' },
        { ...record(3), workflow_run: { id: 3, repository_id: 1, head_repository_id: 2 } },
        record(4),
        record(5),
        record(6),
      ],
    }),
    'GET /actions/runs/4': () => ({
      id: 4,
      event: 'pull_request',
      path: '.github/workflows/ci-pr.yml',
      conclusion: 'failure',
    }),
    'GET /actions/runs/5': () => ({
      id: 5,
      event: 'workflow_dispatch',
      path: '.github/workflows/ci-pr.yml',
      conclusion: 'success',
    }),
    'GET /actions/runs/6': () => ({
      id: 6,
      event: 'pull_request',
      path: '.github/workflows/ci-pr.yml',
      conclusion: 'success',
    }),
  });
  const read = vi.spyOn(repository, 'artifactFile').mockResolvedValue(JSON.stringify({ tree: 'base', mac: 'success' }));
  expect(await passingBaseline(repository, 'base')).toEqual({ tree: 'base', mac: 'success' });
  expect(calls[0]?.query.name).toBe(name);
  expect(read).toHaveBeenCalledExactlyOnceWith(6, 'fingerprint.json');
});

test('the browser comparison ignores route clocks and only their matching CSP hashes', () => {
  const root = build();
  const assets = join(root, 'workers/publisher/dist');
  const render = (time: number, title: string) => {
    const script = `$R[10]={i:"__root__#",u:${time},s:"success",ssr:!0}`;
    const hash = createHash('sha256').update(script).digest('base64');
    const html = '<html><head><title>Play</title><script>ROUTE</script></head></html>'
      .replace('ROUTE', script)
      .replace('Play', title);
    writeFileSync(join(assets, 'index.html'), html);
    writeFileSync(join(assets, '_headers'), `script-src 'sha256-${hash}'`);
    return fingerprint({ root, ...environment });
  };
  const base = render(1_730_000_000_000, 'Play');
  expect(render(1_730_000_000_001, 'Play')).toEqual(base);
  expect(render(1_730_000_000_001, 'Board').browser).not.toEqual(base.browser);
  writeFileSync(join(assets, '_headers'), 'script-src *');
  expect(fingerprint({ root, ...environment }).browser).not.toEqual(base.browser);
});

test('app code the browser driver imports directly still counts as a runtime change', () => {
  const imports = new Set(['src/app/play/table.tsx']);
  const before = runtimeInputs(files, imports);
  expect(runtimeInputs([files[0]!, { path: 'src/app/play/table.tsx', blob: 'after' }], imports)).not.toBe(before);
});

test('a base without a record provides no evidence to skip', async () => {
  const { repository } = fakeGitHub({ 'GET /actions/artifacts': () => ({ artifacts: [] }) });
  expect(await passingBaseline(repository, 'missing')).toBeUndefined();
});

test('an artifact for a different tree cannot count as a Mac pass', async () => {
  const { repository } = fakeGitHub({
    'GET /actions/artifacts': () => ({
      artifacts: [
        {
          id: 8,
          name: 'webgpu-output-v1-base',
          expired: false,
          workflow_run: { id: 42, repository_id: 1, head_repository_id: 1 },
        },
      ],
    }),
    'GET /actions/runs/42': () => ({
      id: 42,
      event: 'pull_request',
      path: '.github/workflows/ci-pr.yml',
      conclusion: 'success',
    }),
  });
  vi.spyOn(repository, 'artifactFile').mockResolvedValue(JSON.stringify({ tree: 'other', mac: 'success' }));
  expect(await passingBaseline(repository, 'base')).toBeUndefined();
});

test('the Mac publishes a digest only after collecting every version', () => {
  const output = join(build(), 'output');
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  vi.stubEnv('GITHUB_OUTPUT', output);
  vi.stubEnv('ImageOS', 'macos26');
  vi.stubEnv('ImageVersion', '20270101');
  vi.stubEnv('RUNNER_ARCH', 'ARM64');
  vi.stubEnv('CHROMIUM', '/fixture/chromium');
  expect(() => recordRuntime('node', () => '')).toThrow();
  expect(existsSync(output)).toBe(false);
  recordRuntime('node', () => '1');
  expect(readFileSync(output, 'utf8').trim()).toMatch(/^digest=[a-f0-9]{64}$/u);
});
