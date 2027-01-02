import { contains } from '../../../src/shared/boards/contains';
import type { Territory, Skin as BoardSkin } from './pieceModels';
import { taggedSeat } from './ring';
import { createDecals } from './terrainDecals';
import type { Decal } from './terrainDecals';
import { battleRim, createBoundaries } from './terrainOutline';
import { createSweep } from './terrainSweep';
import type { Landing } from './terrainSweep';

export type Mark = [number, number];
type Stroke = { tracks: Mark[][]; color: string };
export type Face = {
  boundaries: Mark[][];
  width: number;
  decals: Decal[];
  band?: Stroke;
  inset?: Stroke & { width: number };
  landing?: Landing;
};
export type Board = {
  name: string;
  territories: Territory[];
  details?: Face[];
  sectors: [Mark, Mark][];
};
export type Skin = BoardSkin & { name?: string };
export type Play = {
  details?: Face[];
  hideNames?: boolean;
  labels?: { name: string }[];
  battleOutline?: number;
  guides?: Record<string, object>;
};
type Model = GObjectData & { CustomMesh: { ColliderURL: string; Convex: boolean; TypeIndex: number } };
export type Pieces = {
  board: { center: { sand: number }; sector: number };
  landscape: (this: void, board: Board, skin?: Skin) => Model[];
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  model: (this: void, path: string) => string;
};
export type Services = { pieces: Pieces; footprints: Partial<Record<string, Mark[]>> };

type Point = { x: number; z: number };
type Tile = Point & {
  piece: GObject;
  left: number;
  right: number;
  bottom: number;
  top: number;
  rim?: Mark[][];
};

function onTile(tile: Tile, face: Face, point: Point) {
  const x = point.x - tile.x;
  const z = point.z - tile.z;
  return x >= tile.left && x <= tile.right && z >= tile.bottom && z <= tile.top && contains(face.boundaries, [x, z]);
}

export function createTerrain(services: Services) {
  const { pieces } = services;
  const prepare = createDecals(services);
  const boundaries = createBoundaries(pieces);
  const { plan, reveal, finish, arrive } = createSweep(pieces, paint);

  /* The beacon can cross a new face every frame. Index locked tiles once per table. */
  let indexed: Play | undefined;
  let tiles: Partial<Record<number, Tile>> = {};
  function register(piece: GObject, face: Face, index: number) {
    const { x, z } = face.landing ?? piece.getPosition();
    const tile: Tile = { piece, x, z, left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
    for (const ring of face.boundaries) {
      for (const v of ring) {
        tile.left = Math.min(tile.left, v[0]);
        tile.right = Math.max(tile.right, v[0]);
        tile.bottom = Math.min(tile.bottom, v[1]);
        tile.top = Math.max(tile.top, v[1]);
      }
    }
    tiles[index] = tile;
  }

  function indexBoard(play: Play) {
    if (indexed === play) {
      return;
    }
    indexed = play;
    tiles = {};
    for (const piece of getObjects()) {
      const index = taggedSeat(piece.getGMNotes(), 'dz:terrain:');
      if (index !== undefined && play.details?.[index - 1]) {
        register(piece, play.details[index - 1], index);
      }
    }
  }

  function battleAt(play: Play, point?: Point) {
    if (!point || !play.details || !play.labels) {
      return undefined;
    }
    indexBoard(play);
    for (let i = 0; i < play.details.length; i++) {
      const tile = tiles[i + 1];
      if (tile && play.labels[i] && onTile(tile, play.details[i], point) && !tile.piece.isDestroyed()) {
        return { index: i + 1, name: play.labels[i].name };
      }
    }
    return undefined;
  }

  function outline(tile: Tile, face: Face, piece: GObject) {
    tile.rim ??= battleRim(tile, face.boundaries);
    boundaries(piece, face, undefined, tile.rim);
  }

  function battleHighlight(play: Play, index?: number) {
    if (!play.details || play.battleOutline === index) {
      return;
    }
    indexBoard(play);
    const previous = play.battleOutline;
    if (previous !== undefined) {
      const old = tiles[previous];
      if (old && !old.piece.isDestroyed()) {
        boundaries(old.piece, play.details[previous - 1]);
      }
    }
    delete play.battleOutline;
    const tile = index === undefined ? undefined : tiles[index];
    if (index === undefined || !tile || tile.piece.isDestroyed()) {
      return;
    }
    const key = tile.piece.getGMNotes();
    if (play.guides?.[key]) {
      delete play.guides[key];
      tile.piece.highlightOff();
    }
    play.battleOutline = index;
    outline(tile, play.details[index - 1], tile.piece);
  }

  /* A newer request renews the same outline. Ignore the old timer when it fires. */
  function guide(object: GObject, play: Play, tint: ColorInput, seconds: number) {
    const key = object.getGMNotes();
    const index = taggedSeat(key, 'dz:terrain:');
    if (index !== undefined && play.battleOutline === index) {
      return;
    }
    object.highlightOn(tint, seconds);
    const face = index !== undefined ? play.details?.[index - 1] : undefined;
    if (!face?.boundaries) {
      return;
    }
    const ticket = {};
    play.guides ??= {};
    play.guides[key] = ticket;
    boundaries(object, face, tint);
    Wait.time(() => {
      if (play.guides?.[key] !== ticket) {
        return;
      }
      delete play.guides[key];
      if (!object.isDestroyed()) {
        boundaries(object, face);
      }
    }, seconds);
  }

  function clearGuides(play: Play) {
    if (!play.guides || Object.keys(play.guides).length === 0) {
      return;
    }
    for (const piece of getObjects()) {
      if (play.guides[piece.getGMNotes()]) {
        piece.highlightOff();
        paint(piece, play);
      }
    }
    delete play.guides;
  }

  function paint(object: GObject, play: Play) {
    const key = object.getGMNotes() ?? '';
    const index = taggedSeat(key, 'dz:terrain:');
    if (index === undefined) {
      return;
    }
    object.tooltip = play.hideNames === true;
    const face = play.details?.[index - 1];
    if (!face) {
      return;
    }
    if (indexed === play) {
      register(object, face, index);
    }
    if (play.battleOutline === index) {
      indexBoard(play);
      outline(tiles[index]!, face, object);
    } else if (play.guides?.[key]) {
      delete play.guides[key];
      boundaries(object, face);
    } else if (object.memo !== 'dz:ink:2' || (object.getVectorLines()?.length ?? 0) === 0) {
      boundaries(object, face);
    }
    object.memo = 'dz:ink:2';
    /* Attach reliefs only after the parent has reached its final angle. */
    if (face.landing) {
      arrive(object, face, play, face.landing);
    } else {
      prepare(object, play);
    }
  }

  return { plan, reveal, finish, battleAt, battleHighlight, guide, clearGuides, paint, prepare };
}
