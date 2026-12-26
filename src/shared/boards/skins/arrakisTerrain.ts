import type { Point } from '../schema';
import recorded from './arrakisTerrain.json';
import type { TERRAIN_TYPES } from './skinBasics';
import type { GridTerritory } from './terrainGrid';

/*
 * The bundled Arrakis board's territories as outlines with their terrain, recorded from the board.
 * A board's outlines come out of the geometry library, which a page that only draws must not load, so Arrakis's are worked out ahead and kept beside this file.
 * `arrakisTerrain.test.ts` holds the recording to the board, and records it again when run with RECORD_ARRAKIS_TERRAIN=1.
 */

type RecordedTerritory = { type: (typeof TERRAIN_TYPES)[number]; rings: number[][] };

/** A recording keeps each ring as x and y in turn, to six decimals of a board unit, which is fine enough that no pixel of a preview moves. */
export function recordedTerritory(type: RecordedTerritory['type'], rings: readonly (readonly Point[])[]) {
  const round = (value: number) => Number(value.toFixed(6));
  return { type, rings: rings.map((ring) => ring.flatMap(([x, y]) => [round(x), round(y)])) };
}

/** Arrakis's territories in the board's own order, ready for `terrainTypeGrid`. */
export function arrakisTerrain(): (GridTerritory & Pick<RecordedTerritory, 'type'>)[] {
  return (recorded as RecordedTerritory[]).map(({ type, rings }) => ({
    type,
    rings: rings.map((ring) =>
      Array.from({ length: ring.length / 2 }, (_, i): Point => [ring[i * 2], ring[i * 2 + 1]])
    ),
  }));
}
