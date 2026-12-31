import { deckMembers, visitHand } from './hands';

type Card = { guid?: string; id?: number };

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

function visitDeck(piece: GObject, withFaces: boolean, visit: Visit) {
  const data = withFaces ? piece.getData() : undefined;
  const entries = deckMembers(piece);
  for (let i = 0; i < entries.length; i++) {
    const member: ObjectData & { GMNotes?: string } = entries[i];
    if (counts(member.gm_notes ?? member.GMNotes)) {
      visit(member.guid, data && faceAt(data, member.index ?? i));
    }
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
    if (piece.type === 'Card' && counts(piece.getGMNotes())) {
      visit(piece.getGUID(), withFaces ? piece.getData().CardID : undefined);
    } else if (piece.type === 'Deck') {
      visitDeck(piece, withFaces, visit);
    }
  });
}

/* A card can overlap several hand zones. Only native hand membership confirms delivery. */
export function held(color: PlayerSeatColor, wanted?: string) {
  let total = 0;
  let found = false;
  const seen: Record<string, boolean> = {};
  visitCards(color, false, (guid) => {
    if (guid !== undefined && guid !== '') {
      if (seen[guid]) {
        return;
      }
      seen[guid] = true;
      if (guid === wanted) {
        found = true;
      }
    }
    total++;
  });
  return { total, found, seen };
}

/* A new deck can assign a GUID on extraction. Compare copies of that face before and after the deal. */
export function bonusCopies(color: PlayerSeatColor, top: Card) {
  const matching: Record<string, boolean> = {};
  const known = top.guid !== undefined && top.guid !== '';
  visitCards(color, !known, (guid, face) => {
    if (guid === undefined || guid === '') {
      return;
    }
    if (known ? top.guid === guid : top.id !== undefined && top.id === face) {
      matching[guid] = true;
    }
  });
  return matching;
}
