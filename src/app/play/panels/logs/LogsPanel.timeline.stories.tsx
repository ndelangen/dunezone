import preview from '@sb/preview';
import { expect } from 'storybook/test';

import { PANEL_INFO } from '../panelInfo';
import { logsPanelMeta } from './LogsPanel.stories.fixture';

/*
 * The Logs Panel as one merged timeline (#3055): every record of the table in time order, each with the glyph of its kind.
 * Quiet toggles narrow it to the kinds chosen, and a deep link opens it already narrowed.
 */
const meta = preview.meta({ ...logsPanelMeta('timeline'), title: 'Play/Panels/Logs designs/Timeline' });

/** Opened with no log asked for, the timeline shows every kind of record, and no chip is on. */
export const GameLog = meta.story({
  play: async ({ canvas }) => {
    const rows = canvas.getAllByRole('listitem');
    await expect(new Set(rows.map((row) => row.dataset.kind)).size).toBe(4);
  },
});

/** Opened at the battles, as `openPanel(LOGS, 'battles')` does: narrowed to battles alone. */
export const Battles = meta.story({
  args: { log: PANEL_INFO.battles.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Battles' })).toHaveAttribute('aria-pressed', 'true');
    const rows = canvas.getAllByRole('listitem');
    await expect(rows.every((row) => row.dataset.kind === PANEL_INFO.battles.key)).toBe(true);
  },
});

/** A second chip widens the timeline to both kinds; one chip alone is reported, so the frame keeps the Panel there. */
export const NarrowingByKind = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Spice transfers' }));
    await expect(args.onLog).toHaveBeenCalledWith(PANEL_INFO.transfers.key);
    await userEvent.click(canvas.getByRole('button', { name: 'Audit' }));
    const kinds = new Set(canvas.getAllByRole('listitem').map((row) => row.dataset.kind ?? ''));
    await expect([...kinds].sort((a, b) => a.localeCompare(b))).toEqual([
      PANEL_INFO.audit.key,
      PANEL_INFO.transfers.key,
    ]);
  },
});
