import preview from '@sb/preview';

import { pageStoryMeta } from './storybookConfig';

/*
 * PROTOTYPE stories (design round, 2026-12-30): every variant of the three videos pages, for Norbert to pick from.
 * They carry no play functions; the variants are throwaway and the picked ones get real stories when they are built.
 */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos (design)',
  args: { path: '/videos' },
});

const phone = { viewport: { value: 'appMobile' } };

/** Browse A: the newest video large, then one sideways line per category. */
export const BrowseAShelves = meta.story({ args: { path: '/videos?variant=shelves' } });

/** Browse B: a tab per category, a search and a grid. */
export const BrowseBTabs = meta.story({ args: { path: '/videos?variant=tabs' } });

/** Browse C: the teachings as a numbered path, the rest as three short lists. */
export const BrowseCLearningPath = meta.story({ args: { path: '/videos?variant=path' } });

/** Browse D: one feed, newest first, with the categories as checkboxes beside it. */
export const BrowseDFeed = meta.story({ args: { path: '/videos?variant=feed' } });

/** Browse E: a player on the page with a list beside it; picking plays in place. */
export const BrowseETheatre = meta.story({ args: { path: '/videos?variant=theatre' } });

/** Browse F: each category drawn its own way. */
export const BrowseFMagazine = meta.story({ args: { path: '/videos?variant=magazine' } });

export const BrowseAShelvesPhone = meta.story({ args: { path: '/videos?variant=shelves' }, globals: phone });
export const BrowseBTabsPhone = meta.story({ args: { path: '/videos?variant=tabs' }, globals: phone });
export const BrowseCLearningPathPhone = meta.story({ args: { path: '/videos?variant=path' }, globals: phone });
export const BrowseDFeedPhone = meta.story({ args: { path: '/videos?variant=feed' }, globals: phone });
export const BrowseETheatrePhone = meta.story({ args: { path: '/videos?variant=theatre' }, globals: phone });
export const BrowseFMagazinePhone = meta.story({ args: { path: '/videos?variant=magazine' }, globals: phone });

/** Watch A: the player across the whole width, a teaching with chapters. */
export const WatchATheatre = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s&variant=theatre' } });

/** Watch B: the player with what to watch next beside it. */
export const WatchBRail = meta.story({ args: { path: '/videos/watch?v=hiofWvad3vQ&variant=rail' } });

/** Watch C: a played game with its table: factions, Ruleset, turns, and the winner kept closed. */
export const WatchCTable = meta.story({ args: { path: '/videos/watch?v=example-friday-table&variant=table' } });

/** Watch D: no page per video; it opens over the list. */
export const WatchDOverlay = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s&variant=overlay' } });

export const WatchATheatrePhone = meta.story({
  args: { path: '/videos/watch?v=teFtMnO17_s&variant=theatre' },
  globals: phone,
});
export const WatchCTablePhone = meta.story({
  args: { path: '/videos/watch?v=example-friday-table&variant=table' },
  globals: phone,
});

/** Suggest A: only the link. */
export const SuggestALinkOnly = meta.story({ args: { path: '/videos/suggest?variant=link' } });

/** Suggest B: the link, the category and optional details. */
export const SuggestBWithDetails = meta.story({ args: { path: '/videos/suggest?variant=details' } });

/** Suggest C: the form beside the tile it will become. */
export const SuggestCWithPreview = meta.story({ args: { path: '/videos/suggest?variant=preview' } });
