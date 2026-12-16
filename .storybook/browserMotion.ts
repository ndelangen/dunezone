/*
 * Storybook in a browser follows that browser's motion preference, and the visual review captures
 * with reduced motion (scripts/visual-review/capture.ts). The Vitest story run swaps this module
 * for browserMotion.vitest.ts, which emulates the preference per story.
 */
export async function emulateReducedMotion(_reduce: boolean): Promise<void> {}
