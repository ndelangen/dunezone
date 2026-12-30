import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, expect, test, vi } from 'vite-plus/test';
import { parse } from 'yaml';

import { isTableFilePath, tableFilePath } from '../src/shared/tableFiles';
import { auditTableFiles, tableAuditInputs } from './audit-table-files';

const credentials = { accountId: 'a'.repeat(32), token: 'test-read-only' };
const base = 'https://dune.zone';
const live = tableFilePath('1'.repeat(64), 'obj');
const old = tableFilePath('2'.repeat(64), 'obj');
const dynamic = tableFilePath('3'.repeat(64), 'jpg');
const current = { [live]: '/obj/board/one.obj' };
const directories: string[] = [];

function temporary(data?: unknown) {
  const directory = mkdtempSync(path.join(tmpdir(), 'audit-table-files-'));
  directories.push(directory);
  const file = path.join(directory, 'files.json');
  if (data) {
    writeFileSync(file, JSON.stringify(data));
  }
  return file;
}

function object(file: string, size: number) {
  const name = path.basename(file);
  return { key: `table-files/${name}`, size, custom_metadata: { sha256: name.split('.')[0] } };
}

function responses(...payloads: unknown[]) {
  const fetcher = vi.fn<typeof fetch>();
  for (const payload of payloads) {
    fetcher.mockResolvedValueOnce(payload instanceof Response ? payload : Response.json(payload));
  }
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the first live audit lists R2 directly and preserves dynamic files for subsequent runs', async () => {
  const snapshot = temporary();
  const fetcher = responses(
    current,
    { success: true, result: [object(live, 120)], result_info: { cursor: 'next+/=' } },
    { success: true, result: [object(dynamic, 90)], result_info: { is_truncated: false } }
  );
  expect(await auditTableFiles({ includeLive: true, snapshot }, credentials)).toMatchObject({
    expected: 1,
    archived: 2,
    totalBytes: 210,
    lengthsChecked: 0,
    problems: [],
  });
  expect(JSON.parse(readFileSync(snapshot, 'utf8'))).toEqual({ [live]: 120, [dynamic]: 90 });
  expect(fetcher).toHaveBeenCalledTimes(3);
  const [[manifest, init], ...requests] = fetcher.mock.calls;
  expect(manifest).toBe(`${base}/obj/table-files.json`);
  expect(new Headers(init?.headers).has('Authorization')).toBe(false);
  for (const [url, options] of requests) {
    const target = new URL(new Request(url).url);
    expect(target.origin).toBe('https://api.cloudflare.com');
    expect(target.pathname).toBe(
      `/client/v4/accounts/${credentials.accountId}/r2/buckets/tanstack-start-faction-sheet-assets/objects`
    );
    expect(target.searchParams.get('prefix')).toBe('table-files/');
    expect(options).toMatchObject({ method: 'GET', redirect: 'error' });
    expect(new Headers(options?.headers).get('Authorization')).toBe(`Bearer ${credentials.token}`);
  }
  expect(new URL(new Request(requests[1][0]).url).searchParams.get('cursor')).toBe('next+/=');

  responses(current, { success: true, result: [object(live, 120)] });
  const result = await auditTableFiles({ includeLive: true, referenceFiles: [snapshot] }, credentials);
  expect(result.problems).toEqual([`Missing ${dynamic}`]);
});

test('a legacy starter skips the live index but still checks older inventories', async () => {
  const earlier = temporary({ [old]: 81 });
  responses(
    new Response(null, { status: 404 }),
    { LuaScript: 'local mediaVersion = "?v=1"' },
    { success: true, result: [object(old, 80)] }
  );
  const result = await auditTableFiles({ includeLive: true, referenceFiles: [earlier] }, credentials);
  expect(result.warnings).toEqual([expect.stringContaining('predates the table file index')]);
  expect(result.sources).toEqual([{ source: earlier, paths: 1 }]);
  expect(result.problems).toContain(`Expected 81 bytes at ${old}, found 80`);
});

