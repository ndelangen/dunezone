import { seatColors } from '../seatColors';

export function isSeatColor(value: string | undefined): value is PlayerSeatColor {
  const colors: readonly string[] = seatColors;
  return value !== undefined && colors.includes(value);
}

function asciiLetter(code: number) {
  const upper = code >= 65 && code <= 90;
  const lower = code >= 97 && code <= 122;
  return upper || lower;
}

/* Mounts, wheels and dials store an alphabetic owner between colons. */
export function tagOwner(tag: string, prefix: string) {
  if (!tag.startsWith(prefix)) {
    return undefined;
  }
  const end = tag.indexOf(':', prefix.length);
  if (end <= prefix.length) {
    return undefined;
  }
  for (let i = prefix.length; i < end; i++) {
    if (!asciiLetter(tag.charCodeAt(i))) {
      return undefined;
    }
  }
  return tag.slice(prefix.length, end);
}

/* Saved tables number seats from one. Stop at the first gap, as ipairs does. */
export function seatOf(seats: readonly PlayerSeatColor[], color: string | undefined) {
  if (!isSeatColor(color)) {
    return undefined;
  }
  let seat = 0;
  for (const owner of seats) {
    seat++;
    if (owner === color) {
      return seat;
    }
  }
  return undefined;
}

/* The simulator can report an empty string while a player releases a piece. */
export function hasHolder(color: PlayerColor | '' | undefined): color is PlayerColor {
  return color !== undefined && color !== '';
}

export function isFog(zone: GObject) {
  switch (zone.type) {
    case 'Fog':
    case 'FogOfWar':
    case 'FogOfWarTrigger':
    case 'FogOfWarZone':
      return true;
    default:
      return zone.getGMNotes() === 'dz:private';
  }
}

export function isHandOrHidden(zone: GObject) {
  return zone.type === 'Hand' || zone.type === 'HandTrigger' || isFog(zone) || zone.getGMNotes() === 'dz:hand';
}

export function inHandOrHidden(piece: GObject) {
  return piece.getZones().some((zone) => isHandOrHidden(zone));
}

export function zoneSeat(zone: GObject) {
  const { FogColor, FogReverseHiding } = zone.getData();
  if (!FogReverseHiding && isSeatColor(FogColor)) {
    return FogColor;
  }
  return undefined;
}

/* A hidden zone without a seat still protects the card. Another zone may identify its owner. */
export function privateZone(piece: GObject): PlayerSeatColor | true | undefined {
  let hidden: true | undefined;
  for (const zone of piece.getZones()) {
    if (isHandOrHidden(zone)) {
      const color = zoneSeat(zone);
      if (color) {
        return color;
      }
      hidden = true;
    }
  }
  return hidden;
}

export function isCardOrDeck(piece: GObject) {
  return piece.type === 'Card' || piece.type === 'Deck';
}

/** A deck lists card metadata. Only zones return live objects from getObjects. */
export function deckMembers(deck: GObject): readonly ObjectData[] {
  return deck.type === 'Deck' ? (deck.getObjects() as ObjectData[]) : [];
}

export function zoneCount(color: PlayerSeatColor | undefined) {
  return color ? (Player[color]?.getHandCount?.() ?? 0) : 0;
}

export function firstHand(color: PlayerSeatColor) {
  if (zoneCount(color) > 0) {
    return Player[color].getHandTransform(1);
  }
  return undefined;
}

/* TTS numbers zones starting at one. Empty seats can still own private cards. */
export function visitHand(color: PlayerSeatColor, visit: (piece: GObject, color: PlayerSeatColor) => boolean | void) {
  const count = zoneCount(color);
  const player = Player[color];
  if (!player?.getHandObjects) {
    return false;
  }
  for (let index = 1; index <= count; index++) {
    for (const piece of player.getHandObjects(index)) {
      if (visit(piece, color)) {
        return true;
      }
    }
  }
  return false;
}

export function handHasItems(color: PlayerSeatColor | undefined) {
  return color !== undefined && visitHand(color, () => true);
}

export function handOwner(piece: GObject) {
  return seatColors.find((color) => visitHand(color, (item) => item === piece));
}

export function forEachHandObject(visit: (piece: GObject, color: PlayerSeatColor) => void) {
  for (const color of seatColors) {
    visitHand(color, visit);
  }
}
