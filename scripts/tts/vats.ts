import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import { ShapeGeometry, ShapeUtils, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

import { TABLE_TANKS_LABEL } from '../../src/shared/play/tableFurnitureLayout';
import { TANKS_PAD, tanksPadOutline } from '../../src/shared/play/tanksShelf';
import { playUiColors } from '../../src/shared/uiPalette';

// The crests reach 17.8 inches and the nearest station starts at 21.73.
export const tanksPad = { inner: 18, outer: 21.3, halfAngle: 0.61, title: 20.95, ink: playUiColors.annotationGold };

function pad() {
  // Stretch Play's rounded outline around the larger TTS board. Allow room
  // for the lip on all four sides. The same seven swatches colour the card wells.
  const lip = 0.12;
  const bed = tanksPadOutline().map(([x, z]) => {
    const t = (Math.hypot(x, z) - TANKS_PAD.innerRadius) / (TANKS_PAD.outerRadius - TANKS_PAD.innerRadius);
    const radius = tanksPad.inner + lip + t * (tanksPad.outer - tanksPad.inner - 2 * lip);
    const angle = (Math.atan2(x, z) / TANKS_PAD.halfAngle) * (tanksPad.halfAngle - Math.asin(lip / radius));
    return new Vector2(100 * radius * Math.sin(angle), -100 * radius * Math.cos(angle));
  });
  const count = bed.length;
  const normals = bed.map((p, i) => {
    const q = bed[(i + 1) % count]!;
    return new Vector2(q.y - p.y, p.x - q.x).normalize();
  });
  const offsets = normals.map((n, i) => {
    const previous = normals[(i + count - 1) % count]!;
    return n
      .clone()
      .add(previous)
      .divideScalar(1 + n.dot(previous));
  });
  // Width from the bed and height above the felt, in hundredths of an inch.
  const profile = [
    [0, 0.4],
    [1.5, 0.4],
    [3, 3.2],
    [6, 3.2],
    [7, 3.2],
    [10, 1.8],
    [12, 0],
  ] as const;
  const vertices: string[] = [];
  const faces: string[] = [];
  function face(a: number, b: number, c: number, swatch: number) {
    faces.push(`f ${a + 1}/${swatch} ${b + 1}/${swatch} ${c + 1}/${swatch}`);
  }
  for (const [a, b, c] of ShapeUtils.triangulateShape(bed, [])) {
    face(a!, c!, b!, 1);
  }
  profile.forEach(([width, height], band) => {
    for (const [i, p] of bed.entries()) {
      const v = p.clone().addScaledVector(offsets[i]!, width);
      vertices.push(`v ${v.x.toFixed(5)} ${height} ${v.y.toFixed(5)}`);
      if (band) {
        const a = (band - 1) * count + i;
        const b = (band - 1) * count + ((i + 1) % count);
        face(a, b, b + count, band + 1);
        face(a, b + count, a + count, band + 1);
      }
    }
  });
  const uv = profile.map((_, i) => `vt ${(i + 0.5) / profile.length} 0.5`);
  return [...vertices, ...uv, ...faces, ''].join('\n');
}

// Use the same lettering as Play's TableLabel, centred on the clear strip
// behind the leaders. TTS mirrors OBJ X, and page Y runs toward negative Z.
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
  for (let i = 0; i < position.count; i++) {
    lines.push(`v ${(-position.getX(i) * scale).toFixed(5)} 1.4 ${(-position.getY(i) * scale).toFixed(5)}`);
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
  writeFileSync(join(root, 'pad.obj'), pad());
  writeFileSync(join(root, 'name.obj'), await title());
  return 2;
}
