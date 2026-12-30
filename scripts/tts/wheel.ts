import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import sharp from 'sharp';
import { ExtrudeGeometry, Shape } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

import { turn } from './cases';
import { dialMounts } from './dialMount';
import { emptyLeader } from './emptyLeader';

/**
 * Coordinates follow the Play wheel's 170px face.
 * Recess the wells for strength and leader below the plate so the cut-outs catch light at a tilt.
 */
const unit = 4.5 / 170;
/* Center of the leader arc in BattleWheelFace.svg, with the thumb recess on its left. */
const leaderX = 90.96 + Math.sqrt(30.24 ** 2 - 12.96 ** 2);
const load = (name: string) => readFileSync(new URL('../../' + name, import.meta.url));
const mask = load('src/game/assets/generic/BattleWheelFace.svg').toString();

type Part = 'face' | 'crest' | 'collider' | 'paper' | 'token';
type Layer = { shape: Shape; from: number; to: number; bevel: number };
type Mesh = { vertices: string[]; uv: string[]; faces: string[] };
type Print = { x: number; y: number; span: number };
const curveSegments = { collider: 9, face: 26, crest: 26, token: 48, paper: 48 };
const centre = { x: 85, y: 85 };
const crest = { x: leaderX, y: 109, span: 60.48 };

function disk(radius: number, { x, y } = centre) {
  const shape = new Shape();
  shape.absarc(x, y, radius, 0, Math.PI * 2, false);
  return shape;
}

function layers(kind: Part): Layer[] {
  if (kind === 'collider') {
    return [{ shape: disk(84.5), from: -0.16, to: 0.16, bevel: 0 }];
  }
  if (kind === 'crest') {
    return [{ shape: disk(30.24, crest), from: 0.098, to: 0.116, bevel: 0 }];
  }
  const shapes = new SVGLoader().parse(mask).paths.flatMap((path) => path.toShapes());
  if (kind === 'token') {
    const token = disk(84.3);
    /* Let the Cheap Hero occupy the whole well, including its thumb notch. */
    token.holes.push(...shapes.flatMap((shape) => shape.holes));
    return [{ shape: token, from: 0.082, to: 0.087, bevel: 0 }];
  }
  const paper = shapes.map((shape) => ({ shape, from: 0.104, to: 0.145, bevel: 0.36 }));
  if (kind === 'paper') {
    return paper;
  }
  /* Older saves pair face.obj with crest.obj and have no tinted underlay. */
  const border = disk(84.3);
  border.holes.push(disk(79));
  return [
    { shape: disk(84.3), from: -0.08, to: 0.08, bevel: 0.6 },
    ...paper,
    { shape: border, from: 0.107, to: 0.15, bevel: 0.4 },
  ];
}

type Side = { from: number; sign: number; print: Print };
function appendSide({ vertices, uv, faces }: Mesh, geometry: ExtrudeGeometry, { from, sign, print }: Side) {
  const pos = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const indices = new Map<string, number>();
  const corners: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    const px = (centre.x - x) * unit * sign,
      z = (centre.y - y) * unit;
    const height = (from + pos.getZ(i) * unit) * sign;
    /**
     * Share vertices along the curved walls.
     * Keep each bevel separate from the caps.
     */
    const point = `v ${px.toFixed(5)} ${height.toFixed(5)} ${z.toFixed(5)}`;
    const key = point + '/' + normals.getZ(i).toFixed(2);
    if (!indices.has(key)) {
      const u = (x - print.x) / print.span + 0.5;
      const v = 0.5 - (y - print.y) / print.span;
      vertices.push(point);
      uv.push(`vt ${u.toFixed(6)} ${v.toFixed(6)}`);
      indices.set(key, vertices.length);
    }
    corners[i % 3] = indices.get(key)!;
    if (i % 3 === 2) {
      const [a, b, c] = corners;
      faces.push(`f ${a}/${a} ${c}/${c} ${b}/${b}`);
    }
  }
}

