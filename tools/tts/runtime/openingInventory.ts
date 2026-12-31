import { deckMembers, forEachHandObject, isHandOrHidden, isSeatColor } from './hands';

const traitors = 'dz:traitors';
const skills = 'dz:supply:leaderSkills';

type Totals = Partial<Record<PlayerSeatColor, number>>;

function shieldOwner(piece: GObject) {
  for (const zone of piece.getZones()) {
    if (isHandOrHidden(zone)) {
      const data = zone.getData();
      if (!data.FogReverseHiding && isSeatColor(data.FogColor)) {
        return data.FogColor;
      }
    }
  }
}

export function createInventory(
  isSkill: (data: GObjectData) => boolean,
  inTransit: (piece: GObject) => PlayerSeatColor | undefined
) {
  function count(piece: GObject, role: string) {
    // TTS can list a destroyed deck for a few frames after it enters the case.
    if (piece.isDestroyed() || (piece.type !== 'Card' && piece.type !== 'Deck')) {
      return 0;
    }
    if (role === skills) {
      const data = piece.getData();
      if (isSkill(data)) {
        return Math.max(1, piece.getQuantity());
      }
      // One skill in a mixed deck is enough to block packing the whole deck.
      for (const card of data.ContainedObjects ?? []) {
        if (isSkill(card)) {
          return 1;
        }
      }
      return 0;
    }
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

  function hands(role: string) {
    const privateIds: Record<string, boolean> = {};
    const held: Totals = {};
    forEachHandObject((piece, color) => {
      const guid = piece.getGUID();
      if (privateIds[guid]) {
        return;
      }
      privateIds[guid] = true;
      const n = count(piece, role);
      if (n > 0) {
        held[color] = (held[color] ?? 0) + n;
      }
    });
    return { privateIds, held };
  }

  function kept() {
    const { privateIds, held } = hands(traitors);
    for (const piece of getObjects()) {
      if ((piece.type === 'Card' || piece.type === 'Deck') && !privateIds[piece.getGUID()]) {
        const n = count(piece, traitors);
        // A card crossing another shield still belongs to the original hand until release.
        const owner = n > 0 ? (inTransit(piece) ?? shieldOwner(piece)) : undefined;
        if (owner !== undefined) {
          held[owner] = (held[owner] ?? 0) + n;
        }
      }
    }
    return held;
  }

  return { count, hands, kept };
}
