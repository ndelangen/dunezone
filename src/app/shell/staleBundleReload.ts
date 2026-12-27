/**
 * Reloads a tab whose bundle a deploy replaced, once.
 *
 * A deploy publishes only the new release's chunks (#2782), and a chunk the server no longer has answers an uncached 404 (#2708).
 * So a tab opened before the deploy fails on its next lazy import: the route or widget it reaches for is gone.
 * Vite reports every such failure, the import itself and the CSS and JavaScript it preloads, as a cancelable `vite:preloadError` on `window`, and the fix is the one Vite's docs give: load the page again, which fetches the new release's HTML and chunks.
 *
 * The guard is the part that needs care.
 * A reload that fails the same way would reload again forever, so a second reload inside {@link RELOAD_GUARD_MS} of the last is refused, and then the failure reaches the route's error component, which offers the Refresh button (`isStaleClientData`).
 * The timestamp lives in `sessionStorage`, so it survives the reload and stays per tab;
 * where storage is blocked, the guard cannot hold, so the tab does not reload at all.
 */

/** The `sessionStorage` key holding when this tab last reloaded for a stale bundle. */
export const RELOAD_KEY = 'dunezone:stale-bundle-reload';

/** Long enough for a reload to fetch and run the new release's entry, short enough that a later deploy in the same tab still reloads. */
export const RELOAD_GUARD_MS = 30_000;

/**
 * A reload this soon after the tab's last one means the first reload did not fix the failure: the file is still missing or blocked, so error monitoring should hear of it.
 */
export const REPEAT_RELOAD_MS = 10 * 60_000;

/* Until when this tab's reload is the first in a while and may still be under way; 0 when there is none. */
let firstReloadUntil = 0;

/**
 * What this page's last chunk-load failure made the reload do, for error monitoring: a failure that still reports says which way the reload went.
 * `reloaded` is a first reload in a while;
 * `repeated` a reload soon after the last;
 * `guarded` one refused because the last was under {@link RELOAD_GUARD_MS} ago;
 * `offline` and `no-storage` are reloads never tried;
 * `none` means no failure reached the reload on this page.
 */
export type StaleBundleReloadOutcome = 'none' | 'reloaded' | 'repeated' | 'guarded' | 'offline' | 'no-storage';

let lastOutcome: StaleBundleReloadOutcome = 'none';

/** How the reload answered this page's last chunk-load failure (see {@link StaleBundleReloadOutcome}). */
export function staleBundleReloadOutcome(): StaleBundleReloadOutcome {
  return lastOutcome;
}

/**
 * Whether this tab has just asked for its first reload in a while, which most likely fixes the failure, so error monitoring can leave out the failure the reload is fixing.
 * It holds for {@link RELOAD_GUARD_MS} only, so a page the reload never replaced reports its later failures again.
 */
export function isReloadingForStaleBundle(now: number = Date.now()): boolean {
  return now < firstReloadUntil;
}

/* Whether the tab's previous reload, at `last`, was recent enough that this one repeats it. */
function repeatsRecentReload(last: number, now: number): boolean {
  if (last <= 0) {
    return false;
  }
  return now - last < REPEAT_RELOAD_MS;
}

/**
 * Reloads the page unless this tab already did so within the guard window, or is offline, where a reload shows the browser's error page instead.
 * Returns whether it reloaded.
 */
export function reloadForStaleBundle(now: number = Date.now()): boolean {
  /* A refused reload fixes nothing, so whatever an earlier reload covered no longer holds. */
  firstReloadUntil = 0;
  if (navigator.onLine === false) {
    lastOutcome = 'offline';
    return false;
  }
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY));
    if (Number.isFinite(last) && now - last >= 0 && now - last < RELOAD_GUARD_MS) {
      lastOutcome = 'guarded';
      return false;
    }
    sessionStorage.setItem(RELOAD_KEY, String(now));
    const repeated = repeatsRecentReload(last, now);
    firstReloadUntil = repeated ? 0 : now + RELOAD_GUARD_MS;
    lastOutcome = repeated ? 'repeated' : 'reloaded';
  } catch {
    lastOutcome = 'no-storage';
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * The files error monitoring loads: the Sentry SDK and the release's commit (src/app/monitoring).
 * The page works without them, and a blocker may refuse a file named after Sentry on every load, so their failure never reloads the page.
 * The names are the chunks' own, taken from `sentry.ts` and `release.ts`.
 */
const OPTIONAL_CHUNK = /\/public\/(?:sentry|release)-[^/]+\.js(?:$|[?#\s'"])/u;

/** Whether a chunk-load failure names a file the page works without. Vite puts the failed address in the error's message. */
function isOptionalChunkFailure(event: Event): boolean {
  const payload: unknown = (event as Event & { payload?: unknown }).payload;
  return payload instanceof Error && OPTIONAL_CHUNK.test(payload.message);
}

/**
 * Listens for Vite's chunk-load failures and reloads for them, except for a file the page works without.
 * The event is left uncanceled, so the import still rejects: canceling would resolve it to `undefined`, and the caller would crash on that instead while the reload is under way.
 */
export function installStaleBundleReload(target: Pick<Window, 'addEventListener'> = window): void {
  target.addEventListener('vite:preloadError', (event) => {
    if (!isOptionalChunkFailure(event)) {
      reloadForStaleBundle();
    }
  });
}
