import type { TtsBoardSkin } from '../../../src/shared/play/ttsDraft';
import { beforeForces } from './layout';
import type { OpeningLayout } from './layout';
import { below, loaded } from './motion';
import type { Territory, createModels } from './pieceModels';
import { tint } from './pieceTint';
import { taggedSeat } from './ring';
import type { Play } from './terrain';

export type SkinPlay = Play & OpeningLayout & { territories?: Territory[]; skin?: TtsBoardSkin };
type Services = {
  pieces: Pick<ReturnType<typeof createModels>, 'landscape'>;
  table: { onlyFor: (this: void, piece: GObject) => void };
  terrain: { paint: (this: void, piece: GObject, play: Play) => void };
};
type Done = (this: void, applied: boolean) => void;
type TileData = GObjectData & { ChildObjects?: TileData[] };
type Tile = { old: GObject; next: GObject; tag: string; color: ColorLetters };
type Parts = ReturnType<Services['pieces']['landscape']>;
const staging = 'dz:skin:staging';

// Keep the attachments, vector ink and custom data, but give each copy its own identity.
function copyTile(original: TileData): TileData {
  const copy = { ...original };
  delete copy.GUID;
  if (original.ChildObjects) {
    copy.ChildObjects = original.ChildObjects.map((child) => copyTile(child));
  }
  return copy;
}

function settled(piece: GObject) {
  return !piece.isDestroyed() && !piece.spawning && !piece.loading_custom && piece.getLock();
}

function stageTile(old: GObject, part: Parts[number], play: SkinPlay, index: number) {
  const data = copyTile(old.getData());
  const color = part.ColorDiffuse ?? tint('#FFFFFF');
  data.GMNotes = staging;
  data.ColorDiffuse = color;
  data.CustomMesh = part.CustomMesh;
  data.Transform = { ...data.Transform, posX: below[0], posY: below[1], posZ: below[2] };
  // A temporary outline can expire on the original while the replacement is still loading.
  if (play.battleOutline === index || play.guides?.[part.GMNotes]) {
    delete data.Memo;
  }
  const next = spawnObjectData({ data });
  return next && { old, next, tag: part.GMNotes, color };
}

function originals(count: number) {
  const tiles: Record<number, GObject> = {};
  let found = 0;
  for (const piece of getObjects()) {
    const index = taggedSeat(piece.getGMNotes(), 'dz:terrain:');
    if (index !== undefined) {
      if (index < 1 || index > count || tiles[index] || !settled(piece)) {
        return undefined;
      }
      tiles[index] = piece;
      found++;
    }
  }
  return found === count ? tiles : undefined;
}

function stable(play: SkinPlay, covered: boolean) {
  return (
    !play.queue &&
    !play.assembling &&
    beforeForces(play) === covered &&
    (covered || !play.details?.some((face) => !!face.landing))
  );
}

function place(tiles: Tile[]) {
  // All original colliders stay in place until the last move succeeds.
  try {
    for (const { old, next, tag } of tiles) {
      if (next.setPosition(old.getPosition()) === false || next.setGMNotes(tag) === false) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Leave the original colliders under the troops until every replacement is ready. */
export function createTerrainSkin({ pieces, table, terrain }: Services, current: (this: void) => SkinPlay | undefined) {
  let pending: Tile[] | undefined;

  function restore() {
    pending = undefined;
    for (const piece of getObjects()) {
      if (piece.getGMNotes() === staging) {
        piece.destruct();
      }
    }
  }

  function commit(play: SkinPlay, tiles: Tile[], covered: boolean) {
    for (const { old } of tiles) {
      old.destruct();
    }
    for (let i = 0; i < tiles.length; i++) {
      const { next, color } = tiles[i];
      if (covered) {
        table.onlyFor(next);
        const landing = play.details?.[i]?.landing;
        if (landing) {
          landing.tint = color;
        }
      } else {
        next.setInvisibleTo([]);
        terrain.paint(next, play);
      }
    }
  }

  function apply(play: SkinPlay, skin: TtsBoardSkin | undefined, done: Done, skinFiles?: Record<string, string>) {
    const covered = beforeForces(play);
    const { territories } = play;
    if (pending || current() !== play || !territories || territories.length === 0 || !stable(play, covered)) {
      done(false);
      return;
    }
    const previous = originals(territories.length);
    if (!previous) {
      done(false);
      return;
    }
    let parts: Parts;
    try {
      parts = pieces.landscape({ territories }, skin, skinFiles);
    } catch {
      done(false);
      return;
    }
    const tiles: Tile[] = [];
    pending = tiles;

    function cancel() {
      for (const { next } of tiles) {
        if (!next.isDestroyed()) {
          next.destruct();
        }
      }
      pending = undefined;
      done(false);
    }

    function ready() {
      if (pending !== tiles) {
        return;
      }
      if (
        current() !== play ||
        !stable(play, covered) ||
        tiles.some(({ old, next, tag }) => !settled(old) || !settled(next) || old.getGMNotes() !== tag) ||
        !place(tiles)
      ) {
        cancel();
        return;
      }
      commit(play, tiles, covered);
      play.skin = skin;
      pending = undefined;
      done(true);
    }

    function stage() {
      if (pending !== tiles) {
        return;
      }
      if (current() !== play || !stable(play, covered)) {
        cancel();
        return;
      }
      try {
        const stop = Math.min(tiles.length + 4, parts.length);
        while (tiles.length < stop) {
          const index = tiles.length + 1;
          const tile = stageTile(previous![index], parts[tiles.length], play, index);
          if (!tile) {
            cancel();
            return;
          }
          tiles.push(tile);
          tile.next.interactable = false;
          table.onlyFor(tile.next);
        }
      } catch {
        cancel();
        return;
      }
      if (tiles.length < parts.length) {
        Wait.frames(stage, 1);
      } else {
        // The spawn can precede the download by a frame. A timed-out tile still fails settled().
        const models = tiles.map(({ next }) => next);
        Wait.frames(() => loaded(models, ready), 2);
      }
    }
    stage();
  }

  return { apply, restore, busy: () => pending !== undefined };
}
