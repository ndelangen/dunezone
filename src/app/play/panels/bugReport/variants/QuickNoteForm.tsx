import { Box, Stack, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { Disclosure } from '@ui/block/Disclosure';
import { ControlBlock } from '@ui/control/ControlBlock';

import { ReportActions, ReportStatus } from '../BugReportForm';
import { environmentFacts, FactRows, settingFacts, useAcknowledged } from './attached';
import type { VariantProps } from './attached';

/**
 * Variant A, "Quick note": one field and one button.
 * The disclosure sits behind the (?) beside the field's name, and the button says the report is public, so there is no box to tick.
 * What is attached waits under a closed line for a player who wants to look.
 */
export function QuickNoteForm({ draft, canSend, dispatch, send, check, environment, logs, pixelRatio }: VariantProps) {
  useAcknowledged(draft, dispatch);
  const submitted = draft.requestId !== null;
  return (
    <Stack gap="md">
      <ControlBlock
        title="What went wrong?"
        description={BUG_REPORT_DISCLOSURE}
        input={(fieldProps) => (
          <Textarea
            {...fieldProps}
            required
            maxLength={8000}
            minRows={4}
            placeholder="A sentence or two is enough."
            value={draft.description}
            disabled={submitted}
            onChange={(event) => dispatch({ type: 'edit', value: event.currentTarget.value })}
          />
        )}
      />
      <ReportStatus draft={draft} />
      <ReportActions
        draft={draft}
        canSend={canSend}
        dispatch={dispatch}
        send={send}
        check={check}
        sendLabel="Send public report"
        blockedReason="Say what went wrong first."
      />
      {/* The disclosure's toggle fills its nearest positioned box, so it gets one of its own. */}
      <Box pos="relative">
        <Disclosure title="What's attached">
          <FactRows facts={[...environmentFacts({ environment, logs, pixelRatio }), ...settingFacts(environment)]} />
        </Disclosure>
      </Box>
    </Stack>
  );
}
