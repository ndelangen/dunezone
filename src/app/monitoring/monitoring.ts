import { MONITORING_TUNNEL_PATH, SENTRY_DSN } from '@shared/monitoring';

import type * as SentryModule from './sentry';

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
  loaded ??= import('./sentry').then(init).catch(() => {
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
    /* Every envelope passes through here, so the replay's own copy of the page address loses its query string too. */
    transport: (options) => {
      const fetching = sentry.makeFetchTransport(options);
      return { ...fetching, send: (envelope) => fetching.send(withoutEnvelopeQueries(envelope)) };
    },
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1,
    integrations: [
      sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
        /* Plain text recordings, which the transport can read to strip addresses; the page CSP blocks the compression worker anyway. */
        useCompression: false,
        /* Replay turns link addresses absolute instead of masking them; the transport below cuts their queries. */
        maskAttributes: ['title', 'placeholder', 'aria-label', 'alt'],
        /* The navigation breadcrumbs the recording keeps, which the event options above never see. */
        beforeAddRecordingEvent: withoutRecordedQueries,
      }),
    ],
    /* Click and input breadcrumbs name their target by its labels, and a card in hand is labelled by its name. */
    beforeBreadcrumb: (breadcrumb) => withoutBreadcrumbLabels(breadcrumb),
    ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
  });
  for (const [name, context] of contexts) {
    sentry.setContext(name, context);
  }
  return sentry;
}

/* Replay hands its custom events (5) to the hook: the navigation and request breadcrumbs. */
const ADDRESSED_EVENTS = new Set([5]);

type Envelope = Parameters<ReturnType<Sentry['makeFetchTransport']>['send']>[0];

/**
 * An envelope with the query string and fragment cut from every address in it.
 * Items holding objects are walked;
 * a replay recording is text, where the page address its meta event keeps is cut out of the JSON.
 */
export function withoutEnvelopeQueries(envelope: Envelope): Envelope {
  const [headers, items] = envelope;
  const clean = (items as readonly (readonly [Record<string, unknown>, unknown])[]).map(([header, payload]) =>
    typeof payload === 'string' ? textItem(header, payload) : [header, withoutQueries(payload)]
  );
  return [headers, clean] as unknown as Envelope;
}

/*
 * Addresses inside recorded strings: web links, which Replay makes absolute, and mail, phone and message links.
 * A browser percent-encodes double quotes and whitespace in an address, so only those end one; apostrophes and
 * parentheses belong to it. A single-quoted or unquoted CSS url() then loses its closing marks in the replay,
 * which only costs that style.
 */
const EMBEDDED_ADDRESS = /((?:https?:\/\/|mailto:|tel:|sms:)[^"\s?#]*)[?#][^"\s]*/gu;

/* The same in serialized JSON, where a backslash starts an escape that must stay whole. */
const SERIALIZED_ADDRESS = /((?:https?:\/\/|mailto:|tel:|sms:)[^"\s?#\\]*)[?#][^"\s\\]*/gu;

/* A text item without the queries in its addresses, its declared byte length matching what is left. */
function textItem(header: Record<string, unknown>, payload: string): readonly [Record<string, unknown>, string] {
  const text = recordingText(payload);
  const length = typeof header.length === 'number' ? { length: new TextEncoder().encode(text).byteLength } : {};
  return [{ ...header, ...length }, text];
}

/*
 * A recording is a header line and the events as JSON: the events are parsed, cut and written again,
 * so an escaped quote never loses its backslash. Text that is not JSON is cut in place, never across a backslash.
 */
function recordingText(payload: string): string {
  const start = payload.indexOf('\n') + 1;
  try {
    return payload.slice(0, start) + JSON.stringify(withoutAddressQueries(JSON.parse(payload.slice(start))));
  } catch {
    return payload.replace(SERIALIZED_ADDRESS, '$1');
  }
}

/* Cuts the query and fragment off every address inside any string, at any depth. */
function withoutAddressQueries(value: unknown): unknown {
  return mapStrings(value, (text) =>
    WHOLE_ADDRESS.test(text) ? text.replace(/[?#].*$/su, '') : text.replace(EMBEDDED_ADDRESS, '$1')
  );
}

/* A string that is one address (an href, a src, the page address), whatever its path holds: all after ? or # goes. */
const WHOLE_ADDRESS = /^(?:https?:\/\/|mailto:|tel:|sms:)\S*$/u;

/* The value with every string in it, at any depth, passed through the change. */
function mapStrings(value: unknown, change: (text: string) => string): unknown {
  if (typeof value === 'string') {
    return change(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => mapStrings(entry, change));
  }
  /* Binary payloads, such as a compressed replay segment, carry no readable address and must keep their bytes. */
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
    return value;
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, mapStrings(entry, change)]));
  }
  return value;
}

