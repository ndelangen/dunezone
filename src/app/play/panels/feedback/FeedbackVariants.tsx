import { Radio, Stack, Text, Textarea } from '@mantine/core';
import { Notice } from '@ui/block/Notice';
import { helpLines } from '@ui/content/helpLines';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Bug, MessageSquareHeart, PenLine, Send } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

/*
 * Design round for the "Feedback to the developer" Panel: five ways to ask for general feedback and send bugs to their own Panel.
 * The one Norbert picks becomes FeedbackForm; the others go.
 */
export type FeedbackVariantProps = Readonly<{
  onSend: (feedback: string) => void;
  onReportBug: () => void;
}>;

const PRIVACY = helpLines(
  'Goes privately to the developer of Dune Zone, with your account name.',
  'Other players are not told, and nothing about this game is attached.'
);

function ReportBugAction({ onReportBug }: Pick<FeedbackVariantProps, 'onReportBug'>) {
  return (
    <LabeledAction icon={<Bug size={16} />} onClick={onReportBug}>
      Report a bug
    </LabeledAction>
  );
}

function FeedbackField({
  title,
  placeholder,
  help = PRIVACY,
  value,
  onChange,
}: Readonly<{ title: string; placeholder?: string; help?: string; value: string; onChange: (value: string) => void }>) {
  return (
    <ControlBlock
      title={title}
      description={help}
      input={(field) => (
        <Textarea
          {...field}
          maxLength={8000}
          minRows={4}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
    />
  );
}

function SendAction({ ready, onSend }: Readonly<{ ready: boolean; onSend: () => void }>) {
  return (
    <LabeledAction
      emphasis="strong"
      icon={<Send size={16} />}
      disabledReason={ready ? undefined : 'Write your feedback first.'}
      onClick={onSend}
    >
      Send feedback
    </LabeledAction>
  );
}

/* Every variant thanks the player in the form's place once the feedback has gone. */
function Sendable({
  onSend,
  children,
}: Readonly<{ onSend: (feedback: string) => void; children: (send: (feedback: string) => void) => ReactNode }>) {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <Notice
        tone="positive"
        title="Feedback sent"
        live
        action={
          <LabeledAction icon={<PenLine size={16} />} onClick={() => setSent(false)}>
            Write more feedback
          </LabeledAction>
        }
      >
        Thank you. It is on its way to the developer.
      </Notice>
    );
  }
  return children((feedback) => {
    onSend(feedback);
    setSent(true);
  });
}

/** A notice at the top sends bugs to their own Panel; under it, one field and one button, like the bug report. */
export function NoticeOnTop({ onSend, onReportBug }: FeedbackVariantProps) {
  const [text, setText] = useState('');
  return (
    <Sendable onSend={onSend}>
      {(send) => (
        <Stack gap="md">
          <Notice title="Something broken?" action={<ReportBugAction onReportBug={onReportBug} />}>
            Bugs go in their own report, which attaches what is needed to fix them.
          </Notice>
          <FeedbackField
            title="What do you think of Play?"
            placeholder="Ideas, wishes, what you enjoy, what gets in the way."
            value={text}
            onChange={setText}
          />
          <SendAction ready={text.trim() !== ''} onSend={() => send(text)} />
        </Stack>
      )}
    </Sendable>
  );
}

/** The field and its button come first; one line under them leads to the bug report. */
export function LineUnderneath({ onSend, onReportBug }: FeedbackVariantProps) {
  const [text, setText] = useState('');
  return (
    <Sendable onSend={onSend}>
      {(send) => (
        <Stack gap="md">
          <FeedbackField
            title="What do you think of Play?"
            placeholder="Ideas, wishes, what you enjoy, what gets in the way."
            value={text}
            onChange={setText}
          />
          <SendAction ready={text.trim() !== ''} onSend={() => send(text)} />
          <Text size="sm" c="dimmed">
            This is for general feedback. If something is broken, report it as a bug instead.
          </Text>
          <ReportBugAction onReportBug={onReportBug} />
        </Stack>
      )}
    </Sendable>
  );
}

