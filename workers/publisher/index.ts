import { publisherFailureFields } from '../../src/shared/asset-publishing/publisher-diagnostics';
import { arrakisBoardDataHref } from '../../src/shared/boards/arrakisOfficial';
import { HOMEPAGE_ACCOUNT_CUTOFF_PATH } from '../../src/shared/homepage/protocol';
import { MONITORING_TUNNEL_PATH } from '../../src/shared/monitoring';
import { playGamePathPattern } from '../../src/shared/play/callbacks';
import type { PublicPageRequestContext } from '../../src/shared/publicPageRequest';
import { matchRulebookHtmlPath } from '../../src/shared/rulebooks/editionArtifacts';
import { TABLE_FILE_PREFIX, TABLE_FILE_RESOLVE_PATH } from '../../src/shared/tableFiles';
import { biddingPathPattern } from '../../src/shared/tools/biddingTransport';
import { applicationReleaseIdentity, handleApplicationRequest } from './application';
import { handleArrakisBoardRequest } from './arrakis-board';
import { handleAuthRequest } from './auth';
import { openPublisherBrowser } from './browser';
import { handleBundleAssetRequest } from './bundle-assets';
import { handleCaptureRoute } from './capture-route';
import { EXECUTOR_REQUEST_MARGIN_MS, MAX_ASSIGNED_ITEMS, parsePublisherConfig } from './config';
import { ConvexPublisherClient } from './convex';
import { handlePublicAssetRequest } from './delivery';
import { executeItemList } from './executor';
import { imagesJpegEncoder } from './image-encode';
import { handleMediaVariantRequest } from './media';
import { handleLegacyMediaRequest, mediaFetcher } from './media-legacy';
import { handleMediaPackRequest } from './media-pack';
import { handleMediaReleaseRequest } from './media-release';
import { handleMediaSourceRequest } from './media-source';
import { handlePublicDiscovery } from './public-discovery';
import { handlePublishedThumbnailRequest } from './published-thumbnail';
import { RENDERER_IDENTITY } from './renderer-identity';
import { observePublisherRequest } from './request-telemetry';
import { handleRulebookHtmlRequest } from './rulebook-html-delivery';
import { executeRulebookHtmlWork } from './rulebook-html-executor';
import { executeRulebookPdfWork } from './rulebook-pdf-executor';
import { handleSocialImageRequest } from './social-image';
import { resolveTableArt } from './table-art';
import { handleTableFile } from './table-files';
import { recoverTableImages, stageTableImage } from './table-publication';
import { handleTableResolve } from './table-resolve';
import type { ResolveTableArt } from './table-resolve';
import { handleTableUpload, readBundledTableFile } from './table-upload';
import { boundedPublisherTelemetryEvent, publisherBuildIdentity } from './telemetry';
import { handleTtsRequest } from './tts';
import { handleTtsImage } from './tts-images';
import { handleTtsShield } from './tts-shield';
import { handleTtsSkin } from './tts-skin';
import { handleUserImageIngest, handleUserImageRequest } from './user-images';

function log(event: Record<string, unknown>): void {
  console.log(JSON.stringify(boundedPublisherTelemetryEvent(event)));
}

function logError(event: Record<string, unknown>): void {
  console.error(JSON.stringify(boundedPublisherTelemetryEvent(event)));
}

function client(env: Env, executorBaseUrl: string) {
  return new ConvexPublisherClient({
    executorBaseUrl,
    executorToken: env.ASSET_PUBLISHER_EXECUTOR_SECRET,
  });
}

function isReservedWorkerPath(pathname: string): boolean {
  return (
    pathname === '/__asset-publisher' ||
    pathname.startsWith('/__asset-publisher/') ||
    pathname === '/published' ||
    pathname.startsWith('/published/') ||
    pathname === '/publisher-capture' ||
    pathname === '/publisher-capture.html' ||
    pathname.startsWith('/publisher-capture/') ||
    pathname === '/__user-images' ||
    pathname.startsWith('/__user-images/')
  );
}

function reservedNotFound(): Response {
  return Response.json(
    { error: 'Not found' },
    { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }
  );
}

function createsBiddingTable(request: Request, url: URL): boolean {
  return request.method === 'POST' && !url.search && biddingPathPattern.exec(url.pathname)?.[2] === 'create';
}

