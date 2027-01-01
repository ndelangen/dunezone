/* Ported from test-commitments.py: the physical battle dials and their private readout on the wheel. */
import { afterEach, expect, test } from 'vite-plus/test';

import { dealCommitments, elements } from './commitments';
import type { CommitmentTable, DealOptions } from './commitments';
import type { Data } from './fakeTable';

let t: CommitmentTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function deal(mode: string, options?: DealOptions) {
  t = dealCommitments(mode, options);
  return t;
}

const at = (x: number, y: number, z: number) => ({ x, y, z });
const xml = (tag: string) => (t!.s.find(tag).xml as string | undefined) ?? '';
const anyDiscXml = () => [...t!.discs.values()].some((disc) => disc.xml);

test('the supply limit skips a group but keeps a later single', () => {
  const r = deal('advanced', {
    freeStrength: 1,
    configure: (definition) => {
      const [troop, art] = [definition.data.troops[0], definition.troops[0]];
      troop.count = 499;
      const paid = { ...troop.faces[0], strength: 0.5, supportCost: 1 };
      definition.data.troops.push(
        { ...troop, troopId: 'pair', count: 2, faces: [paid] },
        { ...troop, troopId: 'single', count: 1 }
      );
      definition.troops.push({ ...art, troopId: 'pair' }, { ...art, troopId: 'single' });
    },
  });
  expect(r.s.find('dz:troop:1:1').getQuantity()).toBe(499);
  const tags = new Set(r.s.objects().map((o) => o.getGMNotes()));
  expect(tags.has('dz:troop:1:2')).toBe(false);
  expect(tags.has('dz:troop:1:3')).toBe(true);
  expect([...r.discs.keys()].sort((a, b) => a - b)).toEqual([1, 2]);
  const faces = r.state().dials.White.faces as Data[];
  expect(faces.map((f) => [f.troop, f.limit])).toEqual([
    [1, 499],
    [3, 1],
  ]);
  r.number(2, 1);
  r.number(2, 2);
  expect(r.dial().counts).toEqual([0, 1]);
});

test('a missing back and a zero count leave only a manual wheel', () => {
  const r = deal('advanced', {
    twoSided: true,
    configure: (definition) => {
      delete definition.troops[0].back;
      definition.data.troops[1].count = 0;
    },
  });
  expect(r.discs.size).toBe(0);
  r.expectMounts();
  expect(r.state().dials).not.toHaveProperty('White');
  r.g.onObjectNumberTyped(r.s.find('dz:wheel:White:advanced'), 'White', 5);
  expect(r.dial().value).toBe(5);
});

test('the faces share their supply after a reload', () => {
  const r = deal('advanced', { twoSided: true });
  r.number(1, 6);
  r.number(2, 2);
  r.number(3, 2);
  r.number(0, 3);
  r.load(r.state());
  const before = r.dial();
  expect(before.counts).toEqual([6, 2, 2]);
  r.private.length = 0;
  r.public.length = 0;
  r.number(2, 3);
  r.s.turn(r.disc(1), 15);
  r.number(3, 3);
  expect(r.dial()).toEqual(before);
  expect(r.public).toHaveLength(0);
  expect(r.private).toHaveLength(3);
  r.private.forEach(([text, owner], i) => {
    expect(owner).toBe('White');
    expect(text).toContain(String([2, 6, 2][i]));
    expect(text).toContain('wheel');
  });
  expect(r.private[0]![0]).toContain('Both faces');
  expect(r.private[2]![0]).not.toContain('Both faces');
  r.number(1, 5);
  r.number(2, 3);
  expect(r.dial().counts).toEqual([5, 3, 2]);
  r.g.onObjectNumberTyped(r.s.find('dz:wheel:White:advanced'), 'White', 12);
  expect(r.dial().value).toBe(12);
});

test('the back name matches the disc and the summary', () => {
  const r = deal('basic', { twoSided: true });
  r.number(2, 4);
  const wheel = r.s.find('dz:wheel:White:basic');
  wheel.setPosition(at(0, 0.9, 0));
  r.s.flip(wheel);
  const text = r.public.at(-1)!;
  expect(r.disc(2).data.Nickname).toBe('Élite Guard (back)');
  expect(text).toContain('4 Élite Guard (back)');
  // eslint-disable-next-line no-control-regex
  expect(text).not.toMatch(/[\u0000-\u001F\u007F<>[\]]/);
});

