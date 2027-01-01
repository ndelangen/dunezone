import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';
import { describe, expect, test, vi } from 'vite-plus/test';
import { parse } from 'yaml';

import packageJson from '../package.json';
import { tableFilePath } from '../src/shared/tableFiles';
import { rendererManifest } from '../workers/publisher/renderer-manifest.generated';
import {
  ACTIVE_DEPLOYMENT_DEADLINE_MS,
  ACTIVE_DEPLOYMENT_INTERVAL_MS,
  assertActiveDeployment,
} from './cloudflare-deployment';
import {
  APPLICATION_ORIGIN,
  PUBLISHER_ORIGIN,
  PUBLISHER_WORKER_NAME,
  PUBLISHER_PRODUCTION_CONVEX_URL,
  readPublisherConfig,
  validatePublisherDeployContract,
  validatePublisherHealth,
  verifyPublicAuthRouting,
  verifyPublishedRulebookReader,
  verifyHomepageShowcases,
  verifyTtsStarter,
} from './publisher-deployment-contract';

test('requires both public auth handlers before switching authentication URLs', async () => {
  const fetcher = vi.fn(async (_url: string, init: RequestInit) =>
    init.method === 'POST'
      ? new Response(null, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } })
      : new Response(null, {
          status: 302,
          headers: { Location: APPLICATION_ORIGIN, 'Cache-Control': 'no-store' },
        })
  );
  await verifyPublicAuthRouting(fetcher);
  expect(fetcher.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
    [`${APPLICATION_ORIGIN}/auth/signin/google`, 'POST'],
    [`${APPLICATION_ORIGIN}/auth/callback/google?error=access_denied`, 'GET'],
    [`${APPLICATION_ORIGIN}/auth/signin/discord`, 'POST'],
    [`${APPLICATION_ORIGIN}/auth/callback/discord?error=access_denied`, 'GET'],
  ]);
  const staleEdge = vi.fn(async () => new Response('<html>old application</html>', { status: 200 }));
  await expect(verifyPublicAuthRouting(staleEdge)).rejects.toThrow('HTTP 200');
});

test.each([
  { status: 500, location: APPLICATION_ORIGIN, cache: 'no-store', error: 'HTTP 500' },
  { status: 302, location: 'https://wrong.example/', cache: 'no-store', error: 'must return home' },
  { status: 302, location: APPLICATION_ORIGIN, cache: 'public, max-age=60', error: 'must not be cached' },
])('refuses an invalid callback probe: $error', async ({ status, location, cache, error }) => {
  const fetcher = async (_url: string, init: RequestInit) =>
    init.method === 'POST'
      ? new Response(null, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } })
      : new Response(null, { status, headers: { Location: location, 'Cache-Control': cache } });
  await expect(verifyPublicAuthRouting(fetcher)).rejects.toThrow(error);
});

function ciEnvironment(): NodeJS.ProcessEnv {
  return {
    GITHUB_SHA: 'a'.repeat(40),
    GITHUB_REF: 'refs/heads/main',
    CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32),
    CLOUDFLARE_API_TOKEN: 'not-a-real-token',
    VITE_CONVEX_URL: PUBLISHER_PRODUCTION_CONVEX_URL,
  };
}

function health() {
  return {
    ok: true,
    maxItems: 20,
    schedule: '*/5 * * * *',
    application: { release: 'version-a', serverRendering: true },
    rendererIdentity: rendererManifest.rendererIdentity,
    identity: {
      workerVersionId: 'version-a',
      workerVersionTag: 'a'.repeat(40),
      gitSha: 'a'.repeat(40),
      rendererIdentity: rendererManifest.rendererIdentity,
      rendererManifestDigest: rendererManifest.digest,
    },
  };
}

