import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';

import { tableGuide } from './guide';

type Material = 'cloth' | 'leather' | 'gilt' | 'paper' | 'shadow' | 'print';
const colours = { cloth: 0x21_3c_49, leather: 0x47_25_1d, gilt: 0xe9_b6_71, paper: 0xf0_db_b0, shadow: 0x11_0e_0d };

/* Build a book in local inches. The binding, page block and brass furniture move as one.
 * TTS mirrors OBJ X, so the cover print runs from positive X to negative X. */
function model() {
  const vertices: string[] = [];
  const uv: string[] = [];
  const faces: string[] = [];
  function panel(x: number, z: number, w: number, d: number, bottom: number, top: number, material: Material) {
    const start = vertices.length + 1;
    const corner = (n: number) => `${n + start}/${n + start}`;
    const triangle = (a: number, b: number, c: number) => faces.push(`f ${corner(a)} ${corner(b)} ${corner(c)}`);
    for (const y of [bottom, top]) {
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        vertices.push(`v ${(-x + (0.5 - u) * w).toFixed(4)} ${y} ${(z + (v - 0.5) * d).toFixed(4)}`);
        uv.push(
          material === 'print'
            ? `vt ${u} ${v}`
            : `vt ${(Object.keys(colours).indexOf(material) + 0.5) / Object.keys(colours).length} 0.5`
        );
      }
    }
    triangle(0, 2, 1);
    triangle(0, 3, 2);
    triangle(4, 5, 6);
    triangle(4, 6, 7);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      triangle(i, j, j + 4);
      triangle(i, j + 4, i + 4);
    }
  }
  return { panel, obj: () => [...vertices, ...uv, ...faces, ''].join('\n') };
}

function book() {
  const { panel, obj } = model();
  panel(0, 0, 6.62, 7.72, -0.34, -0.255, 'cloth');
  panel(-0.02, 0, 6.4, 7.5, -0.255, 0.255, 'paper');
  for (const y of [-0.2, -0.13, -0.03, 0.04, 0.16]) {
    panel(-0.02, 0, 6.41, 7.51, y, y + 0.009, 'gilt');
  }
  panel(0, 0, 6.62, 7.72, 0.255, 0.34, 'cloth');
  panel(-3.13, 0, 0.45, 7.73, -0.34, 0.352, 'leather');
  panel(-3.35, 0, 0.12, 7.68, -0.275, 0.275, 'leather');
  for (const z of [-3.35, -3.2, -2.72, 2.72, 3.2, 3.35]) {
    panel(-3.16, z, 0.525, 0.072, -0.36, 0.365, 'gilt');
  }
  // The cover photo sits in a shallow recess. The lower rail leaves room for the name.
  panel(0.16, 0.56, 6.09, 6.09, 0.34, 0.354, 'gilt');
  panel(0.16, 0.56, 5.985, 5.985, 0.354, 0.362, 'shadow');
  panel(0.16, -3.663, 6.09, 0.036, 0.34, 0.354, 'gilt');
  return obj();
}

/** The welcome banner uses the same still and wordmark as the site. */
async function banner() {
  const base = new URL('../../public/', import.meta.url);
  const title = readFileSync(new URL('web/logo.svg', base), 'utf8');
  const prompt = await satori(
    createElement(
      'div',
      {
        style: { fontSize: 45, fontFamily: 'Trebuchet', color: '#ffefd4' },
      },
      'Drop a rulebook here or flip it to begin.'
    ),
    {
      width: 970,
      height: 75,
      fonts: [{ name: 'Trebuchet', data: readFileSync(new URL('font/trebuchet.woff', base)), weight: 400 }],
    }
  );
  const tint = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="548">
    <defs><linearGradient id="t"><stop stop-color="#110e12" stop-opacity=".91"/><stop offset=".37" stop-color="#24110b" stop-opacity=".68"/><stop offset=".78" stop-color="#21130b" stop-opacity="0"/></linearGradient></defs>
    <rect width="2048" height="548" fill="url(#t)"/>
    <rect x="14" y="14" width="2020" height="520" rx="4" fill="none" stroke="#fddba0" stroke-width="3"/>
  </svg>`;
  const logo = await sharp(Buffer.from(title.replaceAll('#fff', '#ffde9a')))
    .resize(785)
    .png()
    .toBuffer();
  return sharp(readFileSync(new URL('video/band-poster.jpg', base)))
    .resize(2048, 1152)
    .extract({ left: 0, top: 339, width: 2048, height: 548 })
    .composite([
      { input: Buffer.from(tint) },
      { input: logo, left: 111, top: 130 },
      { input: Buffer.from(prompt), left: 111, top: 352 },
    ])
    .png({ palette: true })
    .toBuffer();
}

export async function generateBooks(objRoot: string) {
  const root = join(objRoot, 'books');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'book.obj'), book());
  const solid = model();
  solid.panel(0, 0, 2, 2, -0.5, 0.5, 'print');
  writeFileSync(join(root, 'print.obj'), solid.obj());
  const rgb = Buffer.alloc(64 * 64 * 3);
  const palette = Object.values(colours);
  for (let i = 0; i < 64 * 64; i++) {
    rgb.writeUIntBE(palette[Math.floor(((i % 64) * palette.length) / 64)]!, 3 * i, 3);
  }
  await sharp(rgb, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toFile(join(root, 'binding.png'));
  // Copperplate mesh UVs select the left half for the face, the right half for the outline.
  for (let i = 0; i < 64 * 64; i++) {
    rgb.writeUIntBE(i % 64 < 32 ? 0xff_e6_ab : 0x11_0e_0d, 3 * i, 3);
  }
  await sharp(rgb, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toFile(join(root, 'foil.png'));
  writeFileSync(join(root, 'banner.png'), await banner());
  writeFileSync(join(root, 'table-guide.pdf'), await tableGuide());
  return 6;
}
