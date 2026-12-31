import { z } from 'zod';

/** The label every feedback issue carries on GitHub, apart from the bug reports' own. */
export const FEEDBACK_LABEL = 'player-feedback';

/** The game Worker's route that opens a GitHub issue for one feedback message. */
export const FEEDBACK_ISSUE_PATH = '/__play/feedback/issue';

/** What the backend sends that route: which message, and the one-time claim the Worker reads it with. */
export const feedbackIssueRequestSchema = z.strictObject({
  feedbackId: z.string().min(1).max(64),
  claim: z.string().regex(/^[a-f0-9]{64}$/u),
});

/** What the route answers once the issue is open. */
export const feedbackIssueAnswerSchema = z.strictObject({
  issueUrl: z.string().regex(/^https:\/\/github\.com\/ndelangen\/dunezone\/issues\/\d+$/u),
});
