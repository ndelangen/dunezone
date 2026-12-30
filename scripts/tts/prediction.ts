import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';

import { gameAssetColors } from '../../src/shared/play/assetColors';
import { VECTOR_VIEWBOX_SIZE } from '../../src/shared/vectorRules';

/**
 * Match predictionFace.ts.
 * TTS combines these marks locally so an image URL never has to contain both the faction and the turn.
 */
const emblemSize = 230;
/**
 * Some legacy paths extend past their viewBox.
 * Leave room for the full outline.
 */
const emblemPadding = 15;
const digitSize = 170;
const outline = 6;

type Stamp = { size: number; padding?: number; scale?: number };

async function stamp(file: string, paths: string, { size, padding = 0, scale = 1 }: Stamp) {
  const paper = gameAssetColors.predictionPaper;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2}" height="${size * 2}" viewBox="0 0 ${size} ${size}">
    <g transform="translate(${padding} ${padding}) scale(${scale})" stroke-linejoin="round" stroke-linecap="round">
      <g fill="${paper}" stroke="${paper}" stroke-width="${(outline * 2) / scale}">${paths}</g>
      <g fill="${gameAssetColors.predictionInk}">${paths}</g>
    </g>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function predictionEmblem(directory: string, name: string, normalized: string) {
  const svg = new DOMParser().parseFromString(normalized, 'image/svg+xml').documentElement;
  if (!svg.querySelector('path')) {
    return 0;
  }
  await stamp(join(directory, name + '.png'), svg.innerHTML, {
    size: emblemSize + 2 * emblemPadding,
    padding: emblemPadding,
    scale: emblemSize / VECTOR_VIEWBOX_SIZE,
  });
  return 1;
}

export async function predictionDigits(directory: string) {
  mkdirSync(directory, { recursive: true });
  const data = readFileSync(new URL('../../public/font/advokat-modern.woff', import.meta.url));
  for (const digit of '0123456789') {
    /* Advokat's digits sit eight pixels above the centre of its line box. */
    const style = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: digitSize,
      height: digitSize,
      paddingTop: 8,
      fontSize: digitSize,
    };
    const svg = await satori(createElement('div', { style }, digit), {
      width: digitSize,
      height: digitSize,
      fonts: [{ name: 'Advokat', data }],
    });
    const path = new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('path')?.getAttribute('d');
    if (!path) {
      throw new Error('Empty Advokat digit ' + digit);
    }
    await stamp(join(directory, 'digit-' + digit + '.png'), `<path d="${path}"/>`, { size: digitSize });
  }
  return 10;
}
