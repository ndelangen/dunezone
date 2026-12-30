import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { USER_IMAGE_INGEST_PATH } from '../../src/shared/user-images/contract';
import { encodePieceJpeg } from './piece-jpeg';
import { fakeR2Object, jpegBytes, pngBytes, requestUrl } from './test-helpers';
import { handleUserImageIngest, handleUserImageRequest } from './user-images';
import type { UserImageBucket, UserImageCache } from './user-images';

vi.mock(import('./piece-jpeg'), () => ({
  encodePieceJpeg: vi.fn<typeof encodePieceJpeg>(async (_png, size) =>
    jpegBytes({ ...size, progressive: true }).slice()
  ),
}));

const NOW = new Date('2026-08-25T12:00:00.000Z');
const SOURCE_URL = 'https://images.example/cover.png';
const CONVEX_BASE = 'https://ledger.test';
const TOKEN = 'c'.repeat(64);

type StoredEntry = { bytes: Uint8Array; options: R2PutOptions };

function memoryBucket(): UserImageBucket & { objects: Map<string, StoredEntry> } {
  const objects = new Map<string, StoredEntry>();
  return {
    objects,
    async get(key) {
      const entry = objects.get(key);
      if (!entry) {
        return null;
      }
      const body = new Response(entry.bytes).body;
      if (!body) {
        throw new Error('missing test stream');
      }
      const base = fakeR2Object({ key, etag: `etag-${key.slice(0, 8)}`, size: entry.bytes.byteLength, uploaded: NOW });
      /* The spread drops class-modeled methods from the type, so the method rides along explicitly. */
      return {
        ...base,
        writeHttpMetadata: (headers: Headers) => base.writeHttpMetadata(headers),
        body,
        bodyUsed: false,
        arrayBuffer: async () => entry.bytes.buffer as ArrayBuffer,
        bytes: async () => entry.bytes,
        text: async () => '',
        json: async <T>(): Promise<T> => {
          throw new Error('json is never read from a stored image');
        },
        blob: async () => new Blob([entry.bytes]),
      };
    },
    async put(key, value, options) {
      objects.set(key, { bytes: value, options });
      return fakeR2Object({ key, etag: `etag-${key.slice(0, 8)}`, size: value.byteLength, uploaded: NOW });
    },
  };
}

function emptyCache(): UserImageCache & { stored: Map<string, Response> } {
  const stored = new Map<string, Response>();
  return {
    stored,
    async match(request) {
      return stored.get(request.url)?.clone();
    },
    async put(request, response) {
      stored.set(request.url, response);
    },
  };
}

function pendingContext(): Pick<ExecutionContext, 'waitUntil'> & { pending: Promise<unknown>[] } {
  const pending: Promise<unknown>[] = [];
  return {
    pending,
    waitUntil(promise) {
      pending.push(promise);
    },
  };
}

type ImagesStubSeen = { transforms: unknown[]; outputs: unknown[] };

/** The chained fragment of the Images binding the handler touches, recording each request and dealing encodes from a queue, one per rendition. */
function imagesStub(encodedQueue: Uint8Array[], seen: ImagesStubSeen = { transforms: [], outputs: [] }): ImagesBinding {
  const transformer = {
    transform(options: unknown) {
      seen.transforms.push(options);
      return transformer;
    },
    async output(options: unknown) {
      seen.outputs.push(options);
      const encoded = encodedQueue.shift();
      if (!encoded) {
        throw new Error('imagesStub queue is empty');
      }
      return {
        image: () => new Response(encoded).body,
        contentType: () => 'image/jpeg',
      };
    },
  };
  return { input: () => transformer } as unknown as ImagesBinding;
}