describe('publisher CI deployment contract', () => {
  test('accepts the reviewed scheduled source-controlled configuration', () => {
    expect(() => validatePublisherDeployContract(readPublisherConfig(), ciEnvironment())).not.toThrow();
  });

  test.each([true, undefined])('refuses a source map upload setting of %p', (value) => {
    const config = structuredClone(readPublisherConfig());
    if (value === undefined) {
      delete config.upload_source_maps;
    } else {
      config.upload_source_maps = value;
    }
    expect(() => validatePublisherDeployContract(config, ciEnvironment())).toThrow(/Source map upload must stay off/);
  });

  test.each([
    { binding: 'GAME_SERVICE', service: 'dunezone-game-test' },
    { binding: 'GAME_SERVICE', service: 'dunezone-game', environment: 'preview' },
    { binding: 'GAME_SERVICE', service: 'dunezone-game', entrypoint: 'OtherEntrypoint' },
  ])('refuses a different game service target %j', (binding) => {
    const config = structuredClone(readPublisherConfig());
    config.services = [binding];
    expect(() => validatePublisherDeployContract(config, ciEnvironment())).toThrow(/game service binding/);
  });

  test('requires only the executor credential from the Worker secret store', () => {
    const missingExecutor = structuredClone(readPublisherConfig());
    missingExecutor.secrets = { required: [] };
    expect(() => validatePublisherDeployContract(missingExecutor, ciEnvironment())).toThrow(
      /required Worker secret names/
    );

    const retiredSigningSecret = structuredClone(readPublisherConfig());
    retiredSigningSecret.secrets = {
      required: ['ASSET_PUBLISHER_EXECUTOR_SECRET', 'ASSET_PUBLISHER_CACHE_TOKEN_SECRET'],
    };
    expect(() => validatePublisherDeployContract(retiredSigningSecret, ciEnvironment())).toThrow(
      /required Worker secret names/
    );
  });

  test.each([
    ['WORK_WINDOW_MS', '239999'],
    ['PDF_MAX_BYTES', '8000001'],
    ['CONVEX_EXECUTOR_BASE_URL', 'https://replacement.convex.site/asset-publishing/executor'],
  ])('fails closed when %s changes', (name, value) => {
    const config = structuredClone(readPublisherConfig());
    (config.vars as Record<string, unknown>)[name] = value;
    expect(() => validatePublisherDeployContract(config, ciEnvironment())).toThrow();
  });

  test('fails closed when the exact Cron or a resource name changes', () => {
    const cronConfig = structuredClone(readPublisherConfig());
    cronConfig.triggers = { crons: [] };
    expect(() => validatePublisherDeployContract(cronConfig, ciEnvironment())).toThrow();

    const bucketConfig = structuredClone(readPublisherConfig());
    (bucketConfig.r2_buckets as Array<Record<string, unknown>>)[0].bucket_name = 'replacement';
    expect(() => validatePublisherDeployContract(bucketConfig, ciEnvironment())).toThrow();
  });

  test('fails closed unless VITE_CONVEX_URL is the exact production deployment', () => {
    expect(() =>
      validatePublisherDeployContract(readPublisherConfig(), {
        ...ciEnvironment(),
        VITE_CONVEX_URL: 'https://example.convex.cloud',
      })
    ).toThrow(/exact production Convex deployment URL/);
  });

  test.each([PUBLISHER_ORIGIN, APPLICATION_ORIGIN])('accepts current Renderer health at %s', (origin) => {
    expect(() =>
      validatePublisherHealth(health(), 'a'.repeat(40), `${origin}/__asset-publisher/health`, 'no-store', origin)
    ).not.toThrow();
  });

  test.each([
    ['maxItems', 1],
    ['schedule', '*/15 * * * *'],
    ['rendererIdentity', `faction-sheet/sha256:${'c'.repeat(64)}`],
  ])('rejects mismatched health field %s', (name, value) => {
    const response = health() as Record<string, unknown>;
    response[name] = value;
    expect(() =>
      validatePublisherHealth(response, 'a'.repeat(40), `${PUBLISHER_ORIGIN}/__asset-publisher/health`, 'no-store')
    ).toThrow();
  });

  test('rejects alternate origins, cached responses, and wrong source tags', () => {
    expect(() =>
      validatePublisherHealth(
        health(),
        'a'.repeat(40),
        'https://alternate.workers.dev/__asset-publisher/health',
        'no-store'
      )
    ).toThrow();
    expect(() =>
      validatePublisherHealth(
        health(),
        'a'.repeat(40),
        `${PUBLISHER_ORIGIN}/__asset-publisher/health`,
        'public, max-age=60'
      )
    ).toThrow();
    expect(() =>
      validatePublisherHealth(health(), 'd'.repeat(40), `${PUBLISHER_ORIGIN}/__asset-publisher/health`, 'no-store')
    ).toThrow();
  });
});

/* The two releases of the 2026-09-03 failures: the list still reported the previous one. */
const PREVIOUS = { versionId: 'cbe4507e-7bcf-4282-8757-5f06a261554f', tag: 'a2292d89ad612c10869803de327eba733026c585' };
const RELEASED = { versionId: 'a16e8a1f-3562-4264-a096-5db3d675de62', tag: '6a847cf61ee3693b8f8087a10d68e587d2c10491' };

type Version = { versionId: string; tag?: unknown };
type Answer = { active: Version } | { status: number } | 'unreachable';

/* A control plane whose deployments list answers in the given order and repeats the last answer. */
function controlPlane(answers: Answer[], versions: Version[] = [RELEASED, PREVIOUS]) {
  const log: string[] = [];
  const slept: number[] = [];
  let clock = 1_000_000;
  let reads = 0;
  const fetcher = async (input: string | URL | Request): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname.endsWith('/versions')) {
      return Response.json({
        success: true,
        result: versions.map((version) => ({
          id: version.versionId,
          annotations: version.tag === undefined ? {} : { 'workers/tag': version.tag },
        })),
      });
    }
    if (!url.pathname.endsWith('/deployments')) {
      throw new Error(`Unexpected request: ${url.pathname}`);
    }
    const answer = answers[Math.min(reads, answers.length - 1)] ?? 'unreachable';
    reads += 1;
    if (answer === 'unreachable') {
      throw new Error('The socket connection was closed unexpectedly');
    }
    if ('status' in answer) {
      return Response.json({ success: false, errors: [{ message: 'upstream' }] }, { status: answer.status });
    }
    return Response.json({
      success: true,
      result: { deployments: [{ versions: [{ version_id: answer.active.versionId, percentage: 100 }] }] },
    });
  };
  const dependencies = {
    fetcher,
    sleep: async (ms: number) => {
      slept.push(ms);
      clock += ms;
    },
    now: () => clock,
    log: (line: string) => log.push(line),
  };
  return { dependencies, log, slept, reads: () => reads };
}

