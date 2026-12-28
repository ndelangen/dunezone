import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

import { TABLE_SECTOR_COUNT } from '../../src/shared/play/tableSettings';

// Hundredths of an inch. TTS assembles one of these two sections per storm
// sector, so moving a crest never requires a new model or a network request.
export const stationDistance = 1650;
export const rimHeight = 17;
const collar = 146;
const edge = Math.PI / TABLE_SECTOR_COUNT;
const palette = {
  shadow: [12, 12, 16],
  rim: [35, 29, 25],
  foot: [55, 42, 32],
  seat: [150, 126, 87],
  bevel: [92, 72, 48],
  brass: [214, 178, 116],
  light: [246, 222, 169],
};
type Finish = keyof typeof palette;
type Profile = [radius: number, height: number, finish: Finish];
// The terrain and the storm end at 15 inches. Turn the inner lip over the
// join, and leave an uninterrupted channel inside the station cutouts.
const rail: Profile[] = [
  [1483, 14, 'shadow'],
  [1485, 18, 'rim'],
  [1488, 21, 'bevel'],
  [1491, 22, 'light'],
  [1504, 22, 'rim'],
  [1507, 22, 'brass'],
  [1510, 19, 'bevel'],
  [1513, rimHeight, 'shadow'],
  [1619, rimHeight, 'rim'],
  [1622, 16, 'bevel'],
  [1625, 16, 'light'],
  [1628, 16, 'rim'],
  [1636, 16, 'brass'],
  [1639, rimHeight, 'bevel'],
  [1676, rimHeight, 'rim'],
  [1680, 15, 'foot'],
  [1683, 12, 'bevel'],
  [1683, 4, 'foot'],
  [1685, 0, 'shadow'],
];
const seat: Profile[] = [
  [0, rimHeight - 3, 'seat'],
  [127, rimHeight - 3, 'seat'],
  [131, rimHeight - 3, 'shadow'],
  [134, 22, 'bevel'],
  [136, 23, 'light'],
  [141, 23, 'brass'],
  [144, 20, 'bevel'],
  [collar, 17, 'foot'],
  [collar, 4, 'foot'],
  [collar, 0, 'shadow'],
];

function section(station: boolean, support = false) {
  const finishes = Object.keys(palette);
  const vertices: string[] = [];
  const faces: string[] = [];
  function face(a: number, b: number, c: number, finish: Finish) {
    const uv = finishes.indexOf(finish) + 1;
    faces.push(`f ${a}/${uv} ${b}/${uv} ${c}/${uv}`);
  }
  // Trim the rail where it meets the circular seat, using the same two
  // intersecting circles as Play's createBoardRimShape.
  function joinAngle(r: number) {
    const inset = collar - 3;
    if (r <= stationDistance - inset) {
      return 0;
    }
    return Math.acos((r * r + stationDistance ** 2 - inset ** 2) / (2 * r * stationDistance));
  }
  function sweep(profile: Profile[], origin: number, steps: number, side: number) {
    let previous = 0;
    for (const [radius, height, finish] of profile) {
      const first = vertices.length + 1;
      const cut = station && !origin ? joinAngle(radius) : 0;
      const start = origin ? 0 : side > 0 ? cut : -edge;
      const end = origin ? 2 * Math.PI : side > 0 ? edge : -cut;
      for (let i = 0; i <= steps; i++) {
        const angle = start + ((end - start) * i) / steps;
        const x = radius * Math.sin(angle),
          z = origin + radius * Math.cos(angle);
        vertices.push(`v ${x.toFixed(5)} ${height} ${z.toFixed(5)}`);
        if (!radius) {
          break;
        }
      }
      if (previous) {
        const fan = first === previous + 1;
        for (let i = 0; i < steps; i++) {
          const a = fan ? previous : previous + i;
          const b = first + i;
          const divider = !origin && radius > 1513 && radius <= 1619 && i === (side > 0 ? steps - 1 : 0);
          const color = divider ? 'brass' : finish;
          face(a, b, b + 1, color);
          if (!fan) {
            face(a, b + 1, a + 1, color);
          }
        }
      }
      previous = first;
    }
  }
  if (support) {
    // A flat collision surface lets a crest flip or land in any sector.
    // Stay outside the terrain and omit the channels and raised moulding.
    const top: Profile[] = [
      [1507, rimHeight, 'rim'],
      [1676, rimHeight, 'rim'],
    ];
    for (const side of [-1, 1]) {
      sweep(top, 0, 8, side);
    }
  } else {
    // At a station, a chord across the entire band would cut through the
    // compass bed. Subdivide the cut until it stays within the outer bevel.
    const profile: Profile[] = [];
    for (const point of rail) {
      if (station && point[0] === 1619) {
        for (let r = 1520; r < point[0]; r += 14) {
          profile.push([r, rimHeight, 'rim']);
        }
      }
      profile.push(point);
    }
    for (const side of [-1, 1]) {
      sweep(profile, 0, station ? 46 : 62, side);
    }
  }
  if (station) {
    sweep(seat, stationDistance, 128, 0);
  }
  const uv = finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  return [...vertices, ...uv, ...faces, ''].join('\n');
}

export async function generateRim(objRoot: string) {
  const root = join(objRoot, 'rim');
  mkdirSync(root, { recursive: true });
  for (const name of ['plain', 'station']) {
    writeFileSync(join(root, name + '.obj'), section(name === 'station'));
  }
  writeFileSync(join(root, 'support.obj'), section(false, true));
  // The original Faction location model from Dreamrules, including its recessed compass.
  copyFileSync(join(import.meta.dirname, 'dreamrules-compass.obj'), join(root, 'compass.obj'));
  const colors = Object.values(palette);
  await sharp(Buffer.from(colors.flat()), { raw: { width: colors.length, height: 1, channels: 3 } })
    .resize(16 * colors.length, 16, { kernel: 'nearest' })
    .png()
    .toFile(join(root, 'rim.png'));
  return 5;
}
