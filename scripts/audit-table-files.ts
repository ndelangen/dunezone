/**
 * Compare issued Play and TTS paths with R2 directly, so the edge and the current bundle cannot mask a missing file.
 * Bun run scripts/audit-table-files.ts --live --snapshot inventory.json [earlier.json ...] [--issued save.json]
 * Supply CLOUDFLARE_ACCOUNT_ID and a read-only CLOUDFLARE_API_TOKEN.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import {
  bundledTableFileExtension,
  isTableFilePath,
  parseTableFilePath,
  TABLE_FILE_PREFIX,
} from '../src/shared/tableFiles';
import { fetchMedia } from './lib/media-fetch';
import { liveTableFiles } from './publish-table-files';

const origin = 'https://dune.zone';
const bucket = 'tanstack-start-faction-sheet-assets';
const prefix = 'table-files/';
const tablePath = z.string().refine(isTableFilePath, 'Invalid table file path');
const manifest = z.record(tablePath, z.string().refine(bundledTableFileExtension));
const inventory = z.record(tablePath, z.int().positive());
const cache = z.object({ schemaVersion: z.literal(1), origin: z.literal(origin), entries: z.array(tablePath) });
const page = z.object({
  success: z.literal(true),
  result: z.array(
    z.object({
      key: z.string().startsWith(prefix),
      size: z.int().nonnegative(),
      custom_metadata: z.object({ sha256: z.string().optional() }).nullish(),
    })
  ),
  result_info: z.object({ cursor: z.string().nullish(), is_truncated: z.boolean().optional() }).default({}),
});

type Credentials = { accountId: string; token: string };
type Known = Map<string, number | undefined>;
type Stored = { bytes: number; matchesHash: boolean };

async function readPage(credentials: Credentials, cursor: string) {
  const url = new URL(
    `https://api.cloudflare.com/client/v4/accounts/${credentials.accountId}/r2/buckets/${bucket}/objects`
  );
  url.searchParams.set('prefix', prefix);
  url.searchParams.set('per_page', '1000');
  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }
  const response = await fetchMedia(
    url.href,
    {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(60_000),
      headers: { Authorization: `Bearer ${credentials.token}` },
    },
    { subject: 'List archived table files', delaysMs: [1000, 4000, 15_000] }
  );
  if (response.status !== 200) {
    throw new Error(`R2 listing failed with HTTP ${response.status}`);
  }
  return page.parse(JSON.parse(new TextDecoder().decode(response.bytes)));
}

function nextCursor(info: z.infer<typeof page>['result_info'], seen: Set<string>) {
  const cursor = info.cursor ?? '';
  if (info.is_truncated && !cursor) {
    throw new Error('R2 truncated the listing without a cursor');
  }
  if (seen.has(cursor)) {
    throw new Error('R2 repeated a listing cursor');
  }
  seen.add(cursor);
  return cursor;
}

function archivedFile(key: string) {
  const path = `${TABLE_FILE_PREFIX}${key.slice(prefix.length)}`;
  const file = parseTableFilePath(path);
  if (!file) {
    throw new Error(`R2 listed an invalid table file key ${key}`);
  }
  return { path, hash: file.hash };
}

function addObject(stored: Map<string, Stored>, object: z.infer<typeof page>['result'][number]) {
  const { path, hash } = archivedFile(object.key);
  if (stored.has(path)) {
    throw new Error(`R2 listed ${path} twice`);
  }
  stored.set(path, { bytes: object.size, matchesHash: object.custom_metadata?.sha256 === hash });
}

async function listArchive(credentials: Credentials) {
  const stored = new Map<string, Stored>();
  const seen = new Set<string>();
  let cursor = '';
  do {
    const { result, result_info } = await readPage(credentials, cursor);
    for (const object of result) {
      addObject(stored, object);
    }
    cursor = nextCursor(result_info, seen);
  } while (cursor);
  return stored;
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function pathsOnly(paths: unknown): Known {
  const validated = z.array(tablePath).parse(paths);
  return new Map(validated.map((path) => [path, undefined]));
}

/** A Worker manifest maps paths to sources. A successful inventory maps paths to byte counts. */
function readReference(file: string): Known {
  const data = readJson(file);
  if (Array.isArray(data)) {
    return pathsOnly(data);
  }
  const record = z.record(z.string(), z.unknown()).parse(data);
  if ('schemaVersion' in record) {
    return pathsOnly(cache.parse(record).entries);
  }
  if (typeof Object.values(record)[0] === 'string') {
    return pathsOnly(Object.keys(manifest.parse(record)));
  }
  return new Map(Object.entries(inventory.parse(record)));
}

