import type { z } from 'zod';

import type { TablePiece } from './model';
import { HIDDEN_ZONE_SPOT_MAX, HIDDEN_ZONE_TURNS } from './schema';
import type { hiddenZoneSpotSchema } from './schema';
import {
  CARD_DEPTH,
  CARD_WIDTH,
  MARKER_FOOTPRINT_RADIUS,
  TROOP_FOOTPRINT_RADIUS,
  tokenBoxRatio,
  troopScale,
} from './tableGeometry';

/**
 * A faction's hidden zone: a private, flat patch of table beside its hand, where the faction lays out what it holds.
 * Pieces keep their table size, so a token laid on a card covers the same share of it as it would on the table.
 */
export type HiddenZoneSpot = z.infer<typeof hiddenZoneSpotSchema>;

/**
 * The zone's standard patch in table units: about seven cards across and two deep.
 * Spots are fractions of it;
 * a tab roomier than the patch shows more of the zone past it, up to `HIDDEN_ZONE_SPOT_MAX` patches.
 */
export const HIDDEN_ZONE_WIDTH = 6.4;
export const HIDDEN_ZONE_DEPTH = 2.8;

/** The fewest pixels per table unit the zone draws at, so a card stays about 62px wide in a narrow column. */
export const HIDDEN_ZONE_MIN_SCALE = 72;

/** How much of the zone a view shows. */
export type HiddenZoneView = {
  /** Pixels per table unit: the standard patch fits where the view is large enough, without pieces shrinking below `HIDDEN_ZONE_MIN_SCALE`. */
  scale: number;
  /** How far the view reaches, in fractions of the standard patch. */
  extent: HiddenZoneSpot;
};

/** The zone a view of `width` by `height` pixels shows: the standard patch fitted in, and the room left over added to the zone. */
export function hiddenZoneView(width: number, height: number): HiddenZoneView {
  if (!(width > 0 && height > 0)) {
    return { scale: 0, extent: { x: 1, y: 1 } };
  }
  const scale = Math.max(HIDDEN_ZONE_MIN_SCALE, Math.min(width / HIDDEN_ZONE_WIDTH, height / HIDDEN_ZONE_DEPTH));
  const reach = (pixels: number, units: number) => Math.min(HIDDEN_ZONE_SPOT_MAX, pixels / scale / units);
  return { scale, extent: { x: reach(width, HIDDEN_ZONE_WIDTH), y: reach(height, HIDDEN_ZONE_DEPTH) } };
}

/** A piece's width and depth in the zone, in table units: its footprint on the table, at its token's physical size. */
export function hiddenZoneFootprint(piece: TablePiece): { width: number; depth: number } {
  if (piece.kind === 'card') {
    return { width: CARD_WIDTH, depth: CARD_DEPTH };
  }
  /* A token's author may make it smaller or larger than standard, such as a tiny marker for a tracker card; troopScale already counts it. */
  const width =
    piece.kind === 'marker'
      ? 2 * MARKER_FOOTPRINT_RADIUS * (piece.items[0]?.artwork?.size ?? 1)
      : 2 * TROOP_FOOTPRINT_RADIUS * troopScale(piece);
  return { width, depth: width * (tokenBoxRatio(piece) ?? 1) };
}

/** The pieces the zone holds, in drawing order: cards below tokens, and within each, the last one arranged on top. */
export function hiddenZonePieces(hand: readonly TablePiece[]): TablePiece[] {
  const laid = hand.filter((piece) => piece.hiddenZone);
  return [...laid.filter((piece) => piece.kind === 'card'), ...laid.filter((piece) => piece.kind !== 'card')];
}

/* The zone's far corner where the view shows the standard patch and no more. */
const STANDARD_EXTENT: HiddenZoneSpot = { x: 1, y: 1 };
/* The cascade's steps before it comes back to where it began. */
const CASCADE_STEPS = 21;
/* Pieces nearer to each other than this along both sides look like one. */
const SAME_SPOT = 0.02;

/**
 * Where a piece moved in from the inventory lands: a short cascade from the zone's left, so pieces moved in one after another stay apart.
 * A step where a piece already lies is passed over, as one is once an earlier piece went back to the hand.
 * `coming` are the spots of pieces already sent there that the hand does not show laid yet.
 * In a zone narrower than the standard patch the cascade shrinks to fit what the view shows, so its later steps are not all held at the right edge on top of each other.
 */
export function nextHiddenZoneSpot(
  hand: readonly TablePiece[],
  extent: HiddenZoneSpot = STANDARD_EXTENT,
  coming: readonly HiddenZoneSpot[] = []
): HiddenZoneSpot {
  const taken = [...hand.flatMap((piece) => piece.hiddenZone ?? []), ...coming];
  const steps = Array.from({ length: CASCADE_STEPS }, (_, index) => {
    const step = taken.length + index;
    return { x: (0.14 + (step % 7) * 0.12) * Math.min(1, extent.x), y: 0.3 + (step % 3) * 0.2 };
  });
  const lies = (at: HiddenZoneSpot) =>
    taken.some((spot) => Math.max(Math.abs(spot.x - at.x), Math.abs(spot.y - at.y)) < SAME_SPOT);
  return steps.find((at) => !lies(at)) ?? steps[0]!;
}

/**
 * A spot kept inside the zone a view shows, so a piece dropped near an edge stays reachable, and a piece laid out in a roomier view is drawn at the edge of a smaller one.
 */
export function clampHiddenZoneSpot(spot: HiddenZoneSpot, extent: HiddenZoneSpot = STANDARD_EXTENT): HiddenZoneSpot {
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
  return { ...spot, x: clamp(spot.x, extent.x), y: clamp(spot.y, extent.y) };
}

/** A spot turned `by` 15° steps, clockwise for a positive count; a whole turn round leaves the turn out. */
export function turnHiddenZoneSpot(spot: HiddenZoneSpot, by: number): HiddenZoneSpot {
  const { turn: _turn, ...place } = spot;
  const turn = ((((spot.turn ?? 0) + by) % HIDDEN_ZONE_TURNS) + HIDDEN_ZONE_TURNS) % HIDDEN_ZONE_TURNS;
  return turn ? { ...place, turn } : place;
}
