import { describe, expect, test, vi } from 'vite-plus/test';

import { parseTakeWorkResponse as parseTakeWork } from '../../src/shared/asset-publishing/publication';
import { ConvexPublisherClient } from './convex';
import { requestUrl } from './test-helpers';

function assignedJob(index = 1) {
  return {
    jobId: `job-${index}`,
    assetType: 'faction_sheet',
    assetId: `faction-${index}`,
    expiresAt: 2_000_000_000_000,
  };
}

describe('Convex Publication work parsing', () => {
  test('accepts bounded assignments and the two empty reasons', () => {
    expect(
      parseTakeWork({
        ok: true,
        schemaVersion: 1,
        status: 'assigned',
        recovered: 2,
        items: [assignedJob(1), assignedJob(2)],
      })
    ).toEqual({
      status: 'assigned',
      recovered: 2,
      items: [assignedJob(1), assignedJob(2)],
    });
    for (const reason of ['disabled', 'no_pending_work']) {
      expect(
        parseTakeWork({
          ok: true,
          schemaVersion: 1,
          status: 'empty',
          reason,
          recovered: 0,
          items: [],
        })
      ).toEqual({ status: 'empty', reason, recovered: 0, items: [] });
    }
  });

  test('rejects malformed and oversized assignments', () => {
    const response = (items: unknown[]) => ({
      ok: true,
      schemaVersion: 1,
      status: 'assigned',
      recovered: 0,
      items,
    });
    expect(() => parseTakeWork(response(Array.from({ length: 21 }, (_, index) => assignedJob(index))))).toThrow();
    expect(() => parseTakeWork(response([{ ...assignedJob(), assetType: 'unknown' }]))).toThrow();
  });
});

