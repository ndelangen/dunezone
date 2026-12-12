import { Resvg } from '@resvg/resvg-wasm';
import type { ReactNode } from 'react';
import satori from 'satori/standalone';

import candara from '../../public/font/candara.woff';
import copperplate from '../../public/font/copperplategothic-bold.woff';
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH } from '../../src/shared/socialCard';
import { satoriReady } from './satori-runtime';

/** Draws one link-preview card from src/shared/socialPreview to a PNG, with the same faces as the catalogue card. */
export async function renderCardPng(card: ReactNode): Promise<Uint8Array> {
  await satoriReady();
  const svg = await satori(card, {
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
