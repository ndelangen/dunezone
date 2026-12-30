import { MONITORING_TUNNEL_PATH, SENTRY_DSN } from '@shared/monitoring';

import { isMissingChunk } from '@app/db/core/clientBoundary';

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

/**
 * The name Sentry files an event under: the commit its bundle was built from, the same name the deploy gives the Workers.
 * With it Sentry can tell a tab still running an older release from a problem that came back, and can show which release first had a problem.
 * A build outside GitHub Actions has no commit, and its events carry no release.
 */
function releaseName(commit: string | undefined): string | undefined {
  return commit && /^[0-9a-f]{40}$/u.test(commit) ? commit : undefined;
}

/**
 * The SDK's default integrations without the one that counts visits per release.
 * With a release named, that one would post a session for every page load, where only a visit with a problem should send anything.
 */
function withoutSessionTracking<Integration extends { name: string }>(defaults: Integration[]): Integration[] {
  return defaults.filter(({ name }) => name !== 'BrowserSession');
}

function load(): Promise<Sentry | null> {
  /* The commit is only a label: where its file fails to load, events go out without a release. */
  const commit = import('./release').then(
    (release) => release.BUILD_COMMIT,
    () => undefined
  );
  loaded ??= Promise.all([import('./sentry'), commit])
    .then(([sentry, release]) => init(sentry, release))
    .catch(() => {
      loaded = null;
      if (++failures <= RETRIES) {
        window.addEventListener('online', () => void load(), { once: true });
      }
      return null;
    });
  return loaded;
}

