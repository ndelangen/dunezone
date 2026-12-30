/*
 * Turns a Cloudflare Workers Issues webhook into an email (#1094 monitoring). Issues offers no email destination, so its
 * automation posts here and the Worker emails the inbox Email Routing verified for alerts; sending to a verified destination
 * is free on every plan. The automation sends its webhook secret in the `cf-webhook-auth` header, and the route answers only a
 * request whose secret hashes to ALERT_WEBHOOK_SECRET_SHA256; otherwise anyone could send the email, and a fake call would
 * start the quiet interval below and swallow a real alert. Only the hash lives here: the secret itself is kept only in the
 * automation. The email still carries none of the request and only says to look at the dashboard. At most one is sent per ten minutes: a marker in the Cache API holds that per Cloudflare
 * location, and a timestamp in the isolate holds it even where the cache keeps nothing.
 * The recipient is the one Worker secret, `ALERT_EMAIL_TO`, which keeps the address out of the public repository; until it
 * is set the route is refused like any unknown path.
 */
export const ALERT_WEBHOOK_PATH = '/__play/alerts/issues';
export const ALERT_INTERVAL_SECONDS = 600;
/* SHA-256 of the 256-bit random secret set on the dunezone-game Issues automation's generic webhook (2026-11-09). Rotate both together. */
export const ALERT_WEBHOOK_SECRET_SHA256 = 'fdb75194b49bb085c7fc358e0ff230d08c5d46c9bf856c1acad1e088b30f7416';

const ALERT_SENDER = 'alerting@dune.zone';
export const ALERT_MARKER = 'https://alerts.invalid/last-sent';
/* When each kind of alert last went out from this isolate, by its marker. */
const lastSentAt = new Map<string, number>();

export type AlertEnv = {
  ALERT_EMAIL: SendEmail;
  ALERT_EMAIL_TO?: string;
  /** SHA-256 of the secret the backend sends with a flagged-video alert; unset, that route does not exist. */
  VIDEO_ALERT_SECRET_SHA256?: string;
};

/** The marker cache: only `match` and `put` are used, so tests can pass a plain object. */
export type AlertMarkers = Pick<Cache, 'match' | 'put'>;

export const ALERT_EMAIL_TEXT = [
  'Cloudflare reported a new or rising issue in a dune.zone Worker.',
  'Open Workers & Pages > dunezone-game > Issues in the Cloudflare dashboard for the details.',
  `Further reports within ${ALERT_INTERVAL_SECONDS / 60} minutes are not emailed.`,
  'Runbook: https://github.com/ndelangen/dunezone/blob/main/docs/technical/play-operations.md',
].join('\n\n');

const answer = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/**
 * Whether an email went out within the interval.
 * The isolate claims the slot before its first await, so two requests arriving together cannot both send;
 * the cache then carries the claim to other isolates in the location.
 * A cache that throws leaves the isolate guard in force.
 */
async function alreadySent(markers: AlertMarkers, now: number, marker = ALERT_MARKER): Promise<boolean> {
  const previous = lastSentAt.get(marker) ?? Number.NEGATIVE_INFINITY;
  if (now - previous < ALERT_INTERVAL_SECONDS * 1000) {
    return true;
  }
  lastSentAt.set(marker, now);
  try {
    if (await markers.match(marker)) {
      /* Another isolate sent; its marker holds the interval, so this isolate gives its claim back rather than extend it. */
      lastSentAt.set(marker, previous);
      return true;
    }
    await markers.put(
      marker,
      new Response(null, { headers: { 'Cache-Control': `max-age=${ALERT_INTERVAL_SECONDS}` } })
    );
  } catch {
    /* The isolate guard above still holds. */
  }
  return false;
}

/**
 * Sends the fixed email.
 * A failure is logged as a warning and reported to the caller, never thrown.
 * The Issues route still answers 202 whatever the outcome: an error or a 5xx would itself become a Workers issue and post here again, and the interval already bounds that to one attempt per ten minutes.
 */