describe('Convex Publication client', () => {
  test('uses only the take, complete, and fail endpoints for ordinary jobs', async () => {
    const requests: Array<{ operation: string; body: Record<string, unknown> }> = [];
    const cacheToken = `v1.${'a'.repeat(22)}.${'b'.repeat(43)}`;
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const operation = requestUrl(input).split('/').at(-1) ?? '';
      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      requests.push({ operation, body });
      if (operation === 'take-work') {
        return Response.json({
          ok: true,
          schemaVersion: 1,
          status: 'assigned',
          recovered: 1,
          items: [assignedJob()],
        });
      }
      if (operation === 'complete-job') {
        return Response.json({ ok: true, status: 'completed', publishedAt: 1 });
      }
      return Response.json({ ok: true, status: 'pending', attemptCounter: 1 });
    });
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher: fetcher as typeof fetch,
    });

    const work = await client.takeWork();
    if (work.status !== 'assigned') {
      throw new Error('Expected assigned work');
    }
    await client.complete(work.items[0].jobId, cacheToken);
    await client.fail(work.items[0].jobId, 'invalid output');

    expect(requests).toEqual([
      { operation: 'take-work', body: { schemaVersion: 1 } },
      {
        operation: 'complete-job',
        body: { schemaVersion: 1, jobId: 'job-1', cacheToken },
      },
      {
        operation: 'fail-job',
        body: { schemaVersion: 1, jobId: 'job-1', error: 'invalid output' },
      },
    ]);
  });

  test('checks the exact face with the executor credential and rejects an ambiguous response', async () => {
    const executorBaseUrl = 'https://convex.example.com/asset-publishing/executor';
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ok: true, current: true }))
      .mockResolvedValueOnce(Response.json({ ok: true, current: false }))
      .mockResolvedValueOnce(Response.json({ ok: true, current: 'false' }));
    const client = new ConvexPublisherClient({ executorBaseUrl, executorToken: 'executor-secret', fetcher });
    const assetId = `${'k1'.repeat(12)}.back`;
    const check = () => client.isCurrentPublication('faction-token', assetId, 'candidate');
    await expect(check()).resolves.toBe(true);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(`${executorBaseUrl}/is-current-publication`);
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer executor-secret');
    expect(JSON.parse(options?.body as string)).toEqual({
      schemaVersion: 1,
      assetType: 'faction-token',
      assetId,
      cacheToken: 'candidate',
    });
    await expect(check()).resolves.toBe(false);
    await expect(check()).rejects.toThrow('invalid');
  });

  test('sends pending image keys only while recovery holds a face', async () => {
    const empty = { ok: true, schemaVersion: 1, status: 'empty', reason: 'no_pending_work', recovered: 0, items: [] };
    const fetcher = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(Response.json(empty)));
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher,
    });
    const pendingImages = ['round-tokens/1234567890abcdef.back/token.jpg'];
    await client.takeWork(undefined, pendingImages);
    await client.takeWork(undefined, []);
    const bodies = fetcher.mock.calls.map(([, options]) => JSON.parse(options?.body as string));
    expect(bodies).toEqual([{ schemaVersion: 1, pendingImages }, { schemaVersion: 1 }]);
  });

  test('includes the lease expiry when releasing an image collision', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ ok: true, status: 'pending' }));
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher,
    });
    const { jobId, expiresAt } = assignedJob();
    await expect(client.fail(jobId, 'Image pending', undefined, expiresAt)).resolves.toBe('pending');
    expect(JSON.parse(fetcher.mock.calls[0][1]?.body as string)).toEqual({
      schemaVersion: 1,
      jobId,
      error: 'Image pending',
      pendingImageLease: expiresAt,
    });
  });

  test('sends the Rulebook artifact routes the request bodies recorded before the formats shared one client', async () => {
    const rulebookId = 'j57d9kz4ktbkpa12nb7j7s7w8h7ygb8p';
    const requests: string[] = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const route = requestUrl(input).replace('https://convex.example.com/asset-publishing/executor/', '');
      requests.push(`${route} ${init?.body as string}`);
      if (route.endsWith('/take-work')) {
        return Response.json({ ok: true, schemaVersion: 1, items: [] });
      }
      if (route.endsWith('/resolve-delivery')) {
        return Response.json({ ok: true, status: 'missing' });
      }
      return Response.json({ ok: true, status: 'ready' });
    });
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher: fetcher as typeof fetch,
    });

    await client.takeRulebookArtifactWork('html');
    await client.completeRulebookArtifact('html', 'artifact-html');
    await client.failRulebookArtifact('html', 'artifact-html', new Error('Renderer rejected the document'));
    await client.resolveRulebookArtifactDelivery('html', { kind: 'latest', rulebookId });
    await client.resolveRulebookArtifactDelivery('html', { kind: 'edition', rulebookId, editionNumber: 2 });
    await client.takeRulebookArtifactWork('pdf');
    await client.completeRulebookArtifact('pdf', 'artifact-pdf');
    await client.failRulebookArtifact('pdf', 'artifact-pdf', 'Batch merge rejected the output');
    await client.resolveRulebookArtifactDelivery('pdf', { rulebookId, editionNumber: 2 });

    expect(requests).toEqual([
      'rulebook-html/take-work {"schemaVersion":1}',
      'rulebook-html/complete-work {"schemaVersion":1,"artifactId":"artifact-html"}',
      'rulebook-html/fail-work {"schemaVersion":1,"artifactId":"artifact-html","error":"Renderer rejected the document"}',
      `rulebook-html/resolve-delivery {"schemaVersion":1,"kind":"latest","rulebookId":"${rulebookId}"}`,
      `rulebook-html/resolve-delivery {"schemaVersion":1,"kind":"edition","rulebookId":"${rulebookId}","editionNumber":2}`,
      'rulebook-pdf/take-work {"schemaVersion":1}',
      'rulebook-pdf/complete-work {"schemaVersion":1,"artifactId":"artifact-pdf"}',
      'rulebook-pdf/fail-work {"schemaVersion":1,"artifactId":"artifact-pdf","error":"Batch merge rejected the output"}',
      `rulebook-pdf/resolve-delivery {"schemaVersion":1,"rulebookId":"${rulebookId}","editionNumber":2}`,
    ]);
  });

  test('requests indexing metadata for the newest Edition and accepts an older server response', async () => {
    const rulebookId = 'j57d9kz4ktbkpa12nb7j7s7w8h7ygb8p';
    const found = { ok: true, status: 'found', editionNumber: 2, key: 'file' };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(found))
      .mockResolvedValueOnce(Response.json({ ...found, noindex: true }))
      .mockResolvedValueOnce(Response.json(found));
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher,
    });
    await expect(client.resolveRulebookArtifactDelivery('html', { kind: 'latest', rulebookId })).resolves.toEqual(
      found
    );
    await expect(client.resolveRulebookArtifactDelivery('pdf', { rulebookId })).resolves.toEqual({
      ...found,
      noindex: true,
    });
    await expect(client.resolveRulebookArtifactDelivery('pdf', { rulebookId, editionNumber: 2 })).resolves.toEqual(
      found
    );
    expect(fetcher.mock.calls.map(([, options]) => new Headers(options?.headers).get('X-Rulebook-Indexing'))).toEqual([
      '1',
      '1',
      null,
    ]);
  });

  test('rejects unknown completion and failure acknowledgements', async () => {
    const client = new ConvexPublisherClient({
      executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
      executorToken: 'executor-secret',
      fetcher: (async () => Response.json({ ok: true, status: 'unexpected' })) as typeof fetch,
    });
    await expect(client.complete('job-1', `v1.${'a'.repeat(22)}.${'b'.repeat(43)}`)).rejects.toThrow();
    await expect(client.fail('job-1', 'broken')).rejects.toThrow();
  });
});

