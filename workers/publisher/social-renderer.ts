import { Resvg } from '@resvg/resvg-wasm';
import satori from 'satori/standalone';

import candara from '../../public/font/candara.woff';
import copperplate from '../../public/font/copperplategothic-bold.woff';
import type { SocialCardInput } from '../../src/shared/socialCard';
import { SOCIAL_CARD_WIDTH, SOCIAL_CARD_HEIGHT } from '../../src/shared/socialCard';
import { satoriReady } from './satori-runtime';
import { socialCard } from './social-card';

export async function renderSocialCard(input: SocialCardInput, artwork: ArrayBuffer | null) {
  await satoriReady();
  const svg = await satori(socialCard({ ...input, artwork }), {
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
