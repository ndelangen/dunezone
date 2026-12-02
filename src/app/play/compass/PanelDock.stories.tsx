import preview from '@sb/preview';

import { alliancesSnapshot } from '../../routes/_app/play/alliances.stories.fixture';
import { gameMeta, install, removalSnapshot } from '../../routes/_app/play/game.stories.fixture';
import { battleStory } from '../../routes/_app/play/playing.stories.fixture';
import { productTransport } from '../../routes/_app/play/product.stories.fixture';
import { requestSnapshot } from '../panels/seats/SeatsPanel.stories.fixture';
import { setPanelDock } from './panelDockChoice';
import type { Slots } from './useOpenPanels';

/*
 * The Panel dock on the real table (#3050): a floating pill by the right edge with an icon for every Panel the viewer can open now,
 * grouped by kind (yours, the table, the players, history) with a divider between kinds, and a count on an icon where something waits.
 * The chats stay with the chat bar and the keyboard shortcuts with their key, so neither has an icon here.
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

/* What the slots start with, whatever an earlier visit left. */
function pinned(slots: Slots) {
  try {
    localStorage.setItem('dunezone-compass:slots', JSON.stringify(slots));
  } catch {
    /* Without storage the slots start empty. */
  }
}

const empty = () => pinned({ left: null, right: null });

/** A seated player's dock: nothing waits, so no icon carries a count, and one Logs icon stands for every log. */
export const Seated = meta.story({ beforeEach: [install(() => productTransport('seat-2')), empty] });

/** A spectator's dock: no hand, no private side-table, only what a watcher can open. */
export const Spectator = meta.story({ beforeEach: [install(() => productTransport('neutral')), empty] });

/** In a battle the Battle plan joins the dock, named with its key B. */
export const InBattle = meta.story({
  beforeEach: [install(() => productTransport('seat-2', battleStory('preparing'))), empty],
});

/** Seat 1 offers the viewer an alliance: the Alliances icon counts the offer. */
export const AllianceOffered = meta.story({
  beforeEach: [install(() => productTransport('seat-2', alliancesSnapshot())), empty],
});

/** A spectator asks for the open seat 3: the Seats & spectators icon counts the request. */
export const SeatRequested = meta.story({
  beforeEach: [install(() => productTransport('seat-2', requestSnapshot())), empty],
});

/** A removal vote runs against seat 1's player: the Seats & spectators icon counts it while it runs. */
export const RemovalVoteRunning = meta.story({
  beforeEach: [install(() => productTransport('seat-2', removalSnapshot())), empty],
});

/** A Panel pinned bottom right stands beside the pill, and its icon shows as open: the glyph in sand, with no tile around it. */
export const BesidePinnedPanel = meta.story({
  beforeEach: [install(() => productTransport('seat-2')), () => pinned({ left: null, right: { key: 'logs' } })],
});

/** The Logs Panel pinned at the Battles log, as a deep link or its select leaves it. */
export const LogsAtBattles = meta.story({
  beforeEach: [
    install(() => productTransport('seat-2')),
    () => pinned({ left: null, right: { key: 'logs', seat: 'battles' } }),
  ],
});

/** Panel dock turned off in the game menu: no pill, and a Panel pinned bottom right stands at the table's edge again. */
export const TurnedOff = meta.story({
  beforeEach: [
    install(() => productTransport('seat-2')),
    () => pinned({ left: null, right: { key: 'logs' } }),
    () => {
      setPanelDock(false);
      return () => setPanelDock(true);
    },
  ],
});
