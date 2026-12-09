import { Checkbox, Group, SimpleGrid, Stack, Text, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { Section } from '@ui/block/Section';
import { HelpMark } from '@ui/content/HelpMark';
import { ControlBlock } from '@ui/control/ControlBlock';

import { ReportActions, ReportStatus } from '../BugReportForm';
import { errorsLabel, screenLabel, settingFacts } from './attached';
import type { VariantProps } from './attached';

/* One thing the report attaches: its name, a (?) saying why it helps, and its value under them. */
function Attached({ label, why, value }: Readonly<{ label: string; why: string; value: string }>) {
  return (
    <Stack gap={2} miw={0}>
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed">
          {label}
        </Text>
        <HelpMark text={why} />
      </Group>
      <Text size="sm" lineClamp={2}>
        {value}
      </Text>
    </Stack>
  );
}

/**
 * Variant D, "Attachment preview": the words on top, then everything the report attaches in two readable columns, each with a (?) saying why it helps.
 * The checkbox stays, in five words.
 */
export function AttachmentPreviewForm({
  draft,
  canSend,
  dispatch,
  send,
  check,
  environment,
  logs,
  pixelRatio,
}: VariantProps) {
  const submitted = draft.requestId !== null;
  const settings = settingFacts(environment);
  return (
    <Stack gap="md">
      <ControlBlock
        title="What went wrong?"
        input={(fieldProps) => (
          <Textarea
            {...fieldProps}
            required
            maxLength={8000}
            minRows={4}
            value={draft.description}
            disabled={submitted}
            onChange={(event) => dispatch({ type: 'edit', value: event.currentTarget.value })}
          />
        )}
      />
      <Section title="Sent with your report" help={BUG_REPORT_DISCLOSURE}>
        <SimpleGrid cols={2} spacing="md" verticalSpacing="sm">
          <Attached
            label="Browser"
            why="Some bugs only happen in one browser or system."
            value={`${environment.browser} on ${environment.os}`}
          />
          <Attached
            label="Screen"
            why="Layout problems depend on the size and sharpness of your screen."
            value={screenLabel(environment, pixelRatio)}
          />
          <Attached
            label="Graphics"
            why="The 3D table is drawn by your graphics chip, and some chips draw it differently."
            value={environment.webgl?.renderer ?? 'Not available'}
          />
          <Attached
            label="Settings"
            why={`Your game menu choices, so we see the table the way you do.\n${settings.map(({ label, value }) => `${label}: ${value}`).join('\n')}`}
            value={`${settings.length} game menu choices`}
          />
          <Attached
            label="Recent errors"
            why="What your browser logged during this visit. It often points straight at the cause."
            value={errorsLabel(logs)}
          />
          <Attached
            label="Game state"
            why="The whole game as the server has it, so we can replay the exact moment. This is public, hidden cards included."
            value="Full, including hidden cards"
          />
        </SimpleGrid>
      </Section>
      <Checkbox
        label="Share hidden game info publicly"
        checked={draft.acknowledged}
        disabled={submitted}
        onChange={(event) => dispatch({ type: 'acknowledge', value: event.currentTarget.checked })}
      />
      <ReportStatus draft={draft} />
      <ReportActions draft={draft} canSend={canSend} dispatch={dispatch} send={send} check={check} />
    </Stack>
  );
}
