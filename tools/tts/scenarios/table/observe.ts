import type { OrderPlay } from '../../runtime/order';

declare const onSave: NonNullable<TTSGlobalEvents['onSave']>;

// TSTL passes a receiver to Array.sort callbacks even with noImplicitSelf.
function byGuid(this: unknown, left: string, right: string) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}

function factionCrests(pieces: GObject[]) {
  const crests: { seat: number; position: Vector }[] = [];
  const prefix = 'dz:faction:';
  for (const piece of pieces) {
    const tag = piece.getGMNotes();
    if (tag.startsWith(prefix)) {
      const seat = Number(tag.slice(prefix.length));
      if (tag === prefix + seat) {
        crests.push({ seat, position: piece.getPosition() });
      }
    }
  }

  return crests;
}

/** Match decks to physical crests independently of the mod's saved return records. */
export function traitorPiles() {
  const pieces = getObjects();
  const crests = factionCrests(pieces);
  const piles: [number, boolean, string[]][] = [];
  for (const piece of pieces) {
    if (piece.type !== 'Deck') {
      continue;
    }
    const cards = piece.getObjects() as ObjectData[];
    if (cards[0]?.gm_notes !== 'dz:traitors') {
      continue;
    }
    const { x, z } = piece.getPosition();
    const crest = crests.find(({ position }) => (x - position.x) ** 2 + (z - position.z) ** 2 < 6 ** 2);
    // Seat zero is the supply deck. A merge assigns a new deck GUID, so compare the card GUIDs.
    piles.push([crest?.seat ?? 0, piece.is_face_down, cards.map((card) => card.guid).sort(byGuid)]);
  }
  return piles.sort((a, b) => a[0] - b[0]);
}

export function packedTraitors(guid: string) {
  const contents = getObjectFromGUID(guid)?.getData().ContainedObjects ?? [];
  return contents
    .filter((deck) => deck.Nickname === 'Traitors')
    .map((deck) => {
      const cards = deck.ContainedObjects ?? [];
      return [
        cards
          .slice(0, -1)
          .map((card) => card.GUID ?? '')
          .sort(byGuid),
        cards.at(-1)?.GMNotes,
      ];
    });
}

export function movementElapsed() {
  const play = JSON.decode<OrderPlay>(onSave());
  if (play?.turns?.elapsed) {
    const seat = play.order[play.turns.sequence[0] - 1].seat;
    return play.turns.elapsed[String(seat)];
  }
  return undefined;
}