describe('active deployment gate', () => {
  const environment = { CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32), CLOUDFLARE_API_TOKEN: 'not-a-real-token' };
  const target = { workerName: PUBLISHER_WORKER_NAME, gitSha: RELEASED.tag };
  const waiting = (secondsLeft: number) => ({
    event: 'cloudflare_deployment_pending',
    observation: `tag ${PREVIOUS.tag} (version ${PREVIOUS.versionId})`,
    gitSha: RELEASED.tag,
    secondsLeft,
  });

  test('reads the list again until it reports the tagged version, logging each observation', async () => {
    const plane = controlPlane([{ active: PREVIOUS }, { active: PREVIOUS }, { active: RELEASED }]);
    await expect(assertActiveDeployment(target, environment, plane.dependencies)).resolves.toBe(RELEASED.versionId);
    expect(plane.reads()).toBe(3);
    expect(plane.slept).toEqual([ACTIVE_DEPLOYMENT_INTERVAL_MS, ACTIVE_DEPLOYMENT_INTERVAL_MS]);
    expect(plane.log.map((line) => JSON.parse(line))).toEqual([
      waiting(1200),
      waiting(1190),
      { event: 'cloudflare_active_deployment', versionId: RELEASED.versionId, gitSha: RELEASED.tag },
    ]);
  });

  test('refuses a list that never reports the tag once the deadline passes, naming the last observation', async () => {
    const plane = controlPlane([{ active: PREVIOUS }]);
    await expect(assertActiveDeployment(target, environment, plane.dependencies)).rejects.toThrow(
      `Active deployment did not become GITHUB_SHA ${RELEASED.tag} within 20 min; last observation: tag ${PREVIOUS.tag} (version ${PREVIOUS.versionId})`
    );
    expect(plane.reads()).toBe(ACTIVE_DEPLOYMENT_DEADLINE_MS / ACTIVE_DEPLOYMENT_INTERVAL_MS + 1);
    expect(plane.slept.reduce((sum, ms) => sum + ms, 0)).toBe(ACTIVE_DEPLOYMENT_DEADLINE_MS);
  });

  test('counts a closed socket and a 503 as observations but refuses a 403 at once', async () => {
    const lagging = controlPlane(['unreachable', { status: 503 }, { active: RELEASED }]);
    await expect(assertActiveDeployment(target, environment, lagging.dependencies)).resolves.toBe(RELEASED.versionId);
    expect(lagging.reads()).toBe(3);
    expect(JSON.parse(lagging.log[0]!).observation).toContain('The socket connection was closed unexpectedly');
    expect(lagging.log[1]).toContain('(HTTP 503)');

    const denied = controlPlane([{ status: 403 }]);
    await expect(assertActiveDeployment(target, environment, denied.dependencies)).rejects.toThrow(/HTTP 403/);
    expect(denied.reads()).toBe(1);
    expect(denied.slept).toEqual([]);
  });

  test('an untagged active version is an observation and a malformed tag is a refusal', async () => {
    const untagged = { versionId: '8b3b00de-937b-4f4c-9553-593240e06633' };
    const catchingUp = controlPlane([{ active: untagged }, { active: RELEASED }], [RELEASED, untagged]);
    await expect(assertActiveDeployment(target, environment, catchingUp.dependencies)).resolves.toBe(
      RELEASED.versionId
    );
    expect(JSON.parse(catchingUp.log[0]!).observation).toBe(`tag (unset) (version ${untagged.versionId})`);

    const malformed = { versionId: PREVIOUS.versionId, tag: 42 };
    const broken = controlPlane([{ active: malformed }], [RELEASED, malformed]);
    await expect(assertActiveDeployment(target, environment, broken.dependencies)).rejects.toThrow(
      'Active version workers/tag annotation is malformed'
    );
    expect(broken.reads()).toBe(1);
    expect(broken.slept).toEqual([]);
  });

  test('control-plane text cannot inject log lines or terminal control characters', async () => {
    const previous = { versionId: PREVIOUS.versionId, tag: 'other\r\n::error::forged\u001b[31m' };
    const plane = controlPlane([{ active: previous }, { active: RELEASED }], [previous, RELEASED]);
    await assertActiveDeployment(target, environment, plane.dependencies);
    expect(plane.log).toHaveLength(2);
    for (const control of ['\r', '\n', '\u001b']) {
      expect(plane.log.join('')).not.toContain(control);
    }
    expect(JSON.parse(plane.log[0]!).observation).toContain(previous.tag);
  });

  test.each([
    { versions: [] },
    { versions: [{ version_id: RELEASED.versionId, percentage: 50 }] },
    {
      versions: [
        { version_id: RELEASED.versionId, percentage: 100 },
        { version_id: PREVIOUS.versionId, percentage: 0 },
      ],
    },
    { versions: [{ version_id: '', percentage: 100 }] },
  ])('refuses an invalid active deployment without retrying %j', async ({ versions }) => {
    let reads = 0;
    const fetcher = async () => {
      reads += 1;
      return Response.json({ success: true, result: { deployments: [{ versions }] } });
    };
    await expect(assertActiveDeployment(target, environment, { fetcher })).rejects.toThrow();
    expect(reads).toBe(1);
  });

  test('the deploy job timeout holds migrations, both Worker gates, release work and job overhead', () => {
    const workflow = readFileSync(path.resolve(process.cwd(), '.github/workflows/deploy-main.yml'), 'utf8');
    const job = /\n  deploy:\n(?:.*\n)*?\s+timeout-minutes: (\d+)\n/.exec(workflow);
    const migrationCommand = /\bdeploy\s+(\d+)(?:\s|$)/.exec(packageJson.scripts['migrations:deploy']);
    const migrationTimeoutMs = Number(migrationCommand?.[1]);
    expect(migrationTimeoutMs).toBeGreaterThan(0);
    /*
     * Fifteen minutes cover both builds/uploads and the private Worker audit.
     * Ten more cover checkout, dependency setup and step overhead.
     * Migrations, both active-version gates and narrowing have separate bounds.
     */
    const releaseWorkMs = 15 * 60_000;
    const narrowCheckWorstCaseMs = 4 * 60_000;
    const jobOverheadMs = 10 * 60_000;
    expect(Number(job?.[1]) * 60_000).toBeGreaterThanOrEqual(
      migrationTimeoutMs + 2 * ACTIVE_DEPLOYMENT_DEADLINE_MS + releaseWorkMs + narrowCheckWorstCaseMs + jobOverheadMs
    );
  });
});

