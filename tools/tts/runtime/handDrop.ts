import { treacheryHandLimit } from '../../../src/shared/factions/treacheryCards';
import { wrap } from './animation';
import type { BidTable } from './bidRound';
import { hasHolder, isHandOrHidden, zoneCount } from './hands';
import { find } from './motion';
import { counts, held as nativeHand } from './treachery';
import { vector } from './vector';

type Owners = Partial<Record<string, PlayerSeatColor>>;
export type HandDropPlay = Pick<BidTable, 'queue'> & {
  auction?: Pick<BidTable['auction'], 'current' | 'award'> & { limits?: Partial<Record<PlayerSeatColor, number>> };
  handDrops?: Owners;
};
type Services<Play> = {
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    covers: (this: void, zone: GObject, point: Vector, inset: number) => boolean;
    participating: (this: void, color: PlayerColor) => boolean | undefined;
    shieldPiece: (this: void, piece: GObject, key: string, owner: PlayerSeatColor) => void;
    handPrivacy: (this: void, zone: GObject, piece: GObject, inside: boolean) => void;
  };
  planPieces: {
    list: (this: void, play: Play, owner: PlayerSeatColor) => readonly { kind: string; guid: string }[];
    owner: (this: void, play: Play, piece: GObject) => PlayerSeatColor | undefined;
    pick: (this: void, play: Play, piece: GObject, owner: PlayerSeatColor) => void;
  };
  bidding: (this: void, play: Play) => boolean;
  drop: (this: void, piece: GObject, play: Play, color: PlayerColor) => void;
  refreshHands: (this: void, play: Play) => void;
};

const handTransit = 'dz:hand-drop';

function isHand(zone: GObject) {
  return zone.type === 'Hand' || zone.type === 'HandTrigger';
}

function handLimit(play: HandDropPlay, color: PlayerSeatColor) {
  return treacheryHandLimit({ handLimit: play.auction?.limits?.[color] });
}

