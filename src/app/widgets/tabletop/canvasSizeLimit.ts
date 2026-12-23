import { useMemo, useSyncExternalStore } from 'react';

/**
 * The widest texture every WebGPU device accepts (`maxTextureDimension2D`'s default), in device pixels.
 * The canvas, its multisampled copy and its depth buffer are all this large, so a wider canvas fails to draw at all.
 * A 4,098 CSS-pixel-wide window at a pixel ratio of 2 asked for 8,196 and lost its table.
 */
export const MAX_CANVAS_PIXELS = 8192;

/** The highest pixel ratio that keeps a `width` by `height` CSS-pixel canvas within the limit. */
export function pixelRatioCeiling(width: number, height: number): number {
  const longest = Math.max(width, height, 1);
  return MAX_CANVAS_PIXELS / longest;
}

/** A pixel-ratio `range` lowered to `ceiling`; its lower end gives way too, on a window wider than the limit. */
export function cappedPixelRatio(range: [number, number], ceiling: number): [number, number] {
  return [Math.min(range[0], ceiling), Math.min(range[1], ceiling)];
}

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

/** The window bounds the table's canvas, so its size caps the canvas's pixel ratio. */
function windowCeiling() {
  return pixelRatioCeiling(window.innerWidth, window.innerHeight);
}

/** `range` capped for the current window, updated as it resizes. */
export function useCappedPixelRatio(range: [number, number]): [number, number] {
  const ceiling = useSyncExternalStore(subscribe, windowCeiling, () => Number.POSITIVE_INFINITY);
  return useMemo(() => cappedPixelRatio(range, ceiling), [range, ceiling]);
}