describe('production TTS starter check', () => {
  const rule = 'r'.repeat(32);
  const api = '/api/tts/v1/';
  const script = `local api = "${APPLICATION_ORIGIN}${api}"\nlocal label = "Seats:\\n"`;
  const hand = { Name: 'HandTrigger' };
  const attachment = 'attachment; filename="Dune Zone.json"';
  const mesh = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n';
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC',
    'base64'
  );
  const pngResponse = () => new Response(png, { headers: { 'Content-Type': 'image/png' } });
  const jpeg = (width = 600, height = 600, progressive = true) =>
    sharp({ create: { width, height, channels: 3, background: '#d59b40' } })
      .jpeg({ progressive })
      .toBuffer();
  const jpegResponse = (bytes: Uint8Array) =>
    new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg' } });
  const revision = (id: string) => '?v=print%2B' + id.slice(0, 4);
  const imagePath = (id: string, format: 'png' | 'jpg') =>
    api + 'images/faction-tokens/' + id + '/token.' + format + revision(id);
  function edition(id: string, linked: boolean) {
    const root = '/published/faction-tokens/' + id;
    return {
      id,
      linked,
      published: true,
      token: root + '/token.jpg' + revision(id),
      tokenBack: root + '.back/token.jpg' + revision(id),
    };
  }
  const own = edition('a'.repeat(32), true);
  const other = edition('b'.repeat(32), false);
  const filePath = (bytes: Uint8Array) => tableFilePath(createHash('sha256').update(bytes).digest('hex'), 'jpg');
  const kitFor = (pick: typeof own) => ({
    faction: { id: pick.id },
    data: { name: 'Faction' },
    token: pick.token,
    tokenBack: pick.tokenBack,
  });
  const fileKitPath = (pick: typeof own) => `${api}factions/${pick.id}.json?files=1`;
  const fileKit = (pick: typeof own, file: string) => Response.json({ ...kitFor(pick), files: { [pick.token]: file } });
  function responses() {
    const starter = { Hands: { Enable: true }, ObjectStates: [hand], LuaScript: script };
    const catalogue = { rulesets: [{ ready: false }, { id: rule, ready: true }] };
    const draft = { ruleset: { id: rule }, factions: [other, { ...own, published: false }, own] };
    const kit = kitFor(own);
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => Response.json(starter, { headers: { 'Content-Disposition': attachment } }))
      .mockResolvedValueOnce(new Response(mesh))
      .mockImplementationOnce(async () => Response.json(catalogue))
      .mockImplementationOnce(async () => Response.json(draft))
      .mockImplementationOnce(async () => Response.json(kit));
    const verify = () => verifyTtsStarter(Buffer.from(JSON.stringify(starter)), fetcher);
    return { fetcher, starter, catalogue, draft, kit, verify };
  }

  test.each([own, other])('prefers a linked edition but accepts an unlinked one, linked=$linked', async (pick) => {
    const { fetcher, draft, kit, verify } = responses();
    if (!pick.linked) {
      draft.factions.pop();
    }
    Object.assign(kit, kitFor(pick));
    const bytes = await jpeg();
    const file = filePath(bytes);
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(pick, file))
      .mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).resolves.toBe(imagePath(pick.id, 'jpg'));
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(
      [
        '/downloads/dune-zone.json',
        '/obj/ruleset/collider.obj',
        api + 'catalogue.json',
        api + 'rulesets/' + rule + '.json',
        api + 'factions/' + pick.id + '.json',
        imagePath(pick.id, 'png'),
        imagePath(pick.id, 'jpg'),
        fileKitPath(pick),
        file,
      ].map((path) => APPLICATION_ORIGIN + path)
    );
    for (const [, init] of fetcher.mock.calls) {
      expect(init).toEqual({ method: 'GET', redirect: 'error', signal: expect.any(AbortSignal) });
    }
  });

  test.each(['https://other.invalid/token.jpg', own.token, tableFilePath('a'.repeat(64), 'png')])(
    'refuses an invalid token file before requesting %s',
    async (file) => {
      const { fetcher, verify } = responses();
      fetcher
        .mockResolvedValueOnce(pngResponse())
        .mockResolvedValueOnce(jpegResponse(await jpeg()))
        .mockResolvedValueOnce(fileKit(own, file));
      await expect(verify()).rejects.toThrow('hashed JPEG');
      expect(fetcher).toHaveBeenCalledTimes(8);
    }
  );

  test('requires a file for the exact token revision in the kit', async () => {
    const { fetcher, verify, kit, draft } = responses();
    draft.factions = [own];
    const bytes = await jpeg();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(Response.json({ ...kit, files: { [`${kit.token}-old`]: filePath(bytes) } }));
    await expect(verify()).rejects.toThrow('hashed JPEG');
    expect(fetcher).toHaveBeenCalledTimes(8);
  });

  test.each([
    ['no file map', () => Response.json(kitFor(own))],
    ['unfinished token', () => Response.json({ ...kitFor(own), files: { [own.tokenBack]: 'back' } })],
    ['HTTP 408', () => new Response(null, { status: 408 })],
    ['HTTP 503', () => new Response(null, { status: 503 })],
    ['HTTP 504', () => new Response(null, { status: 504 })],
  ] as const)('checks the next faction after an incomplete file page (%s)', async (_label, incomplete) => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    const file = filePath(bytes);
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(incomplete())
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(other, file))
      .mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).resolves.toBe(imagePath(other.id, 'jpg'));
    expect(fetcher.mock.calls.slice(7).map(([url]) => url)).toEqual([
      APPLICATION_ORIGIN + fileKitPath(own),
      APPLICATION_ORIGIN + imagePath(other.id, 'png'),
      APPLICATION_ORIGIN + imagePath(other.id, 'jpg'),
      APPLICATION_ORIGIN + fileKitPath(other),
      APPLICATION_ORIGIN + file,
    ]);
  });

  test('a stalled file page leaves time for another candidate under the shared deadline', async () => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    const budget = new AbortController();
    const first = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValueOnce(budget.signal)
      .mockReturnValueOnce(first.signal)
      .mockReturnValueOnce(new AbortController().signal);
    try {
      fetcher
        .mockResolvedValueOnce(pngResponse())
        .mockResolvedValueOnce(jpegResponse(bytes))
        .mockImplementationOnce((_url, init) => {
          first.abort();
          return Promise.reject(init?.signal?.reason ?? new Error('The first page did not receive its deadline'));
        })
        .mockResolvedValueOnce(pngResponse())
        .mockResolvedValueOnce(jpegResponse(bytes))
        .mockResolvedValueOnce(fileKit(other, filePath(bytes)))
        .mockResolvedValueOnce(jpegResponse(bytes));
      await expect(verify()).resolves.toBe(imagePath(other.id, 'jpg'));
      expect(timeout.mock.calls).toEqual([[45_000], [10_000], [10_000]]);
      expect(fetcher.mock.calls[7]?.[1]?.signal?.aborted).toBe(true);
      expect(fetcher.mock.calls[10]?.[1]?.signal?.aborted).toBe(false);
      budget.abort();
      expect(fetcher.mock.calls[10]?.[1]?.signal?.aborted).toBe(true);
    } finally {
      timeout.mockRestore();
    }
  });

  test('an unavailable file page reports an inconclusive check for the deployment retry', async () => {
    const { fetcher, verify, draft } = responses();
    draft.factions = [own];
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(await jpeg()))
      .mockResolvedValueOnce(new Response(null, { status: 504 }));
    await expect(verify()).rejects.toThrow('inconclusive');
  });

  test('fails after three published tokens without a file mapping', async () => {
    const { draft, fetcher, verify } = responses();
    const third = edition('c'.repeat(32), false);
    draft.factions.push(third, edition('d'.repeat(32), false));
    const bytes = await jpeg();
    for (const pick of [own, other, third]) {
      fetcher
        .mockResolvedValueOnce(pngResponse())
        .mockResolvedValueOnce(jpegResponse(bytes))
        .mockResolvedValueOnce(Response.json({ ...kitFor(pick), files: {} }));
    }
    await expect(verify()).rejects.toThrow('hashed JPEG');
    expect(fetcher).toHaveBeenCalledTimes(14);
  });

  test('missing source art on a later candidate cannot hide a missing mapping on a published token', async () => {
    const { fetcher, verify, kit } = responses();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(await jpeg()))
      .mockResolvedValueOnce(Response.json({ ...kit, files: {} }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(verify()).rejects.toThrow('hashed JPEG');
    expect(fetcher).toHaveBeenCalledTimes(10);
  });

  test.each([
    ['invalid map', () => Response.json({ ...kitFor(own), files: [] }), 'must be an object'],
    ['invalid file', () => Response.json({ ...kitFor(own), files: { [own.token]: null } }), 'hashed JPEG'],
    ['wrong kit', () => Response.json({ ...kitFor(other), files: {} }), 'both token faces'],
    ['missing endpoint', () => new Response(null, { status: 404 }), 'HTTP 404'],
  ] as const)('fails an invalid enriched kit without switching candidates (%s)', async (_label, invalid, failure) => {
    const { fetcher, verify } = responses();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(await jpeg()))
      .mockResolvedValueOnce(invalid());
    await expect(verify()).rejects.toThrow(failure);
    expect(fetcher).toHaveBeenCalledTimes(8);
  });

  test.each([
    ['wrong content', pngResponse, 'image/jpeg'],
    ['missing file', () => new Response(null, { status: 404 }), 'HTTP 404'],
    ['unavailable file', () => new Response(null, { status: 503 }), 'HTTP 503'],
  ] as const)('fails an invalid mapped file without switching candidates (%s)', async (_label, invalid, failure) => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(own, filePath(bytes)))
      .mockResolvedValueOnce(invalid());
    await expect(verify()).rejects.toThrow(failure);
    expect(fetcher).toHaveBeenCalledTimes(9);
  });

  test('rejects a valid token JPEG when its bytes differ from the hash in the URL', async () => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(own, tableFilePath('a'.repeat(64), 'jpg')))
      .mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).rejects.toThrow('SHA-256');
    expect(fetcher).toHaveBeenCalledTimes(9);
  });

  test.each([
    { LuaScriptState: 'private' },
    { ObjectStates: [hand, { Name: 'Deck' }] },
    { Hands: { Enable: false } },
    { LuaScript: script + ' local texture = "file:///cache/t.png"' },
    { LuaScript: script + ' local texture = "C:\\\\Games\\\\t.png"' },
    { LuaScript: `local api = "https://example.test${api}"` },
    { LuaScript: `local site = "${APPLICATION_ORIGIN}"` },
    { LuaScript: `local site = "${APPLICATION_ORIGIN}.example.test"\nlocal api = site .. "${api}"` },
    {
      LuaScript: `local help = "${APPLICATION_ORIGIN}"\nlocal site = "https://example.test"\nlocal api = site .. "${api}"`,
    },
    { LuaScript: `local help = "${APPLICATION_ORIGIN}${api}"\nlocal api = "https://example.test${api}"` },
    { LuaScript: `local home = "${APPLICATION_ORIGIN}"\nlocal api = "https://example.test${api}"` },
  ])('refuses a saved game or local preview', async (fields) => {
    const { fetcher, starter, verify } = responses();
    Object.assign(starter, fields);
    await expect(verify()).rejects.toThrow('TTS');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test.each([
    `local site = "${APPLICATION_ORIGIN}"\nlocal api = site .. "${api}"`,
    `local site="${APPLICATION_ORIGIN}"\n\n-- Catalogue\nlocal api=site.."${api}"`,
  ])('accepts a starter that joins the site and API path at run time (%#)', async (assignment) => {
    const { fetcher, starter, verify } = responses();
    starter.LuaScript = `${assignment}\nlocal label = "Seats:\\n"`;
    const bytes = await jpeg();
    fetcher
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(own, filePath(bytes)))
      .mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).resolves.toBe(imagePath(own.id, 'jpg'));
  });

  test('requires an attachment and a bounded OBJ with faces', async () => {
    await expect(
      verifyTtsStarter(Buffer.alloc(0), vi.fn<typeof fetch>().mockResolvedValue(Response.json({})))
    ).rejects.toThrow('save as');
    for (const body of ['<html>fallback</html>', mesh + ' '.repeat(64 * 1024)]) {
      const { starter } = responses();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json(starter, { headers: { 'Content-Disposition': attachment } }))
        .mockResolvedValueOnce(new Response(body));
      await expect(verifyTtsStarter(Buffer.from(JSON.stringify(starter)), fetcher)).rejects.toThrow('collider');
    }
  });

  test('checks catalogue IDs before using them in a request', async () => {
    const { fetcher, catalogue, verify } = responses();
    catalogue.rulesets[1].id = '../other';
    await expect(verify()).rejects.toThrow('playable');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  test('rejects a kit for a different edition', async () => {
    const { verify, kit } = responses();
    kit.tokenBack = other.tokenBack;
    await expect(verify()).rejects.toThrow('both token faces');
  });

  test('compares the starter bytes even when both files parse to the same save', async () => {
    const { starter, fetcher } = responses();
    const expected = Buffer.from(JSON.stringify(starter) + '\n');
    await expect(verifyTtsStarter(expected, fetcher)).rejects.toThrow('differs from the assembled release');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('tries another published faction when the first token has no source JPEG', async () => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    const file = filePath(bytes);
    fetcher
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(pngResponse())
      .mockResolvedValueOnce(jpegResponse(bytes))
      .mockResolvedValueOnce(fileKit(other, file))
      .mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).resolves.toBe(imagePath(other.id, 'jpg'));
    expect(fetcher.mock.calls.slice(5).map(([url, init]) => [url, init?.method])).toEqual([
      [APPLICATION_ORIGIN + imagePath(own.id, 'png'), 'GET'],
      [APPLICATION_ORIGIN + own.token.split('?')[0], 'HEAD'],
      [APPLICATION_ORIGIN + imagePath(other.id, 'png'), 'GET'],
      [APPLICATION_ORIGIN + imagePath(other.id, 'jpg'), 'GET'],
      [APPLICATION_ORIGIN + fileKitPath(other), 'GET'],
      [APPLICATION_ORIGIN + file, 'GET'],
    ]);
  });

  test('limits absent artwork to three published candidates', async () => {
    const { draft, fetcher, verify } = responses();
    draft.factions.push(edition('c'.repeat(32), false), edition('d'.repeat(32), false));
    fetcher.mockImplementation(async () => new Response(null, { status: 404 }));
    await expect(verify()).resolves.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(11);
  });

  test.each(['png', 'jpg'] as const)('fails a missing %s for a published token', async (format) => {
    const { fetcher, verify } = responses();
    if (format === 'jpg') {
      fetcher.mockResolvedValueOnce(pngResponse());
    }
    fetcher.mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValueOnce(new Response(null));
    await expect(verify()).rejects.toThrow(imagePath(own.id, format) + ' is missing for a published JPEG');
  });

  test('rejects a TTS token whose chroma channels use different sampling factors', async () => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    const frame = bytes.indexOf(Buffer.from('ffc2', 'hex'));
    expect(frame).toBeGreaterThan(0);
    /* Leave Cb at 1 by 1 and change only Cr to 2 by 1 in the frame header. */
    expect(bytes[frame + 14]).toBe(0x11);
    bytes[frame + 17] = 0x21;
    fetcher.mockResolvedValueOnce(pngResponse()).mockResolvedValueOnce(jpegResponse(bytes));
    await expect(verify()).rejects.toThrow('matching chroma sampling factors');
  });

  test.each([
    ['image/jpeg', () => pngResponse()],
    ['not a JPEG', () => jpegResponse(png)],
    ['progressive', async () => jpegResponse(await jpeg(600, 600, false))],
    ['600 by 600', async () => jpegResponse(await jpeg(600, 384))],
    ['600 by 600', async () => jpegResponse(await jpeg(384, 600))],
    ['600 by 600', async () => jpegResponse(await jpeg(384, 384))],
    ['incomplete', async () => jpegResponse((await jpeg()).subarray(0, -2))],
    ['HTTP 503', () => new Response(null, { status: 503 })],
  ] as const)('rejects unusable token JPEGs (%s)', async (error, makeResponse) => {
    const { fetcher, verify } = responses();
    fetcher.mockResolvedValueOnce(pngResponse()).mockResolvedValueOnce(await makeResponse());
    await expect(verify()).rejects.toThrow(error);
  });

  test('rejects a JPEG with a valid frame header and end marker but no scan', async () => {
    const { fetcher, verify } = responses();
    const bytes = await jpeg();
    const startOfScan = bytes.indexOf(Buffer.from('ffda', 'hex'));
    expect(startOfScan).toBeGreaterThan(0);
    const broken = Buffer.concat([bytes.subarray(0, startOfScan), bytes.subarray(-2)]);
    fetcher.mockResolvedValueOnce(pngResponse()).mockResolvedValueOnce(jpegResponse(broken));
    await expect(verify()).rejects.toThrow(imagePath(own.id, 'jpg') + ' could not be decoded');
  });

  test.each([
    [() => new Response(png, { headers: { 'Content-Type': 'text/html' } }), 'image/png'],
    [() => new Response('fallback', { headers: { 'Content-Type': 'image/png' } }), 'PNG'],
    [() => new Response(png.subarray(0, 24), { headers: { 'Content-Type': 'image/png' } }), 'incomplete'],
    [() => new Response(new Uint8Array(8 * 1024 * 1024 + 1)), 'exceeded'],
    [() => new Response(null, { status: 503 }), 'HTTP 503'],
  ] as const)('rejects unusable token responses', async (makeResponse, error) => {
    const { fetcher, verify } = responses();
    fetcher.mockResolvedValueOnce(makeResponse());
    await expect(verify()).rejects.toThrow(error);
  });
});

