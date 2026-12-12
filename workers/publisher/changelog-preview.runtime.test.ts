import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { RELEASES, releaseCardPath } from '../../src/shared/changelog/releases';
import { bundleRuntimeWorker } from './runtime-bundle.test-helper';

const repositoryRoot = path.resolve(import.meta.dirname, '../..');

/* Real workerd and WASM: the newest release's card is drawn from the bundled changelog on the desert. */
test("the What's new card is drawn per release, and an unknown release leads to the newest one's", async () => {
  const { directory, modules } = await bundleRuntimeWorker(
    `import { handleSocialImageRequest } from './social-image';
        export default { async fetch(request, env) {
          return (await handleSocialImageRequest(request, env)) ?? new Response('not a card', { status: 418 });
        } };`,
    'changelog-preview-runtime-'
  );
  const poster = await readFile(path.join(repositoryRoot, 'public/video/band-poster.jpg'));
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules,
      modulesRoot: directory,
      compatibilityDate: '2026-07-17',
      compatibilityFlags: ['nodejs_compat'],
      r2Buckets: ['ASSET_BUCKET', 'MEDIA_BUCKET', 'USER_IMAGE_BUCKET'],
      serviceBindings: {
        ASSETS: async (request: Request) =>
          new URL(request.url).pathname === '/video/band-poster.jpg'
            ? new Response(poster, { headers: { 'Content-Type': 'image/jpeg' } })
            : new Response('Not found', { status: 404 }),
      },
    })
  );
  try {
    const newest = RELEASES[0]!;
    const image = await mf.dispatchFetch(`https://dune.zone${releaseCardPath(newest)}`);
    expect(image.status).toBe(200);
    expect(image.headers.get('Content-Type')).toBe('image/png');
    /* Drawn on the desert: the poster is a local binding here, read well inside the three-second deadline. */
    expect(image.headers.get('X-Public-Fallback')).toBe('false');
    const png = Buffer.from(await image.arrayBuffer());
    expect(await sharp(png).metadata()).toMatchObject({ format: 'png', width: 1200, height: 630 });

    const head = await mf.dispatchFetch(`https://dune.zone${releaseCardPath(newest)}`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    await head.arrayBuffer();

    const stale = await mf.dispatchFetch(`https://dune.zone/social/changelog/${newest.date}-00000000.png`, {
      redirect: 'manual',
    });
    expect(stale.status).toBe(302);
    expect(stale.headers.get('Location')).toBe(`https://dune.zone${releaseCardPath(newest)}`);

    const missing = await mf.dispatchFetch('https://dune.zone/social/changelog/2000-01-01-00000000.png', {
      redirect: 'manual',
    });
    expect(missing.status).toBe(302);
    expect(missing.headers.get('Location')).toBe(`https://dune.zone${releaseCardPath(newest)}`);

    const post = await mf.dispatchFetch(`https://dune.zone${releaseCardPath(newest)}`, { method: 'POST' });
    expect(post.status).toBe(405);
    await post.arrayBuffer();
  } finally {
    await mf.dispose();
    await rm(directory, { recursive: true, force: true });
  }
}, 120_000);
