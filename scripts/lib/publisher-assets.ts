import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { parseHTML } from 'linkedom';

import { COMMITTED_WEB_FILES } from '../../src/shared/assetRules';
import { applicationContentSecurityPolicy } from '../../workers/publisher/application-security';

const WORKERS_FREE_STATIC_ASSET_LIMIT = 20_000;
const TTS_DOWNLOAD = 'downloads/dune-zone.json';
export const WORKERS_STATIC_ASSET_FILE_LIMIT_BYTES = 25 * 1024 * 1024;

/** Hash the final shell bytes, after timestamp normalization, so the build permits only its inline scripts. */
function shellSecurityHeaders(template: string, shell: string, convexUrl: string | undefined): string {
  if (!template.includes('__APPLICATION_CSP__')) {
    return template;
  }
  if (!convexUrl) {
    throw new Error('VITE_CONVEX_URL is required to assemble the application CSP');
  }
  const scripts = [...parseHTML(shell).document.querySelectorAll('script')]
    .filter((script) => !script.hasAttribute('src') && script.textContent.length > 0)
    /* HTML parsing normalizes line endings and replaces NULLs before CSP hashes script text. */
    .map(
      (script) =>
        `'sha256-${createHash('sha256').update(script.textContent.replace(/\r\n?/g, '\n').replaceAll('\0', '\uFFFD')).digest('base64')}'`
    );
  const policy = applicationContentSecurityPolicy(convexUrl, [...new Set(scripts)]);
  const result = template.replace('__APPLICATION_CSP__', policy);
  if (result.split('\n').some((line) => line.length > 2000)) {
    throw new Error('Static Assets security headers exceed the 2000-character line limit');
  }
  return result;
}

export type PublisherAssetReport = {
  assetCount: number;
  totalBytes: number;
  largestAsset: { path: string; bytes: number };
};

function normalizePublisherShell(shell: string): string {
  return shell.replace(
    /(i:"__root__\0",u:)\d+(,s:"success",ssr:!0)/g,
    (_match, prefix: string, suffix: string) => `${prefix}0${suffix}`
  );
}

/**
 * The Worker serves the shell for browser-only pages such as sign-in, editors and Play.
 * None of them is a search result, but a crawler that runs the shell's script indexes whatever it draws, as Bing did with the sign-in page.
 * Public pages are server-rendered by the Worker;
 * the shell reaches them only at a search, filter or other spelling that is never a search result.
 * So the shell alone says noindex, before any script runs.
 */
const SHELL_ROBOTS = '<meta name="robots" content="noindex"/>';

/** Only the head counts: the same text in the body would not stop a crawler. */
function headCarriesNoindex(shell: string): boolean {
  const end = shell.indexOf('</head>');
  return end !== -1 && shell.slice(0, end).includes(SHELL_ROBOTS);
}

function markShellNoindex(shell: string): string {
  if (!shell.includes('<head>')) {
    throw new Error('The SPA shell has no <head> to carry its robots noindex');
  }
  return headCarriesNoindex(shell) ? shell : shell.replace('<head>', `<head>${SHELL_ROBOTS}`);
}

/** Every browser-only path is served this one document, so a page identity in it would claim them all. */
function assertAnonymousShell(shell: string): void {
  const identity = /<link[^>]+rel="canonical"|<meta[^>]+(?:property="og:url"|name="description")/.exec(shell);
  if (identity) {
    throw new Error(`The SPA shell must not carry a page identity, found: ${identity[0]}`);
  }
}

function assertDirectory(directory: string, label: string) {
  if (!existsSync(directory) || !statSync(directory).isDirectory()) {
    throw new Error(`${label} directory is missing: ${directory}`);
  }
}

function filesBelow(root: string): Array<{ path: string; bytes: number }> {
  const files: Array<{ path: string; bytes: number }> = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join('/');
      if (entry.isSymbolicLink() || lstatSync(absolute).isSymbolicLink()) {
        throw new Error(`Static Assets cannot include a symbolic link: ${relative}`);
      }
      if (entry.isDirectory()) {
        visit(absolute);
      } else if (entry.isFile()) {
        files.push({ path: relative, bytes: statSync(absolute).size });
      }
    }
  };
  visit(root);
  return files.sort((left, right) => left.path.localeCompare(right.path));
}

