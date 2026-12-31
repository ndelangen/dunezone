import { Radio, Stack, Textarea } from '@mantine/core';
import { FEEDBACK_KIND_LABELS, FEEDBACK_KINDS, FEEDBACK_MAX_LENGTH } from '@shared/play/feedback';
import type { FeedbackKind } from '@shared/play/feedback';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { helpLines } from '@ui/content/helpLines';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Bug, PenLine, Send } from 'lucide-react';

import { PublicRecordNotice } from '../PublicRecordNotice';
import type { Feedback, FeedbackChoice } from './useFeedback';

const ASKS: Readonly<Record<FeedbackKind, string>> = {
  idea: 'What would you add or change?',
  praise: 'What do you like?',
  friction: 'What got in your way?',
};

const CHOICES: readonly { value: FeedbackChoice; label: string }[] = [
  ...FEEDBACK_KINDS.map((kind) => ({ value: kind, label: FEEDBACK_KIND_LABELS[kind] })),
  { value: 'bug', label: 'Something is broken' },
];

const ATTACHED = helpLines(
  'Your account name is not published. Only the admins of Dune Zone can see who sent it.',
  'Other players are not told, and nothing about this game is attached.'
);

/* While a message is on its way, nothing in the form changes under it. */
const BUSY: ReadonlySet<Feedback['draft']['status']> = new Set(['sending', 'waiting']);

type FeedbackPanelProps = Readonly<{ feedback: Feedback; onReportBug: () => void }>;

/**
 * General feedback for the developer (Norbert's pick, "Pick a kind", 2026-12-31).
 * The player first says what it is about;
 * "Something is broken" puts the way to the bug report where the field was, so a bug is never written here.
 */
export function FeedbackPanel({ feedback, onReportBug }: FeedbackPanelProps) {
  const { draft } = feedback;
  const busy = BUSY.has(draft.status);
  if (draft.status === 'sent') {
    return (
      <Notice
        tone="positive"
        title="Feedback sent"
        live
        action={
          <LabeledAction icon={<PenLine size={16} />} onClick={feedback.startOver}>
            Write more feedback
          </LabeledAction>
        }
      >
        Thank you for helping to make Play better. It appears in the public list in a moment.
      </Notice>
    );
  }
  return (
    <Stack gap="md">
      <ControlBlock
        title="What is it about?"
        input={
          <Radio.Group
            aria-label="What is it about?"
            value={draft.choice}
            onChange={(choice) => feedback.choose(choice as FeedbackChoice)}
            disabled={busy}
          >
            <Stack gap="xs">
              {CHOICES.map(({ value, label }) => (
                <Radio key={value} value={value} label={label} />
              ))}
            </Stack>
          </Radio.Group>
        }
      />
      {draft.choice === 'bug' ? (
        <Notice
          title="Bugs have their own report"
          action={
            <LabeledAction icon={<Bug size={16} />} onClick={onReportBug}>
              Report a bug
            </LabeledAction>
          }
        >
          It attaches what is needed to find and fix the problem.
        </Notice>
      ) : (
        <FeedbackField feedback={feedback} ask={ASKS[draft.choice]} busy={busy} />
      )}
    </Stack>
  );
}

function FeedbackField({ feedback, ask, busy }: Readonly<{ feedback: Feedback; ask: string; busy: boolean }>) {
  const { draft, write, send } = feedback;
  return (
    <>
      <ControlBlock
        title={ask}
        description={ATTACHED}
        input={(field) => (
          <Textarea
            {...field}
            maxLength={FEEDBACK_MAX_LENGTH}
            minRows={4}
            value={draft.text}
            disabled={busy}
            onChange={(event) => write(event.currentTarget.value)}
          />
        )}
      />
      <PublicRecordNotice record="feedback">Your account name is left out.</PublicRecordNotice>
      {draft.error && <FormError title="Not sent">{draft.error}</FormError>}
      {draft.status === 'waiting' && (
        <Notice tone="caution" title="Waiting for a connection" live>
          Your feedback goes out as soon as you are back online. Keep this page open until then.
        </Notice>
      )}
      <LabeledAction
        emphasis="strong"
        icon={<Send size={16} />}
        busy={busy}
        disabledReason={draft.text.trim() === '' ? 'Write your feedback first.' : undefined}
        onClick={send}
      >
        Send public feedback
      </LabeledAction>
    </>
  );
}
