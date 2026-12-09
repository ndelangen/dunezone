import { Group, Stack, Text } from '@mantine/core';
import type { BugReportBrowser, BugReportEnvironment } from '@shared/play/bugReports';
import { useEffect } from 'react';
import type { Dispatch } from 'react';

import type { Draft, Event } from '../BugReport';
import type { BugReportFormProps } from '../BugReportForm';

type Logs = BugReportBrowser['logs'];

/** What every design variant of the report takes: the form's own props, plus what the report attaches, so the view can show it. */
export type VariantProps = BugReportFormProps & {
  environment: BugReportEnvironment;
  logs: Logs;
  /** The screen's pixel ratio, which travels with the diagnostics. */
  pixelRatio?: number;
};

const ERROR_LEVELS: ReadonlySet<Logs[number]['level']> = new Set([
  'error',
  'uncaught',
  'unhandledrejection',
  'resource',
]);

function errorCount(logs: Logs) {
  return logs.filter((entry) => ERROR_LEVELS.has(entry.level)).length;
}

export function errorsLabel(logs: Logs) {
  const count = errorCount(logs);
  return count === 0 ? 'No recent errors' : `${count} recent ${count === 1 ? 'error' : 'errors'}`;
}

export function screenLabel(environment: BugReportEnvironment, pixelRatio = 1) {
  const [width, height] = environment.screen;
  return `${width}×${height}${pixelRatio === 1 ? '' : ` @${pixelRatio}x`}`;
}

/** The attachments on one line: "Chrome 131 · macOS 15 · 1512×982 @2x · 3 recent errors". */
export function attachedSummary({
  environment,
  logs,
  pixelRatio,
}: Pick<VariantProps, 'environment' | 'logs' | 'pixelRatio'>) {
  return [environment.browser, environment.os, screenLabel(environment, pixelRatio), errorsLabel(logs)].join(' · ');
}

const settingValue = (value: string | number | boolean) =>
  typeof value === 'boolean' ? (value ? 'On' : 'Off') : String(value);

/** The viewer's table settings as "label: value" pairs, in menu order. */
export function settingFacts(environment: BugReportEnvironment) {
  return Object.entries(environment.settings).map(([label, value]) => ({ label, value: settingValue(value) }));
}

const POINTER = { fine: 'Mouse or trackpad', coarse: 'Touch', none: 'None' } as const;

/** What the report says about the browser, in plain words and reading order. */
export function environmentFacts({
  environment,
  logs,
  pixelRatio,
}: Pick<VariantProps, 'environment' | 'logs' | 'pixelRatio'>) {
  return [
    { label: 'Browser', value: environment.browser },
    { label: 'System', value: environment.os },
    { label: 'Screen', value: screenLabel(environment, pixelRatio) },
    { label: 'Graphics', value: environment.webgl?.renderer ?? 'Not available' },
    { label: 'Pointer', value: POINTER[environment.pointer] },
    { label: 'Colours', value: environment.colorScheme === 'dark' ? 'Dark' : 'Light' },
    { label: 'Motion', value: environment.reducedMotion ? 'Reduced' : 'Full' },
    { label: 'Time zone', value: environment.timeZone },
    { label: 'Game version', value: environment.build },
    { label: 'Recent errors', value: String(errorCount(logs)) },
    { label: 'Game state', value: 'Full, including hidden cards' },
  ];
}

/** Plain rows of a label and its value, for a list of what is attached. */
export function FactRows({ facts }: Readonly<{ facts: readonly { label: string; value: string }[] }>) {
  return (
    <Stack gap={4} component="dl" m={0}>
      {facts.map((fact) => (
        <Group key={fact.label} gap="md" justify="space-between" wrap="nowrap" align="baseline">
          <Text component="dt" size="xs" c="dimmed">
            {fact.label}
          </Text>
          <Text component="dd" size="xs" m={0} ta="end" lineClamp={2}>
            {fact.value}
          </Text>
        </Group>
      ))}
    </Stack>
  );
}

/**
 * A variant without a checkbox says on its send button that the report is public, so pressing it is the agreement.
 * The draft still asks for one, and this gives it, again after "Write another report" resets the draft.
 */
export function useAcknowledged(draft: Draft, dispatch: Dispatch<Event>) {
  const { acknowledged } = draft;
  useEffect(() => {
    if (!acknowledged) {
      dispatch({ type: 'acknowledge', value: true });
    }
  }, [acknowledged, dispatch]);
}
