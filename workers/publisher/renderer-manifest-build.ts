import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { PUBLISHER_RENDERER_CONTRACT } from './renderer-contract';

/** One hashed input: the path it is recorded under, and the bytes hashed for it. Paths are repository-relative with forward slashes, since the digest has to match on every machine that builds it. */
export type RendererManifestEntry = {
  path: string;
  bytes: Uint8Array;
};

/**
 * Worker sources that decide how a capture comes out but are not inside the built capture bundle, listed here so their bytes reach the `code` component anyway.
 * The list is maintained by hand and nothing checks it against what the Worker actually imports, so a new file in the capture path that is not added here changes how assets render while Renderer identity stays put.
 * The deployment contract then compares a digest that did not move, and telemetry reports one identity across two builds that render differently.
 * The test that perturbs paths from this list and proves the digest moves is populated from this same list, so it confirms what is here and can say nothing about what is missing.
 */
export const RENDERER_RUNTIME_CLOSURE_PATHS = [
  'workers/publisher/browser.ts',
  'workers/publisher/component-r2.ts',
  'workers/publisher/executor.ts',
  'workers/publisher/table-publication.ts',
  'workers/publisher/tts-images.ts',
  'src/shared/asset-publishing/componentPublication.ts',
  'workers/publisher/capture-lifecycle.ts',
  'workers/publisher/capture-route.ts',
  'workers/publisher/http.ts',
  'workers/publisher/index.ts',
  'workers/publisher/rulebook-html.ts',
  'workers/publisher/rulebook-pdf-stream.ts',
  'workers/publisher/rulebook-pdf-executor.ts',
  'workers/publisher/rulebook-pdf.ts',
  'src/shared/rulebooks/pdfOptimization.ts',
  'src/shared/rulebooks/pdfPublication.ts',
  'workers/publisher/rulebook-html-executor.ts',
  'workers/publisher/rulebook-artifact-r2.ts',
  'workers/publisher/renderer-contract.ts',
  'workers/publisher/pdf-inspection.ts',
  'workers/publisher/pdf-object-stream-inspection.ts',
  'workers/publisher/pdf-recompress.ts',
  'workers/publisher/image-encode.ts',
  'workers/publisher/piece-jpeg.ts',
  'workers/publisher/image-inspection.ts',
  'src/shared/asset-publishing/publisher-diagnostics.ts',
  /*
   * The capture bundle imports this too, so its bytes already reach `code` that way.
   * Listed anyway: it decides capture geometry and JPEG quality, and a future capture page that stopped importing it
   * would drop those numbers out of Renderer identity without anything noticing.
   */
  'src/shared/asset-publishing/publicationTargets.ts',
] as const;

/**
 * Generated images are identified by their INGREDIENTS, not their encoder output: media/ source bytes, the rules table, the generator script, and the pinned sharp version.
 * All of these live in git, so the digest is identical on every machine, which keeps `publisher:release:verify` a local git-diff even though the served bytes are produced in CI
 * (wayfinder #269).
 * Encoder output is deliberately never hashed: sharp makes no byte-stability promise across platforms.
 */
const GENERATED_IMAGE_INGREDIENT_PATHS = [
  'src/shared/assetRules.ts',
  'scripts/generate-images.ts',
  'scripts/media-variants.ts',
] as const;

/** Vector train ingredients (#306): rules + normalization + generator scripts. */
const GENERATED_VECTOR_INGREDIENT_PATHS = [
  'src/shared/vectorRules.ts',
  'src/shared/vectorNormalize.ts',
  'scripts/generate-vectors.ts',
  'scripts/generate.ts',
] as const;

const RENDERER_MANIFEST_INPUT_PREFIXES = [
  'src/shared/',
  'src/game/',
  'src/app/print/',
  'workers/publisher/',
  'media/',
] as const;

const RENDERER_MANIFEST_INPUT_PATHS = new Set<string>([
  ...GENERATED_IMAGE_INGREDIENT_PATHS,
  ...GENERATED_VECTOR_INGREDIENT_PATHS,
  'src/app/styles/fonts.css',
  'src/app/styles/tokens.css',
  'publisher-capture.html',
  'package.json',
]);

