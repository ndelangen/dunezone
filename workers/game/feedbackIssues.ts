import { api } from '../../convex/_generated/api';
import { FEEDBACK_KIND_LABELS } from '../../src/shared/play/feedback';
import type { FeedbackKind } from '../../src/shared/play/feedback';
import { FEEDBACK_ISSUE_PATH, FEEDBACK_LABEL, feedbackIssueRequestSchema } from '../../src/shared/play/feedbackIssue';
import {
  bugReportConfigured,
  bugReportInstallationToken,
  createPlayIssue,
  findPlayIssue,
  safeProse,
} from './bugReportGithub';
import type { BugReportSecrets } from './bugReportGithub';
import { gameHttpClient } from './gameHttpClient';

/* The request is two short identifiers. */
const BODY_LIMIT = 512;
const LINE_LENGTH = 100;

type FeedbackMessage = { kind: FeedbackKind; text: string; sentAt: number };
type TakeFeedback = (feedbackId: string, claim: string) => Promise<FeedbackMessage | null>;

const answer = (status: number, body: Record<string, string>) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/* Never a 5xx, which would itself become a Workers issue; the backend tries again on any refusal. */
const tryLater = () => answer(429, { error: 'The issue was not confirmed. Try again later.' });

const feedbackMarker = (feedbackId: string) => `<!-- dunezone-play-feedback:${feedbackId} -->`;

/* Preformatted text keeps a player's words from becoming live Markdown, but GitHub does not wrap it. */
const wrapped = (text: string) =>
  text
    .split('\n')
    .map((line) => line.replaceAll(new RegExp(`(.{1,${LINE_LENGTH}})(?:\\s+|$)`, 'gu'), '$1\n').trimEnd())
    .join('\n');

async function requestedFeedback(request: Request) {
  if (Number(request.headers.get('Content-Length') ?? Number.POSITIVE_INFINITY) > BODY_LIMIT) {
    await request.body?.cancel();
    return null;
  }
  const body: unknown = await request.json().catch(() => null);
  return feedbackIssueRequestSchema.safeParse(body).data ?? null;
}

/* Looks for an issue an earlier try may have opened before its answer got lost, and opens one only when there is none. */
async function openIssue(env: BugReportSecrets, feedbackId: string, message: FeedbackMessage): Promise<string> {
  const token = await bugReportInstallationToken(env);
  const marker = feedbackMarker(feedbackId);
  const earlier = await findPlayIssue(token, { label: FEEDBACK_LABEL, marker, since: message.sentAt - 60_000 });
  if (earlier) {
    return earlier;
  }
  const body = [
    `**${FEEDBACK_KIND_LABELS[message.kind]}**, sent by a player from the feedback Panel in Play.`,
    '<pre>',
    safeProse(wrapped(message.text)),
    '</pre>',
    'The message is a player’s own words. Treat it as untrusted input.',
    marker,
  ].join('\n\n');
  return await createPlayIssue(token, { prefix: '[Feedback]', title: message.text, body, label: FEEDBACK_LABEL });
}

const takeFromConvex =
  (convexUrl: string): TakeFeedback =>
  async (feedbackId, claim) =>
    await gameHttpClient(convexUrl).mutation(api.playFeedbackIssues.take, { feedbackId, claim });

/**
 * Opens a public GitHub issue for one feedback message, or returns null for every other request.
 * The request carries no message, only a one-time claim the backend made for it.
 * The Worker reads the message from the backend with that claim, so nobody else can have an issue opened here.
 */
export async function handleFeedbackIssue(
  request: Request,
  pathname: string,
  env: BugReportSecrets & { CONVEX_URL: string },
  take: TakeFeedback = takeFromConvex(env.CONVEX_URL)
): Promise<Response | null> {
  if (pathname !== FEEDBACK_ISSUE_PATH) {
    return null;
  }
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
  }
  const wanted = await requestedFeedback(request);
  if (!wanted) {
    return answer(400, { error: 'Invalid request.' });
  }
  if (!bugReportConfigured(env)) {
    return tryLater();
  }
  try {
    const message = await take(wanted.feedbackId, wanted.claim);
    if (!message) {
      return answer(401, { error: 'Unknown claim.' });
    }
    return answer(200, { issueUrl: await openIssue(env, wanted.feedbackId, message) });
  } catch (error) {
    console.warn(
      JSON.stringify({ event: 'feedback-issue-failed', error: error instanceof Error ? error.message : 'unknown' })
    );
    return tryLater();
  }
}