/** An ingest request. The minted token rides in the body and is the only credential the endpoint accepts. */
function ingestRequest(options: { body?: unknown; token?: string; origin?: string } = {}): Request {
  return new Request(`${options.origin ?? 'https://dune.zone'}${USER_IMAGE_INGEST_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options.body ?? { source_url: SOURCE_URL, token: options.token ?? TOKEN }),
  });
}

function sourceResponse(bytes: Uint8Array, headers: Record<string, string> = {}): Response {
  return new Response(bytes, { headers: { 'Content-Type': 'image/png', ...headers } });
}

type LedgerCall = { url: string; body: { path: string; args: Record<string, unknown>; format: string } };

/** Answers the two ledger calls and the source image from one fetch stub, recording the ledger bodies for assertion. */
function ledgerFetch(
  options: {
    valid?: boolean;
    kind?: string;
    consume?: unknown;
    sourceBytes?: Uint8Array;
    /** For the refusal tests, whose subject is what the source answers rather than what the ledger says. */
    source?: () => Response;
  } = {}
) {
  const ledgerCalls: LedgerCall[] = [];
  const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = requestUrl(input);
    if (new URL(url).origin === CONVEX_BASE) {
      ledgerCalls.push({ url, body: JSON.parse(init?.body as string) as LedgerCall['body'] });
      if (url.endsWith('/api/query')) {
        return Response.json({
          status: 'success',
          value: { valid: options.valid ?? true, ...(options.kind ? { kind: options.kind } : {}) },
        });
      }
      return Response.json({ status: 'success', value: options.consume ?? { ok: true } });
    }
    return options.source ? options.source() : sourceResponse(options.sourceBytes ?? pngBytes(800, 600));
  });
  return { mock, ledgerCalls };
}

/** Reads the `error` field a refusal carries, failing plainly when the response or the field is missing. */
async function refusalMessage(response: Response | null): Promise<string> {
  if (!response) {
    throw new Error('expected a response');
  }
  const payload: unknown = await response.json();
  if (typeof payload !== 'object' || payload === null || !('error' in payload)) {
    throw new Error('expected a refusal body');
  }
  return String(payload.error);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('user image ingest', () => {
  test.each([
    'https://127.0.0.1/image.png',
    'https://2130706433/image.png',
    'https://10.0.0.1/image.png',
    'https://169.254.169.254/image.png',
    'https://[::1]/image.png',
    'https://[::ffff:127.0.0.1]/image.png',
    'https://localhost./image.png',
    'https://host.docker.internal/image.png',
    'https://images.example:8443/image.png',
    'https://images.example:22/image.png',
  ])('refuses a non-public image destination before fetching %s', async (sourceUrl) => {
    const { mock } = ledgerFetch();
    vi.stubGlobal('fetch', mock);
    const response = await handleUserImageIngest(ingestRequest({ body: { source_url: sourceUrl, token: TOKEN } }), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([]),
    });
    expect(response?.status).toBe(400);
    expect(mock).not.toHaveBeenCalled();
  });

  test.each([
    'https://127.0.0.1/image.png',
    'https://user:password@images.example/image.png',
    'https://localhost/image.png',
  ])('refuses an unsafe redirect destination without contacting it: %s', async (destination) => {
    const { mock } = ledgerFetch({
      source: () => new Response(null, { status: 302, headers: { Location: destination } }),
    });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([]),
    });
    expect(response?.status).toBe(422);
    expect(mock).toHaveBeenCalledTimes(2);
    expect(bucket.objects.size).toBe(0);
  });

  test('follows a public HTTPS redirect and stores the image', async () => {
    const destination = 'https://cdn.example/cover.png';
    const { mock, ledgerCalls } = ledgerFetch();
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      if (requestUrl(input) === SOURCE_URL) {
        return new Response(null, { status: 302, headers: { Location: destination } });
      }
      return await mock(input, init);
    });
    const bucket = memoryBucket();
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), pngBytes(320, 240)]),
    });
    expect(response?.status).toBe(200);
    expect(mock).toHaveBeenCalledWith(destination, expect.objectContaining({ redirect: 'manual' }));
    expect(bucket.objects.size).toBe(2);
    expect(ledgerCalls).toHaveLength(2);
  });

  test('stores both renditions under their content hashes and hands the delivery URLs to the ledger', async () => {
    const { mock: fetchMock, ledgerCalls } = ledgerFetch();
    vi.stubGlobal('fetch', fetchMock);
    const bucket = memoryBucket();
    const seen: ImagesStubSeen = { transforms: [], outputs: [] };
    const fullEncoded = jpegBytes({ widthPx: 800, heightPx: 600, progressive: true });
    const thumbPng = pngBytes(320, 240);

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([fullEncoded, thumbPng], seen),
    });

    expect(response?.status).toBe(200);
    expect(await response?.json()).toEqual({ ok: true });
    /* The result is asserted where it actually travels: the response carries none of it. */
    const consume = ledgerCalls.at(-1);
    if (!consume) {
      throw new Error('expected a consume call');
    }
    const result = consume.body.args.result as { url: string; thumb_url: string; width: number; height: number };
    const keys = consume.body.args.r2_keys as string[];
    const [key, thumbKey] = keys;
    if (!key || !thumbKey) {
      throw new Error('expected a full and a thumb key');
    }
    expect(key).toMatch(/^[0-9a-f]{64}\.jpg$/);
    expect(thumbKey).toMatch(/^[0-9a-f]{64}\.jpg$/);
    expect(thumbKey).not.toBe(key);
    expect(result.url).toBe(`https://dune.zone/user-images/${key}`);
    expect(result.thumb_url).toBe(`https://dune.zone/user-images/${thumbKey}`);
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
    expect(seen.transforms).toEqual([
      { width: 1600, height: 1600, fit: 'scale-down' },
      { width: 320, height: 320, fit: 'scale-down' },
    ]);
    expect(seen.outputs).toMatchObject([
      { format: 'image/jpeg' },
      { format: 'image/png', background: '#ffffff', anim: false },
    ]);
    expect(encodePieceJpeg).toHaveBeenCalledWith(thumbPng, { widthPx: 320, heightPx: 240, jpegQuality: 82 });
    expect(bucket.objects.size).toBe(2);
    const stored = bucket.objects.get(key);
    expect(stored?.options.httpMetadata).toMatchObject({ contentType: 'image/jpeg' });
    expect(stored?.options.customMetadata).toMatchObject({ sourceUrl: SOURCE_URL });
    const storedThumb = bucket.objects.get(thumbKey);
    expect(storedThumb?.options.customMetadata).toMatchObject({ sourceUrl: SOURCE_URL });
    /* Check, source, consume: the source is fetched exactly once and the ledger frames it. */
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('encodes a progressive thumbnail for a panoramic cover', async () => {
    vi.stubGlobal('fetch', ledgerFetch({ sourceBytes: pngBytes(1600, 60) }).mock);
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 1600, heightPx: 60, progressive: true }), pngBytes(320, 12)]),
    });
    expect(response?.status).toBe(200);
  });

  test('a thumbnail service failure leaves the cover unstored and available for retry', async () => {
    vi.stubGlobal('fetch', ledgerFetch().mock);
    const bucket = memoryBucket();
    await expect(
      handleUserImageIngest(ingestRequest(), {
        USER_IMAGE_BUCKET: bucket,
        CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
        IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
      })
    ).rejects.toThrow('imagesStub queue is empty');
    expect(bucket.objects.size).toBe(0);
  });

  test.each([pngBytes(321, 240), pngBytes(320, 0), new Uint8Array(1_000_000), new Uint8Array(10)])(
    'refuses an oversized or empty thumbnail before storing the cover',
    async (thumb) => {
      vi.stubGlobal('fetch', ledgerFetch().mock);
      const bucket = memoryBucket();
      const response = await handleUserImageIngest(ingestRequest(), {
        USER_IMAGE_BUCKET: bucket,
        CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
        IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), thumb]),
      });
      expect(response?.status).toBe(422);
      expect(bucket.objects.size).toBe(0);
    }
  );

  test('mints the delivery URL on the pinned public origin even when ingest arrives on another hostname', async () => {
    const { mock, ledgerCalls } = ledgerFetch();
    vi.stubGlobal('fetch', mock);
    const response = await handleUserImageIngest(
      ingestRequest({ origin: 'https://faction-sheet-asset-publisher.ndelangen.workers.dev' }),
      {
        USER_IMAGE_BUCKET: memoryBucket(),
        CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
        USER_IMAGE_PUBLIC_BASE_URL: 'https://dune.zone',
        IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), pngBytes(320, 240)]),
      }
    );
    expect(response?.status).toBe(200);
    const consume = ledgerCalls.at(-1);
    if (!consume) {
      throw new Error('expected a consume call');
    }
    const result = consume.body.args.result as { url: string; thumb_url: string };
    const [key, thumbKey] = consume.body.args.r2_keys as string[];
    expect(result.url).toBe(`https://dune.zone/user-images/${key}`);
    expect(result.thumb_url).toBe(`https://dune.zone/user-images/${thumbKey}`);
  });

  test('refuses a non-https source before fetching', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleUserImageIngest(
      ingestRequest({ body: { source_url: 'http://images.example/cover.png', token: TOKEN } }),
      {
        USER_IMAGE_BUCKET: memoryBucket(),
        CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
        IMAGES: imagesStub([jpegBytes({ widthPx: 80, heightPx: 80, progressive: true })]),
      }
    );
    expect(response?.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('refuses a redirect that leaves https', async () => {
    const { mock: fetchMock } = ledgerFetch({
      source: () => new Response(null, { status: 302, headers: { Location: 'http://images.example/cover.png' } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 80, heightPx: 80, progressive: true })]),
    });
    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('https');
    /* The ledger check is the first call and the refused source is the second; nothing follows. */
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('refuses a response that is not an image', async () => {
    vi.stubGlobal(
      'fetch',
      ledgerFetch({ source: () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) }).mock
    );
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 80, heightPx: 80, progressive: true })]),
    });
    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toBe('The URL did not return an image');
  });

  /*
   * The deadline can expire after the headers arrive, which errors the body stream rather than the fetch.
   * Before this was caught, that rejection left the handler as a 500 and the author was told nothing.
   */
  test('a source that stalls after its headers is refused rather than thrown', async () => {
    const stalled = () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.error(new DOMException('The operation was aborted', 'TimeoutError'));
          },
        }),
        { headers: { 'Content-Type': 'image/png' } }
      );
    vi.stubGlobal('fetch', ledgerFetch({ source: stalled }).mock);
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
    });

    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('did not finish sending');
  });

  /* The provenance note is bounded so a legal but enormous URL cannot fail a save whose image is fine. */
  test('a long source URL is truncated in the stored provenance metadata', async () => {
    const longSource = `https://images.example/${'a'.repeat(1500)}.png`;
    expect(longSource.length).toBeLessThanOrEqual(2048);
    const bucket = memoryBucket();
    vi.stubGlobal('fetch', ledgerFetch().mock);

    const response = await handleUserImageIngest(ingestRequest({ body: { source_url: longSource, token: TOKEN } }), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), pngBytes(320, 240)]),
    });

    expect(response?.status).toBe(200);
    const stored = [...bucket.objects.values()][0];
    const note = stored?.options.customMetadata?.sourceUrl ?? '';
    expect(new TextEncoder().encode(note).byteLength).toBeLessThanOrEqual(1024);
    /* A prefix rather than a placeholder, so the note still says where the image came from. */
    expect(longSource.startsWith(note)).toBe(true);
    expect(note.length).toBeGreaterThan(0);
  });

  test('refuses a source larger than the byte limit even without a Content-Length header', async () => {
    const oversized = new Uint8Array(10 * 1024 * 1024 + 1);
    vi.stubGlobal('fetch', ledgerFetch({ sourceBytes: oversized }).mock);
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 80, heightPx: 80, progressive: true })]),
    });
    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('10 MB');
  });

  test('refuses an image smaller than the minimum edge', async () => {
    vi.stubGlobal('fetch', ledgerFetch({ sourceBytes: pngBytes(32, 32) }).mock);
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 32, heightPx: 32, progressive: true })]),
    });
    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('50px');
  });

  test('a live token unlocks the work and the result arrives through the consuming mutation', async () => {
    const { mock, ledgerCalls } = ledgerFetch();
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), pngBytes(320, 240)]),
    });

    expect(response?.status).toBe(200);
    expect(await response?.json()).toEqual({ ok: true });

    /* Check first, source fetch second, consume last: the ledger frames the expensive work on both sides. */
    expect(mock).toHaveBeenCalledTimes(3);
    expect(ledgerCalls).toHaveLength(2);
    const [check, consume] = ledgerCalls;
    if (!check || !consume) {
      throw new Error('expected a check and a consume call');
    }
    expect(check.url).toBe(`${CONVEX_BASE}/api/query`);
    expect(check.body.path).toBe('ingestTokens:check');
    expect(check.body.args.token).toBe(TOKEN);
    expect(typeof check.body.args.now).toBe('number');
    expect(consume.url).toBe(`${CONVEX_BASE}/api/mutation`);
    expect(consume.body.path).toBe('ingestTokens:consume');
    expect(consume.body.args.token).toBe(TOKEN);
    const storedKeys = [...bucket.objects.keys()];
    expect(storedKeys).toHaveLength(2);
    expect([...(consume.body.args.r2_keys as string[])].sort()).toEqual([...storedKeys].sort());
    const result = consume.body.args.result as { url: string; thumb_url: string; width: number; height: number };
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
    expect(result.url.startsWith('https://dune.zone/user-images/')).toBe(true);
  });

  test('an avatar token selects the square center-crop recipe and consumes one key with no thumb fields', async () => {
    const { mock, ledgerCalls } = ledgerFetch({ kind: 'profile_avatar' });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();
    const seen: ImagesStubSeen = { transforms: [], outputs: [] };

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 320, heightPx: 320, progressive: true })], seen),
    });

    expect(response?.status).toBe(200);
    expect(await response?.json()).toEqual({ ok: true });
    expect(seen.transforms).toEqual([{ width: 320, height: 320, fit: 'cover' }]);
    expect(bucket.objects.size).toBe(1);
    const consume = ledgerCalls.at(-1);
    if (!consume) {
      throw new Error('expected a consume call');
    }
    expect(consume.body.path).toBe('ingestTokens:consume');
    expect(consume.body.args.result).toEqual({
      url: `https://dune.zone/user-images/${[...bucket.objects.keys()][0]}`,
      width: 320,
      height: 320,
    });
    expect(consume.body.args.r2_keys).toEqual([...bucket.objects.keys()]);
  });

  test('a Rulebook cover token preserves the full image and consumes one key without a thumbnail', async () => {
    const { mock, ledgerCalls } = ledgerFetch({ kind: 'rulebook_cover' });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();
    const seen: ImagesStubSeen = { transforms: [], outputs: [] };
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 1100, heightPx: 1600, progressive: true })], seen),
    });
    expect(response?.status).toBe(200);
    expect(seen.transforms).toEqual([{ width: 1600, height: 1600, fit: 'scale-down' }]);
    expect(bucket.objects.size).toBe(1);
    expect(ledgerCalls.at(-1)?.body.args).toEqual({
      token: TOKEN,
      result: {
        url: `https://dune.zone/user-images/${[...bucket.objects.keys()][0]}`,
        width: 1100,
        height: 1600,
      },
      r2_keys: [...bucket.objects.keys()],
    });
  });

  test('a board skin texture token fits the larger texture box without upscaling and consumes one key', async () => {
    const { mock, ledgerCalls } = ledgerFetch({ kind: 'board_skin_texture' });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();
    const seen: ImagesStubSeen = { transforms: [], outputs: [] };
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 2048, heightPx: 1365, progressive: true })], seen),
    });
    expect(response?.status).toBe(200);
    /* `scale-down` shrinks a larger source into the box and leaves a smaller one at its own size. */
    expect(seen.transforms).toEqual([{ width: 2048, height: 2048, fit: 'scale-down' }]);
    expect(bucket.objects.size).toBe(1);
    expect(ledgerCalls.at(-1)?.body.args).toEqual({
      token: TOKEN,
      result: {
        url: `https://dune.zone/user-images/${[...bucket.objects.keys()][0]}`,
        width: 2048,
        height: 1365,
      },
      r2_keys: [...bucket.objects.keys()],
    });
  });

  test('a board skin texture under the minimum edge is refused before storing or consuming', async () => {
    const { mock, ledgerCalls } = ledgerFetch({ kind: 'board_skin_texture' });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();
    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 2048, heightPx: 40, progressive: true })]),
    });
    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('50px');
    expect(bucket.objects.size).toBe(0);
    expect(ledgerCalls).toHaveLength(1);
  });

  test('an avatar encode the encoder could not fill square is refused before storing or consuming', async () => {
    const { mock, ledgerCalls } = ledgerFetch({ kind: 'profile_avatar' });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 320, heightPx: 240, progressive: true })]),
    });

    expect(response?.status).toBe(422);
    expect(await refusalMessage(response)).toContain('square');
    expect(bucket.objects.size).toBe(0);
    expect(ledgerCalls).toHaveLength(1);
  });

  test('a dead token is refused before any source fetch or store', async () => {
    const { mock } = ledgerFetch({ valid: false });
    vi.stubGlobal('fetch', mock);
    const bucket = memoryBucket();

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: bucket,
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
    });

    expect(response?.status).toBe(403);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(bucket.objects.size).toBe(0);
  });

  test('a bounced consume surfaces as the author-facing refusal', async () => {
    const { mock } = ledgerFetch({ consume: { ok: false, reason: 'consumed' } });
    vi.stubGlobal('fetch', mock);

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), pngBytes(320, 240)]),
    });

    expect(response?.status).toBe(409);
    expect(await refusalMessage(response)).toBe('This save was already recorded');
  });

  test('an unreachable ledger fails the ingest without spending a fetch', async () => {
    const mock = vi.fn(async (input: string | URL | Request) => {
      if (new URL(requestUrl(input)).origin === CONVEX_BASE) {
        throw new TypeError('network down');
      }
      return sourceResponse(pngBytes(800, 600));
    });
    vi.stubGlobal('fetch', mock);

    const response = await handleUserImageIngest(ingestRequest(), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
    });

    expect(response?.status).toBe(503);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  test('a request with no token is refused by the request schema before the ledger is asked', async () => {
    const mock = vi.fn();
    vi.stubGlobal('fetch', mock);

    const response = await handleUserImageIngest(ingestRequest({ body: { source_url: SOURCE_URL } }), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
    });

    expect(response?.status).toBe(400);
    expect(mock).not.toHaveBeenCalled();
  });

  test('a malformed token is refused by the request schema before the ledger is asked', async () => {
    const mock = vi.fn();
    vi.stubGlobal('fetch', mock);

    const response = await handleUserImageIngest(ingestRequest({ body: { source_url: SOURCE_URL, token: 'short' } }), {
      USER_IMAGE_BUCKET: memoryBucket(),
      CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
      IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: true })]),
    });

    expect(response?.status).toBe(400);
    expect(mock).not.toHaveBeenCalled();
  });

  test('fails loudly when the encoder falls back to baseline', async () => {
    vi.stubGlobal('fetch', ledgerFetch().mock);
    await expect(
      handleUserImageIngest(ingestRequest(), {
        USER_IMAGE_BUCKET: memoryBucket(),
        CONVEX_CLOUD_BASE_URL: CONVEX_BASE,
        IMAGES: imagesStub([jpegBytes({ widthPx: 800, heightPx: 600, progressive: false })]),
      })
    ).rejects.toThrow('not progressive');
  });
});

