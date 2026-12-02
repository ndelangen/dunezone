import { useLayoutEffect, useSyncExternalStore } from 'react';

import './play-ui-scale.css';

/* The mark `play-ui-scale.css` reads on <html>: only a mounted Play table grows its interface. */
const MARK = 'playUi';

const listeners = new Set<() => void>();
/* Read from the stylesheet once per window size, since a geometry callback asks on every frame. */
let known: number | null = null;

function changed() {
  known = null;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('resize', changed);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('resize', changed);
      known = null;
    }
  };
}

/**
 * How much larger than its laptop size the Play interface is drawn on this screen: 1, or the large-screen step `play-ui-scale.css` sets.
 * A length that script computes in pixels multiplies by it, so it keeps pace with the rem lengths around it.
 * Outside a component;
 * a component reads `usePlayUiScale()`, which follows the window.
 */
export function playUiScale(): number {
  if (typeof window === 'undefined') {
    return 1;
  }
  /* Without a subscriber nothing clears the number on a resize, so it is read afresh. */
  if (known === null || listeners.size === 0) {
    known = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--play-ui-scale')) || 1;
  }
  return known;
}

/** `playUiScale()` for a component, which draws again when the window crosses a step. */
export function usePlayUiScale(): number {
  return useSyncExternalStore(subscribe, playUiScale, () => 1);
}

/** Marks the document as showing a Play table for as long as the caller is mounted, which is what lets the large-screen steps apply. */
export function usePlayUiScaleRoot() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset[MARK] = '';
    changed();
    return () => {
      delete root.dataset[MARK];
      changed();
    };
  }, []);
}
