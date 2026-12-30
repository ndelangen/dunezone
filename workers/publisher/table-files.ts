import { parseTableFilePath, tableFilePath } from '../../src/shared/tableFiles';
import type { TableFileExtension } from '../../src/shared/tableFiles';
import { cachedResponse, remembered } from './media-response';
import type { MediaServing } from './media-response';
import { sha256Hex } from './media-upload';
import { readTarget, refusal, TTS_HEADERS } from './tts-media';

export type TableFileStore = Pick<R2Bucket, 'head' | 'put'>;
type TableFileBucket = Pick<R2Bucket, 'get' | 'head'>;
type TableFileServing = MediaServing & { fallback?: () => Promise<Uint8Array | null> };
type TableFile = { key: string; hash: string; contentType: string };
type TableFileData = { size: number; body?: BodyInit };
type ModelEncoding = 'gzip' | 'identity';

const IMMUTABLE = 'public, max-age=31536000, immutable';

const CONTENT_TYPES: Record<TableFileExtension, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  obj: 'model/obj',
  pdf: 'application/pdf',
};

function matchTableFile(path: string): TableFile | null {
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

async function storeIfMissing(bucket: TableFileStore, file: TableFile, bytes: Uint8Array) {
  const existing = await bucket.head(file.key);
  if (existing) {
    return existing;
  }
  /* Another export may have created the file since our HEAD. In that case R2 returns null. */
  const written = await bucket.put(file.key, bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    sha256: file.hash,
    customMetadata: { sha256: file.hash },
    httpMetadata: { contentType: file.contentType },
  });
  return written ?? bucket.head(file.key);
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
  const stored = await storeIfMissing(bucket, file, bytes);
  if (stored?.customMetadata?.sha256 !== hash || stored.size !== bytes.byteLength) {
    throw new Error(`Could not verify the stored table file at ${path}`);
  }
  return path;
}

/* Cloudflare can replace Accept-Encoding on the request it forwards to the Worker. */
function modelEncoding(request: Request): ModelEncoding | null {
  const original = request.cf?.clientAcceptEncoding;
  const accept = typeof original === 'string' ? original : (request.headers.get('Accept-Encoding') ?? '');
  const weights = new Map<string, number>();
  for (const part of accept.toLowerCase().split(',')) {
    const match = /^(gzip|identity|\*)\s*(?:;\s*q\s*=\s*([01](?:\.\d{0,3})?))?$/.exec(part.trim());
    const weight = Number(match?.[2] ?? 1);
    if (match && weight <= 1) {
      weights.set(match[1], weight);
    }
  }
  const wildcard = weights.get('*');
  const gzip = weights.get('gzip') ?? wildcard ?? 0;
  const identity = weights.get('identity') ?? wildcard ?? 1;
  if (gzip > 0 && gzip >= identity) {
    return 'gzip';
  }
  return identity === 0 ? null : 'identity';
}

function tableFileHeaders(file: TableFile, encoding?: ModelEncoding) {
  const gzip = encoding === 'gzip';
  return {
    ...TTS_HEADERS,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': gzip ? IMMUTABLE + ', no-transform' : IMMUTABLE,
    'Content-Type': file.contentType,
    ...(encoding && { Vary: 'Accept-Encoding' }),
    ...(gzip && { 'Content-Encoding': 'gzip' }),
    ETag: gzip ? `W/"${file.hash}-gzip"` : `"${file.hash}"`,
  };
}

function matchesEtag(request: Request, etag: string) {
  const expected = etag.replace(/^W\//, '');
  const tags = (request.headers.get('If-None-Match') ?? '').split(',').map((tag) => tag.trim());
  return tags.some((tag) => tag === '*' || tag.replace(/^W\//, '') === expected);
}

/* A fresh deployment can serve a bundled file while the publisher fills R2. */
async function bundledFile(file: TableFile, serving: TableFileServing): Promise<TableFileData | Response> {
  const bytes = await serving.fallback?.();
  if (!bytes) {
    return refusal(404);
  }
  if ((await sha256Hex(bytes)) !== file.hash) {
    return refusal(503);
  }
  return { size: bytes.byteLength, body: bytes };
}

async function serveFile(
  request: Request,
  file: TableFile,
  bucket: TableFileBucket,
  serving: TableFileServing,
  encoding?: ModelEncoding
) {
  const hit = await cachedResponse(request, serving, encoding);
  if (hit) {
    return hit;
  }
  const head = request.method === 'HEAD';
  const stored: TableFileData | null = head ? await bucket.head(file.key) : await bucket.get(file.key);
  const object = stored ?? (await bundledFile(file, serving));
  if (object instanceof Response) {
    return object;
  }
  const body = head ? null : object.body;
  if (encoding === 'gzip') {
    /*
     * Cache opaque bytes so the Cache API never decodes or recompresses a model.
     * The original size is invalid for the gzip stream, whose length is unknown until it ends.
     */
    const stream = new Response(body).body?.pipeThrough(new CompressionStream('gzip'));
    const compressed = new Response(stream, {
      headers: { 'Cache-Control': IMMUTABLE, 'Content-Type': 'application/gzip' },
    });
    return remembered(request, compressed, serving, encoding);
  }
  const response = new Response(body, {
    headers: { ...tableFileHeaders(file, encoding), 'Content-Length': String(object.size) },
  });
  return remembered(request, response, serving, encoding);
}

export async function handleTableFile(
  request: Request,
  bucket: TableFileBucket,
  serving: TableFileServing = {}
): Promise<Response> {
  const file = readTarget(request, matchTableFile(new URL(request.url).pathname));
  if (file instanceof Response) {
    return file;
  }
  const encoding = file.contentType === 'model/obj' ? modelEncoding(request) : undefined;
  if (encoding === null) {
    return refusal(406, { Vary: 'Accept-Encoding' });
  }
  const headers = tableFileHeaders(file, encoding);
  /* Even an exact ETag match must refer to a file that exists. */
  const validate = matchesEtag(request, headers.ETag);
  const read = validate ? new Request(request.url, { method: 'HEAD' }) : request;
  const response = await serveFile(read, file, bucket, serving, encoding);
  if (!response.ok) {
    return response;
  }
  if (validate || encoding === 'gzip') {
    return new Response(response.body, { status: validate ? 304 : 200, headers, encodeBody: 'manual' });
  }
  return response;
}
