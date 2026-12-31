import { invalidAsset } from './files';
import type { Files } from './files';
import { cardSheet, printUrl, transform } from './prints';

type Sheet = NonNullable<GObjectData['CustomDeck']>[string];
type PrintedCard = {
  front: string;
  back?: string;
  asset?: { data?: { battlePriority?: number } };
  treachery?: boolean;
};
type Draw = (this: void, count: number) => number;

const printTag = 'dz:print:';
function battlePriority(object: { memo?: string }) {
  const memo = object.memo ?? '';
  if (memo === 'dz:battle:1' || memo.startsWith(printTag + '1\n')) {
    return 1;
  }
  if (memo === 'dz:battle:2' || memo.startsWith(printTag + '2\n')) {
    return 2;
  }
  return 3;
}

function cardFaces(card: GObjectData & { Memo?: string }, sheet?: Sheet): LuaMultiReturn<[string?, string?]> {
  const memo = card.Memo ?? '';
  if (memo.startsWith(printTag)) {
    const parts = memo.slice(printTag.length).split('\n');
    if (parts.length === 3 && ['1', '2', '3'].includes(parts[0]) && parts[1] !== '' && parts[2] !== '') {
      return $multi(parts[1], parts[2]);
    }
  }
  if (sheet) {
    return $multi(sheet.FaceURL, sheet.BackURL);
  }
  return $multi();
}

function shuffle(cards: GObjectData[], draw: Draw) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = draw(i + 1) - 1;
    const swap = cards[i];
    cards[i] = cards[j];
    cards[j] = swap;
  }
}

/* Hidden faces keep their identity in the memo. The card's name and tooltip stay blank. */
function cardMemo(card: PrintedCard, sheet: Sheet, front: string, back: string) {
  const priority = card.asset?.data?.battlePriority;
  const rank = priority === 1 || priority === 2 ? priority : 3;
  if (sheet.FaceURL !== front || sheet.BackURL !== back) {
    return printTag + rank + '\n' + front + '\n' + back;
  }
  return rank === 3 ? undefined : 'dz:battle:' + rank;
}

/* The sheet counter belongs to one table. TTS merges custom sheets by numeric ID. */
export function createCardPrinter(files: Files, draw: Draw) {
  let counter = 100;
  function nextDeckId() {
    return ++counter;
  }

  function reserveSheets(data: GObjectData & { ChildObjects?: GObjectData[] }) {
    for (const id in data.CustomDeck ?? {}) {
      const index = Number(id);
      if (index > counter) {
        counter = index;
      }
    }
    for (const child of data.ContainedObjects ?? []) {
      reserveSheets(child);
    }
    for (const child of data.ChildObjects ?? []) {
      reserveSheets(child);
    }
  }

  function resumeSheets(queue: GObjectData[] = [], later: GObjectData[] = [], savedId?: number) {
    const saved = Number(savedId ?? 0);
    if (saved > counter) {
      counter = saved;
    }
    for (const piece of getObjects()) {
      if (
        ['Card', 'Deck', 'Bag', 'Custom_Model_Bag'].includes(piece.type) ||
        (piece.getGMNotes() ?? '').startsWith('dz:alliance:')
      ) {
        reserveSheets(piece.getData());
      }
    }
    for (const data of queue) {
      reserveSheets(data);
    }
    for (const data of later) {
      reserveSheets(data);
    }
  }

  function deck(name: string, cards: PrintedCard[]): GObjectData {
    if (cards.length === 0) {
      invalidAsset('The deck is empty.');
    }
    const sheets: Record<string, ReturnType<typeof cardSheet>> = {};
    const indices: Record<string, number> = {};
    const contents = cards.map((card) => {
      const front = printUrl(card.front);
      const back = printUrl(card.back);
      const pair = front + '\n' + back;
      const index = indices[pair] ?? nextDeckId();
      const id = String(index);
      indices[pair] = index;
      const sheet = (sheets[id] ??= cardSheet(files.resolve(front), files.resolve(back)));
      return {
        Memo: cardMemo(card, sheet, front, back),
        Name: 'CardCustom',
        Transform: transform(0.9),
        CardID: index * 100,
        GMNotes: card.treachery ? 'dz:treachery' : undefined,
        Hands: true,
        HideWhenFaceDown: true,
        CustomDeck: { [id]: sheet },
      } satisfies GObjectData;
    });
    if (contents.length === 1) {
      return contents[0];
    }
    shuffle(contents, draw);
    return {
      Name: 'Deck',
      Nickname: name,
      Transform: transform(0.9, true),
      DeckIDs: contents.map((card) => card.CardID),
      CustomDeck: sheets,
      ContainedObjects: contents,
      HideWhenFaceDown: true,
    };
  }
  return { battlePriority, cardFaces, deck, nextDeckId, reserveSheets, resumeSheets, sheetId: () => counter };
}
