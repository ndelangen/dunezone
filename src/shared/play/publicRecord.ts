import { BUG_REPORT_LABEL, BUG_REPORT_REPOSITORY } from './bugReports';
import { FEEDBACK_LABEL } from './feedbackIssue';

const openIssues = (label: string) =>
  `https://github.com/${BUG_REPORT_REPOSITORY}/issues?q=${encodeURIComponent(`is:issue is:open label:${label}`)}`;

/** The public lists on GitHub that a player's words end up in, each with its open entries. */
export const PUBLIC_RECORDS = {
  feedback: openIssues(FEEDBACK_LABEL),
  bugs: openIssues(BUG_REPORT_LABEL),
} as const;
