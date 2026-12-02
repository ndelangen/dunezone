import type { GameSnapshot } from '@shared/play/protocol';
import { fn } from 'storybook/test';

import { playingSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import { panelMeta, tableOf } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { SpiceTransfersPanel } from './SpiceTransfersPanel';
import type { SpiceTransfersPanelProps } from './SpiceTransfersPanel';
import { spiceTransferLines } from './useSpiceTransfersPanel';

/* Every kind of transfer, newest first: a return to the Spice Bank, a collection by a faction gone from the roster, a take from the bank, and a withdrawal. */
function transfersSnapshot(): GameSnapshot {
  const snapshot = playingSnapshot();
  const faction = snapshot.roster!.seats[1]!.faction!;
  return {
    ...snapshot,
    spiceReserve: { factionId: faction.id, balance: 4 },
    spiceTransfers: [
      { revision: 4, actor: 'Krell', kind: 'disposal', amount: 1, source: 'table' },
      { revision: 3, actor: 'Krell', kind: 'collection', amount: 3, source: 'table', destination: 'gone-faction' },
      { revision: 2, actor: 'Central', kind: 'taking', amount: 6, source: 'spice-bank', destination: 'table' },
      { revision: 1, actor: 'Krell', kind: 'withdrawal', amount: 2, source: faction.id, destination: 'table' },
    ],
  };
}

/** The panel's props as the table hands them for this snapshot's transfers, the newest page with nothing older. */
export function transfersProps(snapshot: GameSnapshot = transfersSnapshot()): SpiceTransfersPanelProps {
  return {
    transfers: spiceTransferLines(tableOf(snapshot), snapshot.spiceTransfers ?? []),
    hiddenHeading: true,
    more: false,
    latest: true,
    onEarlier: fn(),
    onLatest: fn(),
  };
}

export const transfersPanelMeta = {
  ...panelMeta(PANEL_INFO.transfers),
  component: SpiceTransfersPanel,
  args: transfersProps(),
};
