import { Checkbox, Group, Stack, Text, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { HelpMark } from '@ui/content/HelpMark';
import { ControlBlock } from '@ui/control/ControlBlock';

import { ReportActions, ReportStatus } from '../BugReportForm';
import type { VariantProps } from './attached';

/**
 * Variant E, "Today's form, tidied": the form as it is, with the long disclosure cut to one line and the rest behind a (?).
 * The checkbox and the send button are unchanged, so this is the smallest change to compare the others against.
 */
export function TidiedForm({ draft, canSend, dispatch, send, check }: VariantProps) {
  const submitted = draft.requestId !== null;
  return (
    <Stack gap="md">
      <Group gap={6} wrap="nowrap">
        <Text size="sm">This makes a public report with the whole game in it, hidden cards too.</Text>
        <HelpMark text={BUG_REPORT_DISCLOSURE} />
      </Group>
      <ControlBlock
        title="What went wrong?"
        description="Describe what happened, what you expected, and how to reproduce it."
        input={(fieldProps) => (
          <Textarea
            {...fieldProps}
            required
            maxLength={8000}
            minRows={5}
            value={draft.description}
            disabled={submitted}
            onChange={(event) => dispatch({ type: 'edit', value: event.currentTarget.value })}
          />
        )}
      />
      <Checkbox
        label="I understand this publicly reveals hidden game information to everyone."
        checked={draft.acknowledged}
        disabled={submitted}
        onChange={(event) => dispatch({ type: 'acknowledge', value: event.currentTarget.checked })}
      />
      <ReportStatus draft={draft} />
      <ReportActions draft={draft} canSend={canSend} dispatch={dispatch} send={send} check={check} />
    </Stack>
  );
}
