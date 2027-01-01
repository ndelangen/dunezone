import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { getPlatformProxy, unstable_dev } from 'wrangler';

import { BLOG_POST_PAGES, LISTED_BLOG_POST_PAGES } from '../src/shared/blogPostSlugs.ts';
import {
  TUTORIAL_PAGES,
  MEDIA_PUBLIC_PAGES,
  RECORDLESS_PUBLIC_PAGES,
  TOOL_PAGES,
} from '../src/shared/recordlessPublicPages.ts';
import { STATIC_PAGES } from '../src/shared/staticPages.ts';
import { VIDEO_LANDING_PAGES } from '../src/shared/videos/videoPages.ts';
import { jpegProfile, pngDimensions } from '../workers/publisher/image-inspection.ts';

/* Exercise the assembled Worker, including Static Assets precedence and the real TanStack entry. */
process.chdir(path.resolve(import.meta.dirname, '../workers/publisher'));
const fixtureFile = process.env.APPLICATION_RUNTIME_FIXTURE;
if (!fixtureFile) {
  throw new Error(
    'Runtime rehearsal requires APPLICATION_RUNTIME_FIXTURE; run scripts/verify-application-runtime-local.ts'
  );
}
const fixture = JSON.parse(readFileSync(fixtureFile, 'utf8')) as {
  backendUrl: string;
  siteUrl: string;
  storageDirectory: string;
  artifactKey: string;
  html: string;
};

/* Pages with no record behind them, the homepage among them, render without a metadata query, except the glossary, which embeds the saved Arrakis. */
const RECORDLESS_PAGES = [
  '/',
  ...RECORDLESS_PUBLIC_PAGES,
  ...TUTORIAL_PAGES,
  ...TOOL_PAGES,
  ...BLOG_POST_PAGES,
  ...MEDIA_PUBLIC_PAGES,
];

function assertPublicMetadataQueries(count: number, pathname: string, historicalFallback: boolean) {
  const expected = pathname === '/glossary' ? 1 : RECORDLESS_PAGES.includes(pathname) ? 0 : historicalFallback ? 2 : 1;
  assert.equal(count, expected, pathname);
}