async function allowGameIngress(request: Request, url: URL, env: Env): Promise<boolean> {
  if (request.method === 'GET' && url.pathname === '/__play/health' && !url.search) {
    return true;
  }
  // Only a path the game Worker would route counts as a callback, so a malformed one cannot
  // borrow the callback counter's budget.
  const operation = request.method === 'POST' && !url.search ? playGamePathPattern.exec(url.pathname)?.[2] : undefined;
  const callback =
    (operation !== undefined && operation !== 'socket') ||
    (request.method === 'POST' && !url.search && url.pathname === HOMEPAGE_ACCOUNT_CUTOFF_PATH);
  const clientIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (createsBiddingTable(request, url) && !(await env.BIDDING_CREATION_RATE_LIMIT.limit({ key: clientIp })).success) {
    return false;
  }
  // Error reports and replay segments come in bursts; their own counter keeps them from spending the player's reconnects.
  const monitoring = request.method === 'POST' && !url.search && url.pathname === MONITORING_TUNNEL_PATH;
  const bucket = monitoring ? 'monitoring' : callback ? 'callback' : 'connect';
  const result = await env.PLAY_INGRESS_RATE_LIMIT.limit({ key: `${bucket}:${clientIp}` });
  return result.success;
}

async function handleGameIngress(request: Request, url: URL, env: Env): Promise<Response | null> {
  if (url.pathname !== '/__play' && !url.pathname.startsWith('/__play/')) {
    return null;
  }
  if (url.origin !== env.PUBLIC_BASE_URL) {
    return reservedNotFound();
  }
  if (!(await allowGameIngress(request, url, env))) {
    return Response.json(
      { error: 'Too many game requests.' },
      {
        status: 429,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': createsBiddingTable(request, url) ? '60' : '10' },
      }
    );
  }
  const response = await env.GAME_SERVICE.fetch(new Request(request, { redirect: 'manual' }));
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    return Response.json(
      { error: 'Game service unavailable.' },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
  return response;
}

/** The `/__media` namespace: the release ledger, the variant packs, then originals, which answer 404 for anything else under it. */
async function handleMediaNamespaceRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response | null> {
  return (
    (await handleMediaReleaseRequest(request, env)) ??
    (await handleMediaPackRequest(request, env, { ctx })) ??
    (await handleTableUpload(request, env)) ??
    (await handleMediaSourceRequest(request, env))
  );
}

async function handleRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const bundleAsset = await handleBundleAssetRequest(request, url, env.ASSETS);
  if (bundleAsset) {
    return bundleAsset;
  }
  const auth = await handleAuthRequest(request, env);
  if (auth) {
    return auth;
  }
  const game = await handleGameIngress(request, url, env);
  if (game) {
    return game;
  }
  const arrakisBoard = await handleArrakisBoardRequest(request, env, caches.default);
  if (arrakisBoard) {
    return arrakisBoard;
  }
  const discovery = await handlePublicDiscovery(request, env, {
    storage: caches.default,
    release: applicationReleaseIdentity(env),
  });
  if (discovery) {
    return discovery;
  }
  const socialImage = await handleSocialImageRequest(request, env, undefined, {
    storage: caches.default,
    release: applicationReleaseIdentity(env),
  });
  if (socialImage) {
    return socialImage;
  }
  const publicAssetRequest = (assetRequest: Request, tableRead?: 'source' | 'file') =>
    handlePublicAssetRequest(assetRequest, env, ctx, {
      tableRead,
      publicBaseUrl: env.PUBLIC_BASE_URL,
      rulebookHtmlClient: client(env, env.CONVEX_EXECUTOR_BASE_URL),
      rulebookIllustrationClient: client(env, env.CONVEX_EXECUTOR_BASE_URL),
      illustrationAssets: mediaFetcher(env, { ctx }),
      rulebookPdfClient: client(env, env.CONVEX_EXECUTOR_BASE_URL),
      componentClient: client(env, env.CONVEX_EXECUTOR_BASE_URL),
    });
  if (url.pathname.startsWith(TABLE_FILE_PREFIX) && url.pathname !== TABLE_FILE_RESOLVE_PATH) {
    return handleTableFile(request, env.ASSET_BUCKET, {
      ctx,
      fallback: () => readBundledTableFile(request, env),
    });
  }
  const cache = { storage: caches.default, release: applicationReleaseIdentity(env) };
  const original = async (source: Request, preferTableFile = false) => {
    const target = new URL(source.url);
    if (target.pathname.startsWith('/user-images/')) {
      return handleUserImageRequest(source, env, ctx);
    }
    if (target.searchParams.has('w')) {
      return handlePublishedThumbnailRequest(source, ctx, (image) => publicAssetRequest(image, 'source'), {
        images: env.IMAGES,
      });
    }
    return publicAssetRequest(source, preferTableFile ? 'file' : 'source');
  };
  const art = { ASSET_BUCKET: env.ASSET_BUCKET, IMAGES: env.IMAGES, original };
  const resolve: ResolveTableArt = (paths, signal, onFile) =>
    resolveTableArt(paths, art, cache, url.origin, signal, onFile);
  if (url.pathname === TABLE_FILE_RESOLVE_PATH) {
    return handleTableResolve(request, resolve);
  }
  if (url.pathname.startsWith('/api/tts/')) {
    if (url.pathname.startsWith('/api/tts/v1/shield')) {
      return await handleTtsShield(request, env, cache, { readToken: publicAssetRequest, ctx });
    }
    if (url.pathname.startsWith('/api/tts/v1/skins/')) {
      return await handleTtsSkin(request, env, cache, publicAssetRequest);
    }
    if (url.pathname.startsWith('/api/tts/v1/covers/')) {
      const original = (source: Request) => handleUserImageRequest(source, env, ctx);
      return await handleTtsImage(request, { IMAGES: env.IMAGES, original }, cache);
    }
    if (url.pathname.startsWith('/api/tts/v1/images/')) {
      return await handleTtsImage(request, { IMAGES: env.IMAGES, original: publicAssetRequest }, cache);
    }
    return await handleTtsRequest(request, env, cache, fetch, {
      resolve,
      async renderCustomSkin(outline, textures, signal) {
        const { renderCustomSkin } = await import('./tts-custom-skin-render');
        return renderCustomSkin(outline, textures, original, signal);
      },
      shield: (path, signal) =>
        handleTtsShield(new Request(new URL(path, url.origin), { signal }), env, cache, {
          readToken: publicAssetRequest,
          ctx,
        }),
    });
  }
  const thumbnail = await handlePublishedThumbnailRequest(request, ctx, publicAssetRequest, { images: env.IMAGES });
  if (thumbnail) {
    return thumbnail;
  }
  const publicAsset = await publicAssetRequest(request);
  if (publicAsset) {
    return publicAsset;
  }
  const mediaVariant = await handleMediaVariantRequest(request, env, { ctx });
  if (mediaVariant) {
    return mediaVariant;
  }
  const legacyMedia = await handleLegacyMediaRequest(request, env, { ctx });
  if (legacyMedia) {
    return legacyMedia;
  }
  const mediaNamespace = await handleMediaNamespaceRequest(request, env, ctx);
  if (mediaNamespace) {
    return mediaNamespace;
  }
  const userImage = await handleUserImageRequest(request, env, ctx);
  if (userImage) {
    return userImage;
  }
  const ingest = await handleUserImageIngest(request, env);
  if (ingest) {
    return ingest;
  }
  const capture = await handleCaptureRoute(request, env);
  if (capture) {
    return capture;
  }
  const pathname = url.pathname;
  if (pathname === '/__asset-publisher/health') {
    const identity = publisherBuildIdentity(env.CF_VERSION_METADATA, env.GIT_SHA);
    return Response.json(
      {
        ok: true,
        maxItems: MAX_ASSIGNED_ITEMS,
        schedule: '*/5 * * * *',
        application: { release: applicationReleaseIdentity(env), serverRendering: true },
        rendererIdentity: RENDERER_IDENTITY,
        identity,
      },
      { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }
    );
  }
  if (isReservedWorkerPath(pathname)) {
    return reservedNotFound();
  }
  const application = await handleApplicationRequest(
    request,
    env,
    async (anonymousRequest) => {
      const { default: server } = await import('application-ssr-runtime');
      const context: PublicPageRequestContext = {
        arrakisBoardFetch: (revision) =>
          handleArrakisBoardRequest(
            new Request(new URL(arrakisBoardDataHref(revision), env.PUBLIC_BASE_URL)),
            env,
            caches.default
          ),
        publishedRulebookFetch: async (href) => {
          const route = matchRulebookHtmlPath(href);
          if (route?.kind !== 'edition') {
            return reservedNotFound();
          }
          return handleRulebookHtmlRequest(new Request(new URL(href, env.PUBLIC_BASE_URL)), route, {
            bucket: env.ASSET_BUCKET,
            client: client(env, env.CONVEX_EXECUTOR_BASE_URL),
            publicBaseUrl: env.PUBLIC_BASE_URL,
          });
        },
      };
      return await server.fetch(anonymousRequest, { context });
    },
    { storage: caches.default, release: applicationReleaseIdentity(env) }
  );
  return application ?? env.ASSETS.fetch(request);
}

