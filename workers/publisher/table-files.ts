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

function tableFileHeaders(file: TableFile) {
  return {
    ...TTS_HEADERS,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': file.contentType,
    ETag: `"${file.hash}"`,
  };
}

function matchesEtag(request: Request, etag: string) {
  const tags = (request.headers.get('If-None-Match') ?? '').split(',').map((tag) => tag.trim());
  return tags.some((tag) => tag === '*' || tag.replace(/^W\//, '') === etag);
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

async function serveFile(request: Request, file: TableFile, bucket: TableFileBucket, serving: TableFileServing) {
  const hit = await cachedResponse(request, serving);
  if (hit) {
    return hit;
  }
  const head = request.method === 'HEAD';
  const stored: TableFileData | null = head ? await bucket.head(file.key) : await bucket.get(file.key);
  const object = stored ?? (await bundledFile(file, serving));
  if (object instanceof Response) {
    return object;
  }
  const response = new Response(head ? null : object.body, {
    headers: { ...tableFileHeaders(file), 'Content-Length': String(object.size) },
  });
  return remembered(request, response, serving);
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
  const headers = tableFileHeaders(file);
  /* Even an exact ETag match must refer to a file that exists. */
  if (matchesEtag(request, headers.ETag)) {
    const head = await serveFile(new Request(request.url, { method: 'HEAD' }), file, bucket, serving);
    return head.ok ? new Response(null, { status: 304, headers }) : head;
  }
  return serveFile(request, file, bucket, serving);
}
