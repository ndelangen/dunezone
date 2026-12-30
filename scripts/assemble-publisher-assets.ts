import { cpSync, existsSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { writeRendererManifest } from '../workers/publisher/renderer-manifest-build';
import { assemblePublisherAssets, inspectPublisherAssets, omitStaticRasters } from './lib/publisher-assets';
import { tableFileManifest, tableFileSources } from './tts/table-file-manifest';

const repositoryRoot = path.resolve(import.meta.dir, '..');
const appDirectory = path.join(repositoryRoot, 'dist/client');
const publisherDirectory = path.join(repositoryRoot, 'workers/publisher/dist');
const headersFile = path.join(repositoryRoot, 'workers/publisher/_headers');
const checkOnly = process.argv.includes('--check-only');
/*
 * The production deploy runs this mode after its checks: the release then carries no raster copies, because the deploy publishes every variant to R2 before it goes live (#1888 step 7b).
 * Local and CI Workers have empty buckets, so every other build keeps them.
 */
if (process.argv.includes('--omit-static-rasters')) {
  const omittedRasters = omitStaticRasters(publisherDirectory);
  console.log(JSON.stringify({ ok: true, ...inspectPublisherAssets(publisherDirectory), omittedRasters }));
  process.exit(0);
}
if (!checkOnly) {
  const { buildTtsStarter } = await import('../tools/tts/build');
  const { ttsStarter, ttsTableFiles } = buildTtsStarter();
  assemblePublisherAssets(appDirectory, publisherDirectory, headersFile, ttsStarter);
  /* The starter can generate files on a fresh checkout after Vite has copied public/. */
  for (const tree of ['obj', 'm']) {
    const destination = path.join(publisherDirectory, tree);
    if (!existsSync(destination)) {
      cpSync(path.join(repositoryRoot, 'public', tree), destination, { recursive: true });
    }
  }
  if (JSON.stringify(tableFileManifest(publisherDirectory)) !== JSON.stringify(ttsTableFiles)) {
    throw new Error('The assembled table files differ from the starter. Rebuild the publisher assets.');
  }
  writeFileSync(path.join(publisherDirectory, 'obj/table-files.json'), JSON.stringify(tableFileSources(ttsTableFiles)));
}
const report = inspectPublisherAssets(publisherDirectory);
if (!statSync(path.join(repositoryRoot, 'dist/server/server.js')).isFile()) {
  throw new Error('Application server build is missing');
}
const rendererManifest = checkOnly ? undefined : writeRendererManifest(repositoryRoot, publisherDirectory);

console.log(JSON.stringify({ ok: true, ...report, rendererManifest }));
