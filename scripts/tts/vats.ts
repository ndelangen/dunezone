import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import { ShapeGeometry, ShapeUtils, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

import { TABLE_TANKS_LABEL } from '../../src/shared/play/tableFurnitureLayout';
import { playUiColors } from '../../src/shared/uiPalette';

/* The crests reach 17.8 inches and the nearest station starts at 21.73. */
const inner = 18,
  outer = 21.3,
  halfAngle = 0.61;
const corner = 0.25,
  halfWidth = 0.89,
  gap = 0.12;
const tray = { angle: halfAngle, offset: 0, inner, outer, railSteps: 96 };
function radius({ inner, outer }: { inner: number; outer: number }) {
  return (inner + outer) / 2;
}
const middle = radius(tray);
/**
 * The deck and token rows split the depth of the Tanks.
 * Three token wedges together span the angle of the deck case.
 */
const span = 0.113;
const tiles = {
  revival: { angle: Math.asin((halfWidth + gap) / middle), offset: gap, inner, outer, railSteps: 6 },
  decks: { angle: span, offset: gap / 2, inner, outer: middle - gap / 2, railSteps: 16 },
  draw: { angle: span / 3, offset: gap / 2, inner: middle + gap / 2, outer, railSteps: 6 },
};
type Pad = { part: 'tray' | keyof typeof tiles; collider?: boolean };
type Band = readonly [inset: number, height: number];
type Ring = { points: Vector2[]; band: number };
type Polar = [radius: number, angle: number];
type Triangle = [a: number, b: number, c: number];
const decksAngle = halfAngle + Math.asin(tiles.decks.offset / middle) + tiles.decks.angle;
const lipHeight = 0.032;
export const tanksPad = {
  inner,
  outer,
  halfAngle,
  title: 20.86,
  ink: playUiColors.annotationGold,
  revivalAngle: halfAngle + tiles.revival.angle,
  revivalHeight: lipHeight / 2,
  decksAngle,
  decksRadius: radius(tiles.decks),
  drawRadius: radius(tiles.draw),
  drawStep: 2 * tiles.draw.angle,
};

function polar([radius, angle]: Polar) {
  return new Vector2(radius * Math.sin(angle), -radius * Math.cos(angle));
}

type Arc = { centre: Vector2; radius: number; from: number; to: number; steps: number; first?: number };

function appendArc(points: Vector2[], { centre, radius, from, to, steps, first = 1 }: Arc) {
  for (let i = first; i <= steps; i++) {
    points.push(polar([radius, from + ((to - from) * i) / steps]).add(centre));
  }
}

/**
 * The tile continues both curved rails.
 * Move its radial ends inwards by the gap, keeping the facing edges parallel even at different radii.
 */
function outline([inset]: Band, { part, collider }: Pad) {
  const tile = part !== 'tray';
  const profile = tile ? tiles[part] : tray;
  const { angle, offset, inner, outer } = profile;
  const center = radius(profile);
  const outerAngle = angle - Math.asin((corner + offset) / (outer - corner));
  const innerAngle = angle - Math.asin((corner + offset) / (inner + corner));
  const end = angle + Math.PI / 2;
  const points: Vector2[] = [];
  /* The corner centres stay fixed as the outline steps across the bevel. */
  const origin = new Vector2();
  const railSteps = collider ? 1 : profile.railSteps;
  const roundSteps = collider ? 5 : 40;
  appendArc(points, { centre: origin, radius: outer - inset, from: 0, to: outerAngle, steps: railSteps, first: 0 });
  appendArc(points, {
    centre: polar([outer - corner, outerAngle]),
    radius: corner - inset,
    from: outerAngle,
    to: end,
    steps: roundSteps,
  });
  appendArc(points, {
    centre: polar([inner + corner, innerAngle]),
    radius: corner - inset,
    from: end,
    to: innerAngle + Math.PI,
    steps: roundSteps,
    first: 0,
  });
  appendArc(points, { centre: origin, radius: inner + inset, from: innerAngle, to: 0, steps: railSteps });
  if (tile) {
    for (const point of points) {
      point.y += center;
    }
  }
  return points.concat(
    points
      .slice(1, -1)
      .reverse()
      .map(({ x, y }) => new Vector2(-x, y))
  );
}

function face([a, b, c]: Triangle, swatch: number) {
  return `f ${a + 1}/${swatch} ${b + 1}/${swatch} ${c + 1}/${swatch}`;
}

function sideFaces(faces: string[], { band, points }: Ring) {
  const count = points.length;
  const previous = (band - 1) * count;
  for (let i = 0; i < count; i++) {
    const a = previous + i;
    const b = previous + ((i + 1) % count);
    faces.push(face([a, b, b + count], band + 1), face([a, b + count, a + count], band + 1));
  }
}

function capFaces(faces: string[], { band, points }: Ring) {
  const start = band * points.length;
  for (const [a, b, c] of ShapeUtils.triangulateShape(points, [])) {
    faces.push(start === 0 ? face([a!, c!, b!], 1) : face([start + a!, start + b!, start + c!], 1));
  }
}

/**
 * Inset and height in inches, ordered like the seven swatches on the card trays.
 * The removable tile has a thicker floor under the relief.
 */
function padProfile({ part, collider }: Pad): Band[] {
  const tile = part !== 'tray';
  const floor = tile ? 0.018 : 0.004;
  /**
   * TTS closes the inside curve with a straight chord for convex picking.
   * Inset the wider case enough to clear the collar at radius 17.96.
   */
  const clearance = part === 'decks' ? 0.08 : 0.018;
  return collider
    ? [
        [clearance, lipHeight],
        [clearance, 0],
      ]
    : [
        [0.12, floor],
        [0.105, floor],
        [0.09, lipHeight],
        [0.06, lipHeight],
        [0.05, lipHeight],
        [0.02, 0.018],
        [0, 0],
      ];
}

function ringVertices({ points }: Ring, { y, scale }: { y: number; scale: number }) {
  return points.map((v) => `v ${(v.x * scale).toFixed(6)} ${y.toFixed(6)} ${(v.y * scale).toFixed(6)}`);
}

function pad(mesh: Pad) {
  const profile = padProfile(mesh);
  const tile = mesh.part !== 'tray';
  const vertices: string[] = [];
  const faces: string[] = [];
  /**
   * TTS uses tenths for the fixed scenery and inches for the loose tile.
   * In hundredths the tray's triangles would span over 500 units, and PhysX warns when TTS loads them.
   */
  const { scale, pivot } = tile ? { scale: 1, pivot: tanksPad.revivalHeight } : { scale: 10, pivot: 0 };
  const lastCap = tile ? profile.length - 1 : 0;
  for (const [band, layer] of profile.entries()) {
    const [, height] = layer;
    const ring = { points: outline(layer, mesh), band };
    const y = (height - pivot) * scale;
    vertices.push(...ringVertices(ring, { y, scale }));
    if (band > 0) {
      sideFaces(faces, ring);
    }
    if (band === 0 || band === lastCap) {
      capFaces(faces, ring);
    }
  }
  const uv = profile.map((_, i) => `vt ${(i + 0.5) / profile.length} 0.5`);
  return [...vertices, ...uv, ...faces, ''].join('\n');
}

/**
 * Use the same lettering as Play's TableLabel, centred on the clear strip behind the leaders.
 * TTS mirrors OBJ X, and page Y runs toward negative Z.
 */
async function title() {
  const font = new URL('../../src/app/widgets/tabletop/assets/desdemona-black-regular.woff', import.meta.url);
  const svg = await satori(createElement('div', { style: { fontSize: 100 } }, TABLE_TANKS_LABEL), {
    height: 150,
    fonts: [{ name: 'Desdemona', data: readFileSync(font) }],
  });
  Object.assign(globalThis, { DOMParser });
  const shapes = new SVGLoader().parse(svg).paths.flatMap((path) => path.toShapes());
  const letters = new ShapeGeometry(shapes, 8).center();
  const scale = 14 / letters.boundingBox!.max.y;
  const position = letters.getAttribute('position');
  const indices = letters.getIndex()!;
  const lines: string[] = [];
  /**
   * Follow the outer brass rail so the end letters have the same clearance as the middle.
   * The mesh origin stays on the centre of the text.
   */
  const baseline = tanksPad.title * 100;
  for (let i = 0; i < position.count; i++) {
    const angle = (-position.getX(i) * scale) / baseline;
    const point = polar([baseline + position.getY(i) * scale, angle]);
    lines.push(`v ${point.x.toFixed(5)} 1.4 ${(point.y + baseline).toFixed(5)}`);
  }
  for (let i = 0; i < indices.count; i += 3) {
    lines.push(`f ${indices.getX(i) + 1} ${indices.getX(i + 2) + 1} ${indices.getX(i + 1) + 1}`);
  }
  letters.dispose();
  return lines.join('\n') + '\n';
}

export async function generateVats(objRoot: string) {
  const root = join(objRoot, 'vats');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'pad.obj'), pad({ part: 'tray' }));
  writeFileSync(join(root, 'name.obj'), await title());
  const names = Object.keys(tiles) as (keyof typeof tiles)[];
  for (const name of names) {
    writeFileSync(join(root, name + '.obj'), pad({ part: name }));
    writeFileSync(join(root, name + '-collider.obj'), pad({ part: name, collider: true }));
  }
  return 2 + names.length * 2;
}
