import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

import { TABLE_SECTOR_COUNT } from '../../src/shared/play/tableSettings';
import { rimTints, stationDistance } from './rim';

/**
 * The bidder meshes share one material.
 * A constant UV per facet keeps the narrow inlaid lines sharp even when the camera is close to the table.
 */
const metals = {
  ...rimTints,
  face: '#181516',
  shadow: '#100D0C',
  light: '#FFE5A1',
  copper: '#C26932',
  amber: '#FFB050',
  red: '#FF342B',
  redEdge: '#FF8463',
  gold: '#FFCE69',
};
type Metal = keyof typeof metals;
type Point = [x: number, y: number, z: number];
type Triangle = [a: number, b: number, c: number];
type Quad = [a: number, b: number, c: number, d: number];
type Finish = (edge: [start: number, end: number]) => Metal;
type Cap = { center: number; reverse: boolean; metal: Metal };
type Ring = [radius: number, height: number, surface: Metal];
type Station = [distance: number, halfWidth: number];

function mesh() {
  const vertices: string[] = [];
  const faces: string[] = [];
  const names = Object.keys(metals);
  function vertex([x, y, z]: Point) {
    return vertices.push(`v ${x.toFixed(5)} ${y.toFixed(5)} ${z.toFixed(5)}`);
  }
  function triangle([a, b, c]: Triangle, metal: Metal) {
    const index = names.indexOf(metal) + 1;
    faces.push(`f ${a}/${index} ${b}/${index} ${c}/${index}`);
  }
  function quad([a, b, c, d]: Quad, metal: Metal) {
    triangle([a, b, c], metal);
    triangle([a, c, d], metal);
  }
  function band(previous: number[], row: number[], finish: Finish) {
    for (let i = 0; i < previous.length; i++) {
      const j = (i + 1) % previous.length;
      quad([previous[i]!, row[i]!, row[j]!, previous[j]!], finish([i, j]));
    }
  }
  function cap(row: number[], { center, reverse, metal }: Cap) {
    for (let i = 0; i < row.length; i++) {
      const a = row[i]!;
      const b = row[(i + 1) % row.length]!;
      if (reverse) {
        triangle([center, b, a], metal);
      } else {
        triangle([center, a, b], metal);
      }
    }
  }
  function obj() {
    const uv = names.map((_, i) => `vt ${(i + 0.5) / names.length} 0.5`);
    return [...vertices, ...uv, ...faces, ''].join('\n');
  }
  return { vertex, band, quad, cap, obj };
}

/* All dimensions are hundredths of an inch relative to the raised dial. */
const bandTop = 2;
const bandDepth = 18;
const bandBase = bandTop - bandDepth;
const trimTop = bandBase - 3;
const trimBase = trimTop - 3;
const bladeBase = trimBase - 3;
const bezel = 407;
const crestRadius = 130;
/**
 * Stop nine tenths of the way from the case to the near edge of a crest.
 * The centre of the blade points through the crest's upper face.
 */
export const pointer = {
  start: bezel / 100,
  depth: -bladeBase / 100,
  tip: (bezel + 0.9 * (stationDistance - crestRadius - bezel)) / 100,
  slope: (318 - 12 - 89) / (stationDistance - bezel),
};
/**
 * The sleeve and case share vertices around each sector divider so their bevels stay parallel, even along the flat sides of each facet.
 */
const steps = 12;
const count = TABLE_SECTOR_COUNT * steps;
const sector = (2 * Math.PI) / TABLE_SECTOR_COUNT;
function ring(m: ReturnType<typeof mesh>, [radius, y]: Ring) {
  return Array.from({ length: count }, (_, i) => {
    const col = i % steps;
    const t =
      Math.PI / 2 +
      Math.floor(i / steps) * sector +
      (col === 0 ? -0.005 : 0.005 + ((sector - 0.01) * (col - 1)) / (steps - 1));
    return m.vertex([radius * Math.sin(t), y, radius * Math.cos(t)]);
  });
}

