import type * as SentryModule from '@sentry/react';
import { MONITORING_TUNNEL_PATH, SENTRY_DSN } from '@shared/monitoring';

type Sentry = typeof SentryModule;

let loaded: Promise<Sentry | null> | null = null;

/* Only the live site reports; local development, previews and tests would spend the free plan's errors on noise. */
const reporting = () => Boolean(SENTRY_DSN) && location.hostname === 'dune.zone';

/**
 * Starts Sentry once, after the page has loaded, so it never delays the first paint.
 * Replays record only around an error, with every text and input masked, so no chat, name or hidden card leaves the page.
 */
export function startMonitoring(): Promise<Sentry | null> {
  if (!reporting()) {
    return Promise.resolve(null);
  }
  loaded ??= import('@sentry/react').then((sentry) => {
    sentry.init({
      dsn: SENTRY_DSN,
      tunnel: MONITORING_TUNNEL_PATH,
      environment: 'production',
      /* No user details, cookies, headers or query strings: errors and masked replays only. */
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, httpBodies: [] },
      tracesSampleRate: 0,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 1,
      integrations: [sentry.replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true })],
      ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
    });
    return sentry;
  });
  return loaded;
}

/** Adds what the page knows (the Play table's phase, the viewer's settings) to the errors it reports from now on. */
export function setMonitoringContext(name: string, context: Record<string, unknown> | null) {
  void loaded?.then((sentry) => sentry?.setContext(name, context));
}
