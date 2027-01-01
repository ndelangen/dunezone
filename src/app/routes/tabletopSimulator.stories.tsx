import preview from '@sb/preview';

import { pageStoryMeta } from './storybookConfig';

/* Design round for the Tabletop Simulator guide: five layouts of the same words. */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Tabletop Simulator guide (design)',
  args: { path: '/tutorial/tabletop-simulator' },
});

const phone = { viewport: { value: 'appMobile' } };
const at = (search: string) => `/tutorial/tabletop-simulator?${search}`;

/** Join, host our table or host another mod: one tab each, showing only those steps. */
export const Tabs = meta.story({ args: { path: at('variant=tabs') } });

/** The same page opened on hosting the Dune Zone table. */
export const TabsHosting = meta.story({ args: { path: at('variant=tabs&part=host') } });

export const TabsPhone = meta.story({ args: { path: at('variant=tabs&part=host') }, globals: phone });

/** Everything on one long page, a picture beside each part. */
export const Walkthrough = meta.story({ args: { path: at('variant=walkthrough') } });

/** Tiles like the Learn to play page, one short chapter behind each. */
export const Chapters = meta.story({ args: { path: at('variant=chapters') } });

/** No pictures: every step and key at once, to keep open beside the game. */
export const CheatSheet = meta.story({ args: { path: at('variant=cheat-sheet') } });

/** One path for a new player: buy it, learn the controls, join a game, our table with its video (a placeholder), then hosting. */
export const FirstGame = meta.story({ args: { path: at('variant=first-game') } });
