/*
 * Which paths the Storybook Worker fetches from https://dune.zone instead of answering from the build (index.ts).
 * Its own module, free of Worker types, so the visual review's capture server (scripts/visual-review/capture.ts) answers the same paths the same way.
 */
/* `/published/` is the tutorial's live art (`src/app/routes/_app/tutorial/setup`); board faces there stay the build's own fixture. */
const MEDIA_PREFIXES = ['/m/', '/image/', '/web/', '/published/'];
const OWN_BOARD_FACES = '/published/boards/';
/* Seeded IDs have local art; production IDs continue to the application Worker. */
const OWN_ROUND_TOKENS = '/published/round-tokens/00000000000000000000';
const OWN_POINTER_TOKENS = '/published/pointer-tokens/00000000000000000000';
/* Seeded faction IDs start with nineteen zeros; the static build answers their tokens from its fixtures. */
const OWN_FACTION_TOKENS = '/published/faction-tokens/0000000000000000000';

export function isMediaPath(pathname: string): boolean {
  return (
    MEDIA_PREFIXES.some((prefix) => pathname.startsWith(prefix)) &&
    !pathname.startsWith(OWN_BOARD_FACES) &&
    !pathname.startsWith(OWN_ROUND_TOKENS) &&
    !pathname.startsWith(OWN_POINTER_TOKENS) &&
    !pathname.startsWith(OWN_FACTION_TOKENS)
  );
}
