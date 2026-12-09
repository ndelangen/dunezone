/**
 * Error monitoring through Sentry's free plan (Norbert's pick, 2026-12-09).
 * The DSN is public by design: it only lets a browser send events to the project, so it lives here rather than in a secret.
 * The project is dunezone/dunezone in the EU region.
 * Empty turns monitoring off everywhere, in the browser and in the game Worker's tunnel.
 */
export const SENTRY_DSN =
  'https://489720b076b8401b8284720e8f71bf15@o4512571388133376.ingest.de.sentry.io/4512571396325456';

/** Browsers send events to our own origin, which the game Worker forwards, so blockers and the page's CSP never drop them. */
export const MONITORING_TUNNEL_PATH = '/__play/monitoring';

/** Where Sentry takes a DSN's events, or null for a DSN that does not parse. */
export function sentryEnvelopeUrl(dsn: string): string | null {
  try {
    const url = new URL(dsn);
    const project = url.pathname.replace(/^\//u, '');
    const valid = url.protocol === 'https:' && Boolean(url.username) && /^\d+$/u.test(project);
    return valid ? `https://${url.host}/api/${project}/envelope/` : null;
  } catch {
    return null;
  }
}
