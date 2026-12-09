import preview from '@sb/preview';
import { expect } from 'storybook/test';

import { SharedInventoryPanel } from './SharedInventoryPanel';
import {
  directLoadArgs,
  discoveryArgs,
  discoveryLoadArgs,
  hiddenArgs,
  inventoryArgs,
  inPanel,
  traitorArgs,
} from './SharedInventoryPanel.stories.fixture';

/*
 * The game box panel's content alone, in a panel's frame: a shelf for every type the catalogue can add,
 * each with its own +, its pieces on one row that scrolls sideways. Hover a tech token for what it does.
 */
const meta = preview.meta({
  title: 'Play/Panels/Game box',
  component: SharedInventoryPanel,
  decorators: [inPanel],
  globals: { motion: 'on' },
  args: inventoryArgs(),
});

/** A Treachery deck, faction tokens and the seven Dreamrules tech tokens; the other shelves are empty. */
export const Shelves = meta.story({});

/**
 * The traitor deck's actions at the top of the game box, all game long: gather the traitor cards lying on the table, force collect every traitor card back into one shuffled deck, hands included, and shuffle and deal four to each player.
 * Their (?) say what each does;
 * an observer sees none of them.
 */
export const TraitorCards = meta.story({
  args: traitorArgs(),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Hold to force collect traitor cards' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Shuffle and deal traitors' })).toBeVisible();
  },
});

/** A deal waits until the traitor cards lie in one deck: its button says so on hover. */
export const TraitorDealBlocked = meta.story({
  args: traitorArgs('Collect the traitor cards into one deck first.'),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Shuffle and deal traitors' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  },
});

/** What an observer sees: the same shelves and pieces, with no add, draw or drag handle. */
export const Observer = meta.story({
  args: { inventory: { ...inventoryArgs().inventory, observing: true } },
});

/**
 * The ruleset's Discovery tokens, face up, on a shelf of their own above the rest: it draws one at random from each pile, and each draw wears its pile's back.
 * Two tokens lie in the Hiereg pile and two in the Smuggler pile, with dune.zone's published art (start Storybook with STORYBOOK_LIVE_PUBLISHED=1);
 * the faction tokens stay on the Disc tokens shelf, since they are no Discovery tokens.
 * A drawn token lands face down in front of the player who drew it.
 */
export const DiscoveryTokens = meta.story({ args: discoveryArgs() });

/** A Discovery token someone returned to the game box face down, such as a secret draw: it shows its back there, beside the face-up tokens, and goes by "Discovery token" alone. */
export const FaceDownToken = meta.story({ args: discoveryArgs(['discovery-shrine']) });

/**
 * The tech tokens after Hide: face down and shuffled, so nobody can tell which ones a draw took.
 * Hide stays pressed while they lie face down;
 * Random still draws one, face up, onto the table.
 */
export const TechTokensHidden = meta.story({ args: hiddenArgs('token-tech') });

/**
 * The Discovery tokens as a game starts, and after Hide: face down and shuffled, each behind its pile's back, so nobody can tell which ones a draw took.
 * The faction tokens on the Disc tokens shelf are no Discovery tokens, so Hide leaves them face up.
 */
export const DiscoveryTokensHidden = meta.story({ args: hiddenArgs('discovery') });

/**
 * Loading more into the game box (#3052): the Disc tokens shelf's catalogue is open on an asset the table has checked, and Add puts it on its shelf at once.
 * Nobody approves it: any seated player adds at any time, and every other player is told who added what.
 */
export const DirectLoad = meta.story({ args: directLoadArgs() });

/** The Discovery tokens shelf's +, open on the bundles: a bundle added here lands on the shelf as Discovery tokens, face down and shuffled. */
export const DiscoveryLoad = meta.story({ args: discoveryLoadArgs() });
