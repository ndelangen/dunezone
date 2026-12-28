import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';
import { ShapeGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

// Coordinates are hundredths of an em. Keep strokes outside the original letter.
function glyph(svg: string) {
  const vertices = new Map<string, number>();
  const faces: string[] = [];
  function mesh(buffer: BufferGeometry, ink: boolean) {
    const position = buffer.getAttribute('position');
    const indices = buffer.index;
    const corner = (n: number) => {
      const i = indices ? indices.getX(n) : n;
      return { x: -position.getX(i), z: 56 - position.getY(i) };
    };
    const vertex = ({ x, z }: { x: number; z: number }) => {
      const v = `v ${x.toFixed(3)} ${ink ? 0.6 : 0} ${z.toFixed(3)}`;
      if (!vertices.has(v)) {
        vertices.set(v, vertices.size + 1);
      }
      return vertices.get(v) + (ink ? '/1/1' : '/2/1');
    };
    for (let i = 0; i < (indices?.count ?? position.count); i += 3) {
      const a = corner(i),
        b = corner(i + 1),
        c = corner(i + 2);
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      if (Math.abs(area) > 0.0001) {
        faces.push('f ' + (area < 0 ? [a, b, c] : [a, c, b]).map(vertex).join(' '));
      }
    }
    buffer.dispose();
  }
  for (const path of new SVGLoader().parse(svg).paths) {
    const node = path.userData?.node;
    if (!node || typeof node !== 'object' || !('nodeName' in node) || node.nodeName !== 'path') {
      continue;
    }
    const face = new ShapeGeometry(path.toShapes(), 12);
    mesh(face, true);
    for (const curve of path.subPaths) {
      const stroke = SVGLoader.pointsToStroke(
        curve.getPoints(12),
        SVGLoader.getStrokeStyle(10, '#fff', 'round', 'round', 2),
        8,
        0.003
      );
      if (stroke) {
        mesh(stroke, false);
      }
    }
  }
  if (!faces.length) {
    throw Error('Empty Copperplate glyph');
  }
  return [...vertices.keys(), 'vt 0.25 0.5', 'vt 0.75 0.5', 'vn 0 1 0', ...faces, ''].join('\n');
}

/** Build only the alphabet. The Lua in the save composes each name on the table. */
export async function copperplate(directory?: string) {
  const fonts = [
    {
      name: 'Copperplate',
      data: readFileSync(new URL('../../public/font/copperplategothic-bold.woff', import.meta.url)),
      weight: 400 as const,
    },
  ];
  const widths: Record<string, number> = { ' ': 33 };
  if (directory) {
    mkdirSync(directory, { recursive: true });
    // A glyph has no playable surface. Keep its tiny collision volume below the board.
    writeFileSync(
      join(directory, 'collider.obj'),
      'v 0 -255 0\nv 1 -255 0\nv 0 -255 1\nv 0 -254 0\nf 1 2 3\nf 1 4 2\nf 1 3 4\nf 2 4 3\n'
    );
    const rgb = Buffer.alloc(128 * 64 * 3);
    for (let i = 0; i < 128 * 64; i++) {
      rgb.writeUIntBE(i % 128 < 64 ? 0x21_0f_05 : 0xff_fe_d8, i * 3, 3);
    }
    await sharp(rgb, { raw: { width: 128, height: 64, channels: 3 } })
      .png()
      .toFile(join(directory, 'ink.png'));
    Object.assign(globalThis, { DOMParser });
  }
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.,'&/()") {
    const svg = await satori(createElement('div', { style: { fontFamily: 'Copperplate', fontSize: 100 } }, letter), {
      height: 125,
      fonts,
      onNodeDetected(node) {
        widths[letter] = Math.round(node.width);
      },
    });
    if (directory) {
      writeFileSync(join(directory, letter.charCodeAt(0) + '.obj'), glyph(svg));
    }
  }
  return widths;
}