describe('component metadata transport recovery', () => {
  const componentId = 'j57d9kz4ktbkpa12nb7j7s7w8h7ygb8p.10000000-1000-4000-8000-100000000001';
  const found = {
    ok: true,
    status: 'found',
    revision: '10000000-1000-4000-8000-100000000002',
    publishedAt: 1000,
  };
  const options = {
    executorBaseUrl: 'https://convex.example.com/asset-publishing/executor',
    executorToken: 'local-fixture-only',
  };

  test.each(['status', 'connection', 'body'] as const)('recovers one transient %s failure', async (failure) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => {
        if (failure === 'connection') {
          throw new Error('Network connection lost');
        }
        if (failure === 'body') {
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.error(new Error('Body lost'));
              },
            })
          );
        }
        return Response.json({ error: 'temporary refusal' }, { status: 503 });
      })
      .mockImplementation(async () => Response.json(found));
    const client = new ConvexPublisherClient({ ...options, fetcher });
    await expect(client.resolveComponentDelivery(componentId)).resolves.toEqual(found);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test('persistent failures stop after two reads', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({}, { status: 503 }));
    await expect(
      new ConvexPublisherClient({ ...options, fetcher }).resolveComponentDelivery(componentId)
    ).rejects.toMatchObject({ transient: true, status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test.each([
    () => Response.json({}, { status: 403 }),
    () => new Response('invalid JSON'),
    () => Response.json({ ...found, revision: 'invalid' }),
  ])('permanent refusals and invalid responses are not retried', async (response) => {
    const fetcher = vi.fn<typeof fetch>(async () => response());
    await expect(
      new ConvexPublisherClient({ ...options, fetcher }).resolveComponentDelivery(componentId)
    ).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('pending publication remains pending after one read', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ ok: true, status: 'pending' }));
    await expect(
      new ConvexPublisherClient({ ...options, fetcher }).resolveComponentDelivery(componentId)
    ).resolves.toEqual({ ok: true, status: 'pending' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('recovery shares the original deadline', async () => {
    let now = 0;
    const fetcher = vi.fn<typeof fetch>(async () => {
      now = 30_001;
      throw new Error('Network connection lost');
    });
    await expect(
      new ConvexPublisherClient({ ...options, fetcher, now: () => now }).resolveComponentDelivery(componentId)
    ).rejects.toMatchObject({ transient: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('work-taking mutations retain one attempt', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({}, { status: 503 }));
    await expect(new ConvexPublisherClient({ ...options, fetcher }).takeWork()).rejects.toMatchObject({ status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('a recovery request receives only the time left in the first budget', async () => {
    let now = 0;
    let signalStarted: (signal: AbortSignal) => void = () => {};
    const started = new Promise<AbortSignal>((resolve) => {
      signalStarted = resolve;
    });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => {
        now = 29_995;
        return Response.json({}, { status: 503 });
      })
      .mockImplementationOnce(async (_input, init) => {
        signalStarted(init!.signal!);
        return await new Promise<Response>(() => {});
      });
    const failure = new ConvexPublisherClient({ ...options, fetcher, now: () => now })
      .resolveComponentDelivery(componentId)
      .catch((error: unknown) => error);
    const signal = await started;
    await new Promise<void>((resolve) => {
      if (signal.aborted) {
        resolve();
      } else {
        signal.addEventListener('abort', () => resolve(), { once: true });
      }
    });
    expect(await failure).toMatchObject({ transient: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
