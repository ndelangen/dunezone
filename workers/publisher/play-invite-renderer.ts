import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { renderCardPng } from './card-renderer';
import { playInviteCard } from './play-invite-card';
import type { InviteArtwork } from './play-invite-card';

/** Draws a game's invite card to a PNG. */
export function renderPlayInvite(preview: PlayInvitePreview, artwork: InviteArtwork): Promise<Uint8Array> {
  return renderCardPng(playInviteCard(preview, artwork));
}
