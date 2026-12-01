import preview from '@sb/preview';
import { expect } from 'storybook/test';

import { PANEL_INFO } from '../panelInfo';
import { logsPanelMeta, SECTIONED_LOGS } from './LogsPanel.stories.fixture';

/*
 * The Logs Panel as stacked sections on one scroll (#3055): each log under its own name, shut until it is opened.
 * A deep link opens its section and brings it into view.
 */
const meta = preview.meta({
  ...logsPanelMeta('sections', SECTIONED_LOGS),
  title: 'Play/Panels/Logs designs/Sections',
});

/** Opened with no log asked for, the game log is the one section open. */
export const GameLog = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Game log' })).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('button', { name: 'Battles' })).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.getByText('Bene Gesserit locked its prediction.')).toBeVisible();
  },
});

/** Opened at the battles, as `openPanel(LOGS, 'battles')` does: that section is open and in view. */
export const Battles = meta.story({
  args: { log: PANEL_INFO.battles.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Battles' })).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('region', { name: 'Battle results' })).toBeVisible();
  },
});

/** Opening a second section leaves the first open, and reports it so the frame keeps the Panel there. */
export const OpeningAnotherSection = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Spice transfers' }));
    await expect(args.onLog).toHaveBeenCalledWith(PANEL_INFO.transfers.key);
    await expect(canvas.getByRole('button', { name: 'Game log' })).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('region', { name: 'Public spice transfers' })).toBeVisible();
  },
});