function init(sentry: Sentry, commit: string | undefined): Sentry {
  sentry.init({
    dsn: SENTRY_DSN,
    tunnel: MONITORING_TUNNEL_PATH,
    environment: 'production',
    release: releaseName(commit),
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
    integrations: (defaults) => [
      ...withoutSessionTracking(defaults),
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
export function startMonitoring(reload: StaleBundleReload = NO_RELOAD) {
  if (!reporting()) {
    return;
  }
  watchConsole(reload);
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

/** How loudly the page logged a problem. */
type ConsoleLevel = 'warning' | 'error';

/** Sends one problem to Sentry: its first line, which names and groups it, the lines after it, and how loudly it was logged. */
/** What a report adds beside its text: short facts, never anything a person typed or a page shows. */
type ProblemFacts = Readonly<Record<string, string | number | boolean>>;

type ProblemSender = (
  problem: Readonly<{ title: string; detail: string; level: ConsoleLevel; key: string; facts?: ProblemFacts }>
) => void;

/* A built file's name and hash (`/public/_rulebookSlug-B8rvx0Eg.js`): one failure to load a page file is one problem, whichever file it was. */
const BUILT_FILE = /\/public\/[\w.-]+\.(?:js|css)\b/gu;

/* Digits are counters and sizes ("renderContext_3", "2048x2048"), so they do not make a problem new. */
const problemKey = (level: ConsoleLevel, text: string) =>
  `${level}\n${text.replace(BUILT_FILE, '/public/*').replace(/\d+/gu, '#').slice(0, 300)}`;

/* At most this many problems leave one page, however many kinds it meets. */
export const PROBLEMS_PER_PAGE = 10;

/*
 * Warnings known to be harmless, which every visit to the tutorial or table would otherwise send:
 * the tutorial's chosen sql.js build, a library still reading React Three Fiber's old `state.gl`,
 * three falling back to WebGL2 where the browser has no WebGPU, and Sentry's own replay recorder
 * failing to read a cross-origin stylesheet. Only these exact warnings stay home;
 * every other warning, and every WebGPU error, still reaches Sentry.
 */
const KNOWN_WARNINGS: readonly RegExp[] = [
  /^sql\.js: the asm\.js build is deprecated\. Use sql-wasm-inline\.js \(worker\.sql-wasm-inline\.js for workers\) for a single JavaScript file with embedded WebAssembly\. WebAssembly support is required\. If you cannot migrate, please tell us at https:\/\/github\.com\/sql-js\/sql\.js\/issues\/635\.$/u,
  /^Please use state\.renderer instead\. state\.gl is deprecated and will be removed in future versions\.\n\nFor backwards compatibility, state\.gl currently maps to state\.renderer, but this may cause issues with libraries expecting WebGLRenderer\.\n\nAccessed from:\n/u,
  /^THREE\.WebGPURenderer: WebGPU is not available, running under WebGL2 backend\.?$/u,
  /^Cannot get CSS styles from text's parentNode\. Error: SecurityError: [^\n]*$/u,
];

/*
 * Only the first value is matched. React Three Fiber styles its warning with a %c directive and passes the style
 * after it; every other extra value must add no text (the replay recorder passes the DOM node), so an error logged
 * beside a known warning still reports.
 */
function isKnownWarning(level: ConsoleLevel, values: readonly unknown[]): boolean {
  const [first, ...rest] = values;
  if (level !== 'warning') {
    return false;
  }
  if (typeof first !== 'string') {
    return false;
  }
  const styled = first.startsWith('%c');
  const extra = rest.map(loggedText).filter((part) => part !== null);
  if (JSON.stringify(extra) !== JSON.stringify(styled ? ['font-weight: bold;'] : [])) {
    return false;
  }
  const message = styled ? first.slice(2) : first;
  return KNOWN_WARNINGS.some((pattern) => pattern.test(message));
}

/*
 * Warnings a browser extension logs on every page it runs in, which say nothing about ours.
 * A crypto-wallet extension's injected script logs its own failed reconnect with the error beside it (DUNEZONE-W).
 * These match the whole reported text, so the same words with anything else attached still report.
 */
const EXTENSION_WARNINGS: readonly RegExp[] = [/^Error restoring session \w*: Transport request timed out$/u];

function isExtensionWarning(level: ConsoleLevel, text: string): boolean {
  if (level !== 'warning') {
    return false;
  }
  return EXTENSION_WARNINGS.some((pattern) => pattern.test(text));
}

/**
 * What the shell's stale-bundle reload tells monitoring: whether the tab is reloading for a chunk that failed to load right now, and how long such a reload may take.
 * The root route passes the shell's own, so monitoring stays outside the shell.
 */
export type StaleBundleReload = Readonly<{ isReloading: () => boolean; windowMs: number; outcome?: () => string }>;

const NO_RELOAD: StaleBundleReload = { isReloading: () => false, windowMs: 0 };

/*
 * The browser's family and major version, from its user agent: the transport strips request headers, so a report would otherwise not say which browser it came from.
 * Edge and Opera name Chrome too, and Chrome names Safari, so the order matters.
 */
const BROWSERS: readonly [string, RegExp][] = [
  ['Edge', /\bEdg(?:e|A|iOS)?\/(\d+)/u],
  ['Opera', /\bOPR\/(\d+)/u],
  ['Firefox', /\b(?:Firefox|FxiOS)\/(\d+)/u],
  ['Chrome', /\b(?:Chrome|CriOS)\/(\d+)/u],
  ['Safari', /\bVersion\/(\d+)[\d.]* (?:Mobile\/\w+ )?Safari\//u],
];

/** The browser as "Family major", or "other". */
function browserFamily(userAgent: string): string {
  for (const [name, pattern] of BROWSERS) {
    const match = pattern.exec(userAgent);
    if (match) {
      return `${name} ${match[1]}`;
    }
  }
  return 'other';
}

/*
 * A chunk failure on a page the reload has only just replaced (DUNEZONE-15, DUNEZONE-17).
 * Reporting it only helps when our release really lacks the file; every such report so far came from automated clients
 * that drop script and stylesheet requests for files the site serves, some under a common browser's name.
 */
function isRefetchFailure(values: readonly unknown[], reload: StaleBundleReload): boolean {
  return values.some(isMissingChunk) && reload.outcome?.() === 'guarded';
}

const CHUNK_ADDRESS = /https?:\/\/[^\s'"]+?\.(?:js|css)\b/u;

/*
 * Whether the server still lacks the file a chunk failure names: asked again, past every cache.
 * A file that loads, or a server this browser cannot reach at all, is on the visitor's side.
 * A failure that names no file cannot be checked, so it counts as missing and still reports.
 */
function chunkAddress(values: readonly unknown[]): string | undefined {
  const failure = values.find(isMissingChunk);
  return failure instanceof Error ? CHUNK_ADDRESS.exec(failure.message)?.[0] : undefined;
}

async function isChunkMissingOnServer(address: string | undefined): Promise<boolean> {
  if (!address) {
    return true;
  }
  try {
    const response = await fetch(address, { method: 'HEAD', cache: 'no-store' });
    return !response.ok;
  } catch {
    return false;
  }
}

/*
 * What a chunk failure that still reports tells about why the reload did not fix it:
 * which way the reload went, whether the browser thought it was online, whether the page was showing, and how long it had been open.
 */
function chunkFailureFacts(reload: StaleBundleReload): ProblemFacts {
  return {
    reload: reload.outcome?.() ?? 'unknown',
    online: globalThis.navigator?.onLine ?? true,
    visibility: globalThis.document?.visibilityState ?? 'unknown',
    pageSeconds: Math.round(performance.now() / 1000),
    browser: browserFamily(globalThis.navigator?.userAgent ?? ''),
  };
}

/*
 * A chunk that failed to load while the tab is already reloading for it: the error screen logs the failure,
 * but the reload most likely fixes it (DUNEZONE-Z). Such a log waits out the reload's window and is then looked at again,
 * so it reports only if the page is still here. A reload replaces the page and its timers, so a reload that worked sends nothing.
 */
function isChunkFailureBeingReloaded(values: readonly unknown[], reload: StaleBundleReload): boolean {
  if (!values.some(isMissingChunk)) {
    return false;
  }
  return reload.isReloading();
}

/*
 * What a logged value adds to the report: text and an error's message only.
 * An object or element can hold chat, names or a hidden card, so it never leaves the page.
 */
function loggedText(value: unknown): string | null {
  if (typeof value === 'string') {
    return value;
  }
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : null;
}

/**
 * Turns each console warning or error into a problem report, once per page: a WebGPU error logged every frame is one event.
 * A broken table so costs the free plan's errors a handful at most.
 */
export function consoleReporter(send: ProblemSender, reload: StaleBundleReload = NO_RELOAD) {
  const sent = new Set<string>();
  const checked = new Set<string>();
  const report = (level: ConsoleLevel, values: readonly unknown[]) => {
    /* An error's text can carry a signed address mid-sentence, which the transport only cuts from whole addresses. */
    const text = values
      .map(loggedText)
      .filter((part) => part !== null)
      .join(' ')
      .replace(EMBEDDED_ADDRESS, '$1')
      .trim();
    if (!text || isKnownWarning(level, values)) {
      return;
    }
    if (isExtensionWarning(level, text)) {
      return;
    }
    if (isChunkFailureBeingReloaded(values, reload)) {
      setTimeout(() => report(level, values), reload.windowMs);
      return;
    }
    if (isRefetchFailure(values, reload)) {
      /*
       * One check per file, and none once the problem was sent or the page's reports are spent: a failure logged again asks nothing new.
       * The report key folds file names together, so checks are kept by address: one file that loads never hides another that is missing.
       */
      const key = problemKey(level, text);
      const address = chunkAddress(values);
      const check = address ?? key;
      if (checked.has(check) || sent.has(key) || sent.size >= PROBLEMS_PER_PAGE) {
        return;
      }
      checked.add(check);
      void isChunkMissingOnServer(address).then((missing) => {
        if (missing) {
          deliver(level, values, text);
        }
      });
      return;
    }
    deliver(level, values, text);
  };
  const deliver = (level: ConsoleLevel, values: readonly unknown[], text: string) => {
    const key = problemKey(level, text);
    if (sent.has(key) || sent.size >= PROBLEMS_PER_PAGE) {
      return;
    }
    sent.add(key);
    const [title = '', ...rest] = text.split('\n');
    const facts = values.some(isMissingChunk) ? chunkFailureFacts(reload) : undefined;
    send({ title: title.slice(0, 200), detail: rest.join('\n').trim(), level, key, facts });
  };
  return report;
}

/*
 * Sentry records thrown errors and rejections by itself, but much of what goes wrong only reaches the console:
 * three logs WebGPU's uncaptured errors and a lost device there, and the table logs its stalls (#3159).
 * So every console warning and error is passed on as well, after the console has shown it.
 */
function watchConsole(reload: StaleBundleReload): void {
  const report = consoleReporter(({ title, detail, level, key, facts }) => {
    const error = new Error(title);
    error.name = level === 'error' ? 'ConsoleError' : 'ConsoleWarning';
    /* A failure here costs only this report, never an unhandled rejection. */
    void load()
      .then((sentry) => sentry?.captureException(error, { level, fingerprint: [key], extra: { detail, ...facts } }))
      .catch(() => {});
  }, reload);
  for (const [method, level] of [
    ['warn', 'warning'],
    ['error', 'error'],
  ] as const) {
    const own = console[method].bind(console);
    console[method] = (...values: unknown[]) => {
      own(...values);
      try {
        report(level, values);
      } catch {
        /* Monitoring never breaks the page it watches. */
      }
    };
  }
}
