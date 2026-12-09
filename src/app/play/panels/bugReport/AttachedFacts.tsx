import { Group, Stack, Text } from '@mantine/core';
import type { BugReportBrowser, BugReportEnvironment } from '@shared/play/bugReports';
import { useState } from 'react';

type Logs = BugReportBrowser['logs'];

/** What a report will attach, read for the player to see before they send it. */
export type AttachedPreview = Readonly<{
  environment: BugReportEnvironment;
  logs: Logs;
  /** The screen's pixel ratio, which travels with the diagnostics. */
  pixelRatio: number;
}>;

const ERROR_LEVELS: ReadonlySet<Logs[number]['level']> = new Set([
  'error',
  'uncaught',
  'unhandledrejection',
  'resource',
]);

const settingValue = (value: string | number | boolean) =>
  typeof value === 'boolean' ? (value ? 'On' : 'Off') : String(value);

const POINTER = { fine: 'Mouse or trackpad', coarse: 'Touch', none: 'None' } as const;

/** What the report says about the browser and the viewer's table, in plain words and reading order. */
function attachedFacts({ environment, logs, pixelRatio }: AttachedPreview) {
  const [width, height] = environment.screen;
  return [
    { label: 'Browser', value: environment.browser },
    { label: 'System', value: environment.os },
    { label: 'Screen', value: `${width}×${height}${pixelRatio === 1 ? '' : ` @${pixelRatio}x`}` },
    { label: 'Graphics', value: environment.webgl?.renderer ?? 'Not available' },
    { label: 'Pointer', value: POINTER[environment.pointer] },
    { label: 'Colours', value: environment.colorScheme === 'dark' ? 'Dark' : 'Light' },
    { label: 'Motion', value: environment.reducedMotion ? 'Reduced' : 'Full' },
    { label: 'Time zone', value: environment.timeZone },
    { label: 'Game version', value: environment.build },
    { label: 'Recent errors', value: String(logs.filter((entry) => ERROR_LEVELS.has(entry.level)).length) },
    { label: 'Game state', value: 'Full, including hidden cards' },
    ...Object.entries(environment.settings).map(([label, value]) => ({ label, value: settingValue(value) })),
  ];
}

/** The attachments as plain rows, read once as the list first shows, so the browser is not asked again on every render. */
export function AttachedFacts({ preview }: Readonly<{ preview: () => AttachedPreview }>) {
  const [facts] = useState(() => attachedFacts(preview()));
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
