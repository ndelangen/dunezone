import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { chromium, errors } from 'playwright';
import type { Browser, BrowserContext, Page } from 'playwright';

import { rulebookCoverPresetCatalogue } from '../src/shared/rulebooks/coverPresets';
import { RETRYABLE_BROWSER_CHECK_STATUS, runBrowserCheck, stopProcess } from './storybook-publication-browser';
import { decodeStoryImage } from './storybook-publication-images';

const repositoryRoot = path.resolve(import.meta.dir, '..');
const artifactDirectory = path.join(repositoryRoot, 'storybook-static');
const wranglerConfig = path.join(repositoryRoot, 'workers/storybook/wrangler.jsonc');
const port = 6842;
const origin = `http://127.0.0.1:${port}`;
const PROCESS_SHUTDOWN_TIMEOUT_MS = 5000;
const PAGE_CLEAR_TIMEOUT_MS = 5000;
const NETWORK_PROBE_TIMEOUT_MS = 5000;
const BROWSER_CHECK_TIMEOUT_MS = 180_000;
const BROWSER_CHECK_CHILD = 'STORYBOOK_PUBLICATION_BROWSER_CHECK_CHILD';

function progress(message: string) {
  console.log(`[storybook-publication] ${message}`);
}

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function run(command: string[], environment: Record<string, string>) {
  const child = Bun.spawn(command, {
    cwd: repositoryRoot,
    env: environment,
    stderr: 'pipe',
    stdout: 'pipe',
  });
  const [status, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if (status !== 0) {
    process.stderr.write(stderr);
    process.stdout.write(stdout);
  }
  invariant(status === 0, `${command.join(' ')} exited with status ${status}.`);
}

function buildEnvironment() {
  return {
    CI: 'true',
    NODE_ENV: 'production',
    PATH: process.env.PATH ?? '',
    VITE_CONVEX_URL: 'https://storybook.invalid',
    /* The workflow's quiet-Wrangler settings, which this fixed environment would otherwise drop. */
    ...Object.fromEntries(
      ['WRANGLER_HIDE_BANNER', 'WRANGLER_SEND_METRICS'].flatMap((name) =>
        process.env[name] === undefined ? [] : [[name, process.env[name]]]
      )
    ),
  };
}

function artifactFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const absolute = path.join(directory, entry.name);
      return entry.isDirectory() ? artifactFiles(absolute) : [absolute];
    })
    .sort();
}

function assertNoForbiddenText(files: string[]) {
  const forbiddenText = ['.convex.cloud', '.convex.site', 'CLOUDFLARE_API_TOKEN', 'CONVEX_DEPLOY_KEY'];
  for (const file of files) {
    const bytes = readFileSync(file);
    for (const forbidden of forbiddenText) {
      invariant(
        !bytes.includes(Buffer.from(forbidden)),
        `The Storybook artifact contains forbidden publication text ${forbidden} in ${path.relative(
          artifactDirectory,
          file
        )}.`
      );
    }
    const text = bytes.toString('utf8');
    invariant(
      !/-----BEGIN PRIVATE KEY-----[A-Za-z0-9+/=\s]{64,}-----END PRIVATE KEY-----/.test(text),
      `The Storybook artifact contains a private key block in ${path.relative(artifactDirectory, file)}.`
    );
  }
}

function assertNoSensitiveEnvironmentValues(files: string[]) {
  for (const [name, value] of Object.entries(process.env)) {
    const isSensitiveValue = value && value.length >= 12 && /(?:SECRET|TOKEN|PASSWORD|DEPLOY_KEY|API_KEY)$/i.test(name);
    if (!isSensitiveValue) {
      continue;
    }
    invariant(
      !files.some((file) => readFileSync(file).includes(Buffer.from(value))),
      `The Storybook artifact contains the value of ${name}.`
    );
  }
}

/** The served path of the one artifact file whose name matches, which must be a non-empty file. */
function artifactPath(files: string[], name: RegExp, label: string) {
  const file = files.find((entry) => name.test(path.basename(entry)));
  invariant(file, `The Storybook artifact has no ${label}.`);
  invariant(statSync(file).size > 0, `The ${label} is empty.`);
  return `/${path.relative(artifactDirectory, file).split(path.sep).join('/')}`;
}

