/**
 * Error monitoring through Sentry's free plan (Norbert's pick, 2026-12-09).
 * The DSN is public by design: it only lets a browser send events to the project, so it lives here rather than in a secret.
 * Empty turns monitoring off everywhere, in the browser and in the game Worker's tunnel.
 */
export const SENTRY_DSN = '';

/** Browsers send events to our own origin, which the game Worker forwards, so blockers and the page's CSP never drop them. */
export const MONITORING_TUNNEL_PATH = '/__play/monitoring';

/** Where Sentry takes a DSN's events, or null for a DSN that does not parse. */
export function sentryEnvelopeUrl(dsn: string): string | null {
  try {
    const url = new URL(dsn);
    const project = url.pathname.replace(/^\//u, '');
    if (url.protocol !== 'https:' || !/^\d+$/u.test(project) || !url.username) {
      return null;
    }
    return `https://${url.host}/api/${project}/envelope/`;
  } catch {
    return null;
  }
}
