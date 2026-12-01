import { commands } from 'vite-plus/test/browser';

/* The command vitest.storybook.config.ts registers; typed here, since vite-plus re-exports BrowserCommands from a module this project cannot augment. */
type MotionCommands = typeof commands & { emulateReducedMotion: (reduce: boolean) => Promise<void> };

/* Components that read `prefers-reduced-motion` directly ignore the motion cookie, so the story run sets the media feature itself. */
export async function emulateReducedMotion(reduce: boolean): Promise<void> {
  await (commands as MotionCommands).emulateReducedMotion(reduce);
}
