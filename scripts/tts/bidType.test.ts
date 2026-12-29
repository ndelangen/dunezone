import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { afterAll, beforeAll, expect, test } from 'vite-plus/test';

import { bidType } from './bidType';

let metrics: Awaited<ReturnType<typeof bidType>>;
let root: string;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'tts-bid-type-'));
  metrics = await bidType(root);
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

test('the bidder can print faction names, prices and every action label', () => {
  const { title, price, action } = metrics;
  expect(Object.keys(title!)).toEqual(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
  expect(Object.keys(price!)).toEqual(Array.from('0123456789'));
  expect(Object.keys(action!).sort()).toEqual(
    [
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
    ].sort()
  );
});

test('the plus and minus share a centred crossbar at the same scale', async () => {
  const action = metrics.action!;
  expect(action['+']).toEqual({ image: 'action8', ratio: 1 });
  expect(action['-']).toEqual({ image: 'action9', ratio: 1 });
  const readSign = (label: '+' | '-') =>
    sharp(join(root, action[label]!.image + '.png'))
      .extractChannel('alpha')
      .raw()
      .toBuffer({ resolveWithObject: true });
  const plus = await readSign('+');
  const minus = await readSign('-');
  const { width, height } = plus.info;
  expect(minus.info).toMatchObject({ width, height });
  const middle = Math.floor(height / 2) * width;
  expect(minus.data.subarray(middle, middle + width)).toEqual(plus.data.subarray(middle, middle + width));
  const column = (alpha: Buffer, x: number) => alpha.filter((_, index) => index % width === x);
  const bar = column(plus.data, Math.floor(width / 4));
  expect(column(minus.data, Math.floor(width / 2))).toEqual(bar);
  expect(column(plus.data, Math.floor(width / 2))).not.toEqual(bar);
});

test('each bid stamp has unique ink, transparent margins and the aspect ratio used by Lua', async () => {
  expect(await bidType()).toEqual(metrics);
  const stamps = Object.values(metrics).flatMap((set) => Object.values(set));
  expect(readdirSync(root).sort()).toEqual(stamps.map(({ image }) => image + '.png').sort());
  const images = new Set<string>();
  for (const { image, ratio } of stamps) {
    const png = readFileSync(join(root, image + '.png'));
    const { data: alpha, info } = await sharp(png).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
    const { width, height } = info;
    expect(width / height, image).toBe(ratio);
    expect(alpha.includes(255), image).toBe(true);
    const clipped = alpha.some((pixel, i) => {
      const x = i % width;
      const y = Math.floor(i / width);
      return pixel !== 0 && (x < 2 || x >= width - 2 || y < 2 || y >= height - 2);
    });
    expect(clipped, image).toBe(false);
    images.add(alpha.toString('base64'));
  }
  expect(images.size).toBe(stamps.length);
});
