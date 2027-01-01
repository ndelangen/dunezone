import { bugReportDescriptionSchema } from '@shared/play/bugReports';
import type { BugReportBrowser, BugReportProgress, BugReportRequest } from '@shared/play/bugReports';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { Dispatch, ReactNode } from 'react';

import { BugReportRejected, sendPlayBugReport } from '@db/playBugReports';

import type { AttachedPreview } from './AttachedFacts';
import { BugReportForm } from './BugReportForm';

export type Draft = {
  description: string;
  requestId: string | null;
  progress: BugReportProgress | null;
  error: string | null;
  sending: boolean;
};
export type Event =
  | { type: 'edit'; value: string }
  | { type: 'sending'; requestId: string }
  | { type: 'progress'; progress: BugReportProgress }
  | { type: 'error'; requestId: string; message: string }
  | { type: 'rejected'; requestId: string; message: string }
  | { type: 'reset' };
const initial: Draft = {
  description: '',
  requestId: null,
  progress: null,
  error: null,
  sending: false,
};
function reduce(draft: Draft, event: Event): Draft {
  switch (event.type) {
    case 'edit':
      return { ...draft, description: event.value, error: null };
    case 'sending':
      return { ...draft, requestId: event.requestId, sending: true, error: null };
    case 'progress':
      return event.progress.requestId === draft.requestId
        ? { ...draft, progress: event.progress, sending: false, error: null }
        : draft;
    case 'error':
      return event.requestId === draft.requestId ? { ...draft, sending: false, error: event.message } : draft;
    case 'rejected':
      return event.requestId === draft.requestId
        ? { ...draft, requestId: null, progress: null, sending: false, error: event.message }
        : draft;
    case 'reset':
      return initial;
  }
  throw new Error('Unreachable');
}
type Submission = Omit<Extract<BugReportRequest, { operation: 'send' }>, 'pass'>;

class ReportSubmission {
  private busy = false;
  private pending: Submission | null = null;

  async send(
    gameId: string,
    collectBrowser: () => BugReportBrowser,
    draft: Draft,
    dispatch: Dispatch<Event>,
    claim: (requestId: string) => void
  ) {
    if (this.busy || !canSend(draft)) {
      return;
    }
    this.busy = true;
    const requestId = draft.requestId ?? crypto.randomUUID();
    dispatch({ type: 'sending', requestId });
    claim(requestId);
    try {
      if (!draft.requestId) {
        this.pending = null;
      }
      this.pending ??= { operation: 'send', requestId, description: draft.description, browser: collectBrowser() };
      const progress = await sendPlayBugReport(gameId, this.pending);
      dispatch({ type: 'progress', progress });
    } catch (error) {
      /* Keep an ambiguous submission's id so a retry cannot create a second issue. */
      dispatch(submissionError(requestId, error));
    }
    this.busy = false;
  }

  async check(gameId: string, requestId: string | null, dispatch: Dispatch<Event>) {
    if (this.busy || !requestId) {
      return;
    }
    this.busy = true;
    try {
      const progress = await sendPlayBugReport(gameId, { operation: 'status', requestId });
      dispatch({ type: 'progress', progress });
    } catch (error) {
      dispatch({ type: 'error', requestId, message: reportErrorMessage(error, 'Could not check the report.') });
    }
    this.busy = false;
  }
}

function canSend(draft: Draft) {
  return bugReportDescriptionSchema.safeParse({ description: draft.description }).success;
}

function reportErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function submissionError(requestId: string, error: unknown): Event {
  return {
    type: error instanceof BugReportRejected ? 'rejected' : 'error',
    requestId,
    message: reportErrorMessage(error, 'The report could not be sent.'),
  };
}

function shouldPoll(draft: Draft) {
  if (!draft.requestId || draft.error) {
    return false;
  }
  return !new Set(['complete', 'failed', 'uncertain']).has(draft.progress?.stage ?? '');
}

/**
 * The hosted page owns the draft so closing or pinning its compass panel does not lose a report in flight.
 * `preview` reads what the report will attach, for the form to show before it is sent.
 */
export function useBugReport(
  gameId: string,
  collectBrowser: () => BugReportBrowser,
  preview: () => AttachedPreview,
  /* Hears the request id before the report goes out, so the table can keep its own report from toasting back. */
  claim: (requestId: string) => void = () => {}
): ReactNode {
  const [draft, dispatch] = useReducer(reduce, initial);
  const submission = useRef(new ReportSubmission());
  const check = useCallback(async () => {
    await submission.current.check(gameId, draft.requestId, dispatch);
  }, [gameId, draft.requestId]);
  const polling = shouldPoll(draft);
  useEffect(() => {
    if (!polling) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      void check();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [polling, check]);
  return (
    <BugReportForm
      preview={preview}
      draft={draft}
      canSend={canSend(draft)}
      dispatch={dispatch}
      send={() => void submission.current.send(gameId, collectBrowser, draft, dispatch, claim)}
      check={() => void check()}
    />
  );
}
