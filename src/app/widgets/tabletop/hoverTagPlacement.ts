/*
 * Where the hover tag sits beside the piece under the pointer, so it never covers the piece (Norbert, 2026-12-09: "above, but closer").
 * The tag sits just above the piece's outline on screen, drops just below it when it would leave the top of the table's view,
 * and slides sideways to stay in view.
 */

/* Screen pixels, measured from the point the tag is anchored to. */
export type ScreenRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;

type Size = Readonly<{ width: number; height: number }>;

/* The gap between the piece's outline and its tag, and the least room kept between the tag and the view's edge. */
export const HOVER_TAG_GAP = 2;
export const HOVER_TAG_EDGE = 6;

/* Where the tag's centre goes, from the anchor, for a piece whose outline on screen is `piece`, the anchor sitting at `anchor` in a view of `view`. */
export function hoverTagOffset({
  piece,
  anchor,
  tag,
  view,
}: Readonly<{ piece: ScreenRect; anchor: Readonly<{ x: number; y: number }>; tag: Size; view: Size }>): {
  x: number;
  y: number;
} {
  const gap = HOVER_TAG_GAP;
  const halfW = tag.width / 2;
  const halfH = tag.height / 2;
  const low = -anchor.x + HOVER_TAG_EDGE;
  const high = view.width - anchor.x - HOVER_TAG_EDGE;
  const centreX = (piece.left + piece.right) / 2;
  const x = high - low < tag.width ? (low + high) / 2 : Math.min(Math.max(centreX, low + halfW), high - halfW);
  const aboveY = piece.top - gap - halfH;
  const belowY = piece.bottom + gap + halfH;
  const fitsAbove = aboveY - halfH >= -anchor.y + HOVER_TAG_EDGE;
  const fitsBelow = belowY + halfH <= view.height - anchor.y - HOVER_TAG_EDGE;
  return { x, y: fitsAbove || !fitsBelow ? aboveY : belowY };
}
