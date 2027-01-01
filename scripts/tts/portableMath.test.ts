import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vite-plus/test';

import { portableMath } from './portableMath';

const bits = new DataView(new ArrayBuffer(8));

/** Distance in representable doubles, so the bound means the same near 0 and near 1e6. */
function ulps(a: number, b: number) {
  const order = (x: number) => {
    bits.setFloat64(0, x);
    const value = bits.getBigInt64(0);
    return value < 0n ? -(value & 0x7f_ff_ff_ff_ff_ff_ff_ffn) : value;
  };
  return Number.isNaN(a) && Number.isNaN(b) ? 0 : Math.abs(Number(order(a) - order(b)));
}

let seed = 7;
function random() {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
}

/*
 * The system library is itself within a unit of the true value, so these bounds leave one unit of slack.
 * The inputs avoid the ** operator, whose result also differs between platforms.
 */
const cases: [keyof typeof portableMath, number, () => number[]][] = [
  ['sin', 2, () => [(random() - 0.5) * 2000]],
  ['cos', 2, () => [(random() - 0.5) * 2000]],
  ['tan', 4, () => [(random() - 0.5) * 20]],
  ['atan', 2, () => [(random() - 0.5) * 1000 * (random() * random()) * (random() * random())]],
  ['atan2', 2, () => [(random() - 0.5) * 200, (random() - 0.5) * 200]],
  ['asin', 3, () => [random() * 2 - 1]],
  ['acos', 3, () => [random() * 2 - 1]],
  ['log', 2, () => [random() * portableMath.pow(10, random() * 40 - 20)]],
  ['log2', 2, () => [random() * 1e6]],
  ['log10', 3, () => [random() * 1e6]],
  ['exp', 2, () => [(random() - 0.5) * 100]],
  ['pow', 32, () => [random() * 2, random() * 5]],
  ['hypot', 3, () => [(random() - 0.5) * 100, (random() - 0.5) * 100]],
];

describe('portableMath', () => {
  it.each(cases)('keeps %s close to the system library', (name, bound, input) => {
    const fn = portableMath[name] as (...values: number[]) => number;
    const native = Math[name] as (...values: number[]) => number;
    let worst = 0;
    for (let i = 0; i < 20_000; i++) {
      const values = input();
      worst = Math.max(worst, ulps(fn(...values), native(...values)));
    }
    expect(worst).toBeLessThanOrEqual(bound);
  });

  /* The system library differs between macOS and Linux, so only fixed bits show that every machine computes the same models. */
  it('gives the same bits on every platform', () => {
    seed = 11;
    const hash = createHash('sha256');
    for (const [name, , input] of cases) {
      const fn = portableMath[name] as (...values: number[]) => number;
      for (let i = 0; i < 2000; i++) {
        bits.setFloat64(0, fn(...input()));
        hash.update(new Uint8Array(bits.buffer));
      }
    }
    expect(hash.digest('hex')).toBe('64d9803de292b405018b9c28c680baee6a1ff7dd1209a05285baf743354f5c8e');
  });

  it('keeps exact answers exact', () => {
    expect([
      portableMath.pow(10, 4),
      portableMath.pow(2, 52),
      portableMath.pow(10, -3),
      portableMath.pow(2, -1024),
    ]).toEqual([1e4, 2 ** 52, 0.001, 2 ** -1024]);
    expect([portableMath.log10(1000), portableMath.log2(1024), portableMath.hypot(3, 4)]).toEqual([3, 10, 5]);
    expect([portableMath.atan2(0, -1), portableMath.acos(-1), portableMath.sin(0)]).toEqual([Math.PI, Math.PI, 0]);
  });
});