export function inspectPublisherAssets(directory: string): PublisherAssetReport {
  assertDirectory(directory, 'Publisher Static Assets');
  const files = filesBelow(directory);
  if (files.length === 0) {
    throw new Error('Publisher Static Assets directory is empty');
  }
  if (files.length > WORKERS_FREE_STATIC_ASSET_LIMIT) {
    throw new Error(
      `Publisher Static Assets exceed the Workers Free file limit: ${files.length} > ${WORKERS_FREE_STATIC_ASSET_LIMIT}`
    );
  }

  const oversized = files.find((file) => file.bytes > WORKERS_STATIC_ASSET_FILE_LIMIT_BYTES);
  if (oversized) {
    throw new Error(`Publisher Static Asset exceeds 25 MiB: ${oversized.path} (${oversized.bytes} bytes)`);
  }

  const paths = new Set(files.map((file) => file.path));
  /* `_headers` is the immutable cache rule for the hashed bundle; a build without it ships the platform default, max-age=0. */
  for (const required of ['_shell.html', 'index.html', 'publisher-capture.html', '_headers', TTS_DOWNLOAD]) {
    if (!paths.has(required)) {
      throw new Error(`Publisher Static Assets are missing ${required}`);
    }
  }
  if (![...paths].some((file) => file.startsWith('public/'))) {
    throw new Error('Publisher Static Assets are missing the application bundle');
  }
  if (![...paths].some((file) => file.startsWith('publisher-capture/'))) {
    throw new Error('Publisher Static Assets are missing the capture bundle');
  }
  const shell = readFileSync(path.join(directory, '_shell.html'));
  const index = readFileSync(path.join(directory, 'index.html'));
  if (!shell.equals(index)) {
    throw new Error('Worker index.html must be an exact copy of the TanStack SPA shell');
  }
  if (!headCarriesNoindex(shell.toString('utf8'))) {
    throw new Error('The SPA shell must carry a robots noindex in its head; re-run publisher:assets');
  }

  /* The required-file checks above guarantee `files` is not empty. */
  const largestAsset = files.reduce((largest, file) => (file.bytes > largest.bytes ? file : largest), files[0]);
  return {
    assetCount: files.length,
    totalBytes: files.reduce((total, file) => total + file.bytes, 0),
    largestAsset,
  };
}

function checkOutputLinks(appDirectory: string) {
  /**
   * These files get overwritten before the final link check.
   * Never follow a link to a local save.
   */
  for (const relative of ['_shell.html', 'index.html', '_headers', path.dirname(TTS_DOWNLOAD), TTS_DOWNLOAD]) {
    if (lstatSync(path.join(appDirectory, relative), { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`Static Assets cannot include a symbolic link: ${relative}`);
    }
  }
}

function copyAppAssets(appDirectory: string, publisherDirectory: string) {
  const captureEntries = new Set(['publisher-capture', 'publisher-capture.html']);
  for (const entry of readdirSync(publisherDirectory, { withFileTypes: true })) {
    if (!captureEntries.has(entry.name)) {
      rmSync(path.join(publisherDirectory, entry.name), { recursive: true, force: true });
    }
  }

  for (const entry of readdirSync(appDirectory, { withFileTypes: true })) {
    cpSync(path.join(appDirectory, entry.name), path.join(publisherDirectory, entry.name), {
      recursive: entry.isDirectory(),
      force: true,
    });
  }
}

export function assemblePublisherAssets(
  appDirectory: string,
  publisherDirectory: string,
  headersFile: string,
  ttsStarter: string,
  convexUrl = process.env.VITE_CONVEX_URL
): PublisherAssetReport {
  assertDirectory(appDirectory, 'Application build');
  assertDirectory(publisherDirectory, 'Publisher capture build');
  if (!existsSync(headersFile)) {
    throw new Error(`Publisher Static Assets headers file is missing: ${headersFile}`);
  }
  checkOutputLinks(appDirectory);
  copyAppAssets(appDirectory, publisherDirectory);

  const shell = path.join(publisherDirectory, '_shell.html');
  if (!existsSync(shell)) {
    throw new Error('Application build is missing the TanStack SPA shell');
  }
  const normalizedShell = markShellNoindex(normalizePublisherShell(readFileSync(shell, 'utf8')));
  assertAnonymousShell(normalizedShell);
  writeFileSync(shell, normalizedShell);
  copyFileSync(shell, path.join(publisherDirectory, 'index.html'));
  /**
   * Always build the empty table from source.
   * A game saved in TTS includes players' private hands.
   */
  const download = path.join(publisherDirectory, TTS_DOWNLOAD);
  mkdirSync(path.dirname(download), { recursive: true });
  writeFileSync(download, ttsStarter);
  /* The Static Assets headers ship only with the publisher; Storybook's copy of the app's public files never carries them. */
  writeFileSync(
    path.join(publisherDirectory, '_headers'),
    shellSecurityHeaders(readFileSync(headersFile, 'utf8'), normalizedShell, convexUrl)
  );
  return inspectPublisherAssets(publisherDirectory);
}

/**
 * Removes the generated raster copies from an assembled release, so production serves every raster from R2 (#1888 step 7b).
 * `/m` and the locked `/image` and `/web` URLs are answered by the Worker from the buckets, and the deploy publishes each variant before the release that names it goes live.
 * The committed files under web/ stay, and so does everything outside the generated trees.
 */
export function omitStaticRasters(publisherDirectory: string): number {
  const committed = new Set<string>(COMMITTED_WEB_FILES);
  const generated = [
    path.join(publisherDirectory, 'm'),
    path.join(publisherDirectory, 'image'),
    ...(existsSync(path.join(publisherDirectory, 'web'))
      ? readdirSync(path.join(publisherDirectory, 'web'))
          .filter((entry) => !committed.has(entry))
          .map((entry) => path.join(publisherDirectory, 'web', entry))
      : []),
  ].filter((entry) => existsSync(entry));
  const removed = generated.reduce((total, entry) => total + countFiles(entry), 0);
  for (const entry of generated) {
    rmSync(entry, { recursive: true, force: true });
  }
  return removed;
}

function countFiles(entry: string): number {
  return lstatSync(entry).isDirectory()
    ? readdirSync(entry).reduce((total, child) => total + countFiles(path.join(entry, child)), 0)
    : 1;
}
