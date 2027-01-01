/* Ported from test-lettering.py: territory name visibility and fit inside stronghold insets. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession } from './session';
import type { TestSession } from './session';

let s: TestSession;
let lettering: Data;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  lettering = fresh();
});

afterEach(() => {
  s.uninstall();
});

/* Runs the script again, as a reload does, and returns its lettering module. */
function fresh() {
  s.start();
  return s.modules().Lettering;
}

function board(names: string[]): Data {
  const labels: Data[] = [];
  const details: Data[] = [];
  names.forEach((name, index) => {
    labels.push({ name, x: 0.6, y: 0.3, width: 2.286 });
    if (name === 'Plain') {
      details.push({});
      return;
    }
    const track = [
      [-1, 1],
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    details.push({ band: { tracks: [track] }, inset: { width: 0.08 } });
    s.spawnObjectData({
      data: { Name: 'Custom_Model', GMNotes: `dz:terrain:${index + 1}`, Transform: { posX: 3, posZ: 6 } },
    });
  });
  return { labels, details };
}

const blocks = () => s.objects().filter((p) => (p.getGMNotes() as string).startsWith('dz:letters:'));
const names = (piece: FakeObject) => Object.values(piece.hiders?.['dz:names'] ?? {}) as string[];
const hidden = (piece: FakeObject) => Object.values(piece.hidden ?? {}) as string[];
const roundTrip = (play: Data) => JSON.parse(JSON.stringify(play)) as Parameters<ReturnType<typeof fresh>['start']>[0];
const narrow = (play: Data, factor: number) => {
  for (const face of play.details as Data[]) {
    for (const point of face.band?.tracks[0] ?? []) {
      point[0] *= factor;
    }
  }
};

test('the preload paces 445 glyphs and keeps view changes under cover', () => {
  const play = board(Array<string>(89).fill('Plain'));
  play.hideNames = true;
  lettering.start(play, true, 15);
  expect(blocks()).toHaveLength(1);
  lettering.toggleNames(play, 'Red');
  for (let count = 2; count < 10; count += 1) {
    s.flush(1);
    expect(blocks()).toHaveLength(count);
    const piece = s.find(`dz:letters:${count}`);
    expect(piece.getPosition().y).toBeLessThan(-3);
    expect(hidden(piece)).toContain('Red');
    expect(names(piece)).not.toContain('Red');
    expect(names(piece)).toContain('Grey');
  }
  expect(blocks().reduce((sum, p) => sum + (p.data.ChildObjects as unknown[]).length, 0)).toBe(445);
});

test('a saved preload reuses placed blocks and finishes within the window', () => {
  const play = board(Array<string>(191).fill('Plain'));
  lettering.start(play, true, 15);
  const first = s.find('dz:letters:1');
  s.discardCallbacks();
  const restored = roundTrip(play);
  fresh().start(restored, true, 15);
  s.flush(14);
  expect(blocks()).toHaveLength(20);
  expect(first.isDestroyed()).toBe(false);
  expect(blocks().every((p) => p.getPosition().y < -3)).toBe(true);
});

test('a reveal cancels the pending preload', () => {
  const play = board(Array<string>(25).fill('Plain'));
  lettering.start(play, true, 15);
  lettering.start(play);
  s.flush();
  expect(blocks()).toHaveLength(3);
  expect(blocks().every((p) => p.getPosition().y === -0.5)).toBe(true);
});

test('a personal view covers all batches through the preload and the reveal', () => {
  const play = board([...Array<string>(10).fill('Plain'), 'Cárthag']);
  lettering.toggleNames(play, 'White');
  lettering.start(play, true);
  const [first, second] = [1, 2].map((n) => s.find(`dz:letters:${n}`));
  expect(second.data.ChildObjects[0].Name).toBe('3DText');
  first.attachInvisibleHider('other', true, ['Blue']);
  for (const piece of [first, second]) {
    expect(names(piece)).toEqual(['White']);
  }
  lettering.toggleNames(play, 'Red');
  for (const piece of [first, second]) {
    expect(piece.getPosition().y).toBeLessThan(-3);
    expect(hidden(piece)).toContain('Grey');
    expect(new Set(names(piece))).toEqual(new Set(['White', 'Red']));
    /* Layout clears the setup cover as each batch rises. */
    piece.setPosition([0, -0.25, 0]);
    piece.setInvisibleTo([]);
  }
  lettering.toggleNames(play, 'White');
  for (const piece of [first, second]) {
    expect(piece.getPosition().y).toBe(-0.25);
    expect(names(piece)).toEqual(['Red']);
  }
  lettering.toggleNames(play, 'Red');
  for (const piece of [first, second]) {
    expect(piece.hiders?.['dz:names']).toBeUndefined();
  }
  expect(Object.values(first.hiders.other)).toEqual(['Blue']);
});

test('a personal view overrides both storm defaults after a reload', () => {
  const play = board(['Carthag']);
  lettering.start(play);
  const piece = s.find('dz:letters:1');
  lettering.toggleNames(play, 'White');
  play.hideNames = true;
  lettering.start(play);
  expect(piece.getPosition().y).toBe(-3);
  lettering.toggleNames(play, 'Red');
  expect(piece.getPosition().y).toBe(-0.5);
  expect(names(piece)).toHaveLength(17);
  expect(names(piece)).not.toContain('Red');
  expect(names(piece)).toContain('Grey');
  expect(names(piece)).toContain('Black');

  const restored = roundTrip(play);
  piece.hiders = {};
  const reloaded = fresh();
  reloaded.start(restored);
  expect(piece.getPosition().y).toBe(-0.5);
  expect(names(piece)).not.toContain('Red');
  reloaded.toggleNames(restored, 'Red');
  expect(piece.getPosition().y).toBe(-3);
  restored.hideNames = false;
  reloaded.start(restored);
  expect(piece.getPosition().y).toBe(-0.5);
  expect(names(piece)).toEqual(['White']);
});

test('only the name touching the inset shrinks', () => {
  const play = board(['Carthag', 'Tabr', 'Plain']);
  lettering.start(play);
  const glyphs = s.find('dz:letters:1').data.ChildObjects as Data[];
  const first = glyphs[0].Transform;
  expect(first.posX).toBeGreaterThan(2.04);
  expect(glyphs[6].Transform.posX + 86 * first.scaleX).toBeLessThan(3.96);
  expect(first.scaleZ).toBeCloseTo(first.scaleX, 7);
  expect(first.scaleX).toBeGreaterThan(0.003);
  expect(glyphs[7].Transform.scaleX).toBe(0.00385);
  expect(glyphs[11].Transform.scaleX).toBe(0.00385);
  expect(play.labels[0].width).toBe(2.286);
});

test('an older save replaces only the affected batch once', () => {
  const play = board([...Array<string>(10).fill('Plain'), 'Carthag']);
  lettering.start({ labels: play.labels });
  const [first, second] = [1, 2].map((n) => s.find(`dz:letters:${n}`));
  lettering.start(play);
  expect(first.isDestroyed()).toBe(false);
  expect(second.isDestroyed()).toBe(true);
  const fitted = s.find('dz:letters:2');
  const restored = roundTrip(play);
  restored.hideNames = true;
  fresh().start(restored);
  for (const piece of [first, fitted]) {
    expect(piece.isDestroyed()).toBe(false);
    expect(piece.getPosition().y).toBe(-3);
  }
});

test('a narrow homebrew inset fits both vector and native text', () => {
  const play = board(['Carthag', 'Cárthag']);
  narrow(play, 0.48);
  lettering.start(play);
  const glyphs = s.find('dz:letters:1').data.ChildObjects as Data[];
  expect(glyphs[0].Transform.posX).toBeGreaterThan(2.58);
  expect(glyphs[6].Transform.posX).toBeLessThan(3.42);
  expect(glyphs[7].Text.Text).toBe('Cárthag');
  expect(glyphs[7].Text.fontSize).toBeGreaterThan(6);
  expect(glyphs[7].Text.fontSize).toBeLessThan(12);
});

test('an opening smaller than one scale step keeps the ink inside', () => {
  const play = board(['Carthag']);
  narrow(play, 0.047);
  lettering.start(play);
  const glyphs = s.find('dz:letters:1').data.ChildObjects as Data[];
  const [first, last] = [glyphs[0].Transform, glyphs[6].Transform];
  expect(first.posY).toBeGreaterThan(0);
  expect(first.posX).toBeGreaterThan(3 - 0.007);
  expect(last.posX + 86 * last.scaleX).toBeLessThan(3 + 0.007);
});

test('a long native name wraps without splitting accented letters', () => {
  const name = 'É山'.repeat(64);
  const play = board([name]);
  narrow(play, 0.28);
  lettering.start(play);
  const label = s.find('dz:letters:1').data.ChildObjects[0];
  expect(label.Transform.posY).toBeGreaterThan(0);
  const lines = (label.Text.Text as string).split('\n');
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.join('')).toBe(name);
  const widest = Math.max(...lines.map((line) => Array.from(line).length));
  expect((widest * 80 * 0.00385 * label.Text.fontSize) / 23).toBeLessThanOrEqual(0.4);
});

test('a native letter uses the available ink space when padding does not fit', () => {
  const play = board(['É']);
  narrow(play, 0.085);
  lettering.start(play);
  const label = s.find('dz:letters:1').data.ChildObjects[0];
  expect(label.Transform.posY).toBeGreaterThan(0);
  expect(label.Text.Text).toBe('É');
  expect((label.Text.fontSize * 80 * 0.00385) / 23).toBeLessThanOrEqual(0.09);
});

test('a cached native label respects the authored width after one upgrade', () => {
  const play = board(['Cárthag']);
  lettering.start({ labels: play.labels });
  const old = s.find('dz:letters:1');
  play.insetLabels = true;
  play.labels[0].width = 0.65;
  lettering.start(play);
  expect(old.isDestroyed()).toBe(true);
  const fitted = s.find('dz:letters:1');
  const text = fitted.data.ChildObjects[0].Text;
  expect(text.Text).toBe('Cárthag');
  expect(text.fontSize).toBe(6);
  fresh().start(roundTrip(play));
  expect(fitted.isDestroyed()).toBe(false);
});
