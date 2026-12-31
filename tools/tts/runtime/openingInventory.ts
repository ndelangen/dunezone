import { deckMembers, forEachHandObject, isCardOrDeck, privateZone } from './hands';

const traitors = 'dz:traitors';
const skills = 'dz:supply:leaderSkills';

type Totals = Partial<Record<PlayerSeatColor, number>>;

function countByRole(piece: GObject, role: string) {
  if (piece.type === 'Card') {
    return piece.getGMNotes() === role ? 1 : 0;
  }
  let total = 0;
  for (const card of deckMembers(piece)) {
    if (card.gm_notes === role) {
      total++;
    }
  }
  return total;
}

function add(held: Totals, owner: PlayerSeatColor | true | undefined, quantity: number) {
  if (typeof owner === 'string' && quantity > 0) {
    held[owner] = (held[owner] ?? 0) + quantity;
  }
}

export function createInventory(
  isSkill: (data: GObjectData) => boolean,
  inTransit: (piece: GObject) => PlayerSeatColor | undefined
) {
  function countSkills(piece: GObject) {
    const data = piece.getData();
    if (isSkill(data)) {
      return Math.max(1, piece.getQuantity());
    }
    /* One skill in a mixed deck is enough to block packing the whole deck. */
    return data.ContainedObjects?.some((card) => isSkill(card)) ? 1 : 0;
  }

  function count(piece: GObject, role: string) {
    /* TTS can list a destroyed deck for a few frames after it enters the case. */
    if (piece.isDestroyed() || !isCardOrDeck(piece)) {
      return 0;
    }
    return role === skills ? countSkills(piece) : countByRole(piece, role);
  }

  function hands(role: string) {
    const privateIds: Record<string, boolean> = {};
    const held: Totals = {};
    forEachHandObject((piece, color) => {
      const guid = piece.getGUID();
      if (privateIds[guid]) {
        return;
      }
      privateIds[guid] = true;
      add(held, color, count(piece, role));
    });
    return { privateIds, held };
  }

  function kept() {
    const { privateIds, held } = hands(traitors);
    for (const piece of getObjects()) {
      const outside = isCardOrDeck(piece) && !privateIds[piece.getGUID()];
      const n = outside ? count(piece, traitors) : 0;
      if (n > 0) {
        /* A card crossing another shield still belongs to the original hand until release. */
        add(held, inTransit(piece) ?? privateZone(piece), n);
      }
    }
    return held;
  }

  return { count, hands, kept };
}
