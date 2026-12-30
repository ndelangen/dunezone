import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';
import { ShapeGeometry } from 'three';
import type { BufferGeometry, ShapePath } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

type Glyph = { compact: boolean; vertices: Map<string, number>; faces: string[] };
type Ink = { height: number; texture: string };
const fill = { height: 0.6, texture: '/1/1' };
const outline = { height: 0, texture: '/2/1' };

function letterPath(path: ShapePath) {
  const node = path.userData?.node;
  if (!node || typeof node !== 'object') {
    return false;
  }
  return 'nodeName' in node && node.nodeName === 'path';
}

type Point = { x: number; z: number };
const same = (a: Point, b: Point) => a.x === b.x && a.z === b.z;
const arcSteps = 8;
const strokeWidth = 10;

/**
 * SVGLoader spends eight triangles on every round join, even between almost parallel edges.
 * Keep sharp corners and near-coincident endpoints intact.
 * On the five-unit stroke radius, a 0.6-unit chord misses the arc by less than 0.01 units (0.0001 em).
 */
function joinEnd(corner: (i: number) => Point, start: number, count: number) {
  const end = start + 3 * (arcSteps - 1);
  if (end + 2 >= count) {
    return start;
  }
  const a = corner(start),
    b = corner(end + 1);
  const length = Math.hypot(a.x - b.x, a.z - b.z);
  if (length < 0.03 || length > 0.6) {
    return start;
  }
  const centre = corner(start + 2);
  for (let i = start + 3; i <= end; i += 3) {
    if (!same(centre, corner(i + 2)) || !same(corner(i - 2), corner(i))) {
      return start;
    }
  }
  return end;
}

/**
 * Coordinates are hundredths of an em.
 * Keep strokes outside the original letter.
 */
function appendMesh({ vertices, faces, compact }: Glyph, buffer: BufferGeometry, ink: Ink) {
  const position = buffer.getAttribute('position');
  const indices = buffer.index;
  const corner = (n: number) => {
    const i = indices ? indices.getX(n) : n;
    return { x: -position.getX(i), z: 56 - position.getY(i) };
  };
  const vertex = ({ x, z }: { x: number; z: number }) => {
    const v = `v ${x.toFixed(3)} ${ink.height} ${z.toFixed(3)}`;
    if (!vertices.has(v)) {
      vertices.set(v, vertices.size + 1);
    }
    return vertices.get(v) + ink.texture;
  };
  const count = indices?.count ?? position.count;
  for (let i = 0; i < count; i += 3) {
    const a = corner(i);
    if (compact && ink === outline) {
      i = joinEnd(corner, i, count);
    }
    const b = corner(i + 1);
    const c = corner(i + 2);
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(area) > 0.0001) {
      faces.push('f ' + (area < 0 ? [a, b, c] : [a, c, b]).map(vertex).join(' '));
    }
  }
  buffer.dispose();
}

function appendPath(mesh: Glyph, path: ShapePath) {
  appendMesh(mesh, new ShapeGeometry(path.toShapes(), 12), fill);
  const style = SVGLoader.getStrokeStyle(strokeWidth, '#fff', 'round', 'round', 2);
  for (const curve of path.subPaths) {
    const stroke = SVGLoader.pointsToStroke(curve.getPoints(12), style, arcSteps, 0.003);
    if (stroke) {
      appendMesh(mesh, stroke, outline);
    }
  }
}

function glyph(svg: string, letter: string) {
  /* Keep the fine gaps around the comma and parentheses intact. */
  const mesh: Glyph = { compact: /[A-Z0-9]/.test(letter), vertices: new Map(), faces: [] };
  for (const path of new SVGLoader().parse(svg).paths.filter(letterPath)) {
    appendPath(mesh, path);
  }
  if (!mesh.faces.length) {
    throw new Error('Empty Copperplate glyph');
  }
  return [...mesh.vertices.keys(), 'vt 0.25 0.5', 'vt 0.75 0.5', 'vn 0 1 0', ...mesh.faces, ''].join('\n');
}

async function writeMaterials(directory: string) {
  mkdirSync(directory, { recursive: true });
  /**
   * A glyph has no playable surface.
   * Keep its tiny collision volume below the board.
   */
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
    await writeMaterials(directory);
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
      writeFileSync(join(directory, letter.codePointAt(0) + '.obj'), glyph(svg, letter));
    }
  }
  return widths;
}
