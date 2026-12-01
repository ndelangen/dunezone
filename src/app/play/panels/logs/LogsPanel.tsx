import { Accordion, Group, Select, Stack, Tabs, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { EmptyNote } from '@ui/content/EmptyNote';
import { TopicIcon } from '@ui/content/TopicIcon';
import type { TopicIconTopic } from '@ui/content/TopicIcon';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import styles from './LogsPanel.module.css';

/** One line of the merged timeline: what happened, where in the game, and when, on the clock every log shares. */
export type LogsPanelRow = Readonly<{ key: string; at: number; text: string; context?: string }>;

/** One log of the Logs Panel: the key it is opened at, its name, its glyph, its content, and its lines for the timeline. */
export type LogsPanelLog = Readonly<{
  key: string;
  label: string;
  /** The glyph that stands for this kind of record; the log's own when none is given. */
  topic?: TopicIconTopic;
  content: ReactNode;
  /** This log's entries as single lines, for the merged timeline; a log without them has no place in it. */
  rows?: readonly LogsPanelRow[];
}>;

/**
 * How the Panel lets a reader move between the logs.
 * `tabs` is the first design;
 * the other four are the candidates to replace it (#3055).
 */
export type LogsPanelVariant = 'tabs' | 'timeline' | 'sections' | 'rail' | 'select';

export type LogsPanelProps = Readonly<{
  /** The logs this table keeps, in the order they stand. */
  logs: readonly LogsPanelLog[];
  /** The log on show; the first one when none, or one the table does not keep, was asked for. */
  log: string | undefined;
  /** Hears the log that was chosen. */
  onLog: (key: string) => void;
  variant?: LogsPanelVariant;
}>;

type Shown = LogsPanelProps & Readonly<{ shown: LogsPanelLog }>;

/**
 * The table's public records in one Panel, opened at any one of them.
 * Only a log on show is mounted, so a log reads its pages when it is first looked at.
 */
export function LogsPanel(props: LogsPanelProps) {
  const { logs, log, variant = 'tabs' } = props;
  const asked = logs.find((entry) => entry.key === log);
  const shown = asked ?? logs[0];
  if (!shown) {
    return null;
  }
  switch (variant) {
    case 'timeline':
      /* A table whose logs carry no lines has no timeline to merge, so it reads as sections instead. */
      return logs.some((entry) => entry.rows) ? (
        <Timeline {...props} asked={asked?.key} />
      ) : (
        <Sections {...props} shown={shown} />
      );
    case 'sections':
      return <Sections {...props} shown={shown} />;
    case 'rail':
      return <Rail {...props} shown={shown} />;
    case 'select':
      return <Selected {...props} shown={shown} />;
    case 'tabs':
      return <Tabbed {...props} shown={shown} />;
  }
}

function Tabbed({ logs, shown, onLog }: Shown) {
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

/**
 * Every log's lines in one list, newest first, each with the glyph of its kind.
 * The chips narrow it to the kinds chosen, and none chosen shows them all;
 * a deep link opens it narrowed to its one kind.
 */
function Timeline({ logs, asked, onLog }: LogsPanelProps & Readonly<{ asked: string | undefined }>) {
  const merged = logs.filter((entry) => entry.rows);
  /* The kinds chosen belong to the place the Panel was opened at: a new deep link starts the choice again. */
  const [choice, setChoice] = useState({ asked, kinds: asked ? [asked] : [] });
  const kinds = choice.asked === asked ? choice.kinds : asked ? [asked] : [];
  const rows = merged
    .filter((entry) => kinds.length === 0 || kinds.includes(entry.key))
    .flatMap((entry) => (entry.rows ?? []).map((row) => ({ ...row, log: entry })))
    .sort((a, b) => b.at - a.at);
  return (
    <Stack gap="md" data-log={kinds.length === 1 ? kinds[0] : undefined}>
      {/* Each kind is a quiet toggle, its glyph and name: on, only it warms; none on shows every kind. */}
      <Group gap="xs" role="group" aria-label="Kinds of record">
        {merged.map((entry) => {
          const on = kinds.includes(entry.key);
          return (
            <UnstyledButton
              key={entry.key}
              className={styles.filter}
              aria-pressed={on}
              onClick={() => {
                const next = on ? kinds.filter((kind) => kind !== entry.key) : [...kinds, entry.key];
                setChoice({ asked, kinds: next });
                /* Narrowed to one kind, the Panel is at that log, and its frame keeps it there. */
                if (next.length === 1 && next[0] !== asked) {
                  onLog(next[0]!);
                }
              }}
            >
              <TopicIcon topic={entry.topic ?? 'log'} size={14} />
              {entry.label}
            </UnstyledButton>
          );
        })}
      </Group>
      {rows.length === 0 ? (
        <EmptyNote>No entries yet.</EmptyNote>
      ) : (
        <ol className={styles.timeline} aria-label="Records, newest first">
          {rows.map((row) => (
            <li key={`${row.log.key}:${row.key}`} className={styles.row} data-kind={row.log.key}>
              <Tooltip label={row.log.label}>
                <span className={styles.glyph}>
                  <TopicIcon topic={row.log.topic ?? 'log'} />
                </span>
              </Tooltip>
              <div>
                <Text size="sm">{row.text}</Text>
                {row.context && (
                  <Text size="xs" c="dimmed">
                    {row.context}
                  </Text>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Stack>
  );
}

/**
 * Every log under its own name on one scroll, each shut until it is opened.
 * A deep link opens its log and brings it into view, and leaves open whatever the reader had open.
 */
function Sections({ logs, shown, onLog }: Shown) {
  const motion = useMotionAllowed();
  const [open, setOpen] = useState<readonly string[]>([shown.key]);
  const [at, setAt] = useState(shown.key);
  if (at !== shown.key) {
    setAt(shown.key);
    setOpen((keys) => (keys.includes(shown.key) ? keys : [...keys, shown.key]));
  }
  const items = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    /* The first log already stands at the top; any other is brought to it. */
    items.current.get(shown.key)?.scrollIntoView?.({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' });
  }, [shown.key, motion]);
  return (
    <Accordion
      multiple
      value={[...open]}
      transitionDuration={motion ? undefined : 0}
      data-log={shown.key}
      onChange={(next) => {
        const opened = next.find((key) => !open.includes(key));
        setOpen(next);
        if (opened) {
          onLog(opened);
        }
      }}
    >
      {logs.map((entry) => (
        <Accordion.Item
          key={entry.key}
          value={entry.key}
          ref={(node) => {
            if (node) {
              items.current.set(entry.key, node);
            } else {
              items.current.delete(entry.key);
            }
          }}
        >
          <Accordion.Control icon={<TopicIcon topic={entry.topic ?? 'log'} />}>{entry.label}</Accordion.Control>
          <Accordion.Panel>{open.includes(entry.key) ? entry.content : null}</Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}

/** The kinds as a column of glyphs down the Panel's left edge, and the chosen log beside it. */
function Rail({ logs, shown, onLog }: Shown) {
  return (
    <div className={styles.railed} data-log={shown.key}>
      <div className={styles.rail} role="group" aria-label="Logs">
        {logs.map((entry) => (
          <Tooltip key={entry.key} label={entry.label} position="right">
            <UnstyledButton
              className={styles.kind}
              aria-label={entry.label}
              aria-pressed={entry.key === shown.key}
              onClick={() => onLog(entry.key)}
            >
              <TopicIcon topic={entry.topic ?? 'log'} size={18} />
            </UnstyledButton>
          </Tooltip>
        ))}
      </div>
      <div>{shown.content}</div>
    </div>
  );
}

/** One select at the head of the Panel names the log on show and moves to another, and the log stands under it. */
function Selected({ logs, shown, onLog }: Shown) {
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