test('free-only gf92 keeps the bonus', () => {
  const r = deal('gf92', { freeStrength: 1 });
  expect(r.discs.has(0)).toBe(false);
  r.number(1, 8);
  const dial = r.dial();
  expect([dial.spice, dial.bonus, dial.value]).toEqual([0, 3, 11]);
});

test('mixed-cost gf92 still has a spice disc', () => {
  const r = deal('gf92', {
    freeStrength: 0.5,
    twoSided: true,
    configure: (item) => Object.assign(item.data.rules, { spiceCount: 4 }),
  });
  r.number(2, 4);
  r.number(0, 4);
  expect(r.dial().value).toBe(6);
  r.number(2, 0);
  r.number(1, 4);
  expect([r.dial().value, r.dial().spice]).toEqual([6, 0]);
});

test('plain free troops clear on a flip', () => {
  const r = deal('advanced', { freeStrength: 1 });
  expect(r.discs.has(0)).toBe(false);
  expect(r.disc(1).data.Description).not.toContain('spice');
  r.number(1, 3);
  r.s.flip(r.disc(1));
  expect(r.dial().counts).toEqual([0]);
});

test('a free fixed face clears while a paid back chooses support', () => {
  const r = deal('advanced', { freeStrength: 1, twoSided: true });
  expect(r.disc(1).data.Description).toContain('Flip to clear');
  expect(r.disc(2).data.Description).toContain('Flip to support');
  r.number(1, 3);
  r.number(2, 2);
  r.s.flip(r.disc(2));
  const wheel = r.s.find('dz:wheel:White:advanced');
  for (const value of ['3', '1/2']) {
    expect(xml('dz:wheel:White:advanced')).toContain(`>${value}<`);
  }
  expect(anyDiscXml()).toBe(false);
  r.s.flip(r.disc(1));
  expect(r.dial().counts).toEqual([0, 2, 0]);
  expect(r.dial().spice).toBe(1);
  r.number(1, 1);
  wheel.setPosition(at(0, 0.9, 0));
  r.s.flip(wheel);
  expect(r.public.at(-1)).toContain('1 Guard   /   2 Élite Guard (back) (1 supported)');
});

test('only the wheel shows the private troop and spice counts', () => {
  const r = deal('advanced');
  r.expectMounts();
  for (const disc of r.discs.values()) {
    expect(disc.data.Description).toContain('Click or press E');
    expect(disc.data.Description).toContain('Q ');
    expect(disc.data.Description).not.toContain('Drop');
    expect(disc.xml).toBeFalsy();
    expect(Object.keys(disc.getVectorLines() ?? {})).toHaveLength(0);
  }
  r.number(1, 5);
  r.number(0, 3);
  const labels = elements(xml('dz:wheel:White:advanced'));
  const values = new Set(labels.filter((label) => label.tag === 'Text').map((label) => label.text));
  expect(values.has('3') && values.has('3/5')).toBe(true);
  expect(values.has('5')).toBe(false);
  expect(labels.length).toBeGreaterThan(0);
  for (const label of labels) {
    expect(label.attributes.visibility).toBe('White');
    expect(label.attributes.raycastTarget).toBe('false');
  }
  expect(anyDiscXml()).toBe(false);
  r.g.onPlayerDisconnect(r.g.Player.White);
  expect(xml('dz:wheel:White:advanced')).toBeFalsy();
});