describe('production Rulebook smoke budget', () => {
  test.each(['0', '1'])('checks published HTML in exactly one request with %s metadata queries', async (queries) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('<section data-published-rulebook/>', {
        headers: { 'X-Public-Metadata-Queries': queries },
      })
    );
    await expect(verifyPublishedRulebookReader(fetcher)).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(`${APPLICATION_ORIGIN}/rulesets/dreamrules/rulebooks/dream-rulebook`, {
      redirect: 'error',
      signal: expect.any(AbortSignal),
    });
  });

  test.each([
    { queries: '2', html: '<section data-published-rulebook/>' },
    { queries: '1', html: '<main data-rulebook-reader-document/>' },
    { queries: '', html: '<section data-published-rulebook/>' },
  ])('refuses fallback and missing or excessive query counts', async ({ queries, html }) => {
    await expect(
      verifyPublishedRulebookReader(
        vi.fn<typeof fetch>().mockImplementation(
          async () =>
            new Response(html, {
              headers: { 'X-Public-Metadata-Queries': queries },
            })
        ),
        async () => {}
      )
    ).rejects.toThrow();
  });

  test('retries a transient reader failure within three requests', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValue(
        new Response('<section data-published-rulebook/>', { headers: { 'X-Public-Metadata-Queries': '1' } })
      );
    const pause = vi.fn(async () => {});
    await verifyPublishedRulebookReader(fetcher, pause);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
  });

  test('stops after three failed reader requests', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 503 }));
    await expect(verifyPublishedRulebookReader(fetcher, async () => {})).rejects.toThrow('unavailable');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});

