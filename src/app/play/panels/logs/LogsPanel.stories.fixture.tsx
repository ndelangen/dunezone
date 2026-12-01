import type { LogEntry } from '@shared/play/log';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { AUDIT_LOG, GAME_LOG } from '../../../routes/_app/play/game.stories.fixture';
import { OUTCOME_LABELS, rosterName } from '../../battle/BattleControls';
import { BattleHistoryPanel } from '../battles/BattleHistoryPanel';
import { agreedBattle } from '../battles/BattleHistoryPanel.stories.fixture';
import { LogPanel } from '../log/LogPanel';
import { logPage, logPanelMeta } from '../log/LogPanel.stories.fixture';
import { panelMeta } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { SpiceTransfersPanel } from '../transfers/SpiceTransfersPanel';
import { transfersProps } from '../transfers/SpiceTransfersPanel.stories.fixture';
import { LogsPanel } from './LogsPanel';
import type { LogsPanelProps, LogsPanelRow, LogsPanelVariant } from './LogsPanel';

const written = (entries: readonly LogEntry[]): LogsPanelRow[] =>
  entries.map((entry) => ({
    key: String(entry.sequence),
    at: entry.at ?? 0,
    text: entry.text,
    context: entry.context,
  }));

const battle = agreedBattle();
const transfers = transfersProps();

/*
 * The four logs as a table in play keeps them, each with the content its own Panel stories show.
 * Their lines for the merged timeline sit on one made-up clock: the battle and the transfers fall between the written entries.
 */
export const LOGS: LogsPanelProps['logs'] = [
  { ...PANEL_INFO.gameLog, content: <LogPanel {...logPanelMeta.args} />, rows: written(GAME_LOG) },
  {
    ...PANEL_INFO.audit,
    content: <LogPanel {...logPanelMeta.args} tab="audit" page={logPage(AUDIT_LOG)} />,
    rows: written(AUDIT_LOG),
  },
  {
    ...PANEL_INFO.battles,
    content: <BattleHistoryPanel {...battle} />,
    rows: battle.results.map((result) => ({
      key: result.id,
      at: 7.5,
      text: `${result.territory}: ${result.factions.map((id) => rosterName(id, battle.names)).join(' against ')}. ${OUTCOME_LABELS[result.outcome]}.`,
      context: 'Turn 1, Battle',
    })),
  },
  {
    ...PANEL_INFO.transfers,
    content: <SpiceTransfersPanel {...transfers} />,
    rows: transfers.transfers.map((transfer) => ({
      key: String(transfer.key),
      at: 5 + transfer.key / 2,
      text: transfer.text,
    })),
  },
];

/* The Panel moves between logs in a story as it does on the table, where the frame keeps the log on show. */
function Switching({ logs, log, onLog, variant }: LogsPanelProps) {
  const [shown, setShown] = useState(log);
  return (
    <LogsPanel
      logs={logs}
      log={shown}
      variant={variant}
      onLog={(key) => {
        setShown(key);
        onLog(key);
      }}
    />
  );
}

/** The Logs Panel alone in its frame, in one of its designs, with every log a table in play keeps. */
export function logsPanelMeta(variant: LogsPanelVariant, logs: LogsPanelProps['logs'] = LOGS) {
  return {
    ...panelMeta(PANEL_INFO.logs),
    component: LogsPanel,
    args: { logs, log: undefined, onLog: fn(), variant } satisfies LogsPanelProps,
    render: (args: LogsPanelProps) => <Switching {...args} />,
  };
}

/* The order the logs stand in as sections on one scroll: what happened on the table first, and who sat where last. */
const SECTION_ORDER = [PANEL_INFO.gameLog, PANEL_INFO.battles, PANEL_INFO.transfers, PANEL_INFO.audit].map(
  (info) => info.key
);
export const SECTIONED_LOGS = SECTION_ORDER.map((key) => LOGS.find((log) => log.key === key)!);
