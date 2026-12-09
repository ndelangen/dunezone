import { Group, Stack, Text, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { HelpMark } from '@ui/content/HelpMark';
import { ControlBlock } from '@ui/control/ControlBlock';
import { useState } from 'react';
import type { Dispatch } from 'react';

import type { Event } from '../BugReport';
import { ReportActions, ReportStatus } from '../BugReportForm';
import { attachedSummary, settingFacts, useAcknowledged } from './attached';
import type { VariantProps } from './attached';

const QUESTIONS = [
  { key: 'doing', title: 'What were you doing?', lead: 'What I was doing' },
  { key: 'happened', title: 'What happened?', lead: 'What happened' },
  { key: 'expected', title: 'What did you expect?', lead: 'What I expected' },
] as const;

type Answers = Record<(typeof QUESTIONS)[number]['key'], string>;

const EMPTY: Answers = { doing: '', happened: '', expected: '' };

/* The description the report carries: each answered question under its own lead, in the order asked. */
function describe(answers: Answers) {
  return QUESTIONS.filter(({ key }) => answers[key].trim())
    .map(({ key, lead }) => `${lead}: ${answers[key].trim()}`)
    .join('\n\n');
}

/**
 * Variant C, "Three questions": the three things a fix needs, asked one at a time and joined into the description.
 * What is attached is one quiet line, with the details and the disclosure behind its (?).
 */
export function ThreeQuestionsForm({
  draft,
  canSend,
  dispatch,
  send,
  check,
  environment,
  logs,
  pixelRatio,
}: VariantProps) {
  useAcknowledged(draft, dispatch);
  const [answers, setAnswers] = useState(EMPTY);
  const submitted = draft.requestId !== null;
  const forward: Dispatch<Event> = (event) => {
    if (event.type === 'reset') {
      setAnswers(EMPTY);
    }
    dispatch(event);
  };
  const settings = settingFacts(environment)
    .map(({ label, value }) => `${label}: ${value}`)
    .join(', ');
  return (
    <Stack gap="md">
      {QUESTIONS.map(({ key, title }) => (
        <ControlBlock
          key={key}
          title={title}
          input={(fieldProps) => (
            <Textarea
              {...fieldProps}
              maxLength={2500}
              minRows={2}
              value={answers[key]}
              disabled={submitted}
              onChange={(event) => {
                const next = { ...answers, [key]: event.currentTarget.value };
                setAnswers(next);
                dispatch({ type: 'edit', value: describe(next) });
              }}
            />
          )}
        />
      ))}
      <Group gap={6} wrap="nowrap" align="center">
        <Text size="xs" c="dimmed">
          Attached: {attachedSummary({ environment, logs, pixelRatio })}
        </Text>
        <HelpMark text={`${BUG_REPORT_DISCLOSURE}\n\nYour table settings go along too: ${settings}.`} />
      </Group>
      <ReportStatus draft={draft} />
      <ReportActions
        draft={draft}
        canSend={canSend}
        dispatch={forward}
        send={send}
        check={check}
        sendLabel="Send public report"
        blockedReason="Answer at least one question first."
      />
    </Stack>
  );
}
