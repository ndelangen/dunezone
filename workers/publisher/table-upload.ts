import {
  bundledTableFileExtension,
  tableFilePath,
  isTableFilePath,
  TABLE_FILE_UPLOAD_BATCH_SIZE,
  TABLE_FILE_UPLOAD_PATH,
} from '../../src/shared/tableFiles';
import { readBoundedJson } from './http';
import { handleMediaVariantRequest } from './media';
import type { MediaVariantEnv } from './media';
import { jsonError, METHOD_NOT_ALLOWED } from './media-response';
import { authorizeBearer, readBounded, sha256Hex } from './media-upload';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';

type TableSources = MediaVariantEnv & { ASSETS: Pick<Fetcher, 'fetch'> };
type UploadEnv = TableSources & { ASSET_BUCKET: TableFileStore };
type Manifest = Record<string, string>;

/* Each release has its own ASSETS binding. Only cache parsed data, never another request's pending I/O. */
const manifests = new WeakMap<TableSources['ASSETS'], Manifest>();

async function releaseFiles(url: string, assets: TableSources['ASSETS']): Promise<Manifest> {
  const cached = manifests.get(assets);
  if (cached) {
    return cached;
  }
  const response = await assets.fetch(new Request(new URL('/obj/table-files.json', url)));
  if (response.status !== 200) {
    await response.body?.cancel();
    return {};
  }
  const manifest = (await readBoundedJson(response)) as Manifest;
  manifests.set(assets, manifest);
  return manifest;
}

/* The release chooses the source. Neither the deploy nor an unauthenticated GET can supply bytes or a source URL. */
async function readFile(url: string, env: TableSources, files: Manifest, path: string) {
  const source = files[path] ?? '';
  const extension = bundledTableFileExtension(source);
  if (!extension) {
    return null;
  }
  const request = new Request(new URL(source, url));
  const response = (await handleMediaVariantRequest(request, env)) ?? (await env.ASSETS.fetch(request));
  if (response.status !== 200) {
    await response.body?.cancel();
    return null;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return path === tableFilePath(await sha256Hex(bytes), extension) ? { bytes, extension } : null;
}

/** Serve a current-release file while the deploy copies it to R2, or in a local Worker with empty buckets. */
export async function readBundledTableFile(request: Request, env: TableSources): Promise<Uint8Array | null> {
  const files = await releaseFiles(request.url, env.ASSETS);
  const file = await readFile(request.url, env, files, new URL(request.url).pathname);
  return file ? file.bytes : null;
}

function isUploadPath(path: unknown): path is string {
  return typeof path === 'string' && isTableFilePath(path);
}

function validBatch(paths: unknown): paths is string[] {
  if (!Array.isArray(paths)) {
    return false;
  }
  if (paths.length === 0 || paths.length > TABLE_FILE_UPLOAD_BATCH_SIZE) {
    return false;
  }
  return paths.every(isUploadPath);
}

async function parseBatch(request: Request): Promise<string[] | null> {
  const body = await readBounded(request, 8 * 1024);
  if (!body) {
    return null;
  }
  try {
    const paths: unknown = JSON.parse(new TextDecoder().decode(body));
    return validBatch(paths) ? paths : null;
  } catch {
    return null;
  }
}

async function copyFile(url: string, env: UploadEnv, files: Manifest, path: string) {
  const file = await readFile(url, env, files, path);
  if (!file) {
    return null;
  }
  return storeTableFile(env.ASSET_BUCKET, file.bytes, file.extension);
}

/* Bound concurrent reads and R2 writes even when a batch contains the largest meshes. */
async function copyBatch(url: string, env: UploadEnv, paths: string[]): Promise<Response> {
  const files = await releaseFiles(url, env.ASSETS);
  const concurrency = 4;
  for (let i = 0; i < paths.length; i += concurrency) {
    const group = paths.slice(i, i + concurrency);
    const stored = await Promise.all(group.map((path) => copyFile(url, env, files, path)));
    const missing = stored.indexOf(null);
    if (missing !== -1) {
      return jsonError({ status: 409, message: `This release cannot supply ${group[missing]}` });
    }
  }
  return Response.json(paths, { headers: { 'Cache-Control': 'no-store' } });
}

/** Copy one batch of the active release's generated files into permanent storage. Retries reuse previous writes. */
export async function handleTableUpload(request: Request, env: UploadEnv): Promise<Response | null> {
  if (new URL(request.url).pathname !== TABLE_FILE_UPLOAD_PATH) {
    return null;
  }
  if (request.method !== 'PUT') {
    return jsonError(METHOD_NOT_ALLOWED);
  }
  const refusal = await authorizeBearer(request, env.MEDIA_PUBLISH_TOKEN, 'Publishing');
  if (refusal) {
    return jsonError(refusal);
  }
  const paths = await parseBatch(request);
  if (!paths) {
    return jsonError({ status: 400, message: `Expected one to ${TABLE_FILE_UPLOAD_BATCH_SIZE} table file paths` });
  }
  return copyBatch(request.url, env, paths);
}