describe('production homepage showcase budget', () => {
  test('checks only distinct editorial destinations with one query each', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async (url) =>
        url === `${APPLICATION_ORIGIN}/`
          ? new Response(
              '<a href="/rulesets/dreamrules">Rules</a><a href="/rulesets/dreamrules">Again</a><a href="/factions/space-orks">Orks</a><a href="https://external.example/">External</a>'
            )
          : new Response('<h1>Published content</h1>', { headers: { 'X-Public-Metadata-Queries': '1' } })
      );
    await verifyHomepageShowcases(fetcher);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `${APPLICATION_ORIGIN}/`,
      `${APPLICATION_ORIGIN}/rulesets/dreamrules`,
      `${APPLICATION_ORIGIN}/factions/space-orks`,
    ]);
    expect(fetcher.mock.calls[0]![1]?.redirect).toBe('error');
    for (const [, options] of fetcher.mock.calls.slice(1)) {
      expect(options?.redirect).toBe('manual');
    }
  });

  test("follows a faction's own address to its default variant, holding each hop to the budget", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<a href="/factions/space-orks">Orks</a>'))
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: '/factions/space-orks-original', 'X-Public-Metadata-Queries': '1' },
        })
      )
      .mockResolvedValueOnce(new Response('<h1>Orks</h1>', { headers: { 'X-Public-Metadata-Queries': '1' } }));
    await verifyHomepageShowcases(fetcher);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `${APPLICATION_ORIGIN}/`,
      `${APPLICATION_ORIGIN}/factions/space-orks`,
      `${APPLICATION_ORIGIN}/factions/space-orks-original`,
    ]);
  });

  test.each([
    ['a permanent move', 301, '/factions/space-orks-original'],
    ['a temporary move outside the faction', 302, '/factions/other-original'],
  ])('refuses a faction showcase with %s', async (_, status, location) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<a href="/factions/space-orks">Orks</a>'))
      .mockResolvedValue(new Response(null, { status, headers: { Location: location } }));
    await expect(verifyHomepageShowcases(fetcher)).rejects.toThrow('unavailable');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test("refuses a faction's default variant that redirects again", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<a href="/factions/space-orks">Orks</a>'))
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: '/factions/space-orks-original', 'X-Public-Metadata-Queries': '1' },
        })
      )
      .mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { Location: '/factions/space-orks-original-2', 'X-Public-Metadata-Queries': '1' },
        })
      );
    await expect(verifyHomepageShowcases(fetcher)).rejects.toThrow('unavailable');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  test.each([302, 404, 503])('refuses an unavailable or moved showcase with HTTP %i', async (status) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<a href="/rulesets/dreamrules">Rules</a>'))
      .mockResolvedValue(new Response(null, { status }));
    await expect(verifyHomepageShowcases(fetcher)).rejects.toThrow('unavailable');
  });

  test('refuses a showcase exceeding its metadata budget', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<a href="/rulesets/dreamrules">Rules</a>'))
      .mockResolvedValue(new Response(null, { headers: { 'X-Public-Metadata-Queries': '2' } }));
    await expect(verifyHomepageShowcases(fetcher)).rejects.toThrow('metadata query budget');
  });

  test.each([0, 17])('refuses %i destinations before fetching records', async (count) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(Array.from({ length: count }, (_, i) => `<a href="/rulesets/showcase-${i}">Rules</a>`).join(''))
      );
    await expect(verifyHomepageShowcases(fetcher)).rejects.toThrow('one to 16');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

