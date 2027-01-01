import * as motion from './motion';
import type { createTableKit } from './tableKit';
import { vector } from './vector';

type Kit = ReturnType<typeof createTableKit>;
type Services = {
  files: Pick<Kit['files'], 'matches'>;
  vats: Pick<Kit['vats'], 'revivalAngle' | 'pose' | 'place'>;
  medal: Pick<Kit['medal'], 'revival' | 'segmentTint'>;
};
type Stage = Parameters<Kit['vats']['place']>[2];

const prefix = 'dz:revival:';
const tag = prefix + 'coin';

export function createRevivalTile({ files, vats, medal }: Services) {
  const [x, height, z, yaw] = vats.pose(-vats.revivalAngle);
  const position = vector(x, height, z);
  const rotation = vector(0, yaw, 0);
  let tile: GObject | undefined;
  let shownDone = -1;

  /* Reuse the curved tile and retire the round button and captions from old saves. */
  function restore() {
    let saved: GObject | undefined;
    for (const piece of getObjects()) {
      const key = piece.getGMNotes() ?? '';
      if (key.startsWith(prefix) && key.length > prefix.length) {
        const mesh: { MeshURL?: string } | undefined = key === tag ? piece.getData().CustomMesh : undefined;
        if (!saved && mesh && files.matches(mesh.MeshURL, '/obj/vats/revival.obj')) {
          saved = piece;
        } else {
          piece.destruct();
        }
      }
    }
    return saved;
  }

  function spawn() {
    const [posX, posY, posZ] = motion.below;
    const base = medal.revival();
    return spawnObjectData({
      data: {
        ...base,
        GMNotes: tag,
        Nickname: 'Take my free revival',
        DragSelectable: false,
        Locked: true,
        Transform: { ...base.Transform, posX, posY, posZ, rotY: yaw },
      },
    });
  }

  function prepare(covered: boolean) {
    if (!tile || tile.isDestroyed()) {
      tile = restore();
    }
    if (!tile) {
      tile = spawn();
      return;
    }
    motion.cancel(tile);
    tile.clearContextMenu();
    tile.clearButtons?.();
    if (!covered) {
      motion.unstow(tile, false);
    }
    tile.setRotation(rotation);
  }

  function place(covered: boolean, enabled: boolean, stage?: Stage) {
    prepare(covered);
    if (!tile) {
      return undefined;
    }
    vats.place(tile, position, covered ? { covered: true } : stage, 0.42);
    if (covered) {
      return undefined;
    }
    tile.setLock(!enabled);
    tile.interactable = enabled;
    tile.tooltip = enabled;
    /* Earlier saves used a darker inactive tint. */
    tile.setColorTint(medal.segmentTint);
    if (enabled) {
      shownDone = -1;
      return tile;
    }
    tile.setDescription('');
    return undefined;
  }

  function current() {
    return tile;
  }

  function isTile(piece: GObject) {
    return tile && !tile.isDestroyed() && tile.getGUID() === piece.getGUID();
  }

  function lost(piece: GObject) {
    return piece.getGMNotes() === tag && tile && tile.getGUID() === piece.getGUID();
  }

  function displaced(piece: GObject) {
    const p = piece.getPosition();
    return (p.x - x) ** 2 + (p.z - z) ** 2 > 0.4 ** 2;
  }

  function drop(piece: GObject) {
    if (isTile(piece)) {
      motion.home(piece, position, rotation);
      return true;
    }
    return undefined;
  }

  function progress(coin: GObject, done: number, count: number) {
    if (done !== shownDone) {
      shownDone = done;
      coin.setDescription(
        done +
          ' of ' +
          count +
          ' done\nClick or flip for free troops. Turn to choose a type.\nRight-click to revive one troop. Pay its cost by hand.'
      );
    }
  }

  return { place, current, isTile, lost, displaced, drop, progress };
}