function housing() {
  const m = mesh();
  const profile: Ring[] = [
    [333, 9, 'face'],
    [335, 11, 'bevel'],
    [339, 11, 'brass'],
    [344, 10, 'body'],
    [347, 10, 'brass'],
    [385, 10, 'body'],
    [388, 10, 'brass'],
    [396, 11, 'body'],
    [400, 11, 'brass'],
    [407, 5, 'bevel'],
    [407, bandTop, 'brass'],
    [bezel, bandBase, 'body'],
    [bezel, trimTop, 'bevel'],
    [bezel, trimBase, 'brass'],
    [402, -27, 'bevel'],
    [395, -27, 'shadow'],
    [395, -32, 'shadow'],
  ];
  const origin = m.vertex([0, 9, 0]);
  const base = m.vertex([0, -32, 0]);
  const face = profile[0]!;
  let previous = ring(m, face);
  m.cap(previous, { center: origin, reverse: false, metal: face[2] });
  for (const layer of profile.slice(1)) {
    const [radius, , metal] = layer;
    const row = ring(m, layer);
    m.band(previous, row, ([i]) => (radius === 385 && i % steps === 0 ? 'brass' : metal));
    previous = row;
  }
  m.cap(previous, { center: base, reverse: true, metal: 'shadow' });
  return m.obj();
}

function warning() {
  const m = mesh();
  /**
   * The sleeve stands .006 inches proud of the bezel.
   * Its return faces tuck into the case at the inner lip and below the upper brass stripe.
   */
  const profile: Ring[] = [
    [396, 11.6, 'redEdge'],
    [397, 11.6, 'redEdge'],
    [400.2, 11.6, 'red'],
    [407.6, 5.2, 'red'],
    [407.6, 4.5, 'redEdge'],
    [407.6, 0, 'red'],
    [406.5, 0, 'red'],
    [406.5, 4.8, 'red'],
    [399.8, 10.5, 'red'],
    [396, 10.5, 'red'],
  ];
  const rings = profile.map((layer) => ring(m, layer));
  for (const [k, row] of rings.entries()) {
    const previous = rings[(k + rings.length - 1) % rings.length]!;
    m.band(previous, row, () => profile[k]![2]);
  }
  return m.obj();
}

export const timerArcs = [180, 90, 45, 22.5, 11.25, 5.625, 2.8125, 1.40625] as const;

function timerArc(degrees: (typeof timerArcs)[number]) {
  const m = mesh();
  const section: Ring[] = [
    [358, 9.55, 'copper'],
    [358, 14.5, 'copper'],
    [359.5, 16.5, 'brass'],
    [361, 16.5, 'light'],
    [371, 16.5, 'gold'],
    [373, 14.5, 'brass'],
    [373, 9.55, 'copper'],
  ];
  /**
   * Every length uses the same angular step.
   * Neighbouring segments meet with matching bevels and the same curvature on either side of the join.
   */
  const steps = degrees / timerArcs[7];
  let previous: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = ((i / steps - 0.5) * degrees * Math.PI) / 180;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const row = section.map(([radius, height]) => m.vertex([radius * sin, height, radius * cos]));
    for (let k = 0; k < previous.length; k++) {
      const j = (k + 1) % row.length;
      m.quad([previous[k]!, previous[j]!, row[j]!, row[k]!], section[j]![2]);
    }
    if (i === 0 || i === steps) {
      const center = m.vertex([365.5 * sin, 13, 365.5 * cos]);
      m.cap(row, { center, reverse: i === 0, metal: 'copper' });
    }
    previous = row;
  }
  return m.obj();
}

/**
 * The shorter hand rides above the longer one.
 * Stagger the ridges so the amber inlay stays visible when both hands point at the same crest.
 */
const hands = {
  long: { end: pointer.tip * 100 + 2, top: -2, accent: 'light', shade: 'brass', neck: 25, flare: 28, head: 44 },
  short: { end: 860, top: 0, accent: 'amber', shade: 'copper', neck: 33, flare: 36, head: 54 },
} as const;

/**
 * The long hand slopes towards the rim.
 * Nest the short hand inside its shoulders.
 */
function handStation(kind: keyof typeof hands, [distance, width]: Station) {
  if (kind === 'long') {
    return { level: -pointer.slope * Math.max(0, distance - bezel), shoulder: width };
  }
  return { level: 0, shoulder: distance < 514 ? width * 0.94 : width };
}

