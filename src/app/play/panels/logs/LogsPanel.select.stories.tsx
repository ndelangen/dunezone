import preview from '@sb/preview';
import { expect, screen } from 'storybook/test';

import { PANEL_INFO } from '../panelInfo';
import { logsPanelMeta } from './LogsPanel.stories.fixture';

/*
 * The Logs Panel with one select at its head (#3055): it names the log on show and moves to another, and the log stands under it.
 */
const meta = preview.meta({ ...logsPanelMeta('select'), title: 'Play/Panels/Logs designs/Select' });

/** Opened with no log asked for, the Panel starts at the game log. */
export const GameLog = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Game log');
    await expect(canvas.getByRole('region', { name: 'Game log' })).toBeVisible();
  },
});

/** Opened at the battles, as `openPanel(LOGS, 'battles')` does. */
export const Battles = meta.story({
  args: { log: PANEL_INFO.battles.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Battles');
    await expect(canvas.getByRole('region', { name: 'Battle results' })).toBeVisible();
  },
});

/** Choosing another log from the select moves to it, and reports it so the frame keeps the Panel there. */
export const SwitchingLogs = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Log on show' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Spice transfers' }));
    await expect(args.onLog).toHaveBeenCalledWith(PANEL_INFO.transfers.key);
    await expect(canvas.getByRole('region', { name: 'Public spice transfers' })).toBeVisible();
  },
});
