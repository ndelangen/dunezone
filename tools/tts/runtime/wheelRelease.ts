import { rad } from './revealPose';
import { vector } from './vector';
import { leader, loose } from './wheelGeometry';
import type { Dial, Piece, Spot, WheelPlay, WheelServices } from './wheelState';

export type Reveal = {
  owner: string;
  dial: Dial;
  wheel?: GObject;
  pieces: Piece[];
  spot: Spot;
  resolved: GObject[];
};

export function createWheelRelease({ fan, planPieces }: WheelServices) {
  function release(play: WheelPlay, { owner, spot, resolved }: Reveal) {
    const pieces = planPieces.publish(play, owner, resolved);
    if (pieces.length === 0) {
      return;
    }
    const leaders: GObject[] = [];
    const spice: GObject[] = [];
    const cards: GObject[] = [];
    pieces.forEach(({ kind }, i) => {
      if (kind === 'leader') {
        leaders.push(resolved[i]);
      } else if (kind === 'spice') {
        spice.push(resolved[i]);
      } else {
        cards.push(resolved[i]);
      }
    });
    const angle = rad * spot.yaw;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    function take(piece: GObject, localX: number, height: number, localZ: number, yaw = (spot.yaw + 180) % 360) {
      /* The physical flip reverses the local X and Y axes. */
      const x = -localX * spot.sx;
      const z = localZ * spot.sz;
      piece.setRotation(vector(0, yaw, 0));
      piece.setPosition(vector(spot.x + x * c + z * s, spot.y + height * spot.sy, spot.z - x * s + z * c));
    }
    const step = Math.min(0.28, 0.46 / Math.max(1, leaders.length - 1));
    leaders.forEach((piece, i) => {
      if (spot.lift !== undefined) {
        fan.take(piece, spot, { kind: 'leader', index: i + 1, count: leaders.length });
      } else {
        take(
          piece,
          leader.x - (i - (leaders.length - 1) / 3) * step,
          0.28 + (leaders.length - i) * 0.16,
          leader.z,
          180
        );
      }
    });
    spice.forEach((piece, i) => take(piece, loose.x, 0.28 + (i + 1) * 0.16, loose.z));
    cards.forEach((piece, i) => {
      if (spot.lift !== undefined && cards.length <= 4) {
        fan.take(piece, spot, { kind: 'card', index: i + 1, count: cards.length });
      } else {
        const card = spot.cards[i];
        piece.setRotation(vector(0, (card.yaw + 180) % 360, 0));
        piece.setPosition(vector(card.x, spot.y + 0.28, card.z));
      }
      fan.mark(play, owner as PlayerSeatColor, piece, spot);
    });
  }

  return release;
}