const KINDS = [
  { value: 'idea', label: 'An idea', title: 'What would you add or change?' },
  { value: 'praise', label: 'Something I like', title: 'What do you like?' },
  { value: 'friction', label: 'Something confusing or annoying', title: 'What got in your way?' },
  { value: 'bug', label: 'Something is broken', title: '' },
] as const;

/** The player says what kind of feedback it is; "Something is broken" swaps the field for the way to the bug report. */
export function KindFirst({ onSend, onReportBug }: FeedbackVariantProps) {
  const [kind, setKind] = useState<string>('idea');
  const [text, setText] = useState('');
  const chosen = KINDS.find((option) => option.value === kind) ?? KINDS[0];
  return (
    <Sendable onSend={onSend}>
      {(send) => (
        <Stack gap="md">
          <ControlBlock
            title="What is it about?"
            input={
              <Radio.Group aria-label="What is it about?" value={kind} onChange={setKind}>
                <Stack gap="xs">
                  {KINDS.map((option) => (
                    <Radio key={option.value} value={option.value} label={option.label} />
                  ))}
                </Stack>
              </Radio.Group>
            }
          />
          {chosen.value === 'bug' ? (
            <Notice title="Bugs have their own report" action={<ReportBugAction onReportBug={onReportBug} />}>
              It attaches what is needed to find and fix the problem.
            </Notice>
          ) : (
            <>
              <FeedbackField title={chosen.title} value={text} onChange={setText} />
              <SendAction ready={text.trim() !== ''} onSend={() => send(`${chosen.label}: ${text}`)} />
            </>
          )}
        </Stack>
      )}
    </Sendable>
  );
}

/** Two short questions, either of which may stay empty, under the notice about bugs. */
export function TwoQuestions({ onSend, onReportBug }: FeedbackVariantProps) {
  const [likes, setLikes] = useState('');
  const [changes, setChanges] = useState('');
  const answers = [likes, changes].filter((answer) => answer.trim() !== '');
  return (
    <Sendable onSend={onSend}>
      {(send) => (
        <Stack gap="md">
          <Notice title="Something broken?" action={<ReportBugAction onReportBug={onReportBug} />}>
            Bugs go in their own report, which attaches what is needed to fix them.
          </Notice>
          <FeedbackField title="What works well?" value={likes} onChange={setLikes} />
          <FeedbackField title="What would you change?" value={changes} onChange={setChanges} />
          <SendAction ready={answers.length > 0} onSend={() => send(answers.join('\n\n'))} />
        </Stack>
      )}
    </Sendable>
  );
}

/** The Panel opens on two choices, feedback or a bug, and only then shows the field. */
export function ChooseFirst({ onSend, onReportBug }: FeedbackVariantProps) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  return (
    <Sendable onSend={onSend}>
      {(send) =>
        writing ? (
          <Stack gap="md">
            <FeedbackField
              title="What do you think of Play?"
              placeholder="Ideas, wishes, what you enjoy, what gets in the way."
              value={text}
              onChange={setText}
            />
            <SendAction ready={text.trim() !== ''} onSend={() => send(text)} />
          </Stack>
        ) : (
          <Stack gap="lg">
            <Stack gap="xs">
              <Text size="sm">Tell the developer what you think of Play: ideas, wishes, likes and dislikes.</Text>
              <LabeledAction emphasis="strong" icon={<MessageSquareHeart size={16} />} onClick={() => setWriting(true)}>
                Give feedback
              </LabeledAction>
            </Stack>
            <Stack gap="xs">
              <Text size="sm">Something broken? Its own report attaches what is needed to fix it.</Text>
              <ReportBugAction onReportBug={onReportBug} />
            </Stack>
          </Stack>
        )
      }
    </Sendable>
  );
}
