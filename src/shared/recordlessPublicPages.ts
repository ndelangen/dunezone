/**
 * Public pages with no record behind them: served by the Worker, rendered on the server, listed in the landing sitemap.
 * Imports nothing, so the Node-run release verification can load it directly.
 */
export const RECORDLESS_PUBLIC_PAGES = [
  '/glossary',
  '/contributing',
  '/future-plans',
  '/tools',
  '/privacy',
  '/blog',
  '/changelog',
];

/**
 * Built tools below /tools, in the landing sitemap.
 * A planned tool's placeholder stays out.
 * A test holds this list to the tools registry's `built` flags.
 */
export const TOOL_PAGES: string[] = [
  '/tools/prediction-locket',
  '/tools/atreides-treachery-tracker',
  '/tools/spice-deck',
  '/tools/battle-wheel',
  '/tools/bidding',
];

/**
 * The script nonce the build prerenders static pages with (see `prerenderedPageFile`).
 * The Worker serves that file in place of a server render and swaps this placeholder for a fresh nonce on every delivery, as it does for a cached render.
 */
export const PRERENDERED_PAGE_NONCE = '0'.repeat(32);

/**
 * The homepage shows no stored data, so the build prerenders it to this file.
 * It cannot be `index.html`, which is the SPA shell every browser-only page is served from.
 */
export const PRERENDERED_HOMEPAGE_FILE = '/_home.html';

/**
 * The build file a public page would be prerendered to: `/_home.html` for the homepage, `<path>/index.html` for any other.
 * The build prerenders only pages with no stored data (`STATIC_PAGES` in `staticPages.ts`);
 * the Worker looks for this file and renders on request when it is not there.
 * A path ending in a slash is another spelling of a page, so it has no file and reaches the server render, which canonicalizes it.
 */
export function prerenderedPageFile(pathname: string): string | null {
  if (pathname === '/') {
    return PRERENDERED_HOMEPAGE_FILE;
  }
  return pathname.endsWith('/') ? null : `${pathname}/index.html`;
}

/** The guide to playing in Tabletop Simulator: a page beside the Play chapters, which teach our own table. */
export const TABLETOP_SIMULATOR_GUIDE = '/tutorial/tabletop-simulator';

/**
 * The tutorial catalogues and every tutorial that is built: public, server-rendered and in the landing sitemap.
 * Play chapters live below `/tutorial`, creator tutorials below `/create`;
 * tests hold this list to the routes and chapter scripts.
 */
export const TUTORIAL_PAGES = [
  '/tutorial',
  '/create',
  '/create/faction',
  '/create/variant',
  TABLETOP_SIMULATOR_GUIDE,
  ...[
    'welcome',
    'create-a-game',
    'find-a-game',
    'take-a-seat',
    'draft-and-trade',
    'looking-around',
    'moving-pieces',
    'windows',
    'your-hand-and-spice',
    'decks-and-dealing',
    'what-goes-where',
    'setup',
    'phases-and-turns',
    'alliances-and-talking',
    'bidding',
    'battle',
    'ending-a-game',
    'the-private-side-table',
    'bring-your-own-pieces',
    'mentat-recall',
    'moderation',
  ].map((chapter) => `/tutorial/${chapter}`),
];

/** Introductory topics in the guide's Start here tab group. */
export const CONTRIBUTING_INTRO_PAGES = [
  { slug: 'stack', title: 'Technology stack' },
  { slug: 'setup', title: 'Local setup' },
] as const;

/** Topics in the guide's subject tab groups. */
export const CONTRIBUTING_LESSONS = {
  code: [
    { slug: 'data', title: 'A page and its data' },
    { slug: 'interface', title: 'Building a page' },
    { slug: 'testing', title: 'Checks' },
  ],
  deployment: [
    { slug: 'publishing', title: 'Image publishing' },
    { slug: 'schema', title: 'Schema changes' },
  ],
  glossary: [
    { slug: 'page', title: 'Parts of a page' },
    { slug: 'structure', title: 'Code structure' },
    { slug: 'board', title: 'Boards and tints' },
    {
      slug: 'assets',
      title: 'Image terms',
    },
    {
      slug: 'data',
      title: 'Data terms',
    },
  ],
  decisions: [
    { slug: 'components', title: 'Components' },
    { slug: 'layout', title: 'Layout and spacing' },
    { slug: 'data', title: 'Data and state' },
    { slug: 'look', title: 'Interaction' },
    { slug: 'code', title: 'Code and tests' },
  ],
} as const;

export type ContributingCategory = keyof typeof CONTRIBUTING_LESSONS;

function contributingLessonPath(category: ContributingCategory, slug: string) {
  const folder = category === 'decisions' ? 'design-decisions' : category;
  return '/contributing/' + folder + '/' + slug;
}

/** Earlier guide addresses redirect to the matching topic in the scrolling guide. */
export const CONTRIBUTING_SUBPAGES = [
  ...CONTRIBUTING_INTRO_PAGES.map((topic) => '/contributing/' + topic.slug),
  '/contributing/code',
  '/contributing/deployment',
  '/contributing/glossary',
  '/contributing/design-decisions',
  ...Object.entries(CONTRIBUTING_LESSONS).flatMap(([category, lessons]) =>
    lessons.map((lesson) => contributingLessonPath(category as ContributingCategory, lesson.slug))
  ),
];

/**
 * Record-less pages the page header links to, so the footer leaves them out;
 * every other one needs a footer link.
 */
export const HEADER_PUBLIC_PAGES = ['/tools', '/blog'];

/**
 * The media library's game galleries, by path slug.
 * The Topic and Lucide icon libraries stay browser-only, because they show third-party icon sets rather than Dune Zone artwork.
 */
export const MEDIA_GALLERY_SLUGS = ['decals', 'symbols', 'emblems', 'icons', 'troops', 'leaders', 'planets', 'covers'];

/** The media overview and its galleries, served like the record-less pages above but without their descendants. */
export const MEDIA_PUBLIC_PAGES = ['/media', ...MEDIA_GALLERY_SLUGS.map((slug) => `/media/game/${slug}`)];
