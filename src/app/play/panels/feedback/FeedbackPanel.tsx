import { Radio, Stack, Textarea } from '@mantine/core';
import { FEEDBACK_KIND_LABELS, FEEDBACK_KINDS, FEEDBACK_MAX_LENGTH } from '@shared/play/feedback';
import type { FeedbackKind } from '@shared/play/feedback';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { helpLines } from '@ui/content/helpLines';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Bug, PenLine, Send } from 'lucide-react';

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

const PRIVACY = helpLines(
  "Goes privately to Dune Zone's developer and admins, with your account name.",
  'Other players are not told, and nothing about this game is attached.'
);

type FeedbackPanelProps = Readonly<{ feedback: Feedback; onReportBug: () => void }>;

/**
 * General feedback for the developer (Norbert's pick, "Pick a kind", 2026-12-31).
 * The player first says what it is about;
 * "Something is broken" puts the way to the bug report where the field was, so a bug is never written here.
 */
export function FeedbackPanel({ feedback, onReportBug }: FeedbackPanelProps) {
  const { draft } = feedback;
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
        Thank you for helping to make Play better.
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
            disabled={draft.status === 'sending'}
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
        <FeedbackField feedback={feedback} ask={ASKS[draft.choice]} />
      )}
    </Stack>
  );
}

function FeedbackField({ feedback, ask }: Readonly<{ feedback: Feedback; ask: string }>) {
  const { draft, write, send } = feedback;
  const sending = draft.status === 'sending';
  return (
    <>
      <ControlBlock
        title={ask}
        description={PRIVACY}
        input={(field) => (
          <Textarea
            {...field}
            maxLength={FEEDBACK_MAX_LENGTH}
            minRows={4}
            value={draft.text}
            disabled={sending}
            onChange={(event) => write(event.currentTarget.value)}
          />
        )}
      />
      {draft.error && <FormError title="Not sent">{draft.error}</FormError>}
      <LabeledAction
        emphasis="strong"
        icon={<Send size={16} />}
        busy={sending}
        disabledReason={draft.text.trim() === '' ? 'Write your feedback first.' : undefined}
        onClick={send}
      >
        Send feedback
      </LabeledAction>
    </>
  );
}
