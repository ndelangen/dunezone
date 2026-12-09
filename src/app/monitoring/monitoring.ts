import type * as SentryModule from '@sentry/react';
import { MONITORING_TUNNEL_PATH, SENTRY_DSN } from '@shared/monitoring';

/*
 * Error monitoring for every page, kept apart from the shell because the Play table adds its own context too.
 * The root route starts it; anything may add context, before or after it starts.
 */

type Sentry = typeof SentryModule;
type Context = Record<string, unknown>;

let loaded: Promise<Sentry | null> | null = null;
/* Loads that failed, the chunk most likely unreachable offline; a few retries when the browser is back online, then monitoring rests for this page. */
let failures = 0;
const RETRIES = 3;
/* The newest context under each name, so context set before Sentry loads still reaches it. */
const contexts = new Map<string, Context>();

/* Only the live site reports; local development, previews and tests would spend the free plan's errors on noise. */
const reporting = () => Boolean(SENTRY_DSN) && location.hostname === 'dune.zone';

function load(): Promise<Sentry | null> {
  loaded ??= import('@sentry/react').then(init).catch(() => {
    loaded = null;
    if (++failures <= RETRIES) {
      window.addEventListener('online', () => void load(), { once: true });
    }
    return null;
  });
  return loaded;
}

function init(sentry: Sentry): Sentry {
  sentry.init({
    dsn: SENTRY_DSN,
    tunnel: MONITORING_TUNNEL_PATH,
    environment: 'production',
    /* No user details, cookies, headers or query strings: errors and masked replays only. */
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, httpBodies: [] },
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1,
    integrations: [
      sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
        /* Links mask too, as a link's address can carry a query string. */
        maskAttributes: ['title', 'placeholder', 'aria-label', 'alt', 'href'],
        /* The recording keeps its own copy of the page address and the navigations, which the event options above never see. */
        beforeAddRecordingEvent: withoutRecordedQueries,
      }),
    ],
    ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
  });
  for (const [name, context] of contexts) {
    sentry.setContext(name, context);
  }
  return sentry;
}

/* Replay's meta events (4) hold the page address and its custom events (5) the navigation and request breadcrumbs. */
const ADDRESSED_EVENTS = new Set([4, 5]);

/** A recording event with the query string and fragment cut from every address in it. */
export function withoutRecordedQueries<T extends { type: number }>(event: T): T {
  return ADDRESSED_EVENTS.has(event.type) ? (withoutQueries(event) as T) : event;
}

/* Cuts the query and fragment off any string that reads as an address, at any depth. */
function withoutQueries(value: unknown): unknown {
  if (typeof value === 'string') {
    return /^(?:https?:\/\/|\/)\S*[?#]/u.test(value) ? value.replace(/[?#].*$/su, '') : value;
  }
  if (Array.isArray(value)) {
    return value.map(withoutQueries);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, withoutQueries(entry)]));
  }
  return value;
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
  void loaded?.then((sentry) => sentry?.setContext(name, context));
}
