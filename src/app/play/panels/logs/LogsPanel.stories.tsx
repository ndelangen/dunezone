import preview from '@sb/preview';
import { useState } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { AUDIT_LOG } from '../../../routes/_app/play/game.stories.fixture';
import { BattleHistoryPanel } from '../battles/BattleHistoryPanel';
import { agreedBattle } from '../battles/BattleHistoryPanel.stories.fixture';
import { LogPanel } from '../log/LogPanel';
import { logPage, logPanelMeta } from '../log/LogPanel.stories.fixture';
import { panelMeta } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { SpiceTransfersPanel } from '../transfers/SpiceTransfersPanel';
import { transfersProps } from '../transfers/SpiceTransfersPanel.stories.fixture';
import { LogsPanel } from './LogsPanel';
import type { LogsPanelProps } from './LogsPanel';

/* The four logs as a table in play keeps them, each with the content its own Panel stories show. */
const LOGS: LogsPanelProps['logs'] = [
  { ...PANEL_INFO.gameLog, content: <LogPanel {...logPanelMeta.args} /> },
  { ...PANEL_INFO.audit, content: <LogPanel {...logPanelMeta.args} tab="audit" page={logPage(AUDIT_LOG)} /> },
  { ...PANEL_INFO.battles, content: <BattleHistoryPanel {...agreedBattle()} /> },
  { ...PANEL_INFO.transfers, content: <SpiceTransfersPanel {...transfersProps()} /> },
];

/* The select works in a story as it does on the table, where the frame keeps the log on show. */
function Switching({ logs, log, onLog }: LogsPanelProps) {
  const [shown, setShown] = useState(log);
  return (
    <LogsPanel
      logs={logs}
      log={shown}
      onLog={(key) => {
        setShown(key);
        onLog(key);
      }}
    />
  );
}

/*
 * The Logs Panel on its own: every public record of the table, one at a time, chosen from the select at its head (#3055).
 * Each story opens it at one log, as a deep link does; what a log itself can show is its own Panel's stories.
 */
const meta = preview.meta({
  ...panelMeta(PANEL_INFO.logs),
  title: 'Play/Panels/Logs',
  component: LogsPanel,
  args: { logs: LOGS, log: undefined, onLog: fn() },
  render: (args) => <Switching {...args} />,
});

/** Opened with no log asked for, the Panel starts at the game log. */
export const GameLog = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Game log');
    await expect(canvas.getByRole('region', { name: 'Game log' })).toBeVisible();
  },
});

/** Opened at the audit log. */
export const Audit = meta.story({
  args: { log: PANEL_INFO.audit.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Audit');
    await expect(canvas.getByRole('region', { name: 'Audit log' })).toBeVisible();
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

/** Opened at the spice transfers, as a spice notice does. */
export const SpiceTransfers = meta.story({
  args: { log: PANEL_INFO.transfers.key },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Spice transfers');
    await expect(canvas.getByRole('region', { name: 'Public spice transfers' })).toBeVisible();
  },
});

/** A table still trading or drafting has no pieces yet, so it keeps the two written logs alone. */
export const BeforeThePiecesAreOut = meta.story({ args: { logs: LOGS.slice(0, 2) } });

/** Choosing another log from the select moves to it, and reports it so the frame keeps the Panel there. */
export const SwitchingLogs = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Log on show' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Battles' }));
    await expect(args.onLog).toHaveBeenCalledWith(PANEL_INFO.battles.key);
    await expect(canvas.getByRole('region', { name: 'Battle results' })).toBeVisible();
    await expect(canvas.queryByRole('region', { name: 'Game log' })).toBeNull();
  },
});
