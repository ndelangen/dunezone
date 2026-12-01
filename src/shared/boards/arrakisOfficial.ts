/** The slug of the saved Arrakis board, published from the bundled preset: the glossary teaches on its face and new Rulebook scenes start on it. */
export const ARRAKIS_BOARD_SLUG = 'arrakis-official';

/** The publisher URL for the saved Arrakis board at a particular revision. */
export function arrakisBoardDataHref(revision: string) {
  return `/data/arrakis-board/${encodeURIComponent(revision)}.json`;
}
