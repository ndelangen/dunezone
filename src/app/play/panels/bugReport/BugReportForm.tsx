import { Anchor, Checkbox, Stack, Text, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { FormError } from '@ui/block/FormError';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PenLine, RefreshCw, RotateCcw, Send } from 'lucide-react';
import type { Dispatch } from 'react';

import type { Draft, Event } from './BugReport';

const STAGES = {
  collecting: 'Collecting server state and browser diagnostics...',
  creating: 'Creating the GitHub issue...',
  complete: 'Report sent.',
  failed: 'The report could not be sent.',
  uncertain: 'Waiting for GitHub to confirm the issue...',
} as const;

export type BugReportFormProps = {
  draft: Draft;
  canSend: boolean;
  dispatch: Dispatch<Event>;
  send: () => void;
  check: () => void;
};

/** The caller owns the report draft and operations while the form owns the disclosure, fields, and status display. */
export function BugReportForm({ draft, canSend, dispatch, send, check }: BugReportFormProps) {
  const submitted = draft.requestId !== null;
  return (
    <Stack gap="md">
      <Text size="sm">{BUG_REPORT_DISCLOSURE}</Text>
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
      <Text size="xs" c="dimmed">
        Includes browser logs and errors from this Play visit. The export records any older or clipped entries it had to
        omit.
      </Text>
      <ReportStatus draft={draft} />
      <ReportActions draft={draft} canSend={canSend} dispatch={dispatch} send={send} check={check} />
    </Stack>
  );
}

/** A report's failure and how far it has got, for any view of the report. */
export function ReportStatus({ draft }: Pick<BugReportFormProps, 'draft'>) {
  return (
    <>
      {draft.error && <FormError title="Report status">{draft.error}</FormError>}
      {draft.progress && (
        <Text size="sm" role="status">
          {draft.progress.message ?? STAGES[draft.progress.stage]}
        </Text>
      )}
    </>
  );
}

type ReportActionsProps = BugReportFormProps & {
  /** The words on the send button, where a view says more than "Send report". */
  sendLabel?: string;
  /** Why the report cannot be sent yet, in the view's own words. */
  blockedReason?: string;
};

/** The form supplies report state and callbacks while these controls choose which actions are available. */
export function ReportActions({
  draft,
  canSend,
  dispatch,
  send,
  check,
  sendLabel = 'Send report',
  blockedReason = 'Describe the problem and tick the box first.',
}: ReportActionsProps) {
  const stage = draft.progress?.stage;
  return (
    <>
      {stage === 'complete' && draft.progress?.issueUrl ? (
        <Anchor href={draft.progress.issueUrl} target="_blank" rel="noopener noreferrer">
          Open GitHub issue
        </Anchor>
      ) : draft.requestId !== null ? (
        <SubmittedActions draft={draft} check={check} send={send} />
      ) : (
        <LabeledAction
          emphasis="strong"
          icon={<Send size={16} />}
          disabledReason={canSend ? undefined : blockedReason}
          onClick={send}
        >
          {sendLabel}
        </LabeledAction>
      )}
      {(stage === 'complete' || stage === 'failed') && (
        <LabeledAction icon={<PenLine size={16} />} onClick={() => dispatch({ type: 'reset' })}>
          Write another report
        </LabeledAction>
      )}
    </>
  );
}

/** The form supplies status and callbacks while these controls display send progress and offer recovery actions. */
function SubmittedActions({ draft, send, check }: Pick<BugReportFormProps, 'draft' | 'send' | 'check'>) {
  return (
    <>
      {!draft.progress && !draft.error && (
        <Text role="status" size="sm">
          Sending report...
        </Text>
      )}
      <LabeledAction
        icon={<RefreshCw size={16} />}
        disabledReason={draft.sending ? 'The report is still sending.' : undefined}
        onClick={check}
      >
        Check report status
      </LabeledAction>
      {draft.error && !draft.progress && (
        <LabeledAction icon={<RotateCcw size={16} />} onClick={send}>
          Retry sending report
        </LabeledAction>
      )}
    </>
  );
}