test('PR CI rehearses the runtime; deployment assembles, then omits raster copies before the exact release', () => {
  const readWorkflow = (name: string) =>
    parse(readFileSync(path.resolve(import.meta.dirname, `../.github/workflows/${name}`), 'utf8'));
  const runs = (job: { steps: { run?: string }[] }) => job.steps.map((step) => step.run ?? '');
  const rehearsalCommand = 'bun run scripts/verify-application-runtime-local.ts';
  /* Main only takes merges whose PR checks passed on an up-to-date branch, so the PR rehearsal covers the deployed tree. */
  const publisherRelease = readWorkflow('reusable-verify.yml').jobs.publisher_release;
  const rehearsalStep = publisherRelease.steps.find((step: { run?: string }) => step.run === rehearsalCommand);
  expect(publisherRelease.if).toBe('${{ !inputs.hosted_only && !inputs.draft }}');
  /* Skipped only when an earlier pass verified identical publisher inputs (scripts/lib/ci-job-inputs.ts). */
  expect(rehearsalStep?.if).toBe("steps.prior.outputs.reuse != 'true'");
  const commands = runs(readWorkflow('deploy-main.yml').jobs.deploy);
  const assembly = commands.indexOf('bun run publisher:assets');
  const omission = commands.indexOf('bun run publisher:omit-static-rasters');
  const exactRelease = commands.indexOf('bun run publisher:release:dry-run');
  expect(commands).not.toContain(rehearsalCommand);
  expect(assembly).toBeGreaterThan(-1);
  expect(omission).toBeGreaterThan(assembly);
  expect(exactRelease).toBeGreaterThan(omission);
  expect(commands.some((command: string) => command.includes('retain-assets'))).toBe(false);
});

