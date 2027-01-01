import { shortestTurn, wrap } from './animation';
import { hasHolder } from './hands';
import { find, run } from './motion';
import type { createPlan } from './plan';
import type { createRevealFan } from './revealFan';
import { rad, slot } from './revealPose';
import type { Kind } from './revealPose';
import type { createTabletop } from './tabletop';
import { vector } from './vector';

type PieceKind = Kind | 'spice';
export type PlanPiece = {
  guid: string;
  kind: PieceKind;
  wheel?: string;
  zone: string;
  scale?: VectorTuple;
  gravity?: boolean;
  priority?: number;
  pos?: VectorTuple;
  size?: number;
  yaw?: number;
};
export type FanServices = {
  table: Pick<ReturnType<typeof createTabletop>, 'shieldPiece'>;
  plan: Pick<ReturnType<typeof createPlan>, 'covers'>;
  fan: Pick<ReturnType<typeof createRevealFan>, 'suspend' | 'solid'>;
};

const hider = 'dz:battle-plan';

function location(wheel: GObject, kind: PieceKind, i: number, count: number) {
  const p = wheel.getPosition();
  const scale = wheel.getScale();
  const yaw = wheel.getRotation().y;
  const c = Math.cos(yaw * rad);
  const s = Math.sin(yaw * rad);
  const point =
    kind === 'spice'
      ? { x: 1.18 * scale.x, z: 1.08 * scale.z, y: (0.28 + i * 0.16) * scale.y, angle: 0, size: undefined }
      : slot({ sx: scale.x }, kind, i, count);
  // Private cards slide under the rim. Their height is relative to the table.
  return {
    x: p.x + c * point.x + s * point.z,
    y: kind === 'card' ? 0.56 + (i - 1) * 0.034 : p.y + point.y,
    z: p.z - s * point.x + c * point.z,
    yaw: wrap(yaw + 180 + point.angle / rad),
    size: point.size,
  };
}

type Target = ReturnType<typeof location>;
type Finish = (this: void) => void;

export function createPlanFan({ table, plan, fan }: FanServices) {
  const sliding = new Map<PlanPiece, Finish>();

  function adjust(piece: GObject, item: PlanPiece, owner: string, locked: boolean) {
    sliding.delete(item);
    // Native fog skips non-interactable pieces. Keep the extra hider through the countdown and reload.
    table.shieldPiece(piece, hider, owner);
    piece.use_gravity = false;
    piece.setLock(locked);
    piece.interactable = !locked;
    if (item.size !== undefined) {
      piece.setScale(vector(item.size, 1, item.size));
    }
    fan.suspend(piece);
  }

  function release(piece: GObject, item: PlanPiece) {
    sliding.delete(item);
    if (item.scale) {
      piece.setScale(item.scale);
    }
    piece.setLock(false);
    piece.interactable = true;
    piece.use_gravity = item.gravity !== false;
    fan.solid(piece);
    piece.attachInvisibleHider(hider, false);
  }

  // Save the destination. A second edit can start from the current frame and a pickup stops the slide.
  function slide(piece: GObject, item: PlanPiece, target: Target, owner: string) {
    const added = !item.pos;
    const pos = vector(target.x, target.y, target.z);
    item.pos = pos;
    item.size = target.size;
    item.yaw = target.yaw;
    adjust(piece, item, owner, false);

    const p = piece.getPosition();
    const yaw = piece.getRotation().y;
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dz = target.z - p.z;
    const turn = shortestTurn(yaw, target.yaw);
    function finish() {
      sliding.delete(item);
      piece.setRotation(vector(0, target.yaw, 0));
      piece.setPosition(pos);
    }
    if (dx * dx + dy * dy + dz * dz < 0.00001 && Math.abs(turn) < 0.1) {
      finish();
      return;
    }
    sliding.set(item, finish);
    run(
      0,
      added ? 0.26 : 0.19,
      (t) => {
        if (sliding.get(item) !== finish) {
          return false;
        }
        if (piece.isDestroyed() || hasHolder(piece.held_by_color)) {
          sliding.delete(item);
          return false;
        }
        const lift = (added ? 0.14 : 0.025) * 4 * t * (1 - t);
        piece.setRotation(vector(0, yaw + turn * t, 0));
        piece.setPosition(vector(p.x + dx * t, p.y + dy * t + lift, p.z + dz * t));
        return undefined;
      },
      finish
    );
  }

  // Check every destination before moving any piece. An unsuccessful drop leaves the old fan intact.
  function layout(items: PlanPiece[], owner: string, wheel: GObject, zone: GObject) {
    const counts = { card: 0, leader: 0, spice: 0 };
    const index = { card: 0, leader: 0, spice: 0 };
    const slots: { piece: GObject; target: Target }[] = [];
    for (const { kind } of items) {
      counts[kind]++;
    }
    for (const { kind, guid } of items) {
      const target = location(wheel, kind, ++index[kind], counts[kind]);
      const piece = find(guid);
      const margin = (target.size ?? 0.4) * (kind === 'card' ? 1.86 : 1);
      if (!piece || hasHolder(piece.held_by_color)) {
        return false;
      }
      if (!plan.covers(zone, target, margin)) {
        return false;
      }
      slots.push({ piece, target });
    }
    items.forEach((item, i) => {
      const { piece, target } = slots[i];
      slide(piece, item, target, owner);
    });
    return true;
  }

  // TTS may resolve a collision before onLoad. Cancel any drift before restoring the saved pose.
  function restoreSlot(piece: GObject, item: PlanPiece) {
    sliding.delete(item);
    if (item.pos) {
      fan.suspend(piece);
      if (item.yaw !== undefined) {
        piece.setRotation(vector(0, item.yaw, 0));
      }
      piece.setPosition(item.pos);
    }
  }

  function lift(piece: GObject, item: PlanPiece) {
    sliding.delete(item);
    piece.setLock(true);
    piece.interactable = false;
    if (item.scale) {
      piece.setScale(item.scale);
    }
  }

  return {
    adjust,
    release,
    layout,
    restoreSlot,
    lift,
    finish: (item: PlanPiece) => sliding.get(item)?.(),
    reset: () => sliding.clear(),
  };
}
