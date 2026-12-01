import preview from '@sb/preview';
import { expect } from 'storybook/test';

import { PANEL_INFO } from '../panelInfo';
import { logsPanelMeta } from './LogsPanel.stories.fixture';

/*
 * The Logs Panel with its kinds as a column of glyphs on the left edge (#3055), and the chosen log beside it.
 * The glyph of the log on show is tinted, with no box around it.
 */
const meta = preview.meta({ ...logsPanelMeta('rail'), title: 'Play/Panels/Logs designs/Icon column' });

/** Opened with no log asked for, the Panel starts at the game log. */
export const GameLog = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Game log' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('region', { name: 'Game log' })).toBeVisible();
  },
});

/** Opened at the battles, as `openPanel(LOGS, 'battles')` does. */
export const Battles = meta.story({
  args: { log: PANEL_INFO.battles.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Battles' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('region', { name: 'Battle results' })).toBeVisible();
  },
});

/** A glyph moves to its log, and reports it so the frame keeps the Panel there. */
export const SwitchingLogs = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Spice transfers' }));
    await expect(args.onLog).toHaveBeenCalledWith(PANEL_INFO.transfers.key);
    await expect(canvas.getByRole('region', { name: 'Public spice transfers' })).toBeVisible();
    await expect(canvas.queryByRole('region', { name: 'Game log' })).toBeNull();
  },
});
