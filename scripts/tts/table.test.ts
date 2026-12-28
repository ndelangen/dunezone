import { Triangle, Vector3 } from 'three';
import { expect, test } from 'vite-plus/test';

import { tableDimensions, tableObj } from './table';

function readTable(source: string) {
  const vertices: Vector3[] = [];
  const faces: Triangle[] = [];
  for (const line of source.split('\n')) {
    const [kind, ...values] = line.split(' ');
    if (kind === 'v') {
      vertices.push(new Vector3(...values.map(Number)));
    }
    if (kind === 'f') {
      faces.push(new Triangle(...values.map((v) => vertices[Number.parseInt(v) - 1]!)));
    }
  }
  return { vertices, faces };
}

for (const count of Array.from({ length: 15 }, (_, index) => index + 2)) {
  test(`the ${count}-player table and collider support the board, hands and working areas`, () => {
    const { radius, scale } = tableDimensions(count);
    for (const collider of [false, true]) {
      const { vertices, faces } = readTable(tableObj(count, collider));
      expect(vertices.length).toBeLessThan(25_000);
      if (collider) {
        expect(faces.length).toBeLessThan(255);
      }
      expect(faces.every((f) => f.getArea() > 0)).toBe(true);

      // Lua places the origin at -0.75. Everything playable rests at y = 0.5.
      const floor = faces.filter((f) => f.a.y === 1.25 && f.b.y === 1.25 && f.c.y === 1.25);
      expect(floor.every((f) => f.getNormal(new Vector3()).y > 0)).toBe(true);
      function supported(angle: number, x: number, depth: number) {
        const c = Math.cos(angle),
          s = Math.sin(angle);
        const p = new Vector3(c * x + s * depth, 1.25, s * x - c * depth);
        const nearest = new Vector3();
        return floor.some((f) => f.closestPointToPoint(p, nearest).distanceToSquared(p) < 1e-12);
      }
      for (let i = 0; i < 96; i++) {
        expect(supported((i * Math.PI) / 48, 0, radius - 5.7 * scale)).toBe(true);
      }
      for (let i = 0; i < count; i++) {
        const angle = (2 * Math.PI * i) / count;
        for (const side of [-1, 1]) {
          expect(supported(angle, side * 8 * scale, radius + 5.7 * scale)).toBe(true);
          expect(supported(angle, side * 8 * scale, radius - 9.3 * scale)).toBe(true);
        }
      }
    }
  });
}