/**
 * Whether a repository-relative path is something the Renderer identity is built from, asked of every path in a branch's diff.
 * This is the gate on the CI manifest check: a false answer skips verification entirely, so the prefixes are deliberately wider than the true input set, since a needless dry-run costs a minute and a missed one ships a stale digest.
 * Not to be confused with `isRendererManifestAsset`, which takes a path relative to the built publisher directory;
 * this one calls into it only after stripping a `public/` prefix.
 */
export function isRendererManifestInputPath(relativePath: string): boolean {
  const normalizedPath = relativePath.split(path.sep).join('/');
  if (normalizedPath.startsWith('public/')) {
    const builtPath = normalizedPath.slice('public/'.length);
    return normalizedPath === 'public/web/logo.svg' || isRendererManifestAsset(builtPath);
  }
  return (
    RENDERER_MANIFEST_INPUT_PATHS.has(normalizedPath) ||
    RENDERER_MANIFEST_INPUT_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix))
  );
}

/** DevDependencies whose exact versions are renderer-identity ingredients. */
const PINNED_TOOLCHAIN_DEPENDENCIES = ['sharp', 'svgo', 'svgpath', 'linkedom', '@jsquash/jpeg', 'pdf-lib'] as const;

function digestEntries(prefix: string, entries: RendererManifestEntry[]): string {
  const sorted = [...entries].sort((left, right) => left.path.localeCompare(right.path));
  const paths = new Set<string>();
  const hash = createHash('sha256');
  hash.update(`${prefix}\0`);
  for (const entry of sorted) {
    if (!entry.path || paths.has(entry.path)) {
      throw new Error('Renderer manifest paths must be unique');
    }
    paths.add(entry.path);
    hash.update(entry.path);
    hash.update('\0');
    hash.update(entry.bytes);
    hash.update('\0');
  }
  return hash.digest('hex');
}

export type RendererManifestComponents = {
  /** Media/ source bytes (plus committed public/web/logo.svg). */
  sources: string;
  /** Generator script + rules table + pinned sharp version. */
  toolchain: string;
  /** Capture bundle + runtime closure output bytes (locally reproducible). */
  code: string;
  /** The PDF/viewport contract. */
  contract: string;
};

/**
 * Hashes the four components and folds them into the one digest that identifies a Renderer build.
 * The three entry lists are each hashed under their own prefix and sorted by path first, so the digest survives a different traversal order but not a different set of bytes;
 * the contract is hashed straight from its JSON, with no prefix of its own.
 * The three entry lists share a type and are taken in the order code, sources, toolchain, which is not the order the result reads them back in.
 * Transposing two of them typechecks and still produces a self-consistent digest, so nothing fails: each component just hashes the wrong set of inputs, and the breakdown written into the generated manifest attributes a change to the wrong bucket.
 * The determinism test reverses entries within each list rather than swapping the lists, so it would not notice.
 */
export function computeRendererManifestDigest(
  codeEntries: RendererManifestEntry[],
  sourceEntries: RendererManifestEntry[],
  toolchainEntries: RendererManifestEntry[],
  contract: unknown = PUBLISHER_RENDERER_CONTRACT
): { digest: string; components: RendererManifestComponents } {
  const components: RendererManifestComponents = {
    sources: digestEntries('faction-sheet-renderer-sources\0v1', sourceEntries),
    toolchain: digestEntries('faction-sheet-renderer-toolchain\0v1', toolchainEntries),
    code: digestEntries('faction-sheet-renderer-code\0v1', codeEntries),
    contract: createHash('sha256').update(JSON.stringify(contract)).digest('hex'),
  };
  const digest = createHash('sha256')
    .update('faction-sheet-renderer-manifest\0v2\0')
    .update(components.sources)
    .update('\0')
    .update(components.toolchain)
    .update('\0')
    .update(components.code)
    .update('\0')
    .update(components.contract)
    .digest('hex');
  return { digest, components };
}

function filesBelow(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .flatMap((entry) => {
      const candidate = path.join(directory, entry.name);
      return entry.isDirectory() ? filesBelow(candidate) : [candidate];
    });
}

/**
 * Whether one built file under the publisher directory belongs to Renderer identity.
 * It works by exclusion, because the default has to be inclusion: a new asset the capture page loads must reprice sheets without anyone remembering to list it, so everything counts unless it is named here as app chrome or as output identified by its ingredients instead.
 */
