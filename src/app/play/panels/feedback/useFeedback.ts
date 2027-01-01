import type { FeedbackKind } from '@shared/play/feedback';
import { useEffect, useState } from 'react';

import { serverRefusal } from '@db/core/mutationError';
import { sendPlayFeedback } from '@db/playFeedback';

/** What the player picked: a kind of feedback, or that something is broken, which leads to the bug report instead. */
export type FeedbackChoice = FeedbackKind | 'bug';

type Draft = Readonly<{
  choice: FeedbackChoice;
  text: string;
  /** `waiting` is a send that is taking long: without a connection the message is held and goes out once, when the connection is back. */
  status: 'writing' | 'sending' | 'waiting' | 'sent';
  error: string | null;
}>;

/* A send normally takes well under a second; past this the player is told it is waiting for a connection. */
const SLOW_AFTER_MS = 6000;

const EMPTY: Draft = { choice: 'idea', text: '', status: 'writing', error: null };

/* The backend refuses in words meant for the player; anything else, such as a dropped connection, gets the plain line. */
function refusal(error: unknown): string {
  return serverRefusal(error) ?? 'Your feedback could not be sent. Try again in a moment.';
}

/* What a draft would send, or null while there is nothing to send: a bug goes elsewhere, and a blank field or a message on its way waits. */
function readyToSend({ choice, text, status }: Draft) {
  if (choice === 'bug') {
    return null;
  }
  return status === 'writing' && text.trim() !== '' ? { kind: choice, text } : null;
}

/** The table owns the draft, so closing or pinning the Panel keeps what the player wrote. */
export function useFeedback() {
  const [draft, setDraft] = useState(EMPTY);
  const send = async () => {
    const message = readyToSend(draft);
    if (!message) {
      return;
    }
    setDraft({ ...draft, status: 'sending', error: null });
    try {
      await sendPlayFeedback(message);
      setDraft({ ...EMPTY, status: 'sent' });
    } catch (error) {
      setDraft({ ...draft, status: 'writing', error: refusal(error) });
    }
  };
  const sending = draft.status === 'sending';
  useEffect(() => {
    if (!sending) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => setDraft((current) => (current.status === 'sending' ? { ...current, status: 'waiting' } : current)),
      SLOW_AFTER_MS
    );
    return () => window.clearTimeout(timer);
  }, [sending]);
  return {
    draft,
    choose: (choice: FeedbackChoice) => setDraft((current) => ({ ...current, choice, error: null })),
    write: (text: string) => setDraft((current) => ({ ...current, text, error: null })),
    send: () => void send(),
    startOver: () => setDraft(EMPTY),
  };
}

export type Feedback = ReturnType<typeof useFeedback>;
