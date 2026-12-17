import { useSyncExternalStore } from 'react';

/*
 * Whether this visitor welcomes the chrome's ambient motion: the band video and orbital background.
 *
 * The OS's `prefers-reduced-motion` hint decides, unless the site-local `motion` cookie
 * (`on` | `off`) says otherwise; the override exists so a visitor who quiets their whole OS can
 * still opt into this site's motion, and it is a cookie rather than storage so the server can one
 * day render the verdict into the first byte. `AppRoot` mirrors it onto `<html data-motion>` for
 * stylesheets to read, and the profile Appearance tab owns the control that writes it.
 */

const listeners = new Set<() => void>();

function readOverride(): 'on' | 'off' | null {
  const match = /(?:^|;\s*)motion=(on|off)(?:;|$)/.exec(document.cookie);
  return match ? (match[1] as 'on' | 'off') : null;
}

/* One media query serves every read, made on first use and again only if the page's matchMedia is replaced. */
let shared: { from: typeof window.matchMedia; query: MediaQueryList } | null = null;

function reducedMotionQuery(): MediaQueryList | null {
  // An environment without the media-query API (jsdom) cannot voice the hint; motion is welcome.
  if (typeof window.matchMedia !== 'function') {
    return null;
  }
  if (shared?.from !== window.matchMedia) {
    shared = { from: window.matchMedia, query: window.matchMedia('(prefers-reduced-motion: reduce)') };
  }
  return shared.query;
}

/*
 * Every animated part of a page asks on each render, so while anything listens the answer is read once and kept until it can
 * have changed: the override is written, the OS hint flips, another window writes the cookie (heard where the browser reports cookie
 * changes), or this page is shown or focused again.
 * With nobody listening each read goes to the cookie and the media query again.
 */
let kept: { override: 'on' | 'off' | null; query: MediaQueryList | null } | null = null;

function changed() {
  if (kept) {
    kept = { ...kept, override: readOverride() };
  }
  for (const listener of listeners) {
    listener();
  }
}

function motionAllowed(): boolean {
  if (!kept) {
    const override = readOverride();
    return override === 'on' || (override !== 'off' && !reducedMotionQuery()?.matches);
  }
  /* The query's answer is read live: an emulated or changed OS setting holds at once, before its change event is dispatched. */
  return kept.override === 'on' || (kept.override !== 'off' && !kept.query?.matches);
}

function currentOverride(): 'on' | 'off' | null {
  return kept ? kept.override : readOverride();
}

/** `null` clears the override, returning the site to the OS hint. */
export function setMotionOverride(next: 'on' | 'off' | null): void {
  document.cookie = next
    ? `motion=${next}; path=/; max-age=31536000; samesite=lax`
    : 'motion=; path=/; max-age=0; samesite=lax';
  changed();
}

/* Where a cookie written by another window can show up. */
const PAGE_RETURNS: readonly [() => EventTarget | undefined, string][] = [
  [() => document, 'visibilitychange'],
  [() => window, 'focus'],
  [() => window, 'pageshow'],
  [() => (window as { cookieStore?: EventTarget }).cookieStore, 'change'],
];

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    kept = { override: readOverride(), query: reducedMotionQuery() };
    kept.query?.addEventListener('change', changed);
    PAGE_RETURNS.forEach(([target, type]) => target()?.addEventListener(type, changed));
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && kept) {
      kept.query?.removeEventListener('change', changed);
      PAGE_RETURNS.forEach(([target, type]) => target()?.removeEventListener(type, changed));
      kept = null;
    }
  };
}

/** The live verdict; `false` during server rendering, settled in the same paint as hydration. */
export function useMotionAllowed(): boolean {
  return useSyncExternalStore(subscribe, motionAllowed, () => false);
}

export type MotionPreference = 'system' | 'on' | 'off';

/** The stored override, or `system` when the OS hint decides; `system` during server rendering. */
export function useMotionPreference(): MotionPreference {
  return useSyncExternalStore(
    subscribe,
    () => currentOverride() ?? 'system',
    () => 'system'
  );
}
