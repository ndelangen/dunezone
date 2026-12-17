import type { GameSnapshot } from '@shared/play/protocol';
import { fn } from 'storybook/test';

import { predictionSnapshot } from '../../../routes/_app/play/game.stories.fixture';
import { preparedSnapshot, setupSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import { panelMeta, tableOf } from '../PanelFrame.stories.fixture';
import { SetupPanel } from './SetupPanel';
import type { SetupPanelProps } from './SetupPanel';
import { setupPanelProps, setupPanel } from './useSetupPanel';

/**
 * The panel's props as the table hands them for this snapshot, seen from a seat, with spied actions.
 * The table offers the traitor deck's actions, as a connection that sends them does.
 */
export function setupArgs(snapshot: GameSnapshot, seat = 'seat-2'): SetupPanelProps {
  const table = tableOf(snapshot, seat);
  const traitors = { collect: fn(), deal: fn(), dealBlocker: () => undefined };
  const deckControls = { recipients: [], draw: fn(), shuffle: fn(), ...table.deckControls, traitors };
  return setupPanelProps(
    { ...table, deckControls },
    {
      onGatherTraitors: fn(),
      onDealTraitors: fn(),
      onCollectTraitors: fn(),
      onDealAllTraitors: fn(),
      onLockPrediction: fn(),
      onRevealPrediction: fn(),
    }
  )!;
}

/** The Setup panel as the table names it for this snapshot's step, for a story's `panelInfo` parameter. */
export const inSetupPanel = (snapshot: GameSnapshot) => ({ panelInfo: setupPanel(snapshot.setup!) });

/* The six-seat game's setup, seen from seat 2 on the traitors step, then on starting troops; seat 6 predicts the winner. */
const traitors = setupSnapshot;
export const startingTroops = preparedSnapshot;
export const predicting = () => predictionSnapshot();
export const predictionLocked = () => predictionSnapshot(true);
export const predictionCard = () => predictionSnapshot(true, true);

/** Seat 6 predicts while seats 1 and 2 carry factions with one name. */
export function sharedNames() {
  const snapshot = predictionSnapshot();
  const [first, second] = snapshot.roster!.seats;
  second!.faction!.name = first!.faction!.name;
  return snapshot;
}

export const setupPanelMeta = {
  ...panelMeta(setupPanel(traitors().setup!)),
  component: SetupPanel,
  args: setupArgs(traitors()),
};
