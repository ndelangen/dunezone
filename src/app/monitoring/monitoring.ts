import type * as SentryModule from '@sentry/react';
import { MONITORING_TUNNEL_PATH, SENTRY_DSN } from '@shared/monitoring';

/*
 * Error monitoring for every page, kept apart from the shell because the Play table adds its own context too.
 * The root route starts it; anything may add context, before or after it starts.
 */

type Sentry = typeof SentryModule;
type Context = Record<string, unknown>;

let loaded: Promise<Sentry> | null = null;
/* The newest context under each name, so context set before Sentry loads still reaches it. */
const contexts = new Map<string, Context>();

/* Only the live site reports; local development, previews and tests would spend the free plan's errors on noise. */
const reporting = () => Boolean(SENTRY_DSN) && location.hostname === 'dune.zone';

function load(): Promise<Sentry> {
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
    for (const [name, context] of contexts) {
      sentry.setContext(name, context);
    }
    return sentry;
  });
  return loaded;
}

/**
 * Starts Sentry once the page has loaded, so it never delays the first paint.
 * Replays record only around an error, with every text, input and image masked, so no chat, name or hidden card leaves the page.
 */
export function startMonitoring() {
  if (!reporting()) {
    return;
  }
  if (document.readyState === 'complete') {
    void load();
  } else {
    window.addEventListener('load', () => void load(), { once: true });
  }
}

/** Adds what the page knows (the Play table's stage, the viewer's settings) to the errors it reports from now on; null takes it away. */
export function setMonitoringContext(name: string, context: Context | null) {
  if (context) {
    contexts.set(name, context);
  } else {
    contexts.delete(name);
  }
  void loaded?.then((sentry) => sentry.setContext(name, context));
}