for (const origin of [fixture.backendUrl, fixture.siteUrl]) {
  assert.equal(new URL(origin).hostname, '127.0.0.1', 'Runtime fixtures only accept an isolated loopback backend');
}
const platform = await getPlatformProxy<{ ASSET_BUCKET: { put(key: string, value: string): Promise<unknown> } }>({
  configPath: path.resolve('wrangler.jsonc'),
  persist: { path: path.join(fixture.storageDirectory, 'v3') },
  remoteBindings: false,
  envFiles: [],
});
try {
  await platform.env.ASSET_BUCKET.put(fixture.artifactKey, fixture.html);
} finally {
  await platform.dispose();
}
const worker = await unstable_dev('index.ts', {
  config: 'wrangler.jsonc',
  local: true,
  port: 0,
  persist: true,
  persistTo: fixture.storageDirectory,
  vars: {
    CONVEX_CLOUD_BASE_URL: fixture.backendUrl,
    CONVEX_EXECUTOR_BASE_URL: `${fixture.siteUrl}/asset-publishing/executor`,
    CONVEX_RENDER_URL: `${fixture.siteUrl}/asset-publishing/render`,
  },
  logLevel: 'error',
  envFiles: [],
  experimental: { disableExperimentalWarning: true, watch: false },
});
try {
  const bundledAssets = readdirSync('dist/public');
  const bandPoster = bundledAssets.find((name) => /^band_poster-[\w-]+\.jpg$/.test(name));
  const bandVideo = bundledAssets.find((name) => /^band-[\w-]+\.mp4$/.test(name));
  assert.ok(bandPoster, 'The header poster needs a content-hashed URL');
  assert.ok(bandVideo, 'The header video needs a content-hashed URL');
  for (const [name, source] of [
    [bandPoster, 'band-poster.jpg'],
    [bandVideo, 'band.mp4'],
  ]) {
    const response = await worker.fetch(`/public/${name}`);
    assert.equal(response.status, 200, name);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=31536000, immutable', name);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex', name);
    const original = readFileSync(`../../public/video/${source}`);
    assert.equal(Buffer.compare(Buffer.from(await response.arrayBuffer()), original), 0, name);
    const legacy = await worker.fetch(`/video/${source}`);
    assert.equal(legacy.status, 200, source);
    assert.equal(legacy.headers.get('X-Robots-Tag'), 'noindex', source);
    assert.equal(Buffer.compare(Buffer.from(await legacy.arrayBuffer()), original), 0, source);
  }
  const listener = 'tools/bidding-listener/v1';
  const supportFiles = readdirSync('dist/' + listener).map((name) => `/${listener}/${name}`);
  assert.ok(supportFiles.length > 0);
  for (const pathname of ['/font/candara.woff', '/font/candara.woff2', ...supportFiles]) {
    const resource = await worker.fetch(pathname, { method: 'HEAD' });
    assert.equal(resource.status, 200, pathname);
    assert.equal(resource.headers.get('X-Robots-Tag'), 'noindex', pathname);
  }
  const videoRange = await worker.fetch(`/public/${bandVideo}`, { headers: { Range: 'bytes=0-1023' } });
  /* Static Assets may answer a range request with the complete file, as the legacy video does. */
  assert.ok([200, 206].includes(videoRange.status));
  assert.equal(videoRange.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(videoRange.headers.get('X-Robots-Tag'), 'noindex');
  const originalVideo = readFileSync('../../public/video/band.mp4');
  assert.equal(
    Buffer.compare(
      Buffer.from(await videoRange.arrayBuffer()),
      videoRange.status === 206 ? originalVideo.subarray(0, 1024) : originalVideo
    ),
    0
  );
  const healthResponse = await worker.fetch('/__asset-publisher/health');
  assert.equal(healthResponse.status, 200);
  const health = (await healthResponse.json()) as { application: { release: string } };
  const robots = await worker.fetch('/robots.txt');
  assert.equal(robots.status, 200);
  assert.ok((await robots.text()).includes('Sitemap: https://dune.zone/sitemap.xml'));
  const sitemap = await worker.fetch('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('Content-Type') ?? '', /application\/xml/);
  assert.ok((await sitemap.text()).includes('https://dune.zone/sitemap-factions.xml'));
  assert.equal((await worker.fetch('/sitemap-missing.xml')).status, 404);
  const emptyProfile = '/profiles/new-player';
  const profileSitemap = await worker.fetch('/sitemap-profiles.xml');
  assert.equal(profileSitemap.status, 200);
  const listedProfiles = [...(await profileSitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)];
  assert.ok(listedProfiles.length > 0, 'The sitemap must include an active profile');
  for (const [, location] of listedProfiles) {
    const url = new URL(location!);
    assert.equal(url.origin, 'https://dune.zone');
    assert.match(url.pathname, /^\/profiles\/[^/]+$/);
    assert.notEqual(url.pathname, emptyProfile);
  }
  const pages = [
    emptyProfile,
    '/',
    '/factions',
    '/assets',
    '/assets/token-disc',
    '/rulesets',
    '/faq',
    '/profiles',
    ...RECORDLESS_PUBLIC_PAGES,
    ...TUTORIAL_PAGES,
    ...TOOL_PAGES,
    ...BLOG_POST_PAGES,
    ...MEDIA_PUBLIC_PAGES,
    ...VIDEO_LANDING_PAGES,
  ];
  let rulebookPage: string | undefined;
  let groupPage: string | undefined;
  let faqPage: string | undefined;
  let verifiedPages = 0;
  let nextSocialProbeAt = 0;
  /* Catalogues, profiles and the homepage can each link the same record; the first visit checks it, and a second would hit the cache. */
  const visited = new Set<string>();
  /* The homepage names showcase records by hand, so each must still answer at the address it links. */
  for (const pathname of pages) {
    if (visited.has(pathname) || (pathname.startsWith('/profiles/') && groupPage && faqPage)) {
      continue;
    }
    visited.add(pathname);
    verifiedPages += 1;
    /* A public link must resolve directly. Following a redirect would also take Wrangler outside its local harness. */
    const response = await worker.fetch(pathname, {
      headers: { Cookie: 'private=must-not-reach-ssr' },
      redirect: 'manual',
    });
    assert.equal(
      response.status,
      200,
      `${pathname} returned ${response.status} ${response.headers.get('Location') ?? ''}`
    );
    assert.equal(response.headers.get('X-Application-Release'), health.application.release, pathname);
    assert.equal(response.headers.get('Cache-Control'), 'no-store', pathname);
    assert.equal(response.headers.get('Set-Cookie'), null, pathname);
    assert.equal(response.headers.get('X-Public-Cache'), 'miss', pathname);
    /* A prerendered page that goes missing falls back to a server render silently, losing its head start. */
    if (pathname === '/' || STATIC_PAGES.includes(pathname)) {
      assert.equal(
        response.headers.get('X-Public-Renders'),
        '0',
        `${pathname} was rendered instead of served from the build`
      );
    }
    /* A public page that says noindex silently drops out of search. */
    assert.equal(response.headers.get('X-Robots-Tag'), null, pathname);
    const historicalFallback = pathname.endsWith('/runtime-manual?edition=1');
    const html = await response.text();
    /* A standalone tool page has no app header, so no band poster; every other page shows the one it preloads. */
    if (!TOOL_PAGES.includes(pathname)) {
      assert.ok(html.includes(`href="/public/${bandPoster}"`), `${pathname} does not preload the hashed poster`);
      assert.ok(html.includes(`src="/public/${bandPoster}"`), `${pathname} does not display the preloaded poster`);
    } else {
      assert.ok(
        !html.includes(`/public/${bandPoster}`),
        `${pathname} is a standalone tool and carries the app's poster`
      );
    }
    if (
      pathname === emptyProfile ||
      (BLOG_POST_PAGES.includes(pathname) && !LISTED_BLOG_POST_PAGES.includes(pathname))
    ) {
      /* Both remain readable by link without appearing in search. */
      assert.match(html, /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["']noindex["']/i, pathname);
    } else {
      assert.doesNotMatch(html, /<meta\b[^>]*\bname=["']robots["']/i, pathname);
    }
    assertPublicMetadataQueries(
      Number(response.headers.get('X-Public-Metadata-Queries') ?? 0),
      pathname,
      historicalFallback
    );
    if (pathname.endsWith('/runtime-manual')) {
      assert.match(html, /data-published-rulebook/);
      assert.match(html, /Rulebook page: Runtime Edition 2/);
    }
    if (historicalFallback) {
      assert.doesNotMatch(html, /data-published-rulebook/);
      assert.match(html, /Rulebook page: Runtime Edition 1/);
      assert.doesNotMatch(html, /Rulebook page: Runtime Edition 2/);
    }
    const hit = await worker.fetch(pathname);
    assert.equal(hit.headers.get('X-Public-Cache'), 'hit', pathname);
    assert.equal(hit.headers.get('X-Public-Metadata-Queries'), '0', pathname);
    const hitHtml = await hit.text();
    const nonce = /'nonce-([a-f0-9]+)'/.exec(response.headers.get('Content-Security-Policy') ?? '')?.[1];
    const hitNonce = /'nonce-([a-f0-9]+)'/.exec(hit.headers.get('Content-Security-Policy') ?? '')?.[1];
    assert.ok(nonce && hitNonce, `${pathname} needs a CSP nonce on both deliveries`);
    assert.notEqual(nonce, hitNonce, `${pathname} must not reuse a cached CSP nonce`);
    assert.equal(response.headers.get('X-Application-Render-Nonce'), null);
    assert.equal(hit.headers.get('X-Application-Render-Nonce'), null);
    assert.equal(hitHtml.replaceAll(hitNonce, 'NONCE'), html.replaceAll(nonce, 'NONCE'), pathname);
    for (const script of html.matchAll(/<script\b([^>]*)>/gi)) {
      if (/\btype="application\/ld\+json"/.test(script[1])) {
        continue;
      }
      assert.ok(
        script[1].includes(`nonce="${nonce}"`),
        `${pathname} has a script without its delivery nonce: ${script[0]}`
      );
    }
    if (pathname === '/factions' || pathname === '/assets/token-disc' || pathname === '/rulesets') {
      const links = [...html.matchAll(/<a[^>]+href="([^"]+)"/g)].map((match) => match[1]!);
      if (pathname === '/rulesets') {
        const details = [...new Set(links.filter((href) => /^\/rulesets\/(?!create(?:\/|$))[^/?]+\/?$/.test(href)))];
        assert.ok(details.length, `${pathname} has no ordinary detail link`);
        pages.push(...details);
      } else {
        const detail = links.find((href) =>
          pathname === '/factions'
            ? /^\/factions\/(?!create(?:\/|$))[^/?]+\/?$/.test(href)
            : /^\/assets\/token-disc\/(?!create(?:\/|$))[^/?]+\/?$/.test(href)
        );
        assert.ok(detail, `${pathname} has no ordinary detail link`);
        pages.push(detail);
      }
    }
    if (/^\/rulesets\/[^/]+\/?$/.test(pathname) && !rulebookPage) {
      rulebookPage = [...html.matchAll(/<a[^>]+href="([^"]+)"/g)]
        .map((match) => match[1]!)
        .find((href) => /^\/rulesets\/[^/]+\/rulebooks\/(?!create(?:\/|$))[^/?]+\/?$/.test(href));
      if (rulebookPage) {
        pages.push(rulebookPage, `${rulebookPage}?edition=1`);
      }
    }
    const publicLinks = [...html.matchAll(/<a[^>]+href="([^"]+)"/g)].map((match) => match[1]!);
    if (pathname === '/profiles') {
      const profiles = [...new Set(publicLinks.filter((href) => /^\/profiles\/[^/?]+\/?$/.test(href)))];
      assert.ok(profiles.length, 'The profile directory has no profile links');
      pages.push(...profiles);
    }
    if (pathname.startsWith('/profiles/')) {
      if (!groupPage) {
        groupPage = publicLinks.find((href) => /^\/groups\/(?!create(?:\/|$))[^/?]+\/?$/.test(href));
        if (groupPage) {
          pages.push(groupPage);
        }
      }
      if (!faqPage) {
        faqPage = publicLinks.find((href) => /^\/rulesets\/[^/]+\/faq\/(?!create(?:\/|$))[^/?]+\/?$/.test(href));
        if (faqPage) {
          pages.push(faqPage);
        }
      }
    }

    assert.match(html, /<h1[\s>]/, `${pathname} has no rendered heading`);
    assert.match(html, /rel="canonical"/, `${pathname} has no canonical URL`);
    assert.match(html, /property="og:title"/, `${pathname} has no social metadata`);
    assert.ok(html.endsWith('</html>'), `${pathname} returned a truncated document`);
    if (MEDIA_PUBLIC_PAGES.includes(pathname)) {
      /* The media layout builds each gallery's head from its child route's params, so check the canonical is the gallery's own. */
      assert.ok(
        html.includes(`rel="canonical" href="https://dune.zone${pathname}"`),
        `${pathname} has the wrong canonical URL`
      );
    }
    if (pathname === '/' || pathname === '/rulesets') {
      for (const book of [
        '/rulesets/gf9/rulebooks/dune-core-rules',
        '/rulesets/gf9-2-0/rulebooks/gf9-2-0-rulebook',
        '/rulesets/gf9-2-0/rulebooks/gf9-2019-to-2-0-what-changes',
      ]) {
        assert.ok(publicLinks.includes(book), `${pathname} needs a direct link to ${book}`);
      }
    }
    if (pathname === '/') {
      assert.match(html, /<h1\b[^>]*>Play the classic Dune board game online<\/h1>/i);
      assert.match(html, /Your rules\. Always within reach\./, 'The homepage chapters are not rendered on the server');
      assert.match(
        html,
        /<a[^>]+href="\/rulesets"[^>]*>(?:<[^>]+>)*Read the Rulesets/,
        'The homepage has no rendered Rulesets link'
      );
      const image = /property="og:image" content="([^"]+)"/.exec(html)?.[1];
      assert.ok(image, 'The homepage has no social image');
      assert.equal(new URL(image).origin, 'https://dune.zone');
      assert.match(html, /property="og:image:width" content="1200"/);
      assert.match(html, /property="og:image:height" content="630"/);
      assert.match(html, /name="twitter:card" content="summary_large_image"/);
      assert.ok(html.includes(`name="twitter:image" content="${image}"`));
      const jpeg = await worker.fetch(new URL(image).pathname);
      assert.equal(jpeg.status, 200);
      assert.match(jpeg.headers.get('Content-Type') ?? '', /image\/jpeg/);
      const profile = jpegProfile(new Uint8Array(await jpeg.arrayBuffer()));
      assert.equal(profile.widthPx, 1200);
      assert.equal(profile.heightPx, 630);
      const head = await worker.fetch('/', { method: 'HEAD', headers: { 'User-Agent': 'Twitterbot/1.0' } });
      assert.equal(head.status, 200);
      assert.equal(head.headers.get('X-Public-Cache'), 'hit');
      assert.equal(await head.text(), '');
    } else if (
      /* The galleries share one card template, and so do the blog posts, so one render covers each. */
      !(pathname.startsWith('/media/game/') && pathname !== MEDIA_PUBLIC_PAGES[1]) &&
      !(pathname.startsWith('/blog/') && pathname !== BLOG_POST_PAGES[0])
    ) {
      const image = /property="og:image" content="([^"]+)"/.exec(html)?.[1]?.replaceAll('&amp;', '&');
      assert.ok(image, `${pathname} has no social image URL`);
      const imageUrl = new URL(image);
      if (TOOL_PAGES.includes(pathname) && imageUrl.pathname.startsWith('/tools/')) {
        /* A tool with its own picture shares that static WebP instead of a rendered card. */
        const art = await worker.fetch(imageUrl.pathname);
        assert.equal(art.status, 200, `${pathname} shares a missing picture ${imageUrl.pathname}`);
        assert.equal(art.headers.get('Content-Type'), 'image/webp');
        await art.arrayBuffer();
      } else {
        /* The What's new page shares its newest release's card; every other page shares the catalogue card. */
        if (pathname === '/changelog') {
          assert.match(imageUrl.pathname, /^\/social\/changelog\/\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.png$/);
        } else {
          assert.equal(imageUrl.pathname, '/social/image.png');
        }
        /* Cold renders share the global 20-per-10-second budget.
         * Pace them at one per second; repeated cache reads need no delay.
         */
        await delay(Math.max(0, nextSocialProbeAt - performance.now()));
        nextSocialProbeAt = performance.now() + 1000;
        const png = await worker.fetch(imageUrl.pathname + imageUrl.search);
        assert.equal(png.status, 200, pathname);
        assert.equal(png.headers.get('Content-Type'), 'image/png');
        assert.deepEqual(pngDimensions(new Uint8Array(await png.arrayBuffer())), { widthPx: 1200, heightPx: 630 });
        const imageHit = await worker.fetch(imageUrl.pathname + imageUrl.search);
        assert.equal(
          imageHit.headers.get('X-Public-Cache'),
          'hit',
          `${pathname}: ${JSON.stringify(Object.fromEntries(imageHit.headers))}`
        );
        assert.equal(imageHit.headers.get('X-Public-Renders'), '0');
        assert.equal(imageHit.headers.get('X-Public-Artwork-Reads'), '0');
        await imageHit.arrayBuffer();
      }
    }

    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]!);
    assert.ok(scripts.length > 0, `${pathname} has no hydration entry`);
    for (const script of scripts) {
      const asset = await worker.fetch(script);
      assert.equal(asset.status, 200, script);
      assert.match(asset.headers.get('Content-Type') ?? '', /javascript/, script);
      assert.equal(asset.headers.get('X-Robots-Tag'), 'noindex', script);
      /* Cancelling a compressed asset logs a broken pipe from workerd on Linux.
       * Read the complete delivery so a truncated hydration entry also fails verification.
       */
      await asset.arrayBuffer();
    }
  }
  assert.ok(rulebookPage, 'No Ruleset has a published Rulebook link');
  assert.ok(groupPage, 'No profile has a Group link');
  assert.ok(faqPage, 'No profile has a FAQ question link');
  const browserOnlyPages = [
    '/admin/accounts',
    '/auth/oauth',
    '/imports',
    '/videos/add-channel',
    '/videos/review',
    '/videos/suggest',
    '/preview/sheet/atreides',
    '/media/topics',
    '/groups/create',
    '/groups/dreamers/edit',
    '/profiles/central/edit',
    '/rulesets/dreamrules/faq/create',
    '/factions/create',
    '/factions/testfaction/edit',
    '/assets/token-disc/create',
    '/rulesets/create',
    '/rulesets/dreamrules/edit',
    '/rulesets/dreamrules/rulebooks/create',
    '/rulesets/dreamrules/rulebooks/dream-rulebook/edit',
    '/auth/login',
    '/play',
  ];
  for (const pathname of browserOnlyPages) {
    const response = await worker.fetch(pathname);
    assert.equal(response.status, 200, pathname);
    assert.equal(response.headers.get('X-Application-Release'), null, pathname);
    /* Sign-in, editors and Play are not search results; a crawler that runs the shell would otherwise index them. */
    assert.match(await response.text(), /<meta name="robots" content="noindex"\/>/, pathname);
  }
  const icon = await worker.fetch('/favicon.ico');
  assert.equal(icon.status, 200);
  assert.match(icon.headers.get('Content-Type') ?? '', /^image\/svg\+xml/);
  assert.deepEqual(Buffer.from(await icon.arrayBuffer()), readFileSync('../../public/dune-zone-favicon.svg'));
  for (const pathname of [
    '/__missing_page__',
    '/__missing_icon__.svg',
    '/tutorial/__missing_thumbnail__.webp',
    '/videos/watch',
  ]) {
    const missing = await worker.fetch(pathname, { headers: { 'Sec-Fetch-Mode': 'navigate' } });
    assert.equal(missing.status, 404, pathname);
    await missing.arrayBuffer();
  }
  for (const pathname of [
    `${rulebookPage}?edition=9999`,
    '/assets/token-disc/__ssr_missing_asset__',
    '/rulesets/__ssr_missing_ruleset__',
    '/rulesets/__ssr_missing_ruleset__/rulebooks/__ssr_missing_rulebook__',
    '/factions/missing/extra',
    '/assets/unknown-type/missing/extra',
    '/glossary/missing',
    '/media/game/missing',
    '/blog/__ssr_missing_post__',
    '/media/game',
    '/media/missing',
  ]) {
    const missing = await worker.fetch(pathname);
    assert.equal(missing.status, 404, pathname);
    assert.match(await missing.text(), /Page not found/, pathname);
  }
  const capture = await worker.fetch('/publisher-capture.html');
  assert.equal(capture.status, 404);
  await capture.body?.cancel();
  console.log(
    JSON.stringify({
      ok: true,
      publicPages: verifiedPages,
      browserOnlyPages: browserOnlyPages.length,
      captureProtected: true,
      headerMedia: { poster: `/public/${bandPoster}`, video: `/public/${bandVideo}`, rangeStatus: videoRange.status },
    })
  );
} finally {
  await worker.stop();
}
