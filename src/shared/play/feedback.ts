import { z } from 'zod';

/** What a player's feedback to the developer may be about. A broken thing is not on the list: it goes in a bug report. */
export const FEEDBACK_KINDS = ['idea', 'praise', 'friction'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** How each kind reads, in the Panel's choice and on the admin's list. */
export const FEEDBACK_KIND_LABELS: Readonly<Record<FeedbackKind, string>> = {
  idea: 'An idea',
  praise: 'Something I like',
  friction: 'Something confusing or annoying',
};

export const FEEDBACK_MAX_LENGTH = 4000;

/** What counts as feedback worth keeping. The server parses against it, and its messages are written for the player. */
export const feedbackTextSchema = z
  .string()
  .trim()
  .min(1, 'Write your feedback first.')
  .max(FEEDBACK_MAX_LENGTH, `Keep your feedback under ${FEEDBACK_MAX_LENGTH} characters.`);