/**
 * Two browser-local Convex workers ship: storybook-addon-convex's, which serves the page stories,
 * and Dune Zone's own, which the Foundation runtime story and the tutorial's practice copy use.
 */
function inspectArtifact() {
  const files = artifactFiles(artifactDirectory);
  invariant(files.length > 0, 'The Storybook publication artifact is empty.');
  assertNoForbiddenText(files);
  assertNoSensitiveEnvironmentValues(files);
  return {
    workerPath: artifactPath(files, /^convexStorybook\.worker-[\w-]+\.js$/, 'browser-local Convex worker'),
    storyWorkerPath: artifactPath(files, /^convexStory\.worker-[\w-]+\.js$/, "page stories' Convex worker"),
  };
}

async function waitForServer(process: ReturnType<typeof Bun.spawn>) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    invariant(process.exitCode === null, `Wrangler stopped before ${origin} became ready.`);
    try {
      /* This readiness probe uses only the fixed loopback Wrangler origin declared above. */
      /* nosemgrep: typescript.react.security.react-insecure-request.react-insecure-request */
      const response = await fetch(origin);
      if (response.ok) {
        return;
      }
    } catch {
      /* The local socket is not ready yet. */
    }
    await Bun.sleep(100);
  }
  throw new Error(`Wrangler did not start ${origin}.`);
}

/**
 * Whether some policy in the header limits a directive to exactly these sources.
 * A response can carry several policies, joined with commas when more than one `_headers` rule matches, and the browser enforces every one, so one exact match is the binding limit.
 * Exact matching stops an extra source such as `https:` beside `'self'` from hiding behind a substring check.
 */
function limits(header: string, name: string, sources: string) {
  return header
    .split(',')
    .flatMap((policy) => policy.split(';'))
    .map((part) => part.trim().split(/\s+/))
    .some(([directive, ...rest]) => directive === name && rest.join(' ') === sources);
}

function assertDocumentCsp(value: string | null) {
  invariant(value, 'The Storybook document has no CSP.');
  invariant(value.includes("default-src 'self'"), 'The Storybook document CSP has no same-origin default.');
  invariant(limits(value, 'connect-src', "'self'"), 'The Storybook document CSP permits external connections.');
  invariant(value.includes("worker-src 'self'"), 'The Storybook document CSP cannot start its same-origin worker.');
  invariant(value.includes("object-src 'none'"), 'The Storybook document CSP permits objects.');
}

function assertWorkerCsp(value: string | null) {
  invariant(value, 'The browser-local Convex worker has no CSP.');
  invariant(value.includes("default-src 'none'"), 'The Convex worker CSP has no deny-by-default policy.');
  invariant(value.includes("script-src 'self'"), 'The Convex worker CSP cannot load its same-origin chunks.');
  invariant(limits(value, 'connect-src', "'none'"), 'The Convex worker CSP permits connections.');
  invariant(limits(value, 'worker-src', "'none'"), 'The Convex worker CSP permits subworkers.');
}

async function verifyHeaders(workerPaths: string[]) {
  for (const documentPath of ['/', '/iframe.html']) {
    const response = await fetch(`${origin}${documentPath}`);
    invariant(response.status === 200, `${documentPath} returned HTTP ${response.status}.`);
    assertDocumentCsp(response.headers.get('Content-Security-Policy'));
    invariant(response.headers.get('X-Content-Type-Options') === 'nosniff', `${documentPath} can sniff content.`);
  }
  for (const workerPath of workerPaths) {
    const worker = await fetch(`${origin}${workerPath}`);
    invariant(worker.status === 200, `${workerPath} returned HTTP ${worker.status}.`);
    assertWorkerCsp(worker.headers.get('Content-Security-Policy'));
  }
  /* Rasters come from the application Worker, which marks every R2 answer with its SHA-256; a static copy carries no such header. */
  /* The static-asset probe uses the same fixed loopback Wrangler origin. */
  /* nosemgrep: typescript.react.security.react-insecure-request.react-insecure-request */
  const raster = await fetch(`${origin}/image/texture/054.jpg`);
  invariant(raster.status === 200, `/image/texture/054.jpg returned HTTP ${raster.status}.`);
  invariant(raster.headers.has('X-Media-SHA256'), 'The Storybook Worker answered a raster from a static copy.');
}

