import { expect, test } from 'vite-plus/test';

import { createBeaconLines } from './beaconLines';

const lines = createBeaconLines(() => ({ r: 0, g: 0, b: 1, a: 1 }));

test('the inner lens leaves four equal gaps for the crosshairs', () => {
  const arcs = lines.lens(0.145).filter((line) => line.thickness === 0.012);
  expect(arcs).toHaveLength(4);
  for (const [i, arc] of arcs.entries()) {
    const start = (i * Math.PI) / 2 + 0.12;
    const end = ((i + 1) * Math.PI) / 2 - 0.12;
    const [x, y, z] = arc.points[0];
    const last = arc.points[arc.points.length - 1];
    expect(x).toBeCloseTo(0.288 * Math.cos(start));
    expect(y).toBe(0.145);
    expect(z).toBeCloseTo(0.288 * Math.sin(start));
    expect(last[0]).toBeCloseTo(0.288 * Math.cos(end));
    expect(last[2]).toBeCloseTo(0.288 * Math.sin(end));
  }
});

test('the landing target leaves space for the lens and its shrinking crosshairs', () => {
  function innerRadius(landed: boolean) {
    return Math.min(...lines.footprint(landed).flatMap(({ points }) => points.map(([x, , z]) => Math.hypot(x, z))));
  }
  expect(innerRadius(false)).toBeCloseTo(0.052);
  expect(innerRadius(true)).toBeCloseTo(0.8);
});

test('each projection ray joins the lens and the target along one axis', () => {
  const rays = lines.rays();
  expect(rays).toHaveLength(4);
  for (const [i, ray] of rays.entries()) {
    const angle = (i * Math.PI) / 2;
    const [[x, y, z], [endX, endY, endZ]] = ray.points;
    expect(x).toBeCloseTo(0.431 * Math.cos(angle));
    expect(z).toBeCloseTo(0.431 * Math.sin(angle));
    expect(endX).toBeCloseTo(0.793 * Math.cos(angle));
    expect(endZ).toBeCloseTo(0.793 * Math.sin(angle));
    expect([y, endY]).toEqual([1, 0]);
  }
});