/**
 * Split the straight run of the blade into steps of at most 250 units.
 * One quad along the long hand would span about 700, and PhysX warns when TTS loads a triangle over 500.
 */
function blade([from, fromWidth]: Station, [to, toWidth]: Station): Station[] {
  const steps = Math.max(1, Math.ceil((to - from) / 250));
  return Array.from({ length: steps - 1 }, (_, i) => {
    const t = (i + 1) / steps;
    return [from + t * (to - from), fromWidth + t * (toWidth - fromWidth)];
  });
}

/**
 * A curved shoe seats under the bezel.
 * The brass fillets narrow with the blade and meet at the point.
 */
function hand(kind: keyof typeof hands) {
  const m = mesh();
  const { end, top, accent, shade, neck, flare, head } = hands[kind];
  const stations: Station[] = [
    [398, 84],
    [bezel, 80],
    [410, 71],
    [416, 62],
    [427, 53],
    [442, 46],
    [462, 40],
    [485, 36],
    [514, 34],
    ...blade([514, 34], [end - 180, neck]),
    [end - 180, neck],
    [end - 147, flare],
    [end - 105, head],
    [end - 94, head],
    [end - 2, 1],
  ];
  const section: [across: number, height: number, surface: Metal][] = [
    [-0.94, bladeBase, 'shadow'],
    [-1, trimBase, 'bevel'],
    [-1, trimTop, 'brass'],
    [-1, bandBase, 'bevel'],
    [-1, top - 3, 'body'],
    [-0.89, top, 'bevel'],
    [-0.73, top, 'brass'],
    [-0.48, top, 'body'],
    [0, top + 1.2, accent],
    [0.48, top, shade],
    [0.73, top, 'body'],
    [0.89, top, 'brass'],
    [1, top - 3, 'bevel'],
    [1, bandBase, 'body'],
    [1, trimTop, 'bevel'],
    [1, trimBase, 'brass'],
    [0.94, bladeBase, 'bevel'],
  ];
  let previous: number[] = [];
  for (const station of stations) {
    const [distance] = station;
    const { level, shoulder } = handStation(kind, station);
    const row = section.map(([across, h]) => {
      const x = shoulder * across;
      return m.vertex([x, level + h, Math.sqrt(distance * distance - x * x)]);
    });
    m.band(previous, row, ([, j]) => section[j]![2]);
    if (!previous.length || distance === end - 2) {
      const center = m.vertex([0, level + trimBase / 2, distance]);
      m.cap(row, { center, reverse: previous.length > 0, metal: 'bevel' });
    }
    previous = row;
  }
  return m.obj();
}

export async function generateBidDial(objRoot: string) {
  const dir = join(objRoot, 'bidder');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'case.obj'), housing());
  writeFileSync(join(dir, 'warning.obj'), warning());
  writeFileSync(join(dir, 'hand.obj'), hand('long'));
  writeFileSync(join(dir, 'high.obj'), hand('short'));
  for (const [index, degrees] of timerArcs.entries()) {
    writeFileSync(join(dir, `timer${index + 1}.obj`), timerArc(degrees));
  }
  /**
   * TTS requires a mesh collider.
   * Keep it at the buried pivot even while the model loads, before Lua can disable the collider component.
   */
  writeFileSync(
    join(dir, 'collider.obj'),
    'v 0 -1000 0\nv 1 -1000 0\nv 0 -1000 1\nv 0 -999 0\nf 1 2 3\nf 1 4 2\nf 1 3 4\nf 2 4 3\n'
  );
  const colors = Object.values(metals);
  const width = colors.length * 64;
  const rgb = Buffer.alloc(width * 64 * 3);
  for (let i = 0; i < width * 64; i++) {
    rgb.writeUIntBE(Number.parseInt(colors[Math.floor((i % width) / 64)]!.slice(1), 16), i * 3, 3);
  }
  await sharp(rgb, { raw: { width, height: 64, channels: 3 } })
    .png()
    .toFile(join(dir, 'metal.png'));
  return 6 + timerArcs.length;
}
