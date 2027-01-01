import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import {
  STORM_MARKER_INNER_X,
  STORM_MARKER_OUTER_X,
  STORM_MARKER_TANGENTIAL_WIDTH,
  STORM_SECTOR_ANGLE,
  STORM_SECTOR_FILL_OPACITY,
} from '../../src/shared/play/stormSector';
import { BOARD_RADIUS } from '../../src/shared/play/tableGeometry';
import { playUiColors } from '../../src/shared/uiPalette';

/**
 * Project Play's sector onto a 30 inch board.
 * The rim starts to rise at 14.83.
 */
const scale = 15 / BOARD_RADIUS;
const half = STORM_SECTOR_ANGLE / 2;
const inner = STORM_MARKER_INNER_X * scale;
const outer = STORM_MARKER_OUTER_X * scale;
const width = STORM_MARKER_TANGENTIAL_WIDTH * scale;

export const stormArt = {
  /* Tuck the tint under the raised brass lip, which spans 14.91 to 15.04. */
  radius: 14.96,
  segments: 48,
  tint: playUiColors.stormSector,
  alpha: STORM_SECTOR_FILL_OPACITY,
  /* The winds roundel on the original print doubles as the movable piece. */
  radial: inner + 0.279 * (outer - inner),
  tangent: 0.345 * width,
};

/**
 * The importer mirrors OBJ X.
 * Sector zero runs from +X towards -Z.
 * TTS scales these tenths back to inches.
 * In hundredths the fan's triangles would span over 500 units, and PhysX warns when TTS loads them.
 */
function point(x: number, z: number) {
  return 'v ' + (-10 * x).toFixed(6) + ' 0 ' + (10 * z).toFixed(6);
}

function sector() {
  const lines = [point(0, 0)];
  const { segments } = stormArt;
  for (let i = 0; i <= segments; i++) {
    const a = (STORM_SECTOR_ANGLE * i) / segments;
    lines.push(point(stormArt.radius * Math.cos(a), -stormArt.radius * Math.sin(a)));
  }
  for (let i = 0; i < segments; i++) {
    lines.push(`f 1 ${i + 3} ${i + 2}`);
  }
  return lines;
}

function banner() {
  const c = Math.cos(half);
  const s = Math.sin(half);
  const corner = (r: number, u: number) => point(r * c - u * s, -r * s - u * c);
  return [
    corner(inner, -width / 2),
    corner(inner, width / 2),
    corner(outer, width / 2),
    corner(outer, -width / 2),
    'vt 0 0',
    'vt 1 0',
    'vt 1 1',
    'vt 0 1',
    'f 1/1 2/2 3/3',
    'f 1/1 3/3 4/4',
  ];
}

export async function generateStorm(objRoot: string) {
  const dir = join(objRoot, 'storm');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sector.obj'), sector().join('\n') + '\n');
  writeFileSync(join(dir, 'marker.obj'), banner().join('\n') + '\n');
  const source = new URL('../../src/app/widgets/tabletop/assets/storm-marker.webp', import.meta.url);
  await sharp(fileURLToPath(source)).png().toFile(join(dir, 'marker.png'));
  return 3;
}
