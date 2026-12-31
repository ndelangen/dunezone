import { deckMembers } from './hands';
import { below } from './motion';

/* Search shows the bottom face. Only the marked card can hide it without changing the order. */
export const cover = 'dz:double-back';
export type NextDeckId = (this: void) => number;

export function size(data: GObjectData) {
  const cards = data.ContainedObjects;
  if (!cards) {
    return 1;
  }
  return cards.length - (cards[cards.length - 1]?.GMNotes === cover ? 1 : 0);
}

/* TTS can store the sheet on the card or on its parent, with a number or a string for the key. */
export function backOf(data: GObjectData) {
  const cards = data.ContainedObjects;
  const last = cards?.[cards.length - 1] ?? data;
  if (last.CardID === undefined) {
    return;
  }
  const key = Math.floor(last.CardID / 100);
  for (const sheets of [last.CustomDeck ?? {}, data.CustomDeck ?? {}]) {
    const sheet = sheets[key] ?? sheets[String(key)];
    if (sheet?.BackURL && sheet.BackURL !== '') {
      return { back: sheet.BackURL, face: sheet.FaceURL };
    }
  }
}

export function doubleBack(back: string, nextDeckId: NextDeckId) {
  const index = nextDeckId();
  return {
    Name: 'CardCustom',
    GMNotes: cover,
    HideWhenFaceDown: true,
    CardID: index * 100,
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 180, rotZ: 180, scaleX: 0.9, scaleY: 0.9, scaleZ: 0.9 },
    CustomDeck: {
      [String(index)]: {
        FaceURL: back,
        BackURL: back,
        NumWidth: 1,
        NumHeight: 1,
        BackIsHidden: true,
        UniqueBack: false,
        Type: 0,
      },
    },
  } satisfies GObjectData;
}

function wrap(data: GObjectData, nextDeckId: NextDeckId) {
  const single = data.Name === 'CardCustom' || data.Name === 'Card';
  if (!single && data.Name !== 'Deck' && data.Name !== 'DeckCustom') {
    return;
  }
  const contents = data.ContainedObjects;
  if (contents?.[contents.length - 1]?.GMNotes === cover) {
    return;
  }
  const sheet = backOf(data);
  if (!sheet) {
    return;
  }

  /* Keep the original card and its sheet table intact when it travels as a deck of two. */
  const guard = doubleBack(sheet.back, nextDeckId);
  if (single) {
    data = {
      Name: 'Deck',
      Nickname: data.Nickname,
      GMNotes: data.GMNotes,
      Transform: data.Transform,
      HideWhenFaceDown: true,
      DeckIDs: data.CardID === undefined ? [] : [data.CardID],
      CustomDeck: { ...data.CustomDeck },
      ContainedObjects: [data],
    };
  }
  data.Transform.rotZ = 180;
  Object.assign((data.CustomDeck ??= {}), guard.CustomDeck);
  (data.DeckIDs ??= []).push(guard.CardID);
  (data.ContainedObjects ??= []).push(guard);
  return data;
}

export function prepare(bag: GObjectData, nextDeckId: NextDeckId) {
  const items = bag.ContainedObjects ?? [];
  let changed = false;
  for (let i = 0; i < items.length; i++) {
    const deck = wrap(items[i], nextDeckId);
    if (deck) {
      items[i] = deck;
      changed = true;
    }
  }
  return changed;
}

export function protectedDeck(piece: GObject) {
  if (piece.type !== 'Deck' || !piece.is_face_down) {
    return false;
  }
  const list = deckMembers(piece);
  if (list.length < 2 || list[list.length - 1].gm_notes !== cover) {
    return false;
  }
  const sheet = backOf(piece.getData());
  return sheet !== undefined && sheet.face === sheet.back;
}

/* Removing a cover can replace a two-card deck with the last native card. */
export function uncover(piece: GObject) {
  if (!piece.isDestroyed() && piece.type === 'Deck') {
    for (const card of deckMembers(piece)) {
      if (card.gm_notes === cover) {
        const removed = piece.takeObject({ index: card.index, position: below, smooth: false });
        const remainder = piece.remainder;
        removed?.destruct();
        return remainder ?? piece;
      }
    }
  }
  return piece;
}
