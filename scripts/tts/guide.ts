import { readFileSync } from 'node:fs';

import { PDFDocument, rgb } from 'pdf-lib';
import type { PDFPage, RGB } from 'pdf-lib';
import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';
import svgpath from 'svgpath';

import { guidePages } from './guide-pages';

const paper = rgb(1, 0.944, 0.818);
const navy = rgb(0.062, 0.153, 0.172);
const ink = rgb(0.141, 0.091, 0.065);
const copper = rgb(0.51, 0.225, 0.077);
const brass = rgb(0.977, 0.788, 0.473);
const trim = rgb(0.749, 0.526, 0.246);
const size = 800;

// PDF's four-operand curve repeats the starting point. Convert the fonts'
// quadratic outlines to exact cubics so that fine serifs keep their shape.
function outline(d: string) {
  return svgpath(d)
    .abs()
    .unshort()
    .iterate((s, _, x, y) => {
      if (s[0] !== 'Q') {
        return;
      }
      const [, a, b, u, v] = s;
      return [['C', (x + 2 * a) / 3, (y + 2 * b) / 3, (u + 2 * a) / 3, (v + 2 * b) / 3, u, v]];
    })
    .round(2)
    .toString();
}

/** One native TTS PDF. Each chapter fits the same square binding as a rulebook. */
export async function tableGuide() {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle('Dune Zone · Table guide');
  pdf.setAuthor('Dune Zone');
  const fonts = ['trebuchet', 'copperplategothic-bold'].map((name) => ({
    name,
    data: readFileSync(new URL('../../public/font/' + name + '.woff', import.meta.url)),
  }));

  async function text(
    page: PDFPage,
    words: string,
    x: number,
    top: number,
    width: number,
    height: number,
    points: number,
    color: RGB,
    display = false
  ) {
    for (let fontSize = points; fontSize >= 20; fontSize--) {
      const style = { fontFamily: fonts[display ? 1 : 0]!.name, fontSize, lineHeight: 1.16 };
      const svg = await satori(createElement('div', { style }, words), { width, fonts });
      if (Number(svg.match(/^<svg [^>]*height="([\d.]+)"/)?.[1]) > height) {
        continue;
      }
      const paths = [...svg.matchAll(/<path [^>]* d="([^"]+)"/g)];
      if (!paths.length) {
        throw new Error('Empty table guide text for ' + words);
      }
      for (const path of paths) {
        page.drawSvgPath(outline(path[1]!), { x, y: size - top, color });
      }
      return;
    }
    throw new Error('Table guide text overflows for ' + words);
  }

  for (const [index, chapter] of guidePages.entries()) {
    const page = pdf.addPage([size, size]);
    page.drawRectangle({ width: size, height: size, color: paper });
    page.drawRectangle({ y: 640, width: size, height: 160, color: navy });
    page.drawRectangle({ y: 638, width: size, height: 4, color: trim });
    page.drawRectangle({ x: 14, y: 14, width: 772, height: 772, borderWidth: 1.75, borderColor: trim });
    await text(page, 'DUNE ZONE     /     TABLETOP SIMULATOR', 51, 38, 575, 34, 23, brass);
    await text(page, chapter.title, 48, 76, 580, 62, 50, paper, true);
    const icon = await sharp(readFileSync(new URL('../../media' + chapter.icon, import.meta.url)))
      .resize(384, 384, { fit: 'contain', background: '#00000000' })
      .png()
      .toBuffer();
    page.drawCircle({ x: 703, y: 719, size: 52, color: brass });
    const side = chapter.icon.endsWith('_disc.svg') ? 96 : 72;
    page.drawImage(await pdf.embedPng(icon), { x: 703 - side / 2, y: 719 - side / 2, width: side, height: side });

    for (const [i, step] of chapter.steps.entries()) {
      const top = 184 + 181 * i;
      page.drawCircle({ x: 70, y: size - top - 19, size: 22, color: navy });
      await text(page, String(i + 1), 62, top + 3, 28, 34, 27, brass);
      await text(page, step.title, 112, top, 632, 43, 32, copper, true);
      await text(page, step.body, 112, top + 46, 635, 108, 29, ink);
      page.drawRectangle({ x: 47, y: size - top - 166, width: 706, height: 1.25, color: trim });
    }
    await text(page, 'F   Flip', 48, 742, 80, 31, 23, navy);
    await text(page, 'Q / E   Turn', 148, 742, 128, 31, 23, navy);
    await text(page, 'Type a page number on this book.', 293, 742, 358, 31, 23, navy);
    await text(page, index + 1 + ' / ' + guidePages.length, 672, 741, 92, 32, 24, copper);
  }
  return pdf.save();
}
