import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { PUBLICATION_MAX_PICKUP } from '../src/shared/asset-publishing/publication';
import { compareCodeUnits } from '../src/shared/compareText';
import { PUBLISHER_RENDERER_CONTRACT } from '../workers/publisher/renderer-contract';
import { rendererManifest } from '../workers/publisher/renderer-manifest.generated';
import { assertActiveDeployment } from './cloudflare-deployment';

export const PUBLISHER_WORKER_NAME = 'faction-sheet-asset-publisher';
export const PUBLISHER_BUCKET_NAME = 'tanstack-start-faction-sheet-assets';
export const USER_IMAGE_BUCKET_NAME = 'dunezone-user-images';
export const MEDIA_SOURCE_BUCKET_NAME = 'dunezone-media-src';
export const MEDIA_BUCKET_NAME = 'dunezone-media';
export const MEDIA_RELEASES_BUCKET_NAME = 'dunezone-media-releases';
export const PUBLISHER_ORIGIN = 'https://faction-sheet-asset-publisher.ndelangen.workers.dev';
export const APPLICATION_ORIGIN = 'https://dune.zone';
export const PUBLISHER_PRODUCTION_CONVEX_URL = 'https://exuberant-finch-263.eu-west-1.convex.cloud';

const CONFIG_PATH = path.resolve(process.cwd(), 'workers/publisher/wrangler.jsonc');
const PUBLISHER_CONVEX_SITE_ORIGIN = 'https://exuberant-finch-263.eu-west-1.convex.site';
const PUBLISHER_CRON = '*/5 * * * *';
const REQUIRED_SECRETS = ['ASSET_PUBLISHER_EXECUTOR_SECRET', 'MEDIA_PUBLISH_TOKEN', 'MEDIA_UPLOAD_TOKEN'];