test('deployment restores the proved variant entries before publishing skips them', () => {
  const workflow = parse(
    readFileSync(path.resolve(import.meta.dirname, '../.github/workflows/deploy-main.yml'), 'utf8')
  );
  const steps: { name?: string; run?: string; uses?: string; with?: Record<string, string> }[] =
    workflow.jobs.deploy.steps;
  const restore = steps.findIndex(
    (step) => step.uses?.startsWith('actions/cache/restore@') && step.name?.includes('variant entries')
  );
  const publish = steps.findIndex((step) => step.run?.includes('bun run media:publish --rotated-token'));
  const workerDeploy = steps.findIndex((step) => step.run?.includes('--config workers/publisher/wrangler.jsonc --tag'));
  const previous = steps.findIndex((step) => step.run?.includes('bun run ./scripts/publish-table-files.ts --live'));
  const tableFiles = steps.findIndex((step) => step.run?.trim().endsWith('bun run ./scripts/publish-table-files.ts'));
  const smoke = steps.findIndex((step) => step.run?.includes('publisher-deployment-contract.ts smoke'));
  const verify = steps.findIndex((step) => step.run?.includes('bun run media:publish --verify'));
  const save = steps.findIndex((step) => step.uses?.startsWith('actions/cache/save@'));
  expect(restore).toBeGreaterThan(-1);
  /* The record must be the one the verify step saves, at the path media-publish.ts reads by default. */
  expect(steps[restore].with?.path).toBe('.cache/media-verified');
  expect(steps[restore].with?.['restore-keys']).toBe('media-verified-');
  expect(steps[restore].with?.key).toBe('media-verified-${{ github.run_id }}-${{ github.run_attempt }}');
  expect(steps[save].with).toMatchObject({ path: steps[restore].with?.path, key: steps[restore].with?.key });
  expect(publish).toBeGreaterThan(restore);
  expect(previous).toBeGreaterThan(publish);
  expect(workerDeploy).toBeGreaterThan(previous);
  expect(tableFiles).toBeGreaterThan(workerDeploy);
  expect(steps[tableFiles].run).toContain('MEDIA_PUBLISH_TOKEN="$(cat "$RUNNER_TEMP/media-publish-token")"');
  expect(smoke).toBeGreaterThan(tableFiles);
  expect(verify).toBeGreaterThan(smoke);
  expect(save).toBeGreaterThan(verify);
});