export function isRendererManifestAsset(relativePath: string): boolean {
  const normalizedPath = relativePath.split(path.sep).join('/');
  return (
    normalizedPath !== '_shell.html' &&
    // Prerendered static pages (the homepage and `<page>/index.html`) name hashed chunks, so they change with every build.
    normalizedPath !== '_home.html' &&
    !normalizedPath.endsWith('/index.html') &&
    normalizedPath !== 'index.html' &&
    // The favicon is app chrome; capture never loads it, so it must not reprice sheets.
    normalizedPath !== 'dune-zone-favicon.svg' &&
    // The cache policy for the hashed bundle changes what a browser keeps, never what a capture renders.
    normalizedPath !== '_headers' &&
    // Crawler policy for the site; capture never reads it.
    normalizedPath !== 'robots.txt' &&
    !normalizedPath.startsWith('__storybook/') &&
    !normalizedPath.startsWith('public/') &&
    // Generated image and vector output is identified by ingredients, never by bytes.
    !normalizedPath.startsWith('m/') &&
    !normalizedPath.startsWith('image/') &&
    !normalizedPath.startsWith('web/') &&
    !normalizedPath.startsWith('vector/') &&
    // OBJ pieces live outside the renderer identity (#309): committed bytes, CI-diff guarded.
    !normalizedPath.startsWith('obj/') &&
    /* The downloadable TTS game changes independently of the sheets it loads. */
    normalizedPath !== 'downloads/dune-zone.json' &&
    // The band video is app chrome; capture never sees it, so it must not reprice sheets.
    !normalizedPath.startsWith('video/') &&
    // The standalone tools: their tile pictures and their prerendered pages, which name hashed chunks and so change with every build.
    !normalizedPath.startsWith('tools/') &&
    // Link-preview pictures for the homepage and the Play lobby; capture never loads them.
    !normalizedPath.startsWith('social-preview/')
  );
}

function entriesFor(repositoryRoot: string, files: string[]): RendererManifestEntry[] {
  return files.map((file) => ({
    path: path.relative(repositoryRoot, file).split(path.sep).join('/'),
    bytes: readFileSync(file),
  }));
}

const RASTER_SOURCE = /\.(png|jpe?g)$/i;
const RASTER_LOCK_PATH = 'media/raster.lock.json';

/**
 * The media/ inputs of Renderer identity (#1888).
 * Raster originals enter through the lock, each as its path and its SHA-256 text, so the digest is the same whether the original bytes are checked out or not.
 * The lock itself is left out, because its hashes are already in, and an original on disk never is.
 */
export function mediaSourceEntries(repositoryRoot: string): RendererManifestEntry[] {
  const lock = JSON.parse(readFileSync(path.join(repositoryRoot, RASTER_LOCK_PATH), 'utf8')) as Record<
    string,
    { sha256: string }
  >;
  const otherFiles = filesBelow(path.join(repositoryRoot, 'media')).filter((file) => {
    const relativePath = path.relative(repositoryRoot, file).split(path.sep).join('/');
    return relativePath !== RASTER_LOCK_PATH && !RASTER_SOURCE.test(relativePath);
  });
  return [
    ...entriesFor(repositoryRoot, otherFiles),
    ...Object.entries(lock).map(([key, entry]) => ({
      path: `media${key}`,
      bytes: new TextEncoder().encode(entry.sha256),
    })),
  ];
}

/** Exact SemVer only: `1.2.3` with optional prerelease/build metadata. */
const EXACT_SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

/**
 * Requires a dependency to be pinned to an exact version, and returns it.
 * Despite the name it guards every dependency in `PINNED_TOOLCHAIN_DEPENDENCIES`, sharp being only the default;
 * a range would let two machines resolve different versions and produce different bytes from identical sources, which is the one thing Renderer identity may not permit.
 */
export function assertExactSharpVersion(version: string | undefined, name = 'sharp'): string {
  if (!version || !EXACT_SEMVER.test(version)) {
    throw new Error(
      `${name} must be an exact-pinned dependency for renderer identity (got ${JSON.stringify(version)})`
    );
  }
  return version;
}

