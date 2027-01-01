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

/**
 * PDF's four-operand curve repeats the starting point.
 * Convert the fonts' quadratic outlines to exact cubics so that fine serifs keep their shape.
 */
function outline(d: string) {
  return svgpath(d)
    .abs()
    .unshort()
    .iterate((s, _, x, y) => {
      if (s[0] !== 'Q') {
        return undefined;
      }
      const [, a, b, u, v] = s;
      return [['C', (x + 2 * a) / 3, (y + 2 * b) / 3, (u + 2 * a) / 3, (v + 2 * b) / 3, u, v]];
    })
    .round(2)
    .toString();
}

type TextBox = {
  x: number;
  top: number;
  width: number;
  height: number;
  points: number;
  color: RGB;
  display?: boolean;
};

function textPaths(svg: string, words: string) {
  const paths = [...svg.matchAll(/<path [^>]* d="([^"]+)"/g)];
  if (!paths.length) {
    throw new Error('Empty table guide text for ' + words);
  }
  return paths.map((path) => outline(path[1]!));
}

function guideText() {
  const fonts = ['trebuchet', 'copperplategothic-bold'].map((name) => ({
    name,
    data: readFileSync(new URL('../../public/font/' + name + '.woff', import.meta.url)),
  }));

  return async function text(
    page: PDFPage,
    words: string,
    { x, top, width, height, points, color, display = false }: TextBox
  ) {
    for (let fontSize = points; fontSize >= 20; fontSize--) {
      const style = { fontFamily: fonts[display ? 1 : 0]!.name, fontSize, lineHeight: 1.16 };
      const svg = await satori(createElement('div', { style }, words), { width, fonts });
      if (Number(/^<svg [^>]*height="([\d.]+)"/.exec(svg)?.[1]) > height) {
        continue;
      }
      for (const path of textPaths(svg, words)) {
        page.drawSvgPath(path, { x, y: size - top, color });
      }
      return;
    }
    throw new Error('Table guide text overflows for ' + words);
  };
}

type Chapter = (typeof guidePages)[number];
type TextWriter = ReturnType<typeof guideText>;

async function chapterPage(pdf: PDFDocument, chapter: Chapter, text: TextWriter) {
  const page = pdf.addPage([size, size]);
  page.drawRectangle({ width: size, height: size, color: paper });
  page.drawRectangle({ y: 640, width: size, height: 160, color: navy });
  page.drawRectangle({ y: 638, width: size, height: 4, color: trim });
  page.drawRectangle({ x: 14, y: 14, width: 772, height: 772, borderWidth: 1.75, borderColor: trim });
  await text(page, 'DUNE ZONE     /     TABLETOP SIMULATOR', {
    x: 51,
    top: 38,
    width: 575,
    height: 34,
    points: 23,
    color: brass,
  });
  await text(page, chapter.title, {
    x: 48,
    top: 76,
    width: 580,
    height: 62,
    points: 50,
    color: paper,
    display: true,
  });
  const icon = await sharp(readFileSync(new URL('../../media' + chapter.icon, import.meta.url)))
    .resize(384, 384, { fit: 'contain', background: '#00000000' })
    .png()
    .toBuffer();
  page.drawCircle({ x: 703, y: 719, size: 52, color: brass });
  const side = chapter.icon.endsWith('_disc.svg') ? 96 : 72;
  page.drawImage(await pdf.embedPng(icon), { x: 703 - side / 2, y: 719 - side / 2, width: side, height: side });

  return page;
}

async function drawSteps(page: PDFPage, chapter: Chapter, text: TextWriter) {
  for (const [i, step] of chapter.steps.entries()) {
    const top = 184 + 181 * i;
    page.drawCircle({ x: 70, y: size - top - 19, size: 22, color: navy });
    await text(page, String(i + 1), { x: 62, top: top + 3, width: 28, height: 34, points: 27, color: brass });
    await text(page, step.title, { x: 112, top, width: 632, height: 43, points: 32, color: copper, display: true });
    await text(page, step.body, { x: 112, top: top + 46, width: 635, height: 108, points: 29, color: ink });
    page.drawRectangle({ x: 47, y: size - top - 166, width: 706, height: 1.25, color: trim });
  }
}

/** Each chapter fills one square page in the native TTS reader. */
export async function tableGuide() {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle('Dune Zone · Table guide');
  pdf.setAuthor('Dune Zone');
  const text = guideText();
  for (const [index, chapter] of guidePages.entries()) {
    const page = await chapterPage(pdf, chapter, text);
    await drawSteps(page, chapter, text);
    const footer = { top: 742, height: 31, points: 23, color: navy };
    await text(page, 'F   Flip', { ...footer, x: 48, width: 80 });
    await text(page, 'Q / E   Turn', { ...footer, x: 148, width: 128 });
    await text(page, 'Point here and type a page number.', { ...footer, x: 293, width: 358 });
    await text(page, index + 1 + ' / ' + guidePages.length, {
      x: 672,
      top: 741,
      width: 92,
      height: 32,
      points: 24,
      color: copper,
    });
  }
  return pdf.save();
}
