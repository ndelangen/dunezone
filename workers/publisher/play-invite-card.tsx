import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { DESERT_BACKDROP, GROUND_DEEP, GROUND_LIFT } from '../../src/shared/socialPreview/cardKit';
import type { InviteGame, PreviewFaction } from '../../src/shared/socialPreview/cardKit';
import { PassInviteCard } from '../../src/shared/socialPreview/PassCard';
import { RingInviteCard } from '../../src/shared/socialPreview/RingCard';

/** The pictures an invite card draws, read by the worker: the desert, the ring's board and each seated faction's token. */
export type InviteArtwork = {
  desert: ArrayBuffer | null;
  /** The ring's Arrakis map as a data URL. */
  board: string | null;
  /** Published token pictures by faction id; a faction without one is drawn as a disc in its colour. */
  tokens: ReadonlyMap<string, ArrayBuffer>;
};

/* A seat taken by a player who has not drafted a faction yet. */
const SEATED: PreviewFaction = { name: 'Seated', colors: [GROUND_LIFT, GROUND_DEEP] };

function inviteGame(preview: PlayInvitePreview, tokens: InviteArtwork['tokens']): InviteGame {
  /* A summary never holds more taken seats than the table has; the card trusts the table's size. */
  const taken = preview.seats.slice(0, preview.seatCount).map(({ faction }): PreviewFaction => {
    if (!faction) {
      return SEATED;
    }
    const image = tokens.get(faction.id);
    return { name: faction.name, colors: [faction.color, faction.color], ...(image ? { image } : {}) };
  });
  const open = Math.max(0, preview.seatCount - taken.length);
  return {
    name: preview.name,
    ruleset: preview.rulesetName ?? 'Dune',
    ...(preview.host ? { host: preview.host } : {}),
    seats: [...taken, ...Array.from({ length: open }, () => null)],
  };
}

/**
 * Norbert's picks (2026-12-07): the boarding pass while seats are open, the seat ring once the table is full, both on the header's desert.
 * Without the desert's bytes the card keeps its plain ground.
 */
export function playInviteCard(preview: PlayInvitePreview, artwork: InviteArtwork) {
  const game = inviteGame(preview, artwork.tokens);
  const backdrop = artwork.desert ? { ...DESERT_BACKDROP, src: artwork.desert } : undefined;
  const full = game.seats.every((seat) => seat !== null);
  return full ? (
    <RingInviteCard game={game} backdrop={backdrop} {...(artwork.board ? { board: artwork.board } : {})} />
  ) : (
    <PassInviteCard game={game} backdrop={backdrop} />
  );
}