async function verifyCoverStories(page: Page) {
  await page.goto(`${origin}/iframe.html?id=pages-rulesets-rulebooks-editing--unsaved-cover-controls&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  await page.getByRole('textbox', { name: 'Background image URL' }).waitFor({ timeout: 45_000 });
  await page.getByRole('button', { name: 'Save', exact: true }).and(page.locator(':enabled')).waitFor();
  await page.goto(`${origin}/iframe.html?id=rulebook-page-cover-rendered--background-image&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  const background = page.locator('.rulebookCoverBackground');
  await background.waitFor();
  await decodeStoryImage(background);
  await decodeStoryImage(page.getByRole('img', { name: 'Dune', exact: true }));
  await page.goto(
    `${origin}/iframe.html?id=pages-rulesets-rulebooks-editing--cover-presets-and-footer&viewMode=story`,
    {
      waitUntil: 'networkidle',
    }
  );
  await page
    .getByRole('button', { name: 'Choose left faction' })
    .getByText('House Atreides')
    .waitFor({ timeout: 45_000 });
  await page.getByRole('link', { name: 'Page details', exact: true }).click();
  await page.getByRole('combobox', { name: 'Cover preset' }).click();
  invariant(
    (await page.getByRole('option').count()) === rulebookCoverPresetCatalogue.length,
    'The Cover picker did not show every preset.'
  );
  for (const image of await page.locator('img[src*="/image/rulebook-cover/"]').all()) {
    await decodeStoryImage(image);
  }
  await page.goto(`${origin}/iframe.html?id=rulebook-page-cover-rendered--footer&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  await page.locator('.rulebookCoverFooter').waitFor();
  await decodeStoryImage(page.locator('.rulebookCoverBackground'));
  invariant(
    (await page.locator('.rulebookCoverFooterEmblem svg').count()) > 0,
    'The Cover footer did not render faction tokens.'
  );
}

function isPublishedFactionImage(url: URL) {
  return (
    url.origin === 'https://dune.zone' &&
    (url.pathname.startsWith('/published/faction-tokens/') || url.pathname.startsWith('/published/leaders/'))
  );
}

async function verifyPublishedFactionImages(page: Page) {
  await page.goto(`${origin}/iframe.html?id=rulebook-blocks-faction-introduction-rendered--wide&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  const images = page.locator('.rulebookFactionIntroduction img');
  await images.first().waitFor();
  invariant((await images.count()) === 7, 'The faction introduction did not render its token, ruler and five Leaders.');
  for (const image of await images.all()) {
    const url = new URL((await image.getAttribute('src')) ?? '', origin);
    invariant(isPublishedFactionImage(url), `The faction introduction rendered an unexpected image URL: ${url}`);
    await decodeStoryImage(image);
  }
}

/* Cross-origin images may have no Resource Timing entry, so preserve Chromium's own failure evidence. */
function logPublishedImageNetworkFailures(page: Page) {
  page.on('requestfailed', (request) => {
    if (!isPublishedFactionImage(new URL(request.url()))) {
      return;
    }
    console.error(
      '[storybook-publication] Request failed:',
      JSON.stringify({
        url: request.url(),
        method: request.method(),
        resourceType: request.resourceType(),
        failure: request.failure(),
      })
    );
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && isPublishedFactionImage(new URL(response.url()))) {
      console.error(
        '[storybook-publication] HTTP failure:',
        JSON.stringify({ url: response.url(), status: response.status() })
      );
    }
  });
}

/*
 * A raster variant this commit renames (a sharp or encoder bump renames every one) reaches R2 only when its release deploys,
 * so before that the Worker's fetch from https://dune.zone answers 404. The job has just encoded every variant into
 * `public/m`, as the visual review's capture server serves them (scripts/visual-review/capture.ts), so such a miss is
 * answered from there. Every variant production already holds still comes through the Worker.
 */
async function answerUnpublishedVariantsLocally(context: BrowserContext) {
  await context.route(`${origin}/m/**`, async (route) => {
    const response = await route.fetch();
    const local = path.join(repositoryRoot, 'public', decodeURIComponent(new URL(route.request().url()).pathname));
    if (
      response.status() !== 404 ||
      !local.startsWith(path.join(repositoryRoot, 'public', 'm')) ||
      !existsSync(local)
    ) {
      await route.fulfill({ response });
      return;
    }
    const type = { '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg' }[
      path.extname(local)
    ];
    await route.fulfill({ status: 200, body: readFileSync(local), contentType: type ?? 'application/octet-stream' });
  });
}

async function verifyBrowser(browser: Browser, workerPath: string) {
  const context = await browser.newContext();
  await answerUnpublishedVariantsLocally(context);
  const page = await context.newPage();
  const externalRequests: string[] = [];
  const consoleErrors: string[] = [];
  logPublishedImageNetworkFailures(page);
  page.on('request', (request) => {
    const url = new URL(request.url());
    const publishedImage =
      request.resourceType() === 'image' && request.method() === 'GET' && isPublishedFactionImage(url);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== origin && !publishedImage) {
      externalRequests.push(request.url());
    }
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  await page.goto(`${origin}/iframe.html?id=pages-rulesets-create--authenticated&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  await page.getByRole('heading', { name: 'Create ruleset' }).waitFor({ timeout: 45_000 });
  await page.waitForTimeout(1000);

  await page.goto(`${origin}/iframe.html?id=rulebook-blocks-card-group-rendered--gallery-group&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  await page.getByRole('heading', { name: 'The Supplies! cache' }).waitFor();
  const cardImages = page.getByRole('img');
  invariant((await cardImages.count()) === 3, 'The Card gallery did not render its three published image snapshots.');
  for (const image of await cardImages.all()) {
    await decodeStoryImage(image);
  }
  await verifyCoverStories(page);
  await verifyPublishedFactionImages(page);
  invariant(externalRequests.length === 0, `Storybook requested an external URL: ${externalRequests.join(', ')}`);
  invariant(consoleErrors.length === 0, `Storybook logged browser errors: ${consoleErrors.join('\n')}`);

  /*
   * A cors fetch to another origin rejects without CORS headers even after the request went out, so a rejection alone proves nothing.
   * The probe counts only the browser's own report that connect-src blocked the request.
   */
  const networkResult = await page.evaluate(async (timeoutMs) => {
    const target = 'https://example.com/';
    let blocked = false;
    const onViolation = (event: SecurityPolicyViolationEvent) => {
      if (event.effectiveDirective === 'connect-src' && event.blockedURI === target) {
        blocked = true;
      }
    };
    document.addEventListener('securitypolicyviolation', onViolation);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      await fetch(target, { mode: 'no-cors', signal: controller.signal });
    } catch {
      /* The violation report decides; a blocked fetch rejects, and so does an unreachable network. */
    } finally {
      window.clearTimeout(timeout);
    }
    /* The report is queued as a task, so it can arrive just after the fetch settles. */
    await new Promise((resolve) => window.setTimeout(resolve, 100));
    document.removeEventListener('securitypolicyviolation', onViolation);
    return blocked ? 'blocked' : 'not blocked';
  }, NETWORK_PROBE_TIMEOUT_MS);
  invariant(
    networkResult === 'blocked',
    'The Storybook document CSP did not block a connection to an external origin.'
  );

  const subworkerResult = await page.evaluate(async (url) => {
    return await new Promise<string>((resolve, reject) => {
      const worker = new Worker(url, { type: 'module' });
      const timeout = window.setTimeout(() => reject(new Error('The subworker probe timed out.')), 15_000);
      worker.addEventListener('message', (event: MessageEvent<{ id: number; result?: unknown }>) => {
        if (event.data.id !== 1) {
          return;
        }
        window.clearTimeout(timeout);
        worker.terminate();
        resolve(String(event.data.result));
      });
      worker.addEventListener('error', (event) => reject(new Error(event.message)));
      worker.postMessage({ id: 1, operation: 'subworkerProbe' });
    });
  }, `${origin}${workerPath}`);
  invariant(
    subworkerResult !== 'The Convex Storybook worker started a subworker.',
    'The Convex Storybook worker started a subworker despite its CSP.'
  );
  await context.close();
}

function startNonRootServer() {
  const prefix = '/catalogue/';
  return Bun.serve({
    hostname: '127.0.0.1',
    port: 6843,
    fetch(request) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith(prefix)) {
        return new Response('Not found', { status: 404 });
      }
      const requested = url.pathname.slice(prefix.length) || 'index.html';
      const normalized = path.posix.normalize(requested);
      if (normalized.startsWith('../')) {
        return new Response('Not found', { status: 404 });
      }
      const file = Bun.file(path.join(artifactDirectory, normalized));
      return file.exists().then((exists) => (exists ? new Response(file) : new Response('Not found', { status: 404 })));
    },
  });
}

