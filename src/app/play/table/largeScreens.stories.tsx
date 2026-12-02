import preview from '@sb/preview';

import { LargeScreens } from './largeScreens.stories.fixture';

/*
 * The large-screen ladders side by side, for choosing one: each story draws one ladder on a laptop and three monitors.
 * The first four frame the Hand & spice Panel on its own, the last four a table in a battle.
 * A preview shows the Panel's share of the screen, not its real size, so each caption links to the framed story for a look on the monitor itself, and the toolbar's "Large screens" applies a ladder to any Play story.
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

/** The product's ladder: 1.125 from 1920 by 1080, 1.25 from 2560 by 1400, 1.5 from 3200 by 1800, 1.75 from 3800 by 2100. */
export const AGentle = meta.story({ name: 'A Gentle', args: { storyId: PANEL, ladder: 'a' } });

/** Panels keep about a laptop's share of the screen: 1.125 from 1700 by 1050, 1.25 from 1920 by 1150, 1.5 from 2400 by 1400, 2 from 3200 by 1900, 2.25 from 3800 by 2100. */
export const BKeepProportion = meta.story({ name: 'B Keep proportion', args: { storyId: PANEL, ladder: 'b' } });

/** Two steps only: 1.25 from 2300 by 1300 and 1.75 from 3400 by 1900. */
export const CTwoBigSteps = meta.story({ name: 'C Two big steps', args: { storyId: PANEL, ladder: 'c' } });

/** A tenth at a time: 1.1 from 1800 by 1000, 1.2 from 2100 by 1150, 1.3 from 2400 by 1350, 1.4 from 2800 by 1550, 1.6 from 3200 by 1800, 1.8 from 3800 by 2100. */
export const DFineSteps = meta.story({ name: 'D Fine steps', args: { storyId: PANEL, ladder: 'd' } });

/** Ladder A on a whole table. */
export const AGentleInContext = meta.story({ name: 'A Gentle, in context', args: { storyId: TABLE, ladder: 'a' } });

/** Ladder B on a whole table. */
export const BKeepProportionInContext = meta.story({
  name: 'B Keep proportion, in context',
  args: { storyId: TABLE, ladder: 'b' },
});

/** Ladder C on a whole table. */
export const CTwoBigStepsInContext = meta.story({
  name: 'C Two big steps, in context',
  args: { storyId: TABLE, ladder: 'c' },
});

/** Ladder D on a whole table. */
export const DFineStepsInContext = meta.story({
  name: 'D Fine steps, in context',
  args: { storyId: TABLE, ladder: 'd' },
});
