import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { gameAssetColors } from '../../src/shared/play/assetColors';
import { normalizeSvg } from '../../src/shared/vectorNormalize';
import { linkedomDom } from '../generate-vectors';
import { predictionDigits, predictionEmblem } from './prediction';

async function bounds(file: string, size: number) {
  const image = sharp(file);
  expect(await image.metadata()).toMatchObject({ width: size, height: size, hasAlpha: true });
  const { data, info } = await image.trim({ threshold: 1 }).raw().toBuffer({ resolveWithObject: true });
  for (const color of [gameAssetColors.predictionInk, gameAssetColors.predictionPaper]) {
    expect(data.includes(Buffer.from(color.slice(1) + 'ff', 'hex'))).toBe(true);
  }
  const x = -info.trimOffsetLeft!;
  const y = -info.trimOffsetTop!;
  expect(Math.min(x, y, size - x - info.width, size - y - info.height)).toBeGreaterThan(0);
  return { dx: x + (info.width - size) / 2, dy: y + (info.height - size) / 2, width: info.width };
}

test('all ten Advokat digits share a centre and keep the paper outline', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-digits-'));
  try {
    expect(await predictionDigits(root)).toBe(10);
    for (const digit of '0123456789') {
      const { dx, dy } = await bounds(join(root, 'digit-' + digit + '.png'), 340);
      expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeLessThanOrEqual(1);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('prediction emblems keep their full outline, including the CHOAM substitute', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-emblems-'));
  const generate = (name: string) => {
    const source = readFileSync(new URL('../../media/vector/' + name + '.svg', import.meta.url), 'utf8');
    return predictionEmblem(root, name.replace('/', '-'), normalizeSvg(source, linkedomDom));
  };
  try {
    expect(await generate('emblem/choam')).toBe(0);
    for (const name of ['generic/choam', 'emblem/atreides', 'generic/x']) {
      expect(await generate(name)).toBe(1);
      const { width } = await bounds(join(root, name.replace('/', '-') + '.png'), 520);
      /* 230 pixels of ink, six pixels of paper on each side, printed at double size. */
      expect(width).toBeGreaterThanOrEqual(483);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