function pinnedToolchainVersions(repositoryRoot: string): Array<{ name: string; version: string }> {
  const manifest = JSON.parse(readFileSync(path.join(repositoryRoot, 'package.json'), 'utf8')) as {
    devDependencies?: Record<string, string>;
    dependencies?: Record<string, string>;
  };
  return PINNED_TOOLCHAIN_DEPENDENCIES.map((name) => ({
    name,
    version: assertExactSharpVersion(manifest.devDependencies?.[name] ?? manifest.dependencies?.[name], name),
  }));
}

/**
 * Gathers every input, computes the digest and writes `renderer-manifest.generated.ts`, returning the digest and how many entries went into it.
 * Reads the filesystem and writes to it, so it belongs to the asset assembly script rather than to anything running in a Worker.
 * The result is reproducible on any machine with the same commit, which is what makes the release check a local git diff of the generated file rather than a comparison against something served.
 */
export function writeRendererManifest(
  repositoryRoot: string,
  publisherDirectory: string
): { digest: string; entryCount: number } {
  const codeFiles = [
    ...filesBelow(publisherDirectory).filter((file) =>
      isRendererManifestAsset(path.relative(publisherDirectory, file))
    ),
    ...RENDERER_RUNTIME_CLOSURE_PATHS.map((relativePath) => path.join(repositoryRoot, relativePath)),
    path.join(repositoryRoot, 'workers/publisher/runtime-generated/rulebook-html-renderer.mjs'),
  ];
  const sourceEntries = [
    ...mediaSourceEntries(repositoryRoot),
    ...entriesFor(repositoryRoot, [path.join(repositoryRoot, 'public/web/logo.svg')]),
  ];
  const toolchainEntries = [
    ...entriesFor(
      repositoryRoot,
      [...GENERATED_IMAGE_INGREDIENT_PATHS, ...GENERATED_VECTOR_INGREDIENT_PATHS].map((relativePath) =>
        path.join(repositoryRoot, relativePath)
      )
    ),
    ...pinnedToolchainVersions(repositoryRoot).map(({ name, version }) => ({
      path: `toolchain/${name}-version`,
      bytes: new TextEncoder().encode(version),
    })),
  ];

  const { digest, components } = computeRendererManifestDigest(
    entriesFor(repositoryRoot, codeFiles),
    sourceEntries,
    toolchainEntries
  );
  const { pdf, viewport } = PUBLISHER_RENDERER_CONTRACT;
  const contract = `{
    viewport: {
      width: ${viewport.width},
      height: ${viewport.height},
      deviceScaleFactor: ${viewport.deviceScaleFactor},
    },
    pdf: {
      pageCount: ${pdf.pageCount},
      pageWidthMm: ${pdf.pageWidthMm},
      pageHeightMm: ${pdf.pageHeightMm},
      pageSizeToleranceMm: ${pdf.pageSizeToleranceMm},
      displayHeaderFooter: ${pdf.displayHeaderFooter},
      marginMm: {
        top: ${pdf.marginMm.top},
        right: ${pdf.marginMm.right},
        bottom: ${pdf.marginMm.bottom},
        left: ${pdf.marginMm.left},
      },
      preferCssPageSize: ${pdf.preferCssPageSize},
      printBackground: ${pdf.printBackground},
    },
  }`;
  writeFileSync(
    path.join(repositoryRoot, 'workers/publisher/renderer-manifest.generated.ts'),
    `// Generated after assembling the complete publisher Static Assets release.\n` +
      `// Run \`bun run publisher:assets\` after changing Renderer assets or the PDF contract.\n` +
      `// Generated images are identified by ingredients (media/ + rules + generator +\n` +
      `// sharp version), so this file is reproducible on any machine (wayfinder #269).\n` +
      `export const rendererManifest = {\n` +
      `  schemaVersion: 2,\n` +
      `  rendererIdentity: 'faction-sheet/sha256:${digest}',\n` +
      `  digest: '${digest}',\n` +
      `  components: {\n` +
      `    sources: '${components.sources}',\n` +
      `    toolchain: '${components.toolchain}',\n` +
      `    code: '${components.code}',\n` +
      `    contract: '${components.contract}',\n` +
      `  },\n` +
      `  contract: ${contract},\n` +
      `} as const;\n`
  );
  return { digest, entryCount: codeFiles.length + sourceEntries.length + toolchainEntries.length };
}
