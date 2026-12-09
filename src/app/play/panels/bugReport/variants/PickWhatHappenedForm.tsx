import { Group, Stack, Textarea } from '@mantine/core';
import { BUG_REPORT_DISCLOSURE } from '@shared/play/bugReports';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { CircleHelp, Eye, Hand, Snowflake } from 'lucide-react';
import { useState } from 'react';
import type { Dispatch } from 'react';

import type { Event } from '../BugReport';
import { ReportActions, ReportStatus } from '../BugReportForm';
import { useAcknowledged } from './attached';
import type { VariantProps } from './attached';

const PROBLEMS = [
  { label: 'Board froze', icon: <Snowflake size={16} /> },
  { label: "Piece won't move", icon: <Hand size={16} /> },
  { label: 'Something looks wrong', icon: <Eye size={16} /> },
  { label: 'Other', icon: <CircleHelp size={16} /> },
] as const;

type Problem = (typeof PROBLEMS)[number]['label'];

/* The description the report carries: the picked problem as its first line, then the player's own words. "Other" names nothing, so only the words go. */
function describe(problem: Problem | null, details: string) {
  const first = problem && problem !== 'Other' ? problem : '';
  return [first, details.trim()].filter(Boolean).join('\n\n');
}

/**
 * Variant B, "Pick what happened": a press on a common problem is already a report, and the words under it are optional.
 * The disclosure sits behind the (?) beside the question, and the button says the report is public.
 */
export function PickWhatHappenedForm({ draft, canSend, dispatch, send, check }: VariantProps) {
  useAcknowledged(draft, dispatch);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [details, setDetails] = useState('');
  const submitted = draft.requestId !== null;
  const edit = (nextProblem: Problem | null, nextDetails: string) => {
    setProblem(nextProblem);
    setDetails(nextDetails);
    dispatch({ type: 'edit', value: describe(nextProblem, nextDetails) });
  };
  /* "Write another report" empties the draft, so the pick and the words go with it. */
  const forward: Dispatch<Event> = (event) => {
    if (event.type === 'reset') {
      setProblem(null);
      setDetails('');
    }
    dispatch(event);
  };
  return (
    <Stack gap="md">
      <ControlBlock
        title="What happened?"
        description={BUG_REPORT_DISCLOSURE}
        input={
          <Group gap="xs">
            {PROBLEMS.map(({ label, icon }) => (
              <LabeledAction
                key={label}
                size="xs"
                icon={icon}
                pressed={problem === label}
                disabledReason={submitted ? 'This report is already sent.' : undefined}
                onClick={() => edit(problem === label ? null : label, details)}
              >
                {label}
              </LabeledAction>
            ))}
          </Group>
        }
      />
      <ControlBlock
        title={problem === 'Other' ? 'Tell us more' : 'Anything to add? (optional)'}
        input={(fieldProps) => (
          <Textarea
            {...fieldProps}
            maxLength={7900}
            minRows={3}
            value={details}
            disabled={submitted}
            onChange={(event) => edit(problem, event.currentTarget.value)}
          />
        )}
      />
      <ReportStatus draft={draft} />
      <ReportActions
        draft={draft}
        canSend={canSend}
        dispatch={forward}
        send={send}
        check={check}
        sendLabel="Send public report"
        blockedReason="Pick what happened, or describe it, first."
      />
    </Stack>
  );
}
