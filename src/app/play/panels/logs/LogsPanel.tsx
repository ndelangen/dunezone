import { Tabs } from '@mantine/core';
import type { ReactNode } from 'react';

/** One log of the Logs Panel: the key it is opened at, its name on its tab, and its content. */
export type LogsPanelLog = Readonly<{ key: string; label: string; content: ReactNode }>;

export type LogsPanelProps = Readonly<{
  /** The logs this table keeps, in the order their tabs stand. */
  logs: readonly LogsPanelLog[];
  /** The log on show; the first one when none, or one the table does not keep, was asked for. */
  log: string | undefined;
  /** Hears the log whose tab was chosen. */
  onLog: (key: string) => void;
}>;

/**
 * The table's public records in one Panel: a tab for each log across the top, and the chosen log under them.
 * Only the log on show is mounted, so a log reads its pages when it is first looked at.
 */
export function LogsPanel({ logs, log, onLog }: LogsPanelProps) {
  const shown = logs.find((entry) => entry.key === log) ?? logs[0];
  if (!shown) {
    return null;
  }
  return (
    <Tabs value={shown.key} onChange={(key) => key && onLog(key)} data-log={shown.key}>
      <Tabs.List aria-label="Logs" mb="md">
        {logs.map((entry) => (
          <Tabs.Tab key={entry.key} value={entry.key}>
            {entry.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value={shown.key}>{shown.content}</Tabs.Panel>
    </Tabs>
  );
}
