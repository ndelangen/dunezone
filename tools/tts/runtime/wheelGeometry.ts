import { KISS_DIAL_CAP } from '../../../src/shared/play/battleDialing';
import { rad } from './revealPose';
import type { Point } from './wheelState';

export const leader = { x: -0.88, z: -0.635 };
export const loose = { x: -1.18, z: 1.08 };

export function manualStrength(mode: string, value: number, counted: boolean) {
  if (counted) {
    return value;
  }
  return Math.max(0, mode === 'kiss' ? Math.min(value, KISS_DIAL_CAP) : value);
}

export function distanceSquared(p: Point, q: Point) {
  return (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
}

export function inRoom(p: Point, radius: number, scale: number) {
  return p.x ** 2 + p.z ** 2 <= (radius - 2.25 * scale) ** 2;
}

// Cards can land in the fan in front of the wheel as well as on the wheel itself.
export function onFan(dx: number, dz: number, scale: number, yaw: number) {
  const c = Math.cos(yaw * rad);
  const s = Math.sin(yaw * rad);
  const front = dx * s + dz * c;
  return Math.abs(dx * c - dz * s) <= 2.25 * scale && front >= 0 && front <= 3.62 * scale;
}

function heading({ x, z }: Point, yaw: number, radius: number) {
  const outside = x * x + z * z > (radius - 7) ** 2;
  return outside && x * Math.sin(yaw * rad) + z * Math.cos(yaw * rad) > 0 ? yaw + 180 : yaw;
}

// Both players read the row from the same side. Narrow wheels still need room for two cards.
export function headings(p: Point, yaw: number, radius: number, opposite?: Point, station = false) {
  if (!opposite) {
    return { yaw, cardYaw: heading(p, yaw, radius), shiftX: 0, shiftZ: 0 };
  }
  const q = opposite;
  const angle = Math.atan2(p.z - q.z, q.x - p.x) / rad;
  const shift = Math.max(0, 2.12 - Math.sqrt(distanceSquared(p, q)) / 2);
  const center = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
  const cardYaw = heading(center, angle - 180 * Math.floor((angle + 90) / 180), radius);
  return {
    yaw: station ? 0 : cardYaw,
    cardYaw,
    shiftX: -Math.cos(angle * rad) * shift,
    shiftZ: Math.sin(angle * rad) * shift,
  };
}
