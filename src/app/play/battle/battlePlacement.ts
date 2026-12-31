import { battlePanelDepth } from '@shared/play/battlePlacement';

/** Half the battle callout's height (a 180px side, the 38px actions and the surface padding), plus a small gap, at the laptop size. */
const CALLOUT_HALF_HEIGHT = 140;

/**
 * The battle callout's vertical centre in canvas pixels: on the far side of the middle from the territory it points at, about 250px away, and never so high that the seated header, which lies over the top of the canvas, covers its top edge.
 * On a canvas too short for both, clearing the header wins, even past the middle.
 * `scale` is the large-screen step (`playUiScale()`), which the callout and so every distance kept for it grows by.
 */
export function battleCapsuleY(anchorY: number, height: number, topInset: number, scale = 1): number {
  const verticalMidpoint = height / 2;
  const clearOfHeader = topInset + CALLOUT_HALF_HEIGHT * scale;
  if (anchorY < verticalMidpoint) {
    const depth = battlePanelDepth(anchorY - verticalMidpoint, 1, scale, verticalMidpoint - 150 * scale);
    return Math.max(clearOfHeader, verticalMidpoint + depth);
  }
  const highest = Math.max(160 * scale, clearOfHeader);
  return Math.max(highest, verticalMidpoint - battlePanelDepth(verticalMidpoint - anchorY, 1, scale));
}

/** How far the seated header reaches down over the top of the table canvas, in pixels. */
export function headerInset(canvas: HTMLCanvasElement): number {
  const header = canvas.closest('.dune-play-shell')?.querySelector<HTMLElement>('.seated-header');
  if (!header) {
    return 0;
  }
  /* Whole pixels, so the callout's text is not placed on a fractional offset. */
  return Math.max(0, Math.ceil(header.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top));
}