describe('user image delivery', () => {
  const KEY = `${'a'.repeat(64)}.jpg`;

  async function storedBucket(): Promise<ReturnType<typeof memoryBucket>> {
    const bucket = memoryBucket();
    await bucket.put(KEY, jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), {
      httpMetadata: { contentType: 'image/jpeg' },
    });
    return bucket;
  }

  function deliveryRequest(path: string, headers: Record<string, string> = {}): Request {
    return new Request(`https://dune.zone${path}`, { headers });
  }

  test('serves a stored image immutable with nosniff and fills the edge cache', async () => {
    const bucket = await storedBucket();
    const cache = emptyCache();
    const ctx = pendingContext();
    const response = await handleUserImageRequest(
      deliveryRequest(`/user-images/${KEY}`),
      { USER_IMAGE_BUCKET: bucket },
      ctx,
      {
        cache,
      }
    );
    expect(response?.status).toBe(200);
    expect(response?.headers.get('Content-Type')).toBe('image/jpeg');
    expect(response?.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(response?.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response?.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response?.headers.get('ETag')).toBeTruthy();
    await response?.arrayBuffer();
    await Promise.all(ctx.pending);
    expect(cache.stored.size).toBe(1);
  });

  test('allows cross-origin reads on a cache hit, including an entry cached before the header existed', async () => {
    /* Each match answers a fresh entry, as the edge cache does, carrying none of today's cross-origin header. */
    const cache: UserImageCache = {
      async match() {
        return new Response(jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), {
          headers: { 'Content-Type': 'image/jpeg', ETag: '"old"' },
        });
      },
      async put() {},
    };
    for (const method of ['GET', 'HEAD']) {
      const response = await handleUserImageRequest(
        new Request(`https://dune.zone/user-images/${KEY}`, { method }),
        { USER_IMAGE_BUCKET: memoryBucket() },
        pendingContext(),
        { cache }
      );
      expect(response?.status).toBe(200);
      expect(response?.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response?.headers.get('ETag')).toBe('"old"');
      await response?.arrayBuffer();
    }
  });

  test('answers 304 to a matching If-None-Match, allowing cross-origin reads', async () => {
    const bucket = await storedBucket();
    const first = await handleUserImageRequest(
      deliveryRequest(`/user-images/${KEY}`),
      { USER_IMAGE_BUCKET: bucket },
      pendingContext(),
      { cache: emptyCache() }
    );
    const etag = first?.headers.get('ETag') ?? '';
    await first?.arrayBuffer();
    const second = await handleUserImageRequest(
      deliveryRequest(`/user-images/${KEY}`, { 'If-None-Match': etag }),
      { USER_IMAGE_BUCKET: bucket },
      pendingContext(),
      { cache: emptyCache() }
    );
    expect(second?.status).toBe(304);
    expect(second?.headers.get('ETag')).toBe(etag);
    expect(second?.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  test('answers 304 from the edge cache to a matching If-None-Match, allowing cross-origin reads', async () => {
    const cache: UserImageCache = {
      async match() {
        return new Response(jpegBytes({ widthPx: 800, heightPx: 600, progressive: true }), {
          headers: { 'Content-Type': 'image/jpeg', ETag: '"cached"' },
        });
      },
      async put() {},
    };
    const response = await handleUserImageRequest(
      deliveryRequest(`/user-images/${KEY}`, { 'If-None-Match': '"cached"' }),
      { USER_IMAGE_BUCKET: memoryBucket() },
      pendingContext(),
      { cache }
    );
    expect(response?.status).toBe(304);
    expect(response?.headers.get('ETag')).toBe('"cached"');
    expect(response?.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  test('answers 404 inside the namespace for a missing or malformed key and leaves other paths alone', async () => {
    const bucket = await storedBucket();
    const missing = await handleUserImageRequest(
      deliveryRequest(`/user-images/${'b'.repeat(64)}.jpg`),
      { USER_IMAGE_BUCKET: bucket },
      pendingContext(),
      { cache: emptyCache() }
    );
    expect(missing?.status).toBe(404);
    const malformed = await handleUserImageRequest(
      deliveryRequest('/user-images/notahash.jpg'),
      { USER_IMAGE_BUCKET: bucket },
      pendingContext(),
      { cache: emptyCache() }
    );
    expect(malformed?.status).toBe(404);
    const outside = await handleUserImageRequest(
      deliveryRequest('/published/factions/x/sheet.pdf'),
      { USER_IMAGE_BUCKET: bucket },
      pendingContext(),
      { cache: emptyCache() }
    );
    expect(outside).toBeNull();
  });
});
