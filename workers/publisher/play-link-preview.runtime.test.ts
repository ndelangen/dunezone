import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { build } from 'esbuild';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { socialCardHref } from '../../src/shared/socialCard';

const repositoryRoot = path.resolve(import.meta.dirname, '../..');
const SHELL =
  '<!DOCTYPE html><html><head><title>Dune Zone</title><script>window.shell = 1</script></head><body></body></html>';

const OPEN: PlayInvitePreview = {
  name: 'Secret Arrakeen picnic',
  rulesetName: 'Dreamrules',
  host: 'Chani',
  seatCount: 6,
  seats: [
    { faction: { id: 'abcdefghijklmnop', name: 'Atreides', color: '#4B4C0D' } },
    { faction: { id: 'qrstuvwxyzabcdef', name: 'Harkonnen', color: '#191311' } },
    { faction: null },
  ],
};

/* Real workerd, R2, HTMLRewriter and WASM; the only outbound request answered is the invite preview query. */
test('Play pages carry link-preview tags and a game invite draws its own card', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'play-preview-runtime-'));
  const require = createRequire(import.meta.url);
  const binaryModules: { type: 'CompiledWasm' | 'Data'; path: string; contents: Uint8Array }[] = [];
  const output = await build({
    stdin: {
      contents: `import { handlePlayDocumentRequest, handlePlayInviteImageRequest } from './play-link-preview';
        import { handleSocialImageRequest } from './social-image';
        export default { async fetch(request, env) {
          if (new URL(request.url).pathname === '/social/image.png') {
            return handleSocialImageRequest(request, env);
          }
          return (await handlePlayInviteImageRequest(request, env)) ??
            (await handlePlayDocumentRequest(request, env.ASSETS)) ??
            new Response('not a Play page', { status: 418 });
        } };`,
      resolveDir: import.meta.dirname,
      sourcefile: 'play-preview-runtime.ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    conditions: ['workerd', 'worker', 'browser'],
    target: 'es2022',
    write: false,
    outdir: directory,
    entryNames: 'index',
    external: ['node:*'],
    jsx: 'automatic',
    plugins: [
      {
        name: 'worker-binary-modules',
        setup(builder) {
          builder.onResolve({ filter: /\.(wasm|woff)$/ }, async (args) => {
            const source = require.resolve(args.path, { paths: [args.resolveDir] });
            const name = path.basename(source);
            binaryModules.push({
              type: source.endsWith('.wasm') ? 'CompiledWasm' : 'Data',
              path: path.join(directory, name),
              contents: await readFile(source),
            });
            return { path: './' + name, external: true };
          });
        },
      },
    ],
  });
  const modules = [
    ...output.outputFiles.map((file) => ({ type: 'ESModule' as const, path: file.path, contents: file.contents })),
    ...binaryModules,
  ];
  modules.sort((a, b) => Number(b.path.endsWith('index.js')) - Number(a.path.endsWith('index.js')));
  const queries: unknown[] = [];
  const [poster, map] = await Promise.all([
    readFile(path.join(repositoryRoot, 'public/video/band-poster.jpg')),
    readFile(path.join(repositoryRoot, 'public/page/map.svg')),
  ]);
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules,
      modulesRoot: directory,
      compatibilityDate: '2026-07-17',
      compatibilityFlags: ['nodejs_compat'],
      r2Buckets: ['ASSET_BUCKET'],
      bindings: { CONVEX_CLOUD_BASE_URL: 'https://convex.test' },
      serviceBindings: {
        ASSETS: async (request: Request) => {
          const { pathname } = new URL(request.url);
          if (pathname === '/video/band-poster.jpg') {
            return new Response(poster, { headers: { 'Content-Type': 'image/jpeg' } });
          }
          if (pathname === '/page/map.svg') {
            return new Response(map, { headers: { 'Content-Type': 'image/svg+xml' } });
          }
          return new Response(SHELL, {
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "script-src 'sha256-x'" },
          });
        },
      },
      outboundService: async (request: Request) => {
        const body = (await request.json()) as { path: string; args: { address: string } };
        queries.push(body);
        const value = body.args.address === 'secret-arrakeen-picnic' ? OPEN : null;
        return Response.json({ status: 'success', value });
      },
    })
  );
  try {
    const bucket = await mf.getR2Bucket('ASSET_BUCKET');
    const red = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#ff0000' } })
      .jpeg()
      .toBuffer();
    await bucket.put('faction-tokens/abcdefghijklmnop/token.jpg', red);

    const lobby = await mf.dispatchFetch('https://dune.zone/play');
    const lobbyHtml = await lobby.text();
    expect(lobby.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(lobby.headers.get('Content-Security-Policy')).toBe("script-src 'sha256-x'");
    expect(lobbyHtml).toContain('<meta property="og:image" content="https://dune.zone/social-preview/lobby.jpg">');
    expect(lobbyHtml).toContain('<script>window.shell = 1</script>');

    const game = await (await mf.dispatchFetch('https://dune.zone/play/Secret-Arrakeen-Picnic')).text();
    expect(game).toContain(
      '<meta property="og:image" content="https://dune.zone/social/play/secret-arrakeen-picnic.png">'
    );
    expect(game).toContain('<meta property="og:title" content="A game of Dune on Dune Play">');
    expect(await (await mf.dispatchFetch('https://dune.zone/play/create')).text()).toContain(
      '/social-preview/lobby.jpg'
    );
    expect((await mf.dispatchFetch('https://dune.zone/factions')).status).toBe(418);
    expect((await mf.dispatchFetch('https://dune.zone/play/a/b')).status).toBe(418);

    /* A catalogue card drawn first in the same isolate: both renderers share one WASM setup. */
    const catalogue = await mf.dispatchFetch(
      'https://dune.zone' + socialCardHref({ name: 'Atreides', kind: 'Faction', description: '' })
    );
    expect(catalogue.status).toBe(200);
    await catalogue.arrayBuffer();
    const image = await mf.dispatchFetch('https://dune.zone/social/play/secret-arrakeen-picnic.png');
    expect(image.status).toBe(200);
    expect(image.headers.get('Content-Type')).toBe('image/png');
    const png = Buffer.from(await image.arrayBuffer());
    expect(await sharp(png).metadata()).toMatchObject({ format: 'png', width: 1200, height: 630 });
    /* The first seat on the pass's stub shows the faction's published token. */
    const { data } = await sharp(png)
      .extract({ left: 720, top: 312, width: 4, height: 4 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(data[0]).toBeGreaterThan(200);
    expect(data[1]).toBeLessThan(60);

    const missing = await mf.dispatchFetch('https://dune.zone/social/play/no-such-game.png', { redirect: 'manual' });
    expect(missing.status).toBe(302);
    expect(missing.headers.get('Location')).toBe('https://dune.zone/social-preview/lobby.jpg');
    expect(queries).toEqual([
      { path: 'playInvites:preview', args: { address: 'secret-arrakeen-picnic' }, format: 'json' },
      { path: 'playInvites:preview', args: { address: 'no-such-game' }, format: 'json' },
    ]);
  } finally {
    await mf.dispose();
    await rm(directory, { recursive: true, force: true });
  }
}, 120_000);
