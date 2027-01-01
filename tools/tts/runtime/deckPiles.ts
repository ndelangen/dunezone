import { deckMembers, hasHolder, inHandOrHidden, isCardOrDeck } from './hands';
import { wells, wellKeys } from './supplyLayout';
import type { WellKey } from './supplyLayout';
import { cardsIn, counts, memberRole } from './treachery';
import type { Card } from './treachery';
import { vector } from './vector';

export type Pile = { guid: string; cards: Card[] };
const lots = ['current', 'waiting', 'treachery'] as const;
type Lot = (typeof lots)[number];
export type Order = { step?: number } & Partial<Record<Lot, Pile>>;
type Slots = Partial<Record<WellKey, GObject>> & { conflicts: Partial<Record<WellKey, boolean>> };

export function position(key: WellKey) {
  const w = wells[key];
  return vector(w.x, 0.96, w.z);
}

export function inspected(piece?: GObject) {
  return hasHolder(piece?.held_by_color);
}

/* A merge or the last draw can give the same physical pile a new GUID. */
export function createPiles(placed: () => boolean) {
  function wellAt(p: { x: number; z: number }) {
    if (placed()) {
      return wellKeys.find((key) => Math.abs(p.x - wells[key].x) <= 1 && Math.abs(p.z - wells[key].z) <= 1.44);
    }
    return undefined;
  }

  function piles(except?: string) {
    const slots: Slots = { conflicts: {} };
    for (const piece of getObjects()) {
      if (isCardOrDeck(piece) && (except === undefined || piece.getGUID() !== except)) {
        const key = wellAt(piece.getPosition());
        if (key) {
          if (slots[key]) {
            slots.conflicts[key] = true;
          }
          slots[key] = piece;
        }
      }
    }
    return slots;
  }
  return { wellAt, piles };
}

/* A stack retains its name when someone adds a traitor. Check every member. */
export function canDraw(pile?: GObject, discard = false): pile is GObject {
  if (!pile || pile.isDestroyed() || (!discard && !pile.is_face_down) || pile.getLock() || inspected(pile)) {
    return false;
  }
  if (pile.type === 'Card') {
    return counts(pile.getGMNotes());
  }
  const members = deckMembers(pile);
  return (
    !!members &&
    members.length >= 2 &&
    members.length === pile.getQuantity() &&
    members.every((member) => counts(memberRole(member)))
  );
}

export function publicDraw(piece?: GObject): piece is GObject {
  return canDraw(piece) && !inHandOrHidden(piece);
}

export function recordPile(piece: GObject): Pile;
export function recordPile(piece?: GObject): Pile | undefined;
export function recordPile(piece?: GObject) {
  return piece && { guid: piece.getGUID(), cards: cardsIn(piece) };
}

/* Saved piles follow native takeObject order. The end index is exclusive. */
export function inOrder(piece: GObject | undefined, order: Card[], start = 0, end = order.length) {
  const cards = cardsIn(piece);
  if (cards.length !== end - start) {
    return false;
  }
  return cards.every((actual, i) => {
    const expected = order[start + i];
    return expected.guid !== undefined && expected.guid !== ''
      ? actual.guid === expected.guid
      : expected.id !== undefined && actual.id === expected.id;
  });
}

/* Keep face and GUID counts separate, even when a GUID looks like a card number. */
function savedKey(entry: Card) {
  if (entry.guid !== undefined && entry.guid !== '') {
    return entry.guid;
  }
  if (entry.id !== undefined) {
    return ':' + entry.id;
  }
  return undefined;
}

function savedCounts(before: Card[]) {
  const seen: Partial<Record<string, number>> = {};
  for (const entry of before) {
    const id = savedKey(entry);
    if (id === undefined) {
      return undefined;
    }
    seen[id] = (seen[id] ?? 0) + 1;
  }
  return seen;
}

/* A shuffle can assign new GUIDs to previously anonymous copies of a face. */
export function sameCards(cards: Card[], before: Card[]) {
  if (cards.length !== before.length) {
    return false;
  }
  const seen = savedCounts(before);
  if (!seen) {
    return false;
  }
  for (const entry of cards) {
    const id = entry.guid !== undefined && seen[entry.guid] !== undefined ? entry.guid : ':' + entry.id;
    const copies = seen[id];
    if (copies === undefined || copies <= 0) {
      return false;
    }
    seen[id] = copies - 1;
  }
  return true;
}

export function matches(piece?: GObject, saved?: Pile) {
  return saved ? publicDraw(piece) && piece.getGUID() === saved.guid && inOrder(piece, saved.cards) : !piece;
}

export function checkPiles(order: Order | undefined, slots: Slots, removed?: Lot) {
  return (
    !!order &&
    lots.every((key) => !slots.conflicts[key] && (removed === key ? !slots[key] : matches(slots[key], order[key])))
  );
}

/* putObject picks the end by height. A loose card can only receive another loose card. */
export function merge(top: GObject, bottom: GObject) {
  return bottom.type === 'Card' && top.type === 'Deck' ? top.putObject(bottom) : bottom.putObject(top);
}