/* The starter embeds file names in a JSON literal. Read it without executing saved Lua. */
function starterPaths(data: unknown) {
  const script = z.object({ LuaScript: z.string() }).safeParse(data);
  const names = script.data?.LuaScript.match(/local tableFiles = JSON\.decode\(\[====\[(.+?)\]====\]\)/)?.[1];
  if (!names) {
    return [];
  }
  const files = z.record(z.string(), z.string()).parse(JSON.parse(names));
  return Object.values(files).map((name) => `${TABLE_FILE_PREFIX}${name}`);
}

function issuedPaths(file: string): Known {
  const data = readJson(file);
  const paths = JSON.stringify(data).match(/\/published\/files\/[0-9a-f]{64}\.[a-z]+/g) ?? [];
  return pathsOnly([...paths, ...starterPaths(data)]);
}

function include(known: Known, files: Known, source: string) {
  if (!files.size) {
    throw new Error(`No table files in ${source}`);
  }
  for (const [path, bytes] of files) {
    const previous = known.get(path) ?? bytes;
    if (bytes && previous !== bytes) {
      throw new Error(`Conflicting byte lengths for ${path} in ${source}`);
    }
    known.set(path, previous);
  }
  return { source, paths: files.size };
}

function checkMetadata(stored: Map<string, Stored>) {
  const problems: string[] = [];
  let totalBytes = 0;
  for (const [path, object] of stored) {
    totalBytes += object.bytes;
    if (!object.matchesHash) {
      problems.push(`Missing or incorrect SHA-256 metadata for ${path}`);
    }
    if (!object.bytes) {
      problems.push(`Empty object at ${path}`);
    }
  }
  return { problems, totalBytes };
}

function checkArchive(known: Known, stored: Map<string, Stored>) {
  const { problems, totalBytes } = checkMetadata(stored);
  let lengthsChecked = 0;
  for (const [path, bytes] of known) {
    const actual = stored.get(path);
    if (!actual) {
      problems.push(`Missing ${path}`);
      continue;
    }
    if (!bytes) {
      continue;
    }
    lengthsChecked++;
    if (bytes !== actual.bytes) {
      problems.push(`Expected ${bytes} bytes at ${path}, found ${actual.bytes}`);
    }
  }
  return { expected: known.size, archived: stored.size, totalBytes, lengthsChecked, problems };
}

async function references(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      live: { type: 'boolean' },
      issued: { type: 'string', multiple: true, default: [] },
      snapshot: { type: 'string' },
    },
  });
  const known: Known = new Map();
  const sources = positionals.map((file) => include(known, readReference(file), file));
  for (const file of values.issued) {
    sources.push(include(known, issuedPaths(file), file));
  }
  if (values.live) {
    sources.push(include(known, pathsOnly(await liveTableFiles(origin)), 'Live release'));
  }
  if (!known.size) {
    throw new Error('Pass --live or a table file manifest, snapshot or saved game');
  }
  return { known, sources, snapshot: values.snapshot };
}

/* Include dynamic artwork absent from the static release index. Never replace an earlier baseline. */
function writeInventory(snapshot: string, stored: Map<string, Stored>) {
  const files = Object.fromEntries([...stored].map(([path, object]) => [path, object.bytes]));
  writeFileSync(snapshot, `${JSON.stringify(files, null, 2)}\n`, { flag: 'wx' });
}

export async function auditTableFiles(args: string[], credentials: Credentials) {
  const { known, sources, snapshot } = await references(args);
  const stored = await listArchive(credentials);
  const report = checkArchive(known, stored);
  if (snapshot && !report.problems.length) {
    writeInventory(snapshot, stored);
  }
  return { bucket, sources, ...report };
}

if (import.meta.main) {
  const credentials = {
    accountId: z
      .string()
      .regex(/^[a-f0-9]{32}$/)
      .parse(process.env.CLOUDFLARE_ACCOUNT_ID),
    token: z.string().min(1).parse(process.env.CLOUDFLARE_API_TOKEN),
  };
  const report = await auditTableFiles(process.argv.slice(2), credentials);
  console.log(JSON.stringify(report, null, 2));
  if (report.problems.length) {
    process.exitCode = 1;
  }
}
