import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

import { useMotionAllowed } from '../../styles/motion';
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

/* A size the slider shows while its thumb is dragged, drawn at once but kept only when the thumb is let go. */
let previewed: number | null = null;
const previewListeners = new Set<() => void>();

/** Draws the table at a size while the slider is dragged, without keeping it; null goes back to the kept size. */
export function previewPlayUiSize(next: number | null) {
  if (next === previewed) {
    return;
  }
  previewed = next;
  for (const listener of previewListeners) {
    listener();
  }
}

function subscribePreview(listener: () => void) {
  previewListeners.add(listener);
  return () => previewListeners.delete(listener);
}

/** Whether the interface size's thumb is being dragged. */
export function usePlayUiSizePreviewing() {
  return (
    useSyncExternalStore(
      subscribePreview,
      () => previewed,
      () => null
    ) !== null
  );
}

/* The size the table is drawn at: the one being dragged to, else the kept one. */
function useDrawnPlayUiSize() {
  const kept = usePlayUiSize();
  const preview = useSyncExternalStore(
    subscribePreview,
    () => previewed,
    () => null
  );
  return preview ?? kept;
}

/* The custom property `play-ui-scale.css` multiplies the screen's step by. */
const USER_SCALE = '--play-ui-user-scale';

/* The mark `play-ui-scale.css` reads on <html>: only a mounted Play table grows its interface. */
const MARK = 'playUi';

/* Whether a change of interface size eases in: only from a size already drawn, to a different one, where motion is allowed. */
function eases(from: number | null, to: number, motion: boolean): from is number {
  return motion && from !== null && from !== to;
}

/* How long a new interface size takes to ease in. */
const RESIZE_MS = 250;

/* How many tables are mounted, so the last to leave takes the mark and the size off <html>. */
let mounted = 0;

const listeners = new Set<() => void>();
/* Read from the stylesheet once per window size and interface size, since a geometry callback asks on every frame. */
let known: number | null = null;

function changed() {
  known = null;
  for (const listener of listeners) {
    listener();
  }
}

/* Once anything asks, a resize clears the number for good, so a frame loop with no subscriber still reads it from the stylesheet only once per window size. */
let watching = false;

function watchResize() {
  if (!watching) {
    watching = true;
    window.addEventListener('resize', changed);
  }
}

function subscribe(listener: () => void) {
  watchResize();
  listeners.add(listener);
  return () => listeners.delete(listener);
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
  watchResize();
  if (known === null) {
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
  const userScale = useDrawnPlayUiSize();
  useLayoutEffect(() => {
    const root = document.documentElement;
    mounted += 1;
    root.dataset[MARK] = '';
    changed();
    return () => {
      mounted -= 1;
      /* A table mounting while another leaves keeps the mark and the size. */
      if (mounted === 0) {
        delete root.dataset[MARK];
        root.style.removeProperty(USER_SCALE);
        changed();
      }
    };
  }, []);
  /* The size drawn now, which eases toward a new interface size rather than jumping to it. */
  const drawn = useRef<number | null>(null);
  const motion = useMotionAllowed();
  useLayoutEffect(() => {
    const root = document.documentElement;
    const draw = (value: number) => {
      drawn.current = value;
      root.style.setProperty(USER_SCALE, String(value));
      changed();
    };
    const from = drawn.current;
    if (!eases(from, userScale, motion)) {
      draw(userScale);
      return undefined;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / RESIZE_MS));
      /* Ease out: quick to respond, gentle as it settles. */
      draw(from + (userScale - from) * (1 - (1 - t) ** 3));
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [userScale, motion]);
}
