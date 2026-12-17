import { TUTORIAL_PAGES } from '@shared/recordlessPublicPages';

import { chapterArt, TUTORIAL_CHAPTERS } from '@app/routes/_app/tutorial/chapters';
import type { CatalogueTile } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';
import { TutorialTileStrip } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';

/*
 * The Learn to play page's chapter tiles, as the page draws them, on one line that scrolls sideways, in the post about the tutorial (Norbert, 2026-11-07: show the real tiles, one line of them, not every row).
 * Both read the sitemap's list of playable chapters so neither loads the game.
 */
const TILES: readonly CatalogueTile[] = TUTORIAL_CHAPTERS.map((chapter) => ({
  ...chapter,
  art: chapterArt(chapter),
  link: TUTORIAL_PAGES.includes(`/tutorial/${chapter.slug}`)
    ? { to: '/tutorial/$chapter', params: { chapter: chapter.slug } }
    : undefined,
}));

export function ChapterTiles() {
  return <TutorialTileStrip tiles={TILES} label="Tutorial chapters" />;
}
