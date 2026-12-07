import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import satori, { init } from 'satori/standalone';
import yoga from 'satori/yoga.wasm';

import candara from '../../public/font/candara.woff';
import copperplate from '../../public/font/copperplategothic-bold.woff';
import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH } from '../../src/shared/socialCard';
import { playInviteCard } from './play-invite-card';
import type { InviteArtwork } from './play-invite-card';

let ready: Promise<void[]> | undefined;

/** Draws a game's invite card to a PNG with the same faces as the catalogue card. */
export async function renderPlayInvite(preview: PlayInvitePreview, artwork: InviteArtwork): Promise<Uint8Array> {
  ready ??= Promise.all([init(yoga), initWasm(resvgWasm)]);
  await ready;
  const svg = await satori(playInviteCard(preview, artwork), {
    width: SOCIAL_CARD_WIDTH,
    height: SOCIAL_CARD_HEIGHT,
    fonts: [
      { name: 'Candara', data: candara, weight: 400 },
      { name: 'Copperplate', data: copperplate, weight: 400 },
    ],
  });
  const renderer = new Resvg(svg, { font: { loadSystemFonts: false } });
  try {
    const rendered = renderer.render();
    try {
      return rendered.asPng();
    } finally {
      rendered.free();
    }
  } finally {
    renderer.free();
  }
}