const publisherWorker = {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return observePublisherRequest(request, env, () => handleRequest(request, env, ctx));
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    controller.noRetry();
    const invocationId = crypto.randomUUID();
    try {
      const config = parsePublisherConfig(env);
      const publisher = client(env, config.convexExecutorBaseUrl);
      const rulebookHtmlItems = await publisher.takeRulebookArtifactWork(
        'html',
        Date.now() + EXECUTOR_REQUEST_MARGIN_MS
      );
      const rulebookHtmlExecution = await executeRulebookHtmlWork(rulebookHtmlItems, {
        bucket: env.ASSET_BUCKET,
        client: publisher,
        publicBaseUrl: config.publicBaseUrl,
        rendererIdentity: RENDERER_IDENTITY,
      });
      const rulebookPdfItems = await publisher.takeRulebookArtifactWork('pdf', Date.now() + EXECUTOR_REQUEST_MARGIN_MS);
      const rulebookPdfExecution = await executeRulebookPdfWork(config, rulebookPdfItems, {
        bucket: env.ASSET_BUCKET,
        client: publisher,
        openBrowser: async () => await openPublisherBrowser(env.BROWSER, config.captureBaseUrl),
        rendererIdentity: RENDERER_IDENTITY,
      });
      const pendingImages = await recoverTableImages(env.ASSET_BUCKET, publisher);
      const work = await publisher.takeWork(Date.now() + EXECUTOR_REQUEST_MARGIN_MS, pendingImages);
      if (work.status === 'empty') {
        log({
          event: 'asset_publisher_cron',
          invocationId,
          scheduledTime: controller.scheduledTime,
          result: rulebookHtmlExecution.assigned === 0 && rulebookPdfExecution.assigned === 0 ? 'empty' : 'completed',
          reason: work.reason,
          recovered: work.recovered,
          rulebookHtmlAssigned: rulebookHtmlExecution.assigned,
          rulebookHtmlCompleted: rulebookHtmlExecution.completed,
          rulebookHtmlFailed: rulebookHtmlExecution.failed,
          rulebookHtmlMissing: rulebookHtmlExecution.missing,
          rulebookHtmlReused: rulebookHtmlExecution.reused,
          rulebookPdfAssigned: rulebookPdfExecution.assigned,
          rulebookPdfBatches: rulebookPdfExecution.batches,
          rulebookPdfPages: rulebookPdfExecution.pages,
          rulebookPdfCompleted: rulebookPdfExecution.completed,
          rulebookPdfDeferred: rulebookPdfExecution.deferred,
          rulebookPdfFailed: rulebookPdfExecution.failed,
          rulebookPdfMissing: rulebookPdfExecution.missing,
          rulebookPdfReused: rulebookPdfExecution.reused,
          rulebookPdfBrowserSessionId: rulebookPdfExecution.browserSessionId,
        });
        return;
      }
      const execution = await executeItemList(config, work.items, {
        bucket: env.ASSET_BUCKET,
        client: publisher,
        openBrowser: async () => await openPublisherBrowser(env.BROWSER, config.captureBaseUrl),
        encodeJpeg: imagesJpegEncoder(env.IMAGES),
        stageImage: stageTableImage(env.ASSET_BUCKET, env.IMAGES),
      });
      log({
        event: 'asset_publisher_cron',
        invocationId,
        scheduledTime: controller.scheduledTime,
        result: 'completed',
        recovered: work.recovered,
        rulebookHtmlAssigned: rulebookHtmlExecution.assigned,
        rulebookHtmlCompleted: rulebookHtmlExecution.completed,
        rulebookHtmlFailed: rulebookHtmlExecution.failed,
        rulebookHtmlMissing: rulebookHtmlExecution.missing,
        rulebookHtmlReused: rulebookHtmlExecution.reused,
        rulebookPdfAssigned: rulebookPdfExecution.assigned,
        rulebookPdfBatches: rulebookPdfExecution.batches,
        rulebookPdfPages: rulebookPdfExecution.pages,
        rulebookPdfCompleted: rulebookPdfExecution.completed,
        rulebookPdfDeferred: rulebookPdfExecution.deferred,
        rulebookPdfFailed: rulebookPdfExecution.failed,
        rulebookPdfMissing: rulebookPdfExecution.missing,
        rulebookPdfReused: rulebookPdfExecution.reused,
        rulebookPdfBrowserSessionId: rulebookPdfExecution.browserSessionId,
        ...execution,
      });
    } catch (error) {
      logError({
        event: 'asset_publisher_cron',
        invocationId,
        scheduledTime: controller.scheduledTime,
        result: 'failed',
        ...publisherFailureFields(error),
      });
      throw error;
    }
  },
} satisfies ExportedHandler<Env>;

export default publisherWorker;
