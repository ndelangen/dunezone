import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import sharp from 'sharp';

import { svgToObj } from '../../src/shared/svgToObj';
import { tableGuide } from './guide';

export async function generateBooks(objRoot: string) {
  const root = join(objRoot, 'books');
  mkdirSync(root, { recursive: true });
  /* Copperplate mesh UVs select the left half for the face, the right half for the outline. */
  const rgb = Buffer.alloc(64 * 64 * 3);
  for (let i = 0; i < 64 * 64; i++) {
    rgb.writeUIntBE(i % 64 < 32 ? 0xff_e6_ab : 0x11_0e_0d, 3 * i, 3);
  }
  await sharp(rgb, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toFile(join(root, 'foil.png'));
  /**
   * Keep the logo's own paths: the path-only normalizer would reject the small moon.
   * Shrink its 3084 × 679 units tenfold.
   * At full size the largest triangles span over 500 units, and PhysX warns when TTS loads the mesh.
   */
  Object.assign(globalThis, { DOMParser });
  const logo = readFileSync(new URL('../../public/web/logo.svg', import.meta.url), 'utf8')
    .replace('viewBox="0 0 3084 679">', 'viewBox="0 0 308.4 67.9"><g transform="scale(0.1)">')
    .replace('</svg>', '</g></svg>');
  if (!logo.includes('<g transform="scale(0.1)">') || !logo.trimEnd().endsWith('</g></svg>')) {
    throw new Error('The TTS logo expects public/web/logo.svg to keep its 3084 × 679 viewBox and end with </svg>.');
  }
  writeFileSync(join(root, 'logo.obj'), svgToObj(logo, { curveSegments: 6, includeNormals: false }));
  writeFileSync(join(root, 'table-guide.pdf'), await tableGuide());
  return 3;
}