export async function verifyPublicAuthRouting(
  fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch
): Promise<void> {
  const request = (url: string, method: string) =>
    fetcher(url, {
      method,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
  for (const provider of ['google', 'discord']) {
    const signIn = await request(`${APPLICATION_ORIGIN}/auth/signin/${provider}`, 'POST');
    try {
      invariant(signIn.status === 405, `The ${provider} sign-in route returned HTTP ${signIn.status} instead of 405`);
      invariant(signIn.headers.get('Allow') === 'GET', `The ${provider} sign-in route must allow GET only`);
      invariant(signIn.headers.get('Cache-Control') === 'no-store', `The ${provider} sign-in route must not be cached`);
    } finally {
      await signIn.body?.cancel();
    }

    /* A provider cancellation exercises the upstream callback without a verifier, credentials or an account. */
    const response = await request(`${APPLICATION_ORIGIN}/auth/callback/${provider}?error=access_denied`, 'GET');
    try {
      invariant(
        response.status === 302,
        `The ${provider} callback returned HTTP ${response.status} instead of the cancellation redirect`
      );
      const destination = response.headers.get('Location');
      invariant(destination !== null, `The ${provider} cancellation must return a destination`);
      invariant(
        new URL(destination).href === `${APPLICATION_ORIGIN}/`,
        `The ${provider} cancellation must return home`
      );
      invariant(response.headers.get('Cache-Control') === 'no-store', `The ${provider} callback must not be cached`);
    } finally {
      await response.body?.cancel();
    }
  }
}

async function checkPublishedRulebookReader(fetcher: typeof fetch): Promise<void> {
  const response = await fetcher(`${APPLICATION_ORIGIN}/rulesets/dreamrules/rulebooks/dream-rulebook`, {
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
  try {
    invariant(response.status === 200, 'Published Rulebook reader is unavailable');
    const queries = response.headers.get('X-Public-Metadata-Queries');
    invariant(queries === '0' || queries === '1', 'Published Rulebook reader exceeded its one metadata query budget');
    invariant(
      (await response.text()).includes('data-published-rulebook'),
      'Published Rulebook reader used renderer fallback'
    );
  } finally {
    if (!response.bodyUsed) {
      await response.body?.cancel();
    }
  }
}

/** A healthy reader costs one request; three attempts bound transient errors and edge propagation. */
export async function verifyPublishedRulebookReader(
  fetcher: typeof fetch = fetch,
  pause: () => Promise<void> = () => delay(1000)
): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await checkPublishedRulebookReader(fetcher);
      return;
    } catch (error) {
      if (attempt === 2) {
        throw error;
      }
      await pause();
    }
  }
}

/* The homepage links each of its faction tokens (six base factions and the Space Orks) besides its showcase cards, so the selection is larger than eight. */
const MAX_HOMEPAGE_SHOWCASES = 16;

/** Follow the homepage's small editorial selection without crawling catalogues or rendering social images. */
export async function verifyHomepageShowcases(fetcher: typeof fetch = fetch): Promise<void> {
  const homepage = await fetcher(`${APPLICATION_ORIGIN}/`, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  invariant(homepage.status === 200, 'The homepage is unavailable');
  const html = await homepage.text();
  const links = [
    ...new Set(
      [...html.matchAll(/<a[^>]+href="([^"]+)"/g)]
        .map((match) => match[1]!)
        .filter((href) => /^\/(?:(?:factions|groups|rulesets)|assets\/[^/?]+)\/(?!create(?:\/|$))[^/?]+\/?$/.test(href))
    ),
  ];
  invariant(
    links.length > 0 && links.length <= MAX_HOMEPAGE_SHOWCASES,
    `Homepage showcase verification requires one to ${MAX_HOMEPAGE_SHOWCASES} destinations`
  );
  for (const href of links) {
    const variant = await verifyShowcaseHop(fetcher, href, true);
    if (variant) {
      await verifyShowcaseHop(fetcher, variant, false);
    }
  }
}

/*
 * A faction's own address leads to its default variant with a temporary redirect (#2909), so a showcase naming a faction takes one hop to a variant under it.
 * Any other redirect, such as a permanent one from a former address, means the homepage names a stale address.
 * Each hop answers within the one metadata query budget. Returns the variant's address when the showcase hopped to one.
 */
async function verifyShowcaseHop(fetcher: typeof fetch, href: string, mayLeadToVariant: boolean) {
  const response = await fetcher(`${APPLICATION_ORIGIN}${href}`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  });
  try {
    const faction = /^\/factions\/([^/?]+)\/?$/.exec(href)?.[1];
    const location = response.headers.get('Location');
    const variant =
      mayLeadToVariant && faction && response.status === 302 && location?.startsWith(`/factions/${faction}-`)
        ? location
        : null;
    invariant(response.status === 200 || variant, `Homepage showcase ${href} is unavailable`);
    const queries = response.headers.get('X-Public-Metadata-Queries');
    invariant(queries === '0' || queries === '1', `Homepage showcase ${href} exceeded its one metadata query budget`);
    return variant;
  } finally {
    await response.body?.cancel();
  }
}

type JsonObject = Record<string, unknown>;

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function object(value: unknown, name: string): JsonObject {
  invariant(value !== null && typeof value === 'object' && !Array.isArray(value), `${name} must be an object`);
  return value as JsonObject;
}

function exactJson(actual: unknown, expected: unknown, name: string): void {
  invariant(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${name} does not match the reviewed production contract`
  );
}

function requiredEnvironment(environment: NodeJS.ProcessEnv, name: string): string {
  const value = environment[name];
  invariant(typeof value === 'string' && value.trim().length > 0, `${name} is required`);
  return value;
}

function absoluteHttpsUrl(value: string, name: string): URL {
  const url = new URL(value);
  invariant(url.protocol === 'https:', `${name} must use HTTPS`);
  invariant(!url.username && !url.password && !url.hash, `${name} must not contain credentials or a fragment`);
  return url;
}

export function readPublisherConfig(): JsonObject {
  return JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) as JsonObject;
}

export function validatePublisherDeployContract(config: JsonObject, environment: NodeJS.ProcessEnv): void {
  const githubSha = requiredEnvironment(environment, 'GITHUB_SHA');
  invariant(/^[0-9a-f]{40}$/.test(githubSha), 'GITHUB_SHA must be a full lowercase Git commit SHA');
  invariant(
    requiredEnvironment(environment, 'GITHUB_REF') === 'refs/heads/main',
    'Publisher deploys are restricted to refs/heads/main'
  );
  invariant(
    /^[0-9a-f]{32}$/.test(requiredEnvironment(environment, 'CLOUDFLARE_ACCOUNT_ID')),
    'CLOUDFLARE_ACCOUNT_ID must be a 32-character account ID'
  );
  requiredEnvironment(environment, 'CLOUDFLARE_API_TOKEN');
  const convexUrl = absoluteHttpsUrl(requiredEnvironment(environment, 'VITE_CONVEX_URL'), 'VITE_CONVEX_URL');
  invariant(
    convexUrl.href === `${PUBLISHER_PRODUCTION_CONVEX_URL}/`,
    'VITE_CONVEX_URL must be the exact production Convex deployment URL'
  );

  invariant(config.name === PUBLISHER_WORKER_NAME, 'Worker name changed unexpectedly');
  invariant(config.main === './index.ts', 'Worker entrypoint changed unexpectedly');
  invariant(config.workers_dev === true, 'workers.dev must remain enabled');
  invariant(config.preview_urls === false, 'preview URLs must remain disabled');
  invariant(
    config.upload_source_maps === false,
    "Source map upload must stay off: the bundle's maps exceed Cloudflare's 60 MiB total per Worker version"
  );
  exactJson(config.define, { 'process.env.NODE_ENV': '"production"' }, 'application runtime mode');
  exactJson(
    config.routes,
    [{ pattern: new URL(APPLICATION_ORIGIN).hostname, custom_domain: true }],
    'application Custom Domain'
  );
  invariant(!('route' in config), 'The singular route form is not allowed');
  exactJson(
    config.assets,
    {
      directory: './dist',
      binding: 'ASSETS',
      html_handling: 'none',
      not_found_handling: 'single-page-application',
      run_worker_first: [
        '/',
        '/auth/signin',
        '/auth/signin/*',
        '/auth/callback',
        '/auth/callback/*',
        '/__asset-publisher',
        '/__asset-publisher/*',
        '/social',
        '/social/*',
        '/published',
        '/published/*',
        '/publisher-capture',
        '/publisher-capture.html',
        '/publisher-capture/*',
        '/user-images',
        '/user-images/*',
        '/__user-images',
        '/__user-images/*',
        '/__media',
        '/__media/*',
        '/m',
        '/m/*',
        '/image',
        '/image/*',
        '/web',
        '/web/*',
        '/vector/logo/*',
        '/__play',
        '/__play/*',
        '/play',
        '/play/*',
        '/sitemap*',
        '/data/arrakis-board/*',
        '/factions',
        '/factions/*',
        '/rulesets',
        '/rulesets/*',
        '/profiles',
        '/profiles/*',
        '/groups/*',
        '/assets',
        '/assets/*',
        '/glossary',
        '/glossary/*',
        '/contributing',
        '/contributing/*',
        '/faq',
        '/faq/*',
        '/future-plans',
        '/future-plans/*',
        '/tools',
        '/tools/*',
        '/privacy',
        '/privacy/*',
        '/changelog',
        '/changelog/*',
        '/blog',
        '/blog/*',
        '/create',
        '/create/*',
        '/tutorial',
        '/tutorial/*',
        '/media',
        '/media/*',
        '/public/*',
      ],
    },
    'Static Assets routing'
  );

  const vars = object(config.vars, 'vars');
  exactJson(
    vars,
    {
      PUBLIC_BASE_URL: APPLICATION_ORIGIN,
      USER_IMAGE_PUBLIC_BASE_URL: APPLICATION_ORIGIN,
      CAPTURE_BASE_URL: PUBLISHER_ORIGIN,
      CONVEX_EXECUTOR_BASE_URL: `${PUBLISHER_CONVEX_SITE_ORIGIN}/asset-publishing/executor`,
      CONVEX_AUTH_BASE_URL: PUBLISHER_CONVEX_SITE_ORIGIN,
      CONVEX_RENDER_URL: `${PUBLISHER_CONVEX_SITE_ORIGIN}/asset-publishing/render`,
      CONVEX_CLOUD_BASE_URL: PUBLISHER_PRODUCTION_CONVEX_URL,
      GIT_SHA: 'development',
      WORK_WINDOW_MS: '240000',
      BROWSER_CAPTURE_TIMEOUT_MS: '45000',
      BROWSER_CLEANUP_GRACE_MS: '15000',
      PDF_MAX_BYTES: '8000000',
    },
    'scheduled Worker variables'
  );
  exactJson(config.triggers, { crons: [PUBLISHER_CRON] }, 'Cron configuration');
  exactJson(
    config.r2_buckets,
    [
      { binding: 'ASSET_BUCKET', bucket_name: PUBLISHER_BUCKET_NAME },
      { binding: 'USER_IMAGE_BUCKET', bucket_name: USER_IMAGE_BUCKET_NAME },
      { binding: 'MEDIA_SOURCE_BUCKET', bucket_name: MEDIA_SOURCE_BUCKET_NAME },
      { binding: 'MEDIA_BUCKET', bucket_name: MEDIA_BUCKET_NAME },
      { binding: 'MEDIA_RELEASES_BUCKET', bucket_name: MEDIA_RELEASES_BUCKET_NAME },
    ],
    'R2 binding'
  );
  invariant(!('queues' in config), 'Queue bindings are not used');
  exactJson(config.services, [{ binding: 'GAME_SERVICE', service: 'dunezone-game' }], 'game service binding');
  exactJson(
    config.ratelimits,
    [
      {
        name: 'PLAY_INGRESS_RATE_LIMIT',
        namespace_id: '10960001',
        simple: { limit: 120, period: 10 },
      },
      { name: 'BIDDING_CREATION_RATE_LIMIT', namespace_id: '28350001', simple: { limit: 6, period: 60 } },
      { name: 'SOCIAL_RENDER_RATE_LIMIT', namespace_id: '17190001', simple: { limit: 20, period: 10 } },
    ],
    'game ingress rate limit'
  );
  exactJson(config.limits, { cpu_ms: 30_000 }, 'Worker CPU limit');
  exactJson(config.browser, { binding: 'BROWSER' }, 'Browser binding');
  exactJson(config.version_metadata, { binding: 'CF_VERSION_METADATA' }, 'Worker version metadata binding');
  exactJson(config.secrets, { required: REQUIRED_SECRETS }, 'required Worker secret names');

  invariant(rendererManifest.schemaVersion === 2, 'Renderer manifest schema changed unexpectedly');
  invariant(
    Object.keys(rendererManifest.components).sort(compareCodeUnits).join(',') === 'code,contract,sources,toolchain' &&
      Object.values(rendererManifest.components).every((component) => /^[0-9a-f]{64}$/.test(component)),
    'Renderer identity components are invalid'
  );
  invariant(
    /^[0-9a-f]{64}$/.test(rendererManifest.digest) &&
      rendererManifest.rendererIdentity === `faction-sheet/sha256:${rendererManifest.digest}`,
    'Renderer source identity is invalid'
  );
  exactJson(rendererManifest.contract, PUBLISHER_RENDERER_CONTRACT, 'Renderer source contract');

  const origin = absoluteHttpsUrl(PUBLISHER_ORIGIN, 'publisher origin');
  invariant(origin.pathname === '/', 'Publisher origin must not contain a path');
  invariant(
    origin.hostname === `${PUBLISHER_WORKER_NAME}.ndelangen.workers.dev`,
    'Publisher origin must be the reviewed workers.dev hostname'
  );
}

export function validatePublisherHealth(
  healthValue: unknown,
  expectedGitSha: string,
  responseUrl: string,
  cacheControl: string | null,
  expectedOrigin = PUBLISHER_ORIGIN
): void {
  invariant(/^[0-9a-f]{40}$/.test(expectedGitSha), 'Expected deployment SHA must be a full Git SHA');
  const health = object(healthValue, 'health response');
  const identity = object(health.identity, 'health identity');
  invariant(
    new URL(responseUrl).origin === new URL(expectedOrigin).origin,
    'Health response came from an unexpected origin'
  );
  invariant(cacheControl === 'no-store', 'Health response must be non-cacheable');
  invariant(health.ok === true, 'Health response is not ok');
  invariant(health.maxItems === PUBLICATION_MAX_PICKUP, 'Publisher maxItems must match the Publication contract');
  invariant(health.schedule === PUBLISHER_CRON, 'Publisher schedule must match configuration');
  invariant(
    health.rendererIdentity === rendererManifest.rendererIdentity &&
      identity.rendererIdentity === rendererManifest.rendererIdentity &&
      identity.rendererManifestDigest === rendererManifest.digest,
    'Worker health does not report the current Renderer identity'
  );
  const application = object(health.application, 'application release');
  invariant(
    application.serverRendering === true && application.release === identity.workerVersionId,
    'Application HTML must report the active Worker version'
  );
  invariant(identity.gitSha === expectedGitSha, 'Deployed Worker Git SHA does not match GITHUB_SHA');
  invariant(identity.workerVersionTag === expectedGitSha, 'Deployed Worker tag does not match GITHUB_SHA');
}

/**
 * Thrown when an origin returns a healthy body for a different release.
 * Only this error, as the FINAL poll outcome, takes the advisory path;
 * any later non-stale failure (5xx, timeout, bad body) must win and fail the deploy.
 */
class StaleEdgeError extends Error {
  constructor(
    readonly observedSha: string,
    expectedSha: string
  ) {
    super(`Edge still serving ${observedSha} instead of ${expectedSha}`);
  }
}

/**
 * Couples to the PREVIOUS release's health payload shape: if identity.gitSha moves, slow propagation on the deploy that moves it hard-fails again (safe direction, but worth knowing when editing the health shape).
 */
function readObservedGitSha(healthValue: unknown): string | undefined {
  try {
    const identity = object(object(healthValue, 'health response').identity, 'health identity');
    const sha = identity.gitSha;
    return typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

function assertExactCheckout(githubSha: string): void {
  const revision = spawnSync('/usr/bin/git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  invariant(revision.status === 0, 'Unable to read the checked-out Git revision');
  invariant(revision.stdout.trim() === githubSha, 'Checked-out revision does not match GITHUB_SHA');
  const status = spawnSync('/usr/bin/git', ['status', '--porcelain'], { encoding: 'utf8' });
  invariant(status.status === 0, 'Unable to inspect the Git worktree');
  invariant(status.stdout.trim() === '', 'Tracked source changed after checkout; refusing to deploy');
}

async function run(): Promise<void> {
  const [command] = process.argv.slice(2);
  const config = readPublisherConfig();
  if (command === 'preflight') {
    validatePublisherDeployContract(config, process.env);
    assertExactCheckout(requiredEnvironment(process.env, 'GITHUB_SHA'));
    console.log(`Publisher CI preflight passed for ${process.env.GITHUB_SHA}.`);
    return;
  }
  if (command === 'smoke') {
    const githubSha = requiredEnvironment(process.env, 'GITHUB_SHA');
    await assertActiveDeployment({ workerName: PUBLISHER_WORKER_NAME, gitSha: githubSha }, process.env);
    for (const origin of [PUBLISHER_ORIGIN, APPLICATION_ORIGIN]) {
      let lastFailure: unknown;
      for (let attempt = 1; attempt <= 12; attempt += 1) {
        try {
          const response = await fetch(`${origin}/__asset-publisher/health`, {
            headers: { Accept: 'application/json' },
            redirect: 'error',
            signal: AbortSignal.timeout(5000),
          });
          invariant(response.status === 200, `Publisher health returned HTTP ${response.status}`);
          const health: unknown = await response.json();
          const observedSha = readObservedGitSha(health);
          if (observedSha !== undefined && observedSha !== githubSha) {
            throw new StaleEdgeError(observedSha, githubSha);
          }
          validatePublisherHealth(health, githubSha, response.url, response.headers.get('Cache-Control'), origin);
          console.log(`Publisher health smoke passed for ${githubSha} at ${origin}.`);
          lastFailure = undefined;
          break;
        } catch (error) {
          lastFailure = error;
          if (attempt < 12) {
            await new Promise((resolve) => setTimeout(resolve, 5000));
          }
        }
      }
      if (lastFailure) {
        if (lastFailure instanceof StaleEdgeError) {
          /*
           * Propagation lag, not a wrong deploy: the control plane already
           * confirmed the tagged version is active, so this is advisory (#330).
           */
          console.log(
            `::warning::Cloudflare confirms ${githubSha} is the active deployment, but ${origin} still served ${lastFailure.observedSha} on the final check; trusting the control plane on propagation.`
          );
        } else {
          throw new Error(`Publisher health did not become ready at ${origin}`, {
            cause: lastFailure,
          });
        }
      }
    }
    let authFailure: unknown;
    for (let attempt = 1; attempt <= 12; attempt += 1) {
      try {
        await verifyPublicAuthRouting();
        console.log('Public auth routing smoke passed before switching authentication URLs.');
        authFailure = undefined;
        break;
      } catch (error) {
        authFailure = error;
        if (attempt < 12) {
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }
    }
    if (authFailure) {
      throw new Error('Public auth routing did not become ready; authentication URLs remain unchanged', {
        cause: authFailure,
      });
    }
    await verifyPublishedRulebookReader();
    console.log('Published Rulebook reader smoke passed within its metadata query budget.');
    await verifyHomepageShowcases();
    console.log('Homepage showcase destinations passed their bounded production checks.');
    return;
  }
  throw new Error('Expected command: preflight or smoke');
}

if (import.meta.main) {
  await run();
}
