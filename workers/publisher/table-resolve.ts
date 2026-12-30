import { z } from 'zod';

import { TABLE_FILE_BATCH_SIZE } from '../../src/shared/tableFiles';
import { readBoundedJson } from './http';
import { TTS_HEADERS } from './tts-media';

export type ResolveTableArt = (
  paths: readonly string[],
  signal?: AbortSignal,
  onFile?: (path: string, file: string) => void
) => Promise<Record<string, string>>;

const batch = z
  .object({
    paths: z
      .array(
        z
          .string()
          .max(512)
          .regex(/^\/(?:published|user-images)\//)
      )
      .min(1)
      .max(TABLE_FILE_BATCH_SIZE),
  })
  .strict();

/* Open one sheet on demand. A draft can list dozens of PDFs that nobody opens. */
function requestedSheet(request: Request) {
  const path = new URL(request.url).searchParams.get('path') ?? '';
  return /^\/published\/factions\/[a-z0-9]{32}\/sheet\.pdf$/.test(path) ? [path] : null;
}

async function requestedBatch(request: Request) {
  if (request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return null;
  }
  const input = await readBoundedJson(new Response(request.body, { headers: request.headers }), 24_000).catch(
    () => null
  );
  const parsed = batch.safeParse(input);
  return parsed.success ? [...new Set(parsed.data.paths)] : null;
}

export async function handleTableResolve(request: Request, resolve: ResolveTableArt) {
  const headers = { ...TTS_HEADERS, 'Cache-Control': 'no-store' };
  if (request.method !== 'POST' && request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, POST' } });
  }
  const paths = request.method === 'GET' ? requestedSheet(request) : await requestedBatch(request);
  if (!paths) {
    return new Response(null, { status: 400, headers });
  }
  return Response.json({ files: await resolve(paths) }, { headers });
}