async function verifyNonRootPath(browser: Browser) {
  const nonRootOrigin = 'http://127.0.0.1:6843';
  const prefix = '/catalogue/';
  const context = await browser.newContext();
  const page: Page = await context.newPage();
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== nonRootOrigin) {
      externalRequests.push(request.url());
    }
  });
  await page.goto(`${nonRootOrigin}${prefix}iframe.html?id=pages-rulesets-create--authenticated&viewMode=story`, {
    waitUntil: 'networkidle',
  });
  await page.getByRole('heading', { name: 'Create ruleset' }).waitFor({ timeout: 45_000 });
  invariant(
    externalRequests.length === 0,
    `Non-root Storybook requested an external URL: ${externalRequests.join(', ')}`
  );
  progress('The non-root story rendered.');
  progress('Clearing the non-root story before context shutdown.');
  await page.goto('about:blank', { waitUntil: 'commit', timeout: PAGE_CLEAR_TIMEOUT_MS });
  progress('Closing the non-root browser context.');
  await context.close();
}

async function runBrowserChecks() {
  const browser = await chromium.launch({ headless: true });
  try {
    const { workerPath } = inspectArtifact();
    progress('Checking the published story in Chromium.');
    await verifyBrowser(browser, workerPath);
    progress('Checking publication from a non-root path.');
    await verifyNonRootPath(browser);
  } catch (error) {
    /* The parent owns the servers and kills this disposable child when Chromium stops answering. */
    console.error(error);
    process.exit(error instanceof errors.TimeoutError ? RETRYABLE_BROWSER_CHECK_STATUS : 1);
  }
  await browser.close();
}