function appendLayer(mesh: Mesh, kind: Part, { shape, from, to, bevel }: Layer) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: (to - from) / unit,
    curveSegments: curveSegments[kind],
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  });
  /**
   * The token's printed circle sits at about 92% of its radius.
   * Centre that circle in the exposed margin of the wheel.
   */
  const span = kind === 'token' ? 176 : 170;
  const print = kind === 'crest' ? crest : { ...centre, span };
  /* Back artwork reads upright after TTS flips the object about local Z. */
  for (const sign of from < 0 ? [1] : [1, -1]) {
    appendSide(mesh, geometry, { from, sign, print });
  }
  geometry.dispose();
}

function model(kind: Part) {
  const mesh: Mesh = { vertices: [], uv: [], faces: [] };
  for (const layer of layers(kind)) {
    appendLayer(mesh, kind, layer);
  }
  return [...mesh.vertices, ...mesh.uv, ...mesh.faces, ''].join('\n');
}

/* The outer margin is part of the same low disc as the two wells. */
function rim() {
  const section: [number, number][] = [
    [0, 0.08],
    [84.3 * unit, 0.08],
    [84.7 * unit, 0.075],
    [84.9 * unit, 0.065],
  ];
  return turn([...section.map(([r, h]) => [r, -h] as const), ...section.toReversed()], 192);
}

function mark({ file, x, y, size }: { file: string; x: number; y: number; size: number }) {
  const source = load('media/vector/' + file + '.svg').toString();
  return source.replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
}

/**
 * The print follows BattleWheel.module.css.
 * Its material and both marks come from the same media as Play.
 * Only the numbers and physical tokens vary.
 */
async function wheelArtwork() {
  const paper = await sharp(load('public/image/texture/004.jpg')).resize(1024, 1024).greyscale().png().toBuffer();
  const label = await satori(
    createElement(
      'div',
      {
        style: {
          color: '#332a19',
          fontFamily: 'Copperplate',
          fontSize: 7,
          display: 'flex',
          textAlign: 'center',
          justifyContent: 'center',
          width: 170,
        },
      },
      'STRENGTH'
    ),
    {
      width: 170,
      height: 12,
      fonts: [{ name: 'Copperplate', data: load('public/font/copperplategothic-bold.woff'), weight: 400 }],
    }
  );
  const image = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 170 170">
    <rect width="170" height="170" fill="#211e16"/>
    <mask id="plate">${/<path[^>]+\/>/s.exec(mask)![0].replace('<path', '<path fill="white"')}</mask>
    <g mask="url(#plate)">
      <rect width="170" height="170" fill="#ded5b4"/>
      <image width="170" height="170" xlink:href="data:image/png;base64,${paper.toString('base64')}" opacity="0.35"/>
      ${label.replace('<svg ', '<svg y="37" ')}
      <g opacity="0.08">${mark({ file: 'decal/battlewheel-multicolor', x: 19, y: -14, size: 132 })}</g>
    </g>
    SPICE
  </svg>`;
  const slot = `<g fill="#35291b">${mark({ file: 'icon/spice', x: 102, y: 52.5, size: 13 })}</g>`;
  return (spice: boolean) => sharp(Buffer.from(image.replace('SPICE', spice ? slot : ''))).png();
}

export async function wheel(directory: string) {
  mkdirSync(directory, { recursive: true });
  Object.assign(globalThis, { DOMParser });
  writeFileSync(join(directory, 'face.obj'), model('face'));
  writeFileSync(join(directory, 'paper.obj'), model('paper'));
  writeFileSync(join(directory, 'token.obj'), model('token'));
  writeFileSync(join(directory, 'rim.obj'), rim());
  writeFileSync(join(directory, 'crest.obj'), model('crest'));
  writeFileSync(join(directory, 'collider.obj'), model('collider'));
  const artwork = await wheelArtwork();
  await artwork(true).toFile(join(directory, 'face.png'));
  await artwork(false).toFile(join(directory, 'basic.png'));
  return 8 + dialMounts(directory) + (await emptyLeader(directory));
}
