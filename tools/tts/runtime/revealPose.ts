import { battleCardOffset } from '../../../src/shared/play/battleFan';

type Point = { x: number; y: number; z: number };
type Slot = Point & { angle: number };

export type Pose = { pos: VectorTuple; rot: VectorTuple };
export type Kind = 'leader' | 'card';
export const rad = Math.PI / 180;

function portraitSize(count: number) {
  if (count === 1) {
    return 0.72;
  }
  return count === 2 ? 0.6 : 0.49;
}

/* Private and public slots use the wheel's local coordinates. Lua numbers the pieces from one. */
export function slot(spot: { sx: number }, kind: Kind, i: number, count: number) {
  const scale = Math.min(1, spot.sx / 0.907);
  const gaps = Math.max(1, count - 1);
  if (kind === 'leader') {
    /* Keep the right edge of each portrait visible so players can read its strength. */
    const step = Math.min(0.58, 1 / gaps);
    return {
      x: (0.79968 + step * (i - (count + 1) / 2)) * scale,
      y: 0.21 + (count - i) * 0.112,
      z: -0.576 * scale,
      angle: 0,
      size: portraitSize(count) * scale,
    };
  }
  /* Compress long plans to fit the turning radius. One wheel pixel spans 0.024 inches. */
  const offset = battleCardOffset(i - 1, count, Math.min(1, 2.18 / gaps));
  const angle = rad * offset.degrees;
  return {
    x: (0.024 * offset.x + 0.96 * Math.sin(angle)) * scale,
    y: -0.16 - (count - i) * 0.034,
    z: (1.608 + 0.96 * Math.cos(angle)) * scale,
    angle,
    /* A native CardCustom at scale 0.9 is 2.75623 inches tall. */
    size: (scale * 0.9 * 1.92) / 2.75623,
  };
}

/* Unity applies Euler rotations in ZXY order. Pitch the angled cards as the dial rolls. */
export function poseAt(spot: Point, item: Slot, angle: number, lift: number): Pose {
  const roll = rad * (angle - 180);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const a = item.angle;
  return {
    pos: [spot.x + c * item.x - s * item.y, spot.y + lift + s * item.x + c * item.y, spot.z + item.z],
    rot: [
      Math.asin(s * Math.sin(a)) / rad,
      180 + Math.atan(c * Math.tan(a)) / rad,
      Math.atan2(-s * Math.cos(a), c) / rad,
    ],
  };
}
