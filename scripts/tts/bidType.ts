import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';

// Object XML in TTS has a single built-in typeface. Ship individual letters
// for variable names and prices, and a single stamp per fixed control.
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
      '+1',
      '-1',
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
      'No timer',
    ],
  },
];

export async function bidType(directory?: string) {
  if (directory) {
    mkdirSync(directory, { recursive: true });
  }
  const result: Record<string, Record<string, { image: string; ratio: number }>> = {};
  for (const { name, font, labels } of sets) {
    const data = readFileSync(new URL(font, import.meta.url));
    const metrics: Record<string, { image: string; ratio: number }> = {};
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
      const svg = await satori(createElement('div', { style }, label), {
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
        await sharp(png)
          .extend({ top: 2, left: 2, bottom: 2, right: 2, background: '#00000000' })
          .png()
          .toFile(join(directory, image + '.png'));
      }
    }
    result[name] = metrics;
  }
  return result;
}
