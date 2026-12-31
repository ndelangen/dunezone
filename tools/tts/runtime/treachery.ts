import { deckMembers, visitHand } from './hands';

export type Card = { guid?: string; id?: number };

function hasGuid(guid?: string): guid is string {
  return guid !== undefined && guid !== '';
}

export const role = 'dz:supply:treachery';

export function counts(tag?: string) {
  return tag === role || tag === 'dz:treachery';
}

function faceAt(data: GObjectData, index: number) {
  return data.ContainedObjects?.[index]?.CardID ?? data.DeckIDs?.[index];
}

export function cardsIn(pile?: GObject): Card[] {
  if (!pile) {
    return [];
  }
  const data = pile.getData();
  if (pile.type === 'Card') {
    return [{ guid: pile.getGUID(), id: data.CardID }];
  }
  const cards: Card[] = [];
  const entries = deckMembers(pile);
  for (let i = 0; i < entries.length; i++) {
    const member = entries[i];
    const index = member.index ?? i;
    cards[index] = { guid: member.guid, id: faceAt(data, index) };
  }
  return cards;
}

type Visit = (guid?: string, face?: number) => void;

export function memberRole(member: ObjectData & { GMNotes?: string }) {
  return member.gm_notes ?? member.GMNotes;
}

function visitDeck(piece: GObject, withFaces: boolean, visit: Visit) {
  const data = withFaces ? piece.getData() : undefined;
  const entries = deckMembers(piece);
  for (let i = 0; i < entries.length; i++) {
    const member = entries[i];
    if (counts(memberRole(member))) {
      visit(member.guid, data && faceAt(data, member.index ?? i));
    }
  }
}

function visitPiece(piece: GObject, withFaces: boolean, visit: Visit) {
  if (piece.type === 'Card' && counts(piece.getGMNotes())) {
    visit(piece.getGUID(), withFaces ? piece.getData().CardID : undefined);
  } else if (piece.type === 'Deck') {
    visitDeck(piece, withFaces, visit);
  }
}

function visitCards(color: PlayerSeatColor, withFaces: boolean, visit: Visit) {
  /* Deck members may not have GUIDs yet. Scan each physical deck once across overlapping zones. */
  const scanned: GObject[] = [];
  visitHand(color, (piece) => {
    if (scanned.includes(piece)) {
      return;
    }
    scanned.push(piece);
    visitPiece(piece, withFaces, visit);
  });
}

/* A card can overlap several hand zones. Only native hand membership confirms delivery. */
export function held(color: PlayerSeatColor, wanted?: string) {
  let total = 0;
  const seen: Record<string, boolean> = {};
  visitCards(color, false, (guid) => {
    if (hasGuid(guid)) {
      if (seen[guid]) {
        return;
      }
      seen[guid] = true;
    }
    total++;
  });
  return { total, found: hasGuid(wanted) && seen[wanted] === true, seen };
}

function sameFace(top: Card, face?: number) {
  return top.id !== undefined && top.id === face;
}

/* A new deck can assign a GUID on extraction. Compare copies of that face before and after the deal. */
export function bonusCopies(color: PlayerSeatColor, top: Card) {
  const matching: Record<string, boolean> = {};
  const known = hasGuid(top.guid);
  visitCards(color, !known, (guid, face) => {
    if (!hasGuid(guid)) {
      return;
    }
    if (known ? top.guid === guid : sameFace(top, face)) {
      matching[guid] = true;
    }
  });
  return matching;
}
