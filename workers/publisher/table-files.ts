import { parseTableFilePath, tableFilePath } from '../../src/shared/tableFiles';
import type { TableFileExtension } from '../../src/shared/tableFiles';
import { cachedResponse, remembered } from './media-response';
import type { MediaServing } from './media-response';
import { sha256Hex } from './media-upload';
import { readTarget, refusal, TTS_HEADERS } from './tts-media';

export type TableFileStore = Pick<R2Bucket, 'head' | 'put'>;

const CONTENT_TYPES: Record<TableFileExtension, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  obj: 'model/obj',
  pdf: 'application/pdf',
};

function matchTableFile(path: string) {
  const file = parseTableFilePath(path);
  if (!file) {
    return null;
  }
  return {
    key: `table-files/${file.hash}.${file.extension}`,
    hash: file.hash,
    contentType: CONTENT_TYPES[file.extension],
  };
}

/** Hash the exact bytes that Play and Tabletop Simulator will download. */
export async function storeTableFile(
  bucket: TableFileStore,
  bytes: Uint8Array,
  extension: TableFileExtension
): Promise<string> {
  const hash = await sha256Hex(bytes);
  const path = tableFilePath(hash, extension);
  const file = matchTableFile(path);
  if (!file) {
    throw new Error('Unsupported table file extension');
  }
  /* Skip repeat uploads, and guard against another export writing the file after our HEAD. */
  let stored = await bucket.head(file.key);
  if (!stored) {
    const written = await bucket.put(file.key, bytes, {
      onlyIf: { etagDoesNotMatch: '*' },
      sha256: hash,
      customMetadata: { sha256: hash },
      httpMetadata: { contentType: file.contentType },
    });
    stored = written ?? (await bucket.head(file.key));
  }
  if (stored?.customMetadata?.sha256 !== hash || stored.size !== bytes.byteLength) {
    throw new Error(`Could not verify the stored table file at ${path}`);
  }
  return path;
}

export async function handleTableFile(
  request: Request,
  bucket: Pick<R2Bucket, 'get' | 'head'>,
  cache?: MediaServing['cache'],
  ctx?: MediaServing['ctx'],
  fallback?: () => Promise<Uint8Array | null>
): Promise<Response> {
  const file = readTarget(request, matchTableFile(new URL(request.url).pathname));
  if (file instanceof Response) {
    return file;
  }
  const etag = `"${file.hash}"`;
  const matches = request.headers
    .get('If-None-Match')
    ?.split(',')
    .some((value) => value.trim() === '*' || value.trim().replace(/^W\//, '') === etag);
  const headers = {
    ...TTS_HEADERS,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': file.contentType,
    ETag: etag,
  };
  /* Even an exact ETag match must refer to a file that exists. */
  const read = matches ? new Request(request.url, { method: 'HEAD' }) : request;
  const hit = await cachedResponse(read, { cache, ctx });
  if (hit) {
    return matches ? new Response(null, { status: 304, headers }) : hit;
  }
  const head = read.method === 'HEAD';
  let object: { size: number; body?: BodyInit } | null = head
    ? await bucket.head(file.key)
    : await bucket.get(file.key);
  if (!object) {
    /* A fresh deployment can serve a bundled file while the publisher fills R2. */
    const bytes = await fallback?.();
    if (!bytes) {
      return refusal(404);
    }
    if ((await sha256Hex(bytes)) !== file.hash) {
      return refusal(503);
    }
    object = { size: bytes.byteLength, body: bytes };
  }
  if (matches) {
    return new Response(null, { status: 304, headers });
  }
  const response = new Response(head ? null : object.body, {
    headers: { ...headers, 'Content-Length': String(object.size) },
  });
  return remembered(request, response, { cache, ctx });
}