async function sendAlert(
  binding: SendEmail,
  to: string,
  message: { subject: string; text: string } = { subject: '[dune.zone] Worker issue reported', text: ALERT_EMAIL_TEXT }
): Promise<boolean> {
  try {
    await binding.send({
      from: { name: 'dune.zone alerts', email: ALERT_SENDER },
      to,
      ...message,
    });
    return true;
  } catch (error) {
    console.warn(
      JSON.stringify({ event: 'alert-email-failed', error: error instanceof Error ? error.name : 'unknown' })
    );
    return false;
  }
}

/** Whether the request carries the automation's secret; comparing digests keeps the comparison the same length whatever was sent. */
async function carriesSecret(request: Request, expectedSha256: string): Promise<boolean> {
  const presented = request.headers.get('cf-webhook-auth');
  if (!presented) {
    return false;
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(presented)));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  let difference = hex.length ^ expectedSha256.length;
  for (let index = 0; index < hex.length; index++) {
    difference |= hex.charCodeAt(index) ^ (expectedSha256.charCodeAt(index) || 0);
  }
  return difference === 0;
}

/** Handles the webhook route, or returns null for every other request. */
export async function handleAlertWebhook(
  request: Request,
  pathname: string,
  env: AlertEnv,
  context: { markers: AlertMarkers; now?: number; secretSha256?: string }
): Promise<Response | null> {
  if (pathname !== ALERT_WEBHOOK_PATH || !env.ALERT_EMAIL_TO) {
    return null;
  }
  if (request.method !== 'POST') {
    return answer(405, { Allow: 'POST' });
  }
  await request.body?.cancel();
  if (!(await carriesSecret(request, context.secretSha256 ?? ALERT_WEBHOOK_SECRET_SHA256))) {
    return answer(401);
  }
  if (!(await alreadySent(context.markers, context.now ?? Date.now()))) {
    await sendAlert(env.ALERT_EMAIL, env.ALERT_EMAIL_TO);
  }
  return answer(202);
}

export const VIDEO_ALERT_PATH = '/__play/alerts/video-flagged';
const VIDEO_ALERT_MARKER = 'https://alerts.invalid/video-flag-last-sent';
export const VIDEO_ALERT_EMAIL_TEXT = [
  'A viewer flagged a video on dune.zone.',
  'Review it: https://dune.zone/videos/review',
  `The review page lists every flagged video, including any flagged since this email.`,
].join('\n\n');

/**
 * Emails the admin inbox that a video was flagged, or returns null for every other request.
 * The backend posts here with its secret when a video gets its first open flag;
 * the email names no video and no person.
 * The route exists only where both the inbox and the secret's hash are configured, and shares the ten-minute interval above with its own marker.
 */
export async function handleVideoAlert(
  request: Request,
  pathname: string,
  env: AlertEnv,
  context: { markers: AlertMarkers; now?: number }
): Promise<Response | null> {
  if (pathname !== VIDEO_ALERT_PATH || !env.ALERT_EMAIL_TO || !env.VIDEO_ALERT_SECRET_SHA256) {
    return null;
  }
  if (request.method !== 'POST') {
    return answer(405, { Allow: 'POST' });
  }
  await request.body?.cancel();
  if (!(await carriesSecret(request, env.VIDEO_ALERT_SECRET_SHA256))) {
    return answer(401);
  }
  if (await alreadySent(context.markers, context.now ?? Date.now(), VIDEO_ALERT_MARKER)) {
    /* Said apart from "sent", so the backend knows to knock again after the interval. */
    return answer(429, { 'Retry-After': String(ALERT_INTERVAL_SECONDS) });
  }
  const sent = await sendAlert(env.ALERT_EMAIL, env.ALERT_EMAIL_TO, {
    subject: '[dune.zone] A video was flagged',
    text: VIDEO_ALERT_EMAIL_TEXT,
  });
  /* An email that did not go out is answered as "try later", so the backend knocks again; never a 5xx, which would itself become a Workers issue. */
  return sent ? answer(202) : answer(429, { 'Retry-After': String(ALERT_INTERVAL_SECONDS) });
}
