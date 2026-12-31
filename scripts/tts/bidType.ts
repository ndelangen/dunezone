import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';

/**
 * Object XML in TTS has a single built-in typeface.
 * Ship individual letters for variable names and prices, and a single stamp per fixed control.
 */
const sets = [
  {
    name: 'title',
    font: '../../src/app/widgets/tabletop/assets/desdemona-black-regular.woff',
    labels: Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),
  },
  { name: 'price', font: '../../public/font/advokat-modern.woff', labels: Array.from('0123456789') },
  {
    name: 'action',
    font: '../../public/font/copperplategothic-bold.woff',
    labels: [
      'Bid',
      'Pass',
      'Confirm',
      'Take',
      'Take + bonus',
      'Pay',
      'Set amount',
      'Start bid at',
      '+',
      '-',
      'Paid',
      'Paying',
      'Check payment',
      'Options',
      'Auto',
      'Auto -1',
      'Cards',
      'Cards ready',
      'Lay out cards',
      'Start bidding',
      'Paused',
      'History',
      'Close',
    ],
  },
] as const;

/**
 * Copperplate has a short hyphen and no minus sign.
 * Continue the straight part of its plus crossbar through the stem, keeping both serifs and the original canvas so TTS centres and scales the signs identically.
 */
async function crossbar(plus: Buffer) {
  const { data, info } = await sharp(plus).raw().toBuffer({ resolveWithObject: true });
  const stride = info.width * info.channels;
  const inset = Math.floor(info.width / 4) * info.channels;
  for (let row = 0; row < data.length; row += stride) {
    const start = row + inset;
    data.fill(data.subarray(start - info.channels, start), start, row + stride - inset);
  }
  return sharp(data, { raw: info });
}

export async function bidType(directory?: string) {
  if (directory) {
    mkdirSync(directory, { recursive: true });
  }
  const result: Record<(typeof sets)[number]['name'], Record<string, { image: string; ratio: number }>> = {
    title: {},
    price: {},
    action: {},
  };
  for (const { name, font, labels } of sets) {
    const data = readFileSync(new URL(font, import.meta.url));
    const metrics = result[name];
    for (const [index, label] of labels.entries()) {
      const width = 256 * label.length;
      const style = {
        width,
        height: 256,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        fontSize: 168,
        color: 'white',
      };
      const svg = await satori(createElement('div', { style }, label === '-' ? '+' : label), {
        width,
        height: 256,
        fonts: [{ name, data }],
      });
      const { data: png, info } = await sharp(Buffer.from(svg))
        .trim({ threshold: 1 })
        .png()
        .toBuffer({ resolveWithObject: true });
      const image = name + index;
      metrics[label] = { image, ratio: (info.width + 4) / (info.height + 4) };
      if (directory) {
        const stamp = label === '-' ? await crossbar(png) : sharp(png);
        await stamp
          .extend({ top: 2, left: 2, bottom: 2, right: 2, background: '#00000000' })
          .png()
          .toFile(join(directory, image + '.png'));
      }
    }
  }
  return result;
}