test('a legacy starter alone cannot establish an inventory', async () => {
  const fetcher = responses(new Response(null, { status: 404 }), { LuaScript: 'local mediaVersion = "?v=1"' });
  await expect(auditTableFiles({ includeLive: true }, credentials)).rejects.toThrow('predates the table file index');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('a modern starter with a missing index stops the audit even with an earlier inventory', async () => {
  responses(new Response(null, { status: 404 }), { LuaScript: 'local root = "/published/files/"' });
  await expect(auditTableFiles({ includeLive: true, referenceFiles: [temporary([old])] }, credentials)).rejects.toThrow(
    'index is unavailable'
  );
});

test('a later release preserves known lengths across deployments, game saves and starter files', async () => {
  const manifest = temporary({ [old]: '/obj/board/old.obj' });
  const deployCache = temporary({ schemaVersion: 1, origin: base, entries: [live, old] });
  const earlier = temporary({ [old]: 81, [dynamic]: 90 });
  const save = temporary({ ObjectStates: [{ CustomImage: { ImageURL: `${base}${dynamic}` } }] });
  const names = JSON.stringify({ '/obj/board/old.obj': path.basename(old) });
  const starter = temporary({ LuaScript: `local tableFiles = JSON.decode([====[${names}]====])` });
  const bad = { ...object(live, 120), custom_metadata: { sha256: 'a'.repeat(64) } };
  const output = temporary();
  responses(current, { success: true, result: [object(old, 80), bad] });
  const result = await auditTableFiles(
    {
      referenceFiles: [earlier, manifest, deployCache],
      issuedFiles: [starter, save],
      includeLive: true,
      snapshot: output,
    },
    credentials
  );
  expect(result.sources.map((entry) => entry.paths)).toEqual([2, 1, 2, 1, 1, 1]);
  expect(result.expected).toBe(3);
  expect(result.problems).toEqual([
    `Missing or incorrect SHA-256 metadata for ${live}`,
    `Expected 81 bytes at ${old}, found 80`,
    `Missing ${dynamic}`,
  ]);
  expect(existsSync(output)).toBe(false);
});

test('the audit checks unreferenced R2 objects and never overwrites an earlier inventory', async () => {
  const file = temporary([live]);
  const malformed = { key: object(dynamic, 0).key, size: 0 };
  responses({ success: true, result: [object(live, 1), malformed] }, { success: true, result: [object(live, 1)] });
  const result = await auditTableFiles({ referenceFiles: [file] }, credentials);
  expect(result.problems).toEqual([
    `Missing or incorrect SHA-256 metadata for ${dynamic}`,
    `Empty object at ${dynamic}`,
  ]);
  await expect(auditTableFiles({ referenceFiles: [file], snapshot: file }, credentials)).rejects.toThrow('EEXIST');
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual([live]);
});

test('missing, malformed and contradictory inputs fail before the first authenticated read', async () => {
  const fetcher = responses();
  for (const options of [
    {},
    { referenceFiles: [temporary({})] },
    { referenceFiles: [temporary([live, '/bad'])] },
    { referenceFiles: [temporary({ [live]: 0 })] },
    { referenceFiles: [temporary({ [live]: 1 }), temporary({ [live]: 2 })] },
    { referenceFiles: [temporary({ schemaVersion: 1, origin: 'https://elsewhere.test', entries: [live] })] },
    { issuedFiles: [temporary({ urls: ['/not-a-table-file'] })] },
  ]) {
    await expect(auditTableFiles(options, credentials)).rejects.toThrow();
  }
  expect(fetcher).not.toHaveBeenCalled();
});

test.each([
  { name: 'rejected', pages: [new Response(null, { status: 403 })] },
  { name: 'unsuccessful', pages: [{ success: false, result: [] }] },
  { name: 'malformed', pages: [{ success: true, result: [{ key: 'other/one.jpg', size: 1 }] }] },
  { name: 'misnamed', pages: [{ success: true, result: [{ key: 'table-files/invalid.jpg', size: 1 }] }] },
  { name: 'duplicated', pages: [{ success: true, result: [object(live, 120), object(live, 120)] }] },
  { name: 'truncated', pages: [{ success: true, result: [], result_info: { is_truncated: true } }] },
  { name: 'cyclic', pages: Array(2).fill({ success: true, result: [], result_info: { cursor: 'next' } }) },
])('a $name listing cannot become the next inventory', async ({ pages }) => {
  const output = temporary();
  responses(...pages);
  await expect(
    auditTableFiles({ referenceFiles: [temporary([live])], snapshot: output }, credentials)
  ).rejects.toThrow();
  expect(existsSync(output)).toBe(false);
});

test('only Actions reads and writes inventories, using fixed names in the runner directory', () => {
  const directory = path.dirname(temporary());
  const previous = path.join(directory, 'previous.json');
  const next = path.join(directory, 'table-files.json');
  vi.stubEnv('RUNNER_TEMP', directory);
  vi.stubEnv('GITHUB_ACTIONS', 'false');
  const local = tableAuditInputs();
  expect(local.includeLive).toBe(true);
  expect(local.referenceFiles).toContain(path.resolve('scripts/fixtures/table-files-kiss-gf9.json'));
  expect(local.snapshot).toBeUndefined();
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  expect(tableAuditInputs()).toMatchObject({ referenceFiles: local.referenceFiles, snapshot: next });
  writeFileSync(previous, '{}');
  expect(tableAuditInputs().referenceFiles).toContain(previous);
  vi.stubEnv('GITHUB_ACTIONS', 'false');
  expect(tableAuditInputs()).toEqual(local);
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  vi.stubEnv('RUNNER_TEMP', '../elsewhere');
  expect(() => tableAuditInputs()).toThrow('RUNNER_TEMP');
});

test('the read-only audit uploads the inventory file produced by the runner', () => {
  const workflow = parse(readFileSync('.github/workflows/media-gc-report.yml', 'utf8'));
  const job = workflow.jobs['table-files'];
  expect(job.permissions).toEqual({ contents: 'read', actions: 'read' });
  const steps: { env?: Record<string, string>; uses?: string; with?: Record<string, string> }[] = job.steps;
  const tokens = steps.flatMap((step) => step.env?.CLOUDFLARE_API_TOKEN ?? []);
  expect(tokens).toEqual(['${{ secrets.CLOUDFLARE_READ_API_TOKEN }}']);
  const upload = steps.find((step) => step.uses?.startsWith('actions/upload-artifact@'));
  const directory = path.dirname(temporary());
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  vi.stubEnv('RUNNER_TEMP', directory);
  expect(upload?.with?.name).toBe('table-file-inventory');
  expect(upload?.with?.path.replace('${{ runner.temp }}', directory)).toBe(tableAuditInputs().snapshot);
});

test('the monthly audit checks both sample saves and stops if a file from the previous inventory disappears', async () => {
  const sample: Record<string, number> = JSON.parse(readFileSync('scripts/fixtures/table-files-kiss-gf9.json', 'utf8'));
  expect(Object.keys(sample)).toHaveLength(465);
  expect(Object.keys(sample).every(isTableFilePath)).toBe(true);
  expect(Object.values(sample).every(Number.isSafeInteger)).toBe(true);
  const directory = path.dirname(temporary());
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  vi.stubEnv('RUNNER_TEMP', directory);
  writeFileSync(path.join(directory, 'previous.json'), JSON.stringify({ [old]: 81 }));
  const archived = Object.entries(sample).map(([file, bytes]) => object(file, bytes));
  responses(current, { success: true, result: [...archived, object(live, 120)] });
  const result = await auditTableFiles(tableAuditInputs(), credentials);
  expect(result.lengthsChecked).toBe(465);
  expect(result.problems).toContain(`Missing ${old}`);
  expect(existsSync(path.join(directory, 'table-files.json'))).toBe(false);
});
