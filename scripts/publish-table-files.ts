import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  isTableFilePath,
  parseTableFilePath,
  TABLE_FILE_PREFIX,
  TABLE_FILE_UPLOAD_BATCH_SIZE,
  TABLE_FILE_UPLOAD_PATH,
} from '../src/shared/tableFiles';
import { fetchMedia } from './lib/media-fetch';
import { readVerified, writeVerified } from './lib/media-verified';

const delaysMs = [1000, 2000, 4000, 8000, 16_000, 32_000];
const manifestPath = '/obj/table-files.json';

function predatesFileIndex(bytes: Uint8Array) {
  const { LuaScript } = JSON.parse(new TextDecoder().decode(bytes));
  if (typeof LuaScript !== 'string') {
    return false;
  }
  return LuaScript.includes('local mediaVersion') && !LuaScript.includes(TABLE_FILE_PREFIX);
}

/** A failed deploy may already have handed out a starter. Preserve its files before replacing the Worker. */
export async function liveTableFiles(origin: string): Promise<string[] | null> {
  const read = (file: string) =>
    fetchMedia(
      origin + file,
      { redirect: 'error', headers: { 'Cache-Control': 'no-cache' } },
      { subject: file, delaysMs }
    );
  const manifest = await read(manifestPath);
  if (manifest.status === 200) {
    return Object.keys(JSON.parse(new TextDecoder().decode(manifest.bytes)));
  }
  if (manifest.status === 404) {
    /* Only the legacy starter predates this index. A broken or missing index on a newer release stops the deploy. */
    const starter = await read('/downloads/dune-zone.json');
    if (starter.status === 200 && predatesFileIndex(starter.bytes)) {
      return null;
    }
  }
  throw new Error(`The live table file index is unavailable. HTTP ${manifest.status}`);
}

async function publishBatch(origin: string, token: string, batch: string[]) {
  const body = JSON.stringify(batch);
  /* A previous Worker may still answer during rollout. It lacks the new route or files. */
  const result = await fetchMedia(
    `${origin}${TABLE_FILE_UPLOAD_PATH}`,
    {
      method: 'PUT',
      redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(180_000),
    },
    { subject: `Table batch starting at ${batch[0]}`, delaysMs, retryStatuses: [404, 409] }
  );
  const text = new TextDecoder().decode(result.bytes);
  if (result.status !== 200 || text !== body) {
    throw new Error(
      `The Worker did not confirm the requested table files. HTTP ${result.status} ${text.slice(0, 200)}`
    );
  }
}

async function verifySample(origin: string, file: string) {
  const { status, bytes } = await fetchMedia(
    `${origin}${file}`,
    { redirect: 'error' },
    { subject: file, delaysMs, retryStatuses: [404] }
  );
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (status !== 200 || parseTableFilePath(file)?.hash !== sha256) {
    throw new Error(`Table file ${file} returned HTTP ${status} with SHA-256 ${sha256}`);
  }
}

/** Copy each new hash once and download one file of each type, even on a deploy with no changes. */
export async function publishTableFiles(files: string[], origin: string, token: string, cache: string) {
  if (!token) {
    throw new Error('Publishing table files requires MEDIA_PUBLISH_TOKEN');
  }
  if (!files.length || !files.every(isTableFilePath)) {
    throw new Error('Publishing table files requires a populated manifest of file hashes');
  }
  const verified = readVerified(cache, origin);
  const pending = files.filter((file) => !verified.has(file));
  const published = pending.length;
  async function worker() {
    while (pending.length) {
      await publishBatch(origin, token, pending.splice(0, TABLE_FILE_UPLOAD_BATCH_SIZE));
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  const sample = new Map(files.map((file) => [path.extname(file), file]));
  await Promise.all([...sample.values()].map((file) => verifySample(origin, file)));
  writeVerified(cache, origin, [...verified, ...files]);
  return { files: files.length, published, sampled: sample.size };
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  const index = path.join(root, 'workers/publisher/dist', manifestPath);
  const origin = process.env.MEDIA_ORIGIN ?? 'https://dune.zone';
  const files = process.argv.includes('--live')
    ? await liveTableFiles(origin)
    : Object.keys(JSON.parse(readFileSync(index, 'utf8')));
  if (!files) {
    console.log('The live starter predates hashed table files.');
    process.exit(0);
  }
  const result = await publishTableFiles(
    files,
    origin,
    process.env.MEDIA_PUBLISH_TOKEN ?? '',
    path.join(root, '.cache/media-verified/table-files.json')
  );
  console.log(JSON.stringify(result));
}