/**
 * A recording event with the query string and fragment cut from every address in it.
 * A click or input breadcrumb also loses the labels and text of its target.
 */
export function withoutRecordedQueries<T extends { type: number }>(event: T): T {
  if (!ADDRESSED_EVENTS.has(event.type)) {
    return event;
  }
  const clean = withoutQueries(event) as T & { data?: { tag?: unknown; payload?: Breadcrumb } };
  const payload = clean.data?.tag === 'breadcrumb' ? clean.data.payload : undefined;
  return payload ? { ...clean, data: { ...clean.data, payload: withoutBreadcrumbLabels(payload) } } : clean;
}

/* The attributes an element path or a recorded node keeps that can carry words a player reads, such as a card's name. */
const LABEL_KEYS = new Set(['aria-label', 'title', 'alt', 'name', 'placeholder', 'textContent']);

/* The same attributes as Sentry writes them into an element path: button[aria-label="Lasgun"]. */
const PATH_LABEL = /\[(?:aria-label|title|alt|name|placeholder)="(?:[^"\\]|\\.)*"\]/gu;

type Breadcrumb = { category?: string; message?: string; data?: Record<string, unknown> };

/** A click or input breadcrumb without the labels of its target, in its element path and its recorded node; others pass unchanged. */
export function withoutBreadcrumbLabels<T extends Breadcrumb>(breadcrumb: T): T {
  if (!breadcrumb.category?.startsWith('ui.')) {
    return breadcrumb;
  }
  return {
    ...breadcrumb,
    ...(breadcrumb.message === undefined ? {} : { message: breadcrumb.message.replace(PATH_LABEL, '') }),
    ...(breadcrumb.data === undefined ? {} : { data: withoutLabelKeys(breadcrumb.data) as Record<string, unknown> }),
  };
}

/* An object whose keys can be walked: not null, not a typed array or buffer view. */
function isPlainRecord(value: unknown): value is object {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  return !ArrayBuffer.isView(value);
}

/* Drops every label attribute, at any depth, and the labels inside any element path. */
function withoutLabelKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withoutLabelKeys);
  }
  if (typeof value === 'string') {
    return value.replace(PATH_LABEL, '');
  }
  if (isPlainRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !LABEL_KEYS.has(key))
        .map(([key, entry]) => [key, withoutLabelKeys(entry)])
    );
  }
  return value;
}

/* Cuts the query and fragment off any string that reads as an address, at any depth. */
function withoutQueries(value: unknown): unknown {
  return mapStrings(value, (text) => (/^(?:https?:\/\/|\/)\S*[?#]/u.test(text) ? text.replace(/[?#].*$/su, '') : text));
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
  /* A failure here costs only this context, never an unhandled rejection. */
  void loaded?.then((sentry) => sentry?.setContext(name, context)).catch(() => {});
}

/** Sends one problem to Sentry: a name that groups it, and what the page saw. */
type ProblemSender = (name: string, detail: string, key: string) => void;

/* Digits in a detail are counters and sizes ("renderContext_3", "2048x2048"), so they do not make a problem new. */
const problemKey = (name: string, detail: string) => `${name}\n${detail.replace(/\d+/gu, '#').slice(0, 300)}`;

/* At most this many problems leave one page, however many kinds it meets. */
export const PROBLEMS_PER_PAGE = 8;

/**
 * Reports each problem once per page: a WebGPU error logged every frame, or a board that stalls on every attempt, is one event.
 * A broken table so costs the free plan's errors a handful at most.
 */
export function problemReporter(send: ProblemSender) {
  const sent = new Set<string>();
  return (name: string, detail = '') => {
    /* An error's text can carry a signed address mid-sentence, which the transport only cuts from whole addresses. */
    detail = detail.replace(EMBEDDED_ADDRESS, '$1');
    const key = problemKey(name, detail);
    if (sent.has(key) || sent.size >= PROBLEMS_PER_PAGE) {
      return;
    }
    sent.add(key);
    send(name, detail, key);
  };
}

/**
 * Reports a problem the page only logs, such as WebGPU's uncaptured errors or the table's stalls, which Sentry never sees by itself.
 * Sentry groups it by its name and its detail without the digits.
 */
export const reportProblem = problemReporter((name, detail, key) => {
  if (!reporting()) {
    return;
  }
  const error = new Error(name);
  error.name = 'TableProblem';
  /* A failure here costs only this report, never an unhandled rejection. */
  void load()
    .then((sentry) => sentry?.captureException(error, { fingerprint: [key], extra: { detail } }))
    .catch(() => {});
});
