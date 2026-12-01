import preview from '@sb/preview';
import type { Decorator } from '@storybook/tanstack-react';

import { conversationPair, gameMeta, install } from '../../routes/_app/play/game.stories.fixture';
import { battleStory } from '../../routes/_app/play/playing.stories.fixture';
import { playingSnapshot, productTransport } from '../../routes/_app/play/product.stories.fixture';
import { PanelDockLookContext } from './PanelDock';
import type { PanelDockLook } from './PanelDock';
import type { Slots } from './useOpenPanels';

/*
 * The Panel dock on the real table (#3050): an icon on the right edge for every Panel the viewer can open now.
 * The first six stories are the six looks to choose between, each over the same quiet game; the rest show the default look as the table changes.
 */
const meta = preview.meta({
  ...gameMeta,
  title: 'Play/Panel dock',
  globals: { motion: 'on' },
  parameters: { ...gameMeta.parameters, chromatic: { disableSnapshot: true } },
  tags: ['!test'],
  loaders: [
    async () => {
      await import('../table/HostedTable');
    },
  ],
});

/* The look a story's table wears; the table itself always wears the default. */
const wearing = (look: PanelDockLook): Decorator =>
  function Wearing(Story) {
    return (
      <PanelDockLookContext value={look}>
        <Story />
      </PanelDockLookContext>
    );
  };

/* What the slots start with, whatever an earlier visit left. */
function pinned(slots: Slots) {
  try {
    localStorage.setItem('dunezone-compass:slots', JSON.stringify(slots));
  } catch {
    /* Without storage the slots start empty. */
  }
}

const quiet = [install(() => productTransport('seat-2')), () => pinned({ left: null, right: null })];

/* The same game with messages waiting in the table chat, for the look that counts them. */
const unread = [
  install(() => {
    const { factionId } = conversationPair();
    return productTransport('seat-2', playingSnapshot(), {
      conversationSummaries: { factionId, entries: [{ peerId: '@table', latest: 7, unread: 7, cleared: 0 }] },
    });
  }),
  () => pinned({ left: null, right: null }),
];

/** Look 1: a slim rail of icons flush to the right edge, under the camera toggle. */
export const Rail = meta.story({ decorators: [wearing('rail')], beforeEach: quiet });

/** Look 2: a floating pill, clear of the edge and centred between the camera toggle and the table's bottom edge. */
export const Pill = meta.story({ decorators: [wearing('pill')], beforeEach: quiet });

/** Look 3, the table's default: the rail with its icons grouped by kind (yours, the table, the players, history) and a divider between kinds. */
export const Grouped = meta.story({ decorators: [wearing('grouped')], beforeEach: quiet });

/** Look 4: icons alone at rest; pointing at the rail, or focusing an icon, widens it to name every Panel with its key. */
export const Labels = meta.story({ decorators: [wearing('labels')], beforeEach: quiet });

/** Look 5: a compact rail with counts on its icons: the pieces in hand, unread table chat, seat requests. */
export const Badges = meta.story({ decorators: [wearing('badges')], beforeEach: unread });

/** Look 6: only a small tab on the edge at rest; pointing at it, or focusing an icon, slides the rail out. */
export const Tab = meta.story({ decorators: [wearing('tab')], beforeEach: quiet });

/** A spectator's dock: no hand, no private side-table, only what a watcher can open. */
export const Spectator = meta.story({
  beforeEach: [install(() => productTransport('neutral')), () => pinned({ left: null, right: null })],
});

/** In a battle the Battle plan joins the dock, named with its key B. */
export const InBattle = meta.story({
  beforeEach: [
    install(() => productTransport('seat-2', battleStory('preparing'))),
    () => pinned({ left: null, right: null }),
  ],
});

/** A Panel pinned bottom right stands beside the dock, and its icon shows as open. */
export const BesidePinnedPanel = meta.story({
  beforeEach: [install(() => productTransport('seat-2')), () => pinned({ left: null, right: { key: 'game-log' } })],
});
