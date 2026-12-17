import { Group, Select, Stack, Text } from '@mantine/core';
import type { TopicIconTopic } from '@ui/content/TopicIcon';
import type { ReactNode } from 'react';

/** One log of the Logs Panel: the key it is opened at, its name, its glyph and its content. */
export type LogsPanelLog = Readonly<{
  key: string;
  label: string;
  /** The glyph that stands for this kind of record; the log's own when none is given. */
  topic?: TopicIconTopic;
  content: ReactNode;
}>;

export type LogsPanelProps = Readonly<{
  /** The logs this table keeps, in the order they stand. */
  logs: readonly LogsPanelLog[];
  /** The log on show; the first one when none, or one the table does not keep, was asked for. */
  log: string | undefined;
  /** Hears the log that was chosen. */
  onLog: (key: string) => void;
}>;

/**
 * The table's public records in one Panel, opened at any one of them.
 * One select at its head names the log on show and moves to another, and the log stands under it.
 * Only the log on show is mounted, so a log reads its pages when it is first looked at.
 */
export function LogsPanel({ logs, log, onLog }: LogsPanelProps) {
  const shown = logs.find((entry) => entry.key === log) ?? logs[0];
  if (!shown) {
    return null;
  }
  return (
    <Stack gap="md" data-log={shown.key}>
      <Group gap="sm" wrap="nowrap">
        <Text size="sm" c="dimmed">
          Showing
        </Text>
        <Select
          aria-label="Log on show"
          size="xs"
          allowDeselect={false}
          value={shown.key}
          data={logs.map((entry) => ({ value: entry.key, label: entry.label }))}
          onChange={(key) => key && onLog(key)}
        />
      </Group>
      {shown.content}
    </Stack>
  );
}