test('the knobs wrap left and each column faces its player', () => {
  const r = deal('advanced', { twoSided: true });
  r.expectMounts();
  const { Tabletop, Forces } = r.s.modules();
  const scale = Tabletop.scale(2) as number;
  /* Three troop faces fill the first column. Spice sits in the middle of the second. */
  for (const [i, x, z] of [
    [1, 4.7, -0.924],
    [2, 4.7, -1.8],
    [3, 4.7, -2.676],
    [0, 3.698, -1.8],
  ] as const) {
    const p = Tabletop.station(2, 1, x, z);
    const pos = r.disc(i).getPosition();
    expect(pos.x).toBeCloseTo(p.x, 7);
    expect(pos.z).toBeCloseTo(p.z, 7);
    expect(r.disc(i).getRotation().y).toBe(180);
    expect(r.disc(i).getScale().x).toBeCloseTo(0.3 * scale, 7);
  }
  const point = (i: number, n: number) => Forces.position(i, n, 2) as [number, number, number];
  for (let n = 1; n < 20; n += 1) {
    for (let i = 1; i <= n; i += 1) {
      const [x, z, width] = point(i, n);
      expect(z - width / 2).toBeGreaterThan(-3.85);
      expect(z + width / 2).toBeLessThan(0.7);
      expect(x + 0.75 * width).toBeLessThan(7.35 - 2.04);
      expect(width).toBeLessThanOrEqual(0.6);
      if ((i - 1) % 3) {
        const [priorX, priorZ] = point(i - 1, n);
        expect(x).toBeCloseTo(priorX, 7);
        expect(priorZ - z).toBeCloseTo(1.46 * width, 7);
      }
      if (i > 3) {
        const [priorX, , priorWidth] = point(i - 3, n);
        expect(x + width / 2).toBeLessThan(priorX - priorWidth / 2);
        expect(priorX - x).toBeCloseTo(1.67 * width, 7);
        expect(x + 0.75 * width).toBeLessThan(priorX - 0.75 * priorWidth);
      }
    }
  }
});

test('the wheel shows four groups and compacts a fifth', () => {
  const r = deal('advanced', {
    twoSided: true,
    configure: (definition) => {
      for (const name of ['fourth', 'fifth']) {
        definition.data.troops.push({ ...definition.data.troops[1], troopId: name });
        definition.troops.push({ ...definition.troops[1], troopId: name });
      }
    },
  });
  r.expectMounts();
  [2, 3, 1, 2].forEach((count, i) => r.number(i + 1, count));
  r.s.flip(r.disc(1));
  const labels = elements(xml('dz:wheel:White:advanced'));
  expect(labels.filter((label) => label.tag === 'Image')).toHaveLength(4);
  expect(labels.filter((label) => label.tag === 'Text' && label.text.includes('/')).map((label) => label.text)).toEqual(
    ['1/2', '0/3', '0/1', '0/2']
  );
  expect(labels.every((label) => label.attributes.visibility === 'White')).toBe(true);
  expect(anyDiscXml()).toBe(false);
  r.number(5, 2);
  expect(xml('dz:wheel:White:advanced')).toContain('>10 troops<');
  expect(xml('dz:wheel:White:advanced')).not.toContain('<Image');
  expect(anyDiscXml()).toBe(false);
  r.number(5, 0);
  expect(xml('dz:wheel:White:advanced')).toContain('>1/2<');
  expect(xml('dz:wheel:White:advanced')).not.toContain('10 troops');
});

test('free troops can still choose support', () => {
  const r = deal('advanced', { freeStrength: 0.5 });
  expect(r.discs.has(0)).toBe(false);
  r.number(1, 2);
  expect(r.dial().supported).toEqual([2]);
  r.s.flip(r.disc(1));
  expect(r.dial().supported).toEqual([0]);
  r.number(1, 0);
  r.number(1, 2);
  expect(r.dial().supported).toEqual([2]);
});

test('old saves keep their controls', () => {
  const r = deal('advanced');
  const saved = r.state();
  const binding = saved.dials.White;
  delete binding.canSupport;
  delete binding.spiceDisc;
  delete binding.faces[0].troop;
  delete binding.faces[0].limit;
  const spice = r.disc(0);
  spice.setDescription('Drop on your wheel');
  spice.UI.setXml('<Text>3</Text>');
  spice.setVectorLines([{}, {}]);
  r.load(saved);
  r.expectMounts();
  expect(spice.data.Description).toContain('Click or press E');
  expect(spice.xml).toBeFalsy();
  expect(Object.keys(spice.getVectorLines() ?? {})).toHaveLength(0);
  r.number(1, 12);
  r.s.flip(r.disc(1));
  expect(r.dial().supported).toEqual([1]);
  r.s.flip(spice);
  expect(r.dial().manual).toBeFalsy();
});
