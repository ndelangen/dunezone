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

function mesh() {
  const vertices: string[] = [];
  const faces: string[] = [];
  const names = Object.keys(metals);
  function vertex(x: number, y: number, z: number) {
    return vertices.push(`v ${x.toFixed(5)} ${y.toFixed(5)} ${z.toFixed(5)}`);
  }
  function triangle(a: number, b: number, c: number, metal: Metal) {
    const index = names.indexOf(metal) + 1;
    faces.push(`f ${a}/${index} ${b}/${index} ${c}/${index}`);
  }
  function quad(a: number, b: number, c: number, d: number, metal: Metal) {
    triangle(a, b, c, metal);
    triangle(a, c, d, metal);
  }
  function cap(row: number[], center: number, reverse: boolean, metal: Metal) {
    for (let i = 0; i < row.length; i++) {
      const a = row[i]!;
      const b = row[(i + 1) % row.length]!;
      triangle(center, reverse ? b : a, reverse ? a : b, metal);
    }
  }
  function obj() {
    const uv = names.map((_, i) => `vt ${(i + 0.5) / names.length} 0.5`);
    return [...vertices, ...uv, ...faces, ''].join('\n');
  }
  return { vertex, triangle, quad, cap, obj };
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
function ring(m: ReturnType<typeof mesh>, radius: number, y: number) {
  return Array.from({ length: count }, (_, i) => {
    const col = i % steps;
    const t =
      Math.PI / 2 +
      Math.floor(i / steps) * sector +
      (col === 0 ? -0.005 : 0.005 + ((sector - 0.01) * (col - 1)) / (steps - 1));
    return m.vertex(radius * Math.sin(t), y, radius * Math.cos(t));
  });
}

function housing() {
  const m = mesh();
  const profile: [radius: number, height: number, surface: Metal][] = [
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
  const origin = m.vertex(0, 9, 0);
  const base = m.vertex(0, -32, 0);
  let previous: number[] = [];
  for (const [radius, y, metal] of profile) {
    const row = ring(m, radius, y);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      if (previous.length) {
        const divider = radius === 385 && i % steps === 0;
        m.quad(previous[i]!, row[i]!, row[j]!, previous[j]!, divider ? 'brass' : metal);
      } else {
        m.triangle(origin, row[i]!, row[j]!, metal);
      }
    }
    previous = row;
  }
  for (let i = 0; i < count; i++) {
    m.triangle(base, previous[(i + 1) % count]!, previous[i]!, 'shadow');
  }
  return m.obj();
}

function warning() {
  const m = mesh();
  /**
   * The sleeve stands .006 inches proud of the bezel.
   * Its return faces tuck into the case at the inner lip and below the upper brass stripe.
   */
  const profile: [radius: number, height: number, surface: Metal][] = [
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
  const rings = profile.map(([radius, height]) => ring(m, radius, height));
  for (const [k, row] of rings.entries()) {
    const previous = rings[(k + rings.length - 1) % rings.length]!;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      m.quad(previous[i]!, row[i]!, row[j]!, previous[j]!, profile[k]![2]);
    }
  }
  return m.obj();
}

export const timerArcs = [180, 90, 45, 22.5, 11.25, 5.625, 2.8125, 1.40625] as const;

function timerArc(degrees: number) {
  const m = mesh();
  const section: [radius: number, height: number, surface: Metal][] = [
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
    const row = section.map(([radius, height]) => m.vertex(radius * sin, height, radius * cos));
    for (let k = 0; k < row.length && previous.length; k++) {
      const j = (k + 1) % row.length;
      m.quad(previous[k]!, previous[j]!, row[j]!, row[k]!, section[j]![2]);
    }
    if (i === 0 || i === steps) {
      const center = m.vertex(365.5 * sin, 13, 365.5 * cos);
      m.cap(row, center, i === 0, 'copper');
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
function handStation(kind: keyof typeof hands, distance: number, width: number) {
  if (kind === 'long') {
    return { level: -pointer.slope * Math.max(0, distance - bezel), shoulder: width };
  }
  return { level: 0, shoulder: distance < 514 ? width * 0.94 : width };
}

/**
 * A curved shoe seats under the bezel.
 * The brass fillets narrow with the blade and meet at the point.
 */
function hand(kind: keyof typeof hands) {
  const m = mesh();
  const { end, top, accent, shade, neck, flare, head } = hands[kind];
  const stations: [distance: number, halfWidth: number][] = [
    [398, 84],
    [bezel, 80],
    [410, 71],
    [416, 62],
    [427, 53],
    [442, 46],
    [462, 40],
    [485, 36],
    [514, 34],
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
  for (const [distance, width] of stations) {
    const { level, shoulder } = handStation(kind, distance, width);
    const row = section.map(([across, h]) => {
      const x = shoulder * across;
      return m.vertex(x, level + h, Math.sqrt(distance * distance - x * x));
    });
    if (previous.length) {
      for (let i = 0; i < row.length; i++) {
        const j = (i + 1) % row.length;
        m.quad(previous[i]!, row[i]!, row[j]!, previous[j]!, section[j]![2]);
      }
    }
    if (!previous.length || distance === end - 2) {
      const center = m.vertex(0, level + trimBase / 2, distance);
      m.cap(row, center, previous.length > 0, 'bevel');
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
