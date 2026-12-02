import { useLayoutEffect, useSyncExternalStore } from 'react';

import { viewerPreference } from '../../widgets/tabletop/viewerPreference';
import './play-ui-scale.css';

/*
 * The viewer's own "Interface size", multiplied onto the large-screen step.
 * It stays in this browser and never reaches the game or the profile, because the right size depends on the screen it is read on.
 */
export const PLAY_UI_SIZE_MIN = 0.8;
export const PLAY_UI_SIZE_MAX = 1.5;

const size = viewerPreference('dunezone-play-ui-size', { min: PLAY_UI_SIZE_MIN, max: PLAY_UI_SIZE_MAX, fallback: 1 });

export const setPlayUiSize = size.set;
/** The viewer's interface size, from PLAY_UI_SIZE_MIN to PLAY_UI_SIZE_MAX, where 1 is the screen's own step. */
export const usePlayUiSize = size.use;

/* The custom property `play-ui-scale.css` multiplies the screen's step by. */
const USER_SCALE = '--play-ui-user-scale';

/* The mark `play-ui-scale.css` reads on <html>: only a mounted Play table grows its interface. */
const MARK = 'playUi';

const listeners = new Set<() => void>();
/* Read from the stylesheet once per window size and interface size, since a geometry callback asks on every frame. */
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
 * How much larger than its laptop size the Play interface is drawn on this screen: the large-screen step `play-ui-scale.css` sets, times the viewer's own interface size.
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
    /* --play-ui-scale computes to the product still written as a calc(), so its two factors are read instead. */
    const style = getComputedStyle(document.documentElement);
    const factor = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 1;
    known = factor('--play-ui-step') * factor(USER_SCALE);
  }
  return known;
}

/** `playUiScale()` for a component, which draws again when the window crosses a step or the viewer changes the interface size. */
export function usePlayUiScale(): number {
  return useSyncExternalStore(subscribe, playUiScale, () => 1);
}

/**
 * Marks the document as showing a Play table for as long as the caller is mounted, which is what lets the large-screen steps apply, and gives it the viewer's interface size.
 * Both leave with the table, so no other page is sized by them.
 */
export function usePlayUiScaleRoot() {
  const userScale = usePlayUiSize();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset[MARK] = '';
    changed();
    return () => {
      delete root.dataset[MARK];
      changed();
    };
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(USER_SCALE, String(userScale));
    changed();
    return () => {
      root.style.removeProperty(USER_SCALE);
      changed();
    };
  }, [userScale]);
}