async function verifyPublication() {
  progress('Building the static Storybook.');
  await run([process.execPath, 'run', 'build-storybook'], buildEnvironment());
  const { workerPath, storyWorkerPath } = inspectArtifact();
  progress('Checking the publication worker bundle.');
  await run([process.execPath, 'x', 'wrangler', 'deploy', '--dry-run', '--config', wranglerConfig], buildEnvironment());

  const nonRootServer = startNonRootServer();
  const wrangler = Bun.spawn(
    [
      process.execPath,
      'x',
      'wrangler',
      'dev',
      '--local',
      /* One request line per asset filled about 2,400 lines of every deploy log; failures still print. */
      '--log-level',
      'warn',
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--config',
      wranglerConfig,
    ],
    {
      cwd: repositoryRoot,
      env: buildEnvironment(),
      stderr: 'inherit',
      stdout: 'inherit',
    }
  );
  try {
    progress('Waiting for the publication worker.');
    await waitForServer(wrangler);
    progress('Checking publication headers.');
    await verifyHeaders([workerPath, storyWorkerPath]);
    await runBrowserCheck({
      spawn: () =>
        Bun.spawn([process.execPath, path.join(repositoryRoot, 'scripts/verify-storybook-publication.ts')], {
          cwd: repositoryRoot,
          env: { ...buildEnvironment(), [BROWSER_CHECK_CHILD]: 'true' },
          stderr: 'inherit',
          stdout: 'inherit',
        }),
      timeoutMs: BROWSER_CHECK_TIMEOUT_MS,
      shutdownTimeoutMs: PROCESS_SHUTDOWN_TIMEOUT_MS,
      onRetry: (reason) => progress(`Retrying the browser publication check because ${reason}.`),
    });
  } finally {
    progress('Stopping the non-root static server.');
    await nonRootServer.stop(true);
    progress('Stopping the publication worker.');
    await stopProcess(wrangler, PROCESS_SHUTDOWN_TIMEOUT_MS, 'Wrangler');
  }

  console.log(JSON.stringify({ ok: true, workerPath, origin }));
}

if (process.env[BROWSER_CHECK_CHILD] === 'true') {
  await runBrowserChecks();
} else {
  await verifyPublication();
}
