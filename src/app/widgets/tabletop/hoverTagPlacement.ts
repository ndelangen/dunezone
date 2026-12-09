import { createContext } from 'react';

/*
 * Where the hover tag sits beside the piece under the pointer, so it never covers the piece (Norbert, 2026-12-09).
 * The tag goes on the preferred side of the piece's outline on screen, and turns to the other side when it would leave the table's view.
 */
export type HoverTagSide = 'above' | 'below' | 'right' | 'aboveRight';

export const HoverTagSideContext = createContext<HoverTagSide>('above');

/* Screen pixels, measured from the point the tag is anchored to. */
export type ScreenRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;

type Size = Readonly<{ width: number; height: number }>;

/* The gap between the piece's outline and its tag, and the least room kept between the tag and the view's edge. */
export const HOVER_TAG_GAP = 8;
export const HOVER_TAG_EDGE = 6;

/*
 * Where the tag's centre goes, from the anchor, for a piece whose outline on screen is `piece`, the anchor sitting at `anchor` in a view of `view`.
 * The tag keeps to the preferred side while it fits, turns to the opposite side when it does not, and slides along its side to stay in view.
 */
export function hoverTagOffset(
  side: HoverTagSide,
  piece: ScreenRect,
  anchor: Readonly<{ x: number; y: number }>,
  tag: Size,
  view: Size,
  gap = HOVER_TAG_GAP
): { x: number; y: number } {
  /* The view's edges, measured from the anchor like the piece's outline. */
  const room = {
    left: -anchor.x + HOVER_TAG_EDGE,
    top: -anchor.y + HOVER_TAG_EDGE,
    right: view.width - anchor.x - HOVER_TAG_EDGE,
    bottom: view.height - anchor.y - HOVER_TAG_EDGE,
  };
  const halfW = tag.width / 2;
  const halfH = tag.height / 2;
  const slide = (centre: number, half: number, low: number, high: number) =>
    high - low < half * 2 ? (low + high) / 2 : Math.min(Math.max(centre, low + half), high - half);
  const centreX = (piece.left + piece.right) / 2;
  const centreY = (piece.top + piece.bottom) / 2;
  const aboveY = piece.top - gap - halfH;
  const belowY = piece.bottom + gap + halfH;
  const fitsAbove = aboveY - halfH >= room.top;
  const fitsBelow = belowY + halfH <= room.bottom;

  if (side === 'right') {
    const rightX = piece.right + gap + halfW;
    const leftX = piece.left - gap - halfW;
    const fitsRight = rightX + halfW <= room.right;
    const fitsLeft = leftX - halfW >= room.left;
    return {
      x: fitsRight || !fitsLeft ? rightX : leftX,
      y: slide(centreY, halfH, room.top, room.bottom),
    };
  }
  if (side === 'aboveRight') {
    /* The tag's near corner meets the outline's top right corner, so it leans away from the piece and the pointer. */
    const rightX = piece.right + halfW;
    const leftX = piece.left - halfW;
    const x = rightX + halfW <= room.right || leftX - halfW < room.left ? rightX : leftX;
    return { x, y: fitsAbove || !fitsBelow ? aboveY : belowY };
  }
  const x = slide(centreX, halfW, room.left, room.right);
  if (side === 'below') {
    return { x, y: fitsBelow || !fitsAbove ? belowY : aboveY };
  }
  return { x, y: fitsAbove || !fitsBelow ? aboveY : belowY };
}
