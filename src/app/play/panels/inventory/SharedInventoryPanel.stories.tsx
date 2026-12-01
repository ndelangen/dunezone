import preview from '@sb/preview';

import { SharedInventoryPanel } from './SharedInventoryPanel';
import { discoveryArgs, inventoryArgs, inPanel } from './SharedInventoryPanel.stories.fixture';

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

/** What an observer sees: the same shelves and pieces, with no add, draw or drag handle. */
export const Observer = meta.story({
  args: { inventory: { ...inventoryArgs().inventory, observing: true } },
});

/**
 * The Discovery tokens in the game box: the disc token shelf draws one at random for each back they share, and each draw wears its back.
 * Three tokens share the first back and two the second;
 * the faction tokens beside them are copies of one token each, so they get no draw.
 * A drawn token lands face down in front of the player who drew it.
 */
export const DiscoveryTokens = meta.story({ args: discoveryArgs() });

/** A Discovery token someone returned to the game box face down, such as a secret draw: it shows its back there, beside the face-up tokens, and goes by no name of its own. */
export const FaceDownToken = meta.story({ args: discoveryArgs(['discovery-shrine']) });
