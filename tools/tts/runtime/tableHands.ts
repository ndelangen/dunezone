import { seatColors } from '../seatColors';
import { handHasItems, isSeatColor, seatOf } from './hands';
import { matches } from './tableGeometry';
import type { TableGeometry, Transform } from './tableGeometry';
import { vector } from './vector';

const handCentre = 6.65;
const handDepth = 2.4;
const handY = 1.12;
/* Catch cards resting at .513 while keeping the hand above the private floor at .510. */
const handHeight = 2 * (handY - 0.512);
export const handEdge = handCentre + handDepth / 2;

export function otherPlayers(owner?: string) {
  const hidden: PlayerColor[] = ['Grey', 'Black'];
  for (const color of seatColors) {
    if (color !== owner) {
      hidden.push(color);
    }
  }
  return hidden;
}

function handZones() {
  const all = Hands.getHands();
  const managed: Partial<Record<PlayerSeatColor, GObject>> = {};
  const custom: Partial<Record<PlayerSeatColor, boolean>> = {};
  for (const hand of all) {
    if (!hand.isDestroyed()) {
      const color = hand.getData().FogColor;
      if (isSeatColor(color)) {
        if (hand.getGMNotes() === 'dz:hand') {
          managed[color] ??= hand;
        } else {
          custom[color] = true;
        }
      }
    }
  }
  return { all, managed, custom };
}

function spawnHand(color: PlayerSeatColor, placement: Transform) {
  return spawnObjectData({
    data: { Name: 'HandTrigger', FogColor: color, Locked: true, GMNotes: 'dz:hand', Transform: placement },
  });
}

function moveHand(hand: GObject, pose: Transform) {
  if (!matches(hand.getData().Transform, pose)) {
    // The player's first hand may be a custom zone. Move the tagged trigger directly.
    hand.setPosition(vector(pose.posX, pose.posY, pose.posZ));
    hand.setRotation(vector(0, pose.rotY, 0));
    hand.setScale(vector(pose.scaleX, pose.scaleY, pose.scaleZ));
  }
}

export function createTableHands(geometry: TableGeometry, seats: (this: void) => readonly PlayerSeatColor[]) {
  const { zone, privateWidth } = geometry;

  /* Park spare colors beyond the largest table, clear of every player's cards. */
  function stagingZone(color: PlayerSeatColor) {
    return zone(seatColors.length, seatColors.indexOf(color) + 1, 10.65, 15, 1, 5.25, 7);
  }

  function handPose(count: number, seat: number, height = handHeight) {
    return zone(count, seat, handCentre, Math.max(15, privateWidth(count) - 2.9), handDepth, handY, height);
  }

  function upgradeHand(hand: GObject) {
    if (hand.isDestroyed() || hand.getGMNotes() !== 'dz:hand') {
      return;
    }
    const { FogColor, Transform: pose } = hand.getData();
    const colors = seats();
    const seat = seatOf(colors, FogColor);
    if (seat === undefined) {
      return;
    }
    const count = colors.length;
    // The usual .02 tolerance exceeds the clearance to the felt. A loaded hand can grow in place.
    if (Math.abs(pose.posY - handY) < 0.001 && matches(pose, handPose(count, seat, 1.17))) {
      hand.setScale(vector(pose.scaleX, handHeight, pose.scaleZ));
      return;
    }
    if (hand.getObjects().length > 0) {
      return;
    }
    if (
      matches(pose, zone(count, seat, handCentre, 15, handDepth, handY, 1.17)) ||
      matches(pose, zone(count, seat, 6.35, 15, 1.8, 5.25, 7)) ||
      matches(pose, zone(count, seat, 7.9, 15, 1, 5.25, 7))
    ) {
      moveHand(hand, handPose(count, seat));
    }
  }

  /* Native hiding shows card backs. A separate hider per hand survives transfers and shield moves. */
  function handPrivacy(hand: GObject, piece: GObject, inside: boolean) {
    if ((hand.type !== 'Hand' && hand.type !== 'HandTrigger') || piece.isDestroyed()) {
      return;
    }
    const prefix = 'dz:hand:';
    const key = prefix + (hand.getGUID() ?? '');
    if (inside) {
      piece.attachInvisibleHider(key, true, otherPlayers(hand.getData().FogColor));
    } else {
      piece.attachInvisibleHider(key, false);
      // The card may have arrived before TTS assigned the hand a GUID.
      if (key !== prefix) {
        piece.attachInvisibleHider(prefix, false);
      }
      if (hand.getGMNotes() === 'dz:hand') {
        Wait.frames(() => upgradeHand(hand), 2);
      }
    }
  }

  function canSwitch(
    target: readonly PlayerSeatColor[],
    custom: ReturnType<typeof handZones>['custom'],
    spare?: PlayerSeatColor
  ) {
    const current = seats();
    function blocked(color: PlayerSeatColor) {
      return custom[color] || handHasItems(color);
    }
    for (let i = 0; i < target.length; i++) {
      if (current[i] !== target[i] && (blocked(current[i]) || blocked(target[i]))) {
        return false;
      }
    }
    return !spare || !blocked(spare);
  }

  /* TTS requires a hand before a color switch. Check every affected hand before creating any. */
  function prepareHands(target: readonly PlayerSeatColor[], spare?: PlayerSeatColor) {
    const { managed, custom } = handZones();
    if (!canSwitch(target, custom, spare)) {
      return false;
    }
    for (const color of target) {
      if (!managed[color] && !custom[color]) {
        managed[color] = spawnHand(color, stagingZone(color));
      }
    }
    if (spare && !managed[spare]) {
      spawnHand(spare, stagingZone(spare));
    }
    return true;
  }

  function retireHand(hand: GObject) {
    if (hand.isDestroyed() || hand.getGMNotes() !== 'dz:hand') {
      return;
    }
    const color = hand.getData().FogColor;
    if (!isSeatColor(color) || handHasItems(color)) {
      return;
    }
    if (Player[color].seated) {
      moveHand(hand, stagingZone(color));
    } else {
      hand.destruct();
    }
  }

  /* A failed switch can leave a player in the spare chair. Use the actual colors after the switch. */
  function assignHands(target: readonly PlayerSeatColor[], preservePositions?: boolean) {
    const { all, managed, custom } = handZones();
    const kept = new Set<GObject>();
    for (let i = 0; i < target.length; i++) {
      const color = target[i];
      const hand = managed[color];
      const pose = handPose(target.length, i + 1);
      if (hand) {
        kept.add(hand);
        // Moving a loaded trigger would leave the cards behind.
        if (!preservePositions && hand.getObjects().length === 0) {
          moveHand(hand, pose);
        }
      } else if (!custom[color]) {
        spawnHand(color, pose);
      }
    }
    for (const hand of all) {
      if (!kept.has(hand)) {
        retireHand(hand);
      }
    }
  }

  function protectHands(registered: boolean) {
    for (const hand of Hands.getHands()) {
      if (hand.getGMNotes() === 'dz:hand') {
        hand.interactable = false;
      }
      // A hand returns live objects. Containers return metadata through the same method.
      for (const piece of hand.getObjects() as GObject[]) {
        handPrivacy(hand, piece, true);
      }
      if (registered) {
        upgradeHand(hand);
      }
    }
  }

  return { prepareHands, assignHands, handPrivacy, protectHands };
}

export function onlyFor(piece: GObject, owner?: string) {
  piece.setInvisibleTo(otherPlayers(owner));
}
