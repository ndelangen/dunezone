import { Anchor, Box, Stack, Text, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { Disclosure } from '@ui/block/Disclosure';
import { FormError } from '@ui/block/FormError';
import { helpLines } from '@ui/content/helpLines';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PenLine, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import type { Dispatch } from 'react';

import { PublicRecordNotice } from '../PublicRecordNotice';
import { AttachedFacts } from './AttachedFacts';
import type { AttachedPreview } from './AttachedFacts';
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
  /** What the report will attach, shown under "What's attached". */
  preview: () => AttachedPreview;
};

/**
 * One field and one button (Norbert's pick, "Quick note", 2026-12-09).
 * A line above the button says the report is public, so there is no box to tick.
 * The (?) beside the field lists what it makes public.
 * What is attached waits under a closed line for a player who wants to look.
 */
export function BugReportForm({ draft, canSend, dispatch, send, check, preview }: BugReportFormProps) {
  const submitted = draft.requestId !== null;
  /* Each opening reads the attachments again, so the list matches what a send would collect. */
  const [openings, setOpenings] = useState(0);
  return (
    <Stack gap="md">
      <ControlBlock
        title="What went wrong?"
        description={helpLines(...BUG_REPORT_DISCLOSURE)}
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
      <PublicRecordNotice record="bugs">
        It includes the whole game, with every player's hidden cards and plans.
      </PublicRecordNotice>
      <ReportStatus draft={draft} />
      <ReportActions draft={draft} canSend={canSend} dispatch={dispatch} send={send} check={check} />
      {/* The disclosure's toggle fills its nearest positioned box, so it gets one of its own. */}
      <Box pos="relative">
        <Disclosure title="What's attached" onOpen={() => setOpenings((count) => count + 1)}>
          <AttachedFacts key={openings} preview={preview} />
        </Disclosure>
      </Box>
    </Stack>
  );
}

/** A report's failure and how far it has got, for any view of the report. */
function ReportStatus({ draft }: Pick<BugReportFormProps, 'draft'>) {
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

/** The form supplies report state and callbacks while these controls choose which actions are available. */
function ReportActions({ draft, canSend, dispatch, send, check }: Omit<BugReportFormProps, 'preview'>) {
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
          disabledReason={canSend ? undefined : 'Say what went wrong first.'}
          onClick={send}
        >
          Send public report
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