export function createHandDrop<Play extends HandDropPlay = HandDropPlay>({
  seats,
  table,
  planPieces,
  bidding,
  drop,
  refreshHands,
}: Services<Play>) {
  const carried: Owners = {};

  function clear() {
    for (const guid in carried) {
      delete carried[guid];
    }
  }

  /* Battle cards still count until reveal. Only the native hand can confirm an auction win. */
  function held(color: PlayerSeatColor, wanted?: string, play?: Play): [number, boolean] {
    const hand = nativeHand(color, wanted);
    function privateCard(guid: string) {
      if (hand.seen[guid]) {
        return;
      }
      const piece = find(guid);
      if (piece?.type === 'Card' && counts(piece.getGMNotes())) {
        hand.seen[guid] = true;
        hand.total++;
      }
    }
    if (!play) {
      return [hand.total, hand.found];
    }
    for (const item of planPieces.list(play, color)) {
      if (item.kind === 'card') {
        privateCard(item.guid);
      }
    }
    for (const guid in carried) {
      if (carried[guid] === color) {
        if (hasHolder(getObjectFromGUID(guid)?.held_by_color) || play.handDrops?.[guid] === color) {
          privateCard(guid);
        } else {
          delete carried[guid];
        }
      }
    }
    return [hand.total, hand.found];
  }

  /* getZones can lag behind a drop. Only one private shield may cover the landing point. */
  function handDropOwner(piece: GObject) {
    const p = piece.getPosition();
    let owner: string | undefined;
    for (const zone of getObjects()) {
      if (isHandOrHidden(zone)) {
        const center = zone.getPosition();
        const size = zone.getScale();
        if (Math.abs(p.y - center.y) <= size.y / 2 && table.covers(zone, p, 0)) {
          const data = zone.getData();
          if (
            owner ||
            zone.getGMNotes() !== 'dz:private' ||
            data.Name !== 'FogOfWarTrigger' ||
            data.FogReverseHiding ||
            !data.FogColor
          ) {
            return undefined;
          }
          owner = data.FogColor;
        }
      }
    }
    return owner;
  }

  /* A native deal can finish after a reload. Watch the original card without dealing it again. */
  function watchHandDrop(play: Play, guid: string, owner: PlayerSeatColor, piece?: GObject) {
    let active = true;
    function finish() {
      if (!active || play.handDrops?.[guid] !== owner) {
        return;
      }
      active = false;
      delete play.handDrops[guid];
      if (Object.keys(play.handDrops).length === 0) {
        delete play.handDrops;
      }
      if (carried[guid] === owner) {
        delete carried[guid];
        refreshHands(play);
      }
      if (piece && !piece.isDestroyed()) {
        piece.attachInvisibleHider(handTransit, false);
      }
    }
    if (!piece) {
      finish();
      return undefined;
    }
    table.shieldPiece(piece, handTransit, owner);
    const check = (frames: number) => {
      if (!active || play.handDrops?.[guid] !== owner) {
        return;
      }
      if (piece.isDestroyed()) {
        finish();
        return;
      }
      for (const zone of piece.getZones()) {
        if (isHand(zone) && zone.getData().FogColor === owner) {
          table.handPrivacy(zone, piece, true);
          finish();
          return;
        }
      }
      if (hasHolder(piece.held_by_color) || (frames >= 120 && !piece.isSmoothMoving?.())) {
        /* Conceal a stranded card before lifting the flight hider. */
        if (!piece.is_face_down && handDropOwner(piece) !== owner) {
          piece.setRotation(vector(0, piece.getRotation().y, 180));
        }
        finish();
        return;
      }
      Wait.frames(() => check(frames + 4), 4);
    };
    Wait.frames(() => check(4), 4);
    return finish;
  }

  function sendToHand(piece: GObject, play: Play, owner: PlayerSeatColor, hand?: Transform) {
    const guid = piece.getGUID();
    /* A plan return still counts during the move. An incoming card counts on arrival. */
    if (hand && bidding(play)) {
      carried[guid] = owner;
    }
    play.handDrops ??= {};
    play.handDrops[guid] = owner;
    const finish = watchHandDrop(play, guid, owner, piece);
    if (hand) {
      /* Move the card past the knobs while its plan collider is still a trigger. */
      const p = hand.position;
      piece.setRotation(vector(0, wrap(hand.rotation.y + 180), 0));
      piece.setPosition(vector(p.x, p.y, p.z));
      planPieces.pick(play, piece, owner);
      return true;
    }
    if (piece.deal(1, owner) === false) {
      finish?.();
      return false;
    }
    return true;
  }

  function blocked(piece: GObject, play: Play, guid: string, color: PlayerColor) {
    return (
      play.queue ||
      guid === undefined ||
      guid === '' ||
      piece.getLock() ||
      piece.interactable === false ||
      piece.spawning ||
      piece.use_hands === false ||
      hasHolder(piece.held_by_color) ||
      !table.participating(color) ||
      planPieces.owner(play, piece) ||
      play.auction?.award?.lot === guid
    );
  }

  function dropRecipient(piece: GObject, guid: string) {
    const owner = handDropOwner(piece);
    if (!owner) {
      return undefined;
    }
    let recipient: PlayerSeatColor | undefined;
    for (const seat of seats()) {
      if (seat === owner) {
        recipient = seat;
      }
      if (nativeHand(seat, guid).found) {
        return undefined;
      }
    }
    if (!recipient || zoneCount(recipient) === 0 || piece.getZones().some((zone) => isHand(zone))) {
      return undefined;
    }
    return recipient;
  }

  function handDrop(piece: GObject, play: Play, color?: PlayerColor) {
    if (piece.isDestroyed() || piece.type !== 'Card' || !counts(piece.getGMNotes()) || !color) {
      return false;
    }
    const guid = piece.getGUID();
    if (play.handDrops?.[guid]) {
      return true;
    }
    if (blocked(piece, play, guid, color)) {
      return false;
    }
    const recipient = dropRecipient(piece, guid);
    if (!recipient || !sendToHand(piece, play, recipient)) {
      return false;
    }
    if (play.auction?.current === guid) {
      drop(piece, play, color);
    }
    return true;
  }

  return { held, handDrop, sendToHand, watchHandDrop, handLimit, clear, carried };
}
