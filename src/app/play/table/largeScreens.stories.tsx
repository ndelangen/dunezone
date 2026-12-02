import preview from '@sb/preview';

import { LargeScreens, SCREENS } from './largeScreens.stories.fixture';

/*
 * The large-screen ladders side by side, for choosing one: each story draws one screen, today and at every ladder.
 * The first three frame the Hand & spice Panel on its own, the last a table in a battle.
 * A preview shows the Panel's share of the screen, not its real size, so each preview links to the framed story for a look on the monitor itself, and the toolbar's "Large screens" applies a ladder to any Play story.
 * Ladder A is the product's (`play-ui-scale.css`); B to D live in .storybook/playUiLadder.ts and go when one is chosen.
 * Each preview is a live table, so neither Chromatic nor the story tests run these.
 */
const meta = preview.meta({
  title: 'Play/Large screens',
  component: LargeScreens,
  tags: ['!test'],
  parameters: { layout: 'fullscreen', chromatic: { disableSnapshot: true } },
});

const PANEL = 'pages-play-panels-hand-and-spice--full-hand';
const TABLE = 'pages-play-battles--revealed-pieces-still';

/** The Hand & spice Panel on a 4K screen, where the ladders differ most. */
export const On4K = meta.story({ name: 'On 4K', args: { storyId: PANEL, screen: SCREENS.uhd } });

/** The Hand & spice Panel on a QHD screen. */
export const OnQhd = meta.story({ name: 'On QHD', args: { storyId: PANEL, screen: SCREENS.qhd } });

/** The Hand & spice Panel on a Full HD screen. */
export const OnFullHd = meta.story({ name: 'On Full HD', args: { storyId: PANEL, screen: SCREENS.fullHd } });

/** A whole table in a battle on a 4K screen. */
export const On4KWholeTable = meta.story({ name: 'On 4K, whole table', args: { storyId: TABLE, screen: SCREENS.uhd } });
