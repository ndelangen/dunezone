import { testingPreview } from '@sb/preview';
import { expect, fn, userEvent, within } from 'storybook/test';

import {
  inSetupPanel,
  predicting,
  predictionLocked,
  setupArgs,
  setupPanelMeta,
  sharedNames,
} from './SetupPanel.stories.fixture';

const meta = testingPreview.meta({ ...setupPanelMeta, title: 'Play/Panels/Setup' });

/** Gather tabletop traitors gathers them. */
export const GathersTraitors = meta.story({
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Gather tabletop traitors' }));
    await expect(args.onGatherTraitors).toHaveBeenCalledOnce();
  },
});

/** Each deal button sends its recipient and count, and four needs four cards. */
export const DealsTraitors = meta.story({
  args: {
    onDealTraitors: fn(),
    traitors: {
      factions: [{ value: 'atreides', label: 'Atreides', token: { id: 'atreides', name: 'Atreides' } }],
      available: 3,
      deckActions: true,
    },
  },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Deal 1 to Atreides' }));
    await expect(args.onDealTraitors).toHaveBeenCalledWith('atreides', 1);
    await expect(canvas.getByRole('button', { name: 'Deal 4 to Atreides' })).toHaveAttribute('data-disabled');
  },
});

/** An observer reads the Traitors step with no gather or deal buttons, not even greyed. */
export const ObserverSeesNoActions = meta.story({
  args: { observing: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Traitor selection' })).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Gather tabletop traitors' })).toBeNull();
    await expect(canvas.queryByRole('button', { name: /^Deal / })).toBeNull();
  },
});

/** Picking a winner unlocks Lock prediction, which locks the winner and the turn. */
export const LocksAPrediction = meta.story({
  args: setupArgs(predicting(), 'seat-6'),
  parameters: inSetupPanel(predicting()),
  play: async ({ args, canvas, canvasElement }) => {
    const [first] = predicting().roster!.seats;
    await userEvent.click(canvas.getByRole('combobox', { name: 'Predicted winner' }));
    const page = within(canvasElement.ownerDocument.body);
    const option = await page.findByRole('option', { name: first!.faction!.name });
    await expect(option.querySelector('img')).not.toBeNull();
    await userEvent.click(option);
    await userEvent.click(canvas.getByRole('button', { name: 'More: Predicted turn' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Lock prediction' }));
    await expect(args.onLockPrediction).toHaveBeenCalledWith('prediction', { factionId: first!.faction!.id, turn: 2 });
  },
});

/** Reveal prediction reveals the viewer's locked prediction. */
export const RevealsAPrediction = meta.story({
  args: setupArgs(predictionLocked(), 'seat-6'),
  parameters: inSetupPanel(predictionLocked()),
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Reveal prediction' }));
    await expect(args.onRevealPrediction).toHaveBeenCalledWith('prediction');
  },
});

/** Two seats carry factions with one name, so each reads with its player among the predicted winners (#1667). */
export const SharedFactionNames = meta.story({
  args: setupArgs(sharedNames(), 'seat-6'),
  parameters: inSetupPanel(sharedNames()),
  play: async ({ canvas, canvasElement }) => {
    const snapshot = sharedNames();
    const [first, second] = snapshot.controls!.players;
    const name = snapshot.roster!.seats[0]!.faction!.name;
    await userEvent.click(canvas.getByRole('combobox', { name: 'Predicted winner' }));
    const page = within(canvasElement.ownerDocument.body);
    await expect(await page.findByRole('option', { name: `${name} (${first!.name})` })).toBeVisible();
    await expect(page.getByRole('option', { name: `${name} (${second!.name})` })).toBeVisible();
  },
});
