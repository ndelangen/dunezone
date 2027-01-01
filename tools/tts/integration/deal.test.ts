/* Ported from test-deal.py: the faction deal and trades on a simulated frame clock. */
import { afterEach, describe, expect, test } from 'vite-plus/test';

import { clickControl, expectControl } from './controls';
import { axes } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let tokens: Record<string, string>;
let drafts: Record<string, [string, number, number]>;
let origins: Record<string, [number, number]>;
let assignments: Record<number, string>;

afterEach(() => {
  s?.uninstall();
});

/* Frames run at the given rate, and a smooth move lands eight frames after it starts. */
function useClock(fps: number) {
  const g = s.game;
  g.Time = {
    delta_time: 1 / fps,
    get time() {
      return s.now() / fps;
    },
  };
  g.Wait.time = (run: () => void, delay: number) => g.Wait.frames(run, Math.ceil(delay * fps));
  const spawn = g.spawnObjectData as (params: Data) => FakeObject;
  g.spawnObjectData = (params: Data) => {
    const piece = spawn(params);
    const move = piece.setPositionSmooth;
    let landing = 0;
    piece.setPositionSmooth = (...args: Parameters<typeof move>) => {
      landing = s.now() + 8;
      move(...args);
    };
    piece.isSmoothMoving = () => s.now() < landing;
    return piece;
  };
}

function deal(count = 6, fps = 60) {
  const fixtures = responses();
  const variants = fixtures['rulesets/r'].factions as Data[];
  for (const letter of 'efghijklmnopqr'.slice(0, count - 2).split('')) {
    variants.push({ ...variants[0], id: letter.repeat(32), name: letter, slug: letter, familyId: letter });
  }
  tokens = {};
  variants.forEach((variant, i) => {
    const emblem = i % 2 ? 'atreides' : 'harkonnen';
    const token = (variant.token as string).replace(/^\/published\//, '');
    tokens[variant.id] = 'https://dune.zone/api/tts/v1/images/' + token;
    variant.emblemObj = `/obj/emblem/${emblem}.obj`;
  });
  s = createTestSession(fixtures, {
    fetch: (key: string) => {
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return structuredClone(fixtures[key]);
    },
  });
  useClock(fps);
  s.load(JSON.stringify({ stage: 'draft', count, rule: 'kiss' }));
  for (let i = 1; i <= count; i += 1) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
  const names = Object.fromEntries(variants.map((v) => [`${v.name} / ${v.variantName}`, v.id as string]));
  drafts = {};
  origins = {};
  for (const o of s.objects()) {
    if ((o.getGMNotes() as string).startsWith('dz:draft:crest:')) {
      const id = names[o.data.Nickname];
      drafts[id] = [o.getGUID(), o.getScale().x, Object.keys(o.getVectorLines() ?? {}).length];
      origins[id] = [o.getPosition().x, o.getPosition().z];
    }
  }
  clickControl(s, 'dz:draft:start', 'White', 0);
  assignments = picks();
  expect(Object.keys(assignments)).toHaveLength(count);
  return s;
}

const stage = () => s.state().stage as string;
const picks = () =>
  Object.fromEntries((s.state().picks as Data[]).map((p) => [p.seat, p.id as string])) as Record<number, string>;
const offers = () => ((s.state().offers ?? []) as Data[]).map((o) => [o.origin, o.target]);
const piece = (key: string) => s.find('dz:swap:' + key);
const paths = () => Object.values(piece('lines').getVectorLines() ?? {}) as Data[];
const text = (key: string) => piece(key).data.Text.Text as string;
const ready = () => (s.state().picks as Data[]).some((p) => p.ready);
const swap = (a: number, b: number) => {
  [assignments[a], assignments[b]] = [assignments[b], assignments[a]];
};

function expectLocked(...pieces: FakeObject[]) {
  for (const p of pieces) {
    expect(p.getLock(), p.getGMNotes() as string).toBeTruthy();
    expect(p.interactable, p.getGMNotes() as string).toBeFalsy();
  }
}

function expectLanding() {
  expect(picks()).toEqual(assignments);
  expect(
    s.objects().some((o) => {
      const tag = o.getGMNotes() as string;
      return tag.startsWith('dz:swap:seal:') || tag.startsWith('dz:swap:retiring');
    })
  ).toBe(false);
  expectControl(piece('start'), piece('startTitle'), 'Start');
  expectControl(piece('redraft'), piece('back'), 'Redraft');
  expect(s.objects().some((o) => o.getGMNotes() === 'dz:swap:guide')).toBe(false);
  for (const [i, faction] of Object.entries(assignments)) {
    const crest = piece(`crest:${i}`);
    const base = piece(`base:${i}`);
    expect(crest.interactable && !crest.getLock()).toBe(true);
    for (const medal of [crest, piece(`target:${i}`)]) {
      expect(medal.data.Name).toBe('Custom_Tile');
      expect(medal.data.CustomImage.ImageURL).toBe(tokens[faction]);
      expect(medal.data.CustomImage.ImageSecondaryURL).toBe(medal.data.CustomImage.ImageURL);
    }
    expect(text(`name:${i}`)).toBeTruthy();
    expect(crest.getRotation().z).toBeCloseTo(0, 7);
    expect(crest.getPosition().x).toBeCloseTo(base.getPosition().x, 7);
    expect(crest.getPosition().z).toBeCloseTo(base.getPosition().z, 7);
  }
}

test('the sunbursts flip in sequence, then the crests travel', () => {
  deal();
  expect(paths()).toHaveLength(0);
  expectLocked(piece('start'), piece('redraft'), piece('crest:1'), piece('seal:1'), piece('target:1'));
  for (const key of ['start', 'startTitle', 'redraft', 'back']) {
    expect(piece(key).getPosition().y).toBeLessThan(0);
  }
  const status = text('status');
  s.press(piece('start'), 'White');
  expect(text('status')).toBe(status);
  for (const [i, faction] of Object.entries(assignments)) {
    const face = piece(`target:${i}`);
    expect([face.getPosition().x, face.getPosition().z]).toEqual(origins[faction]);
    expect(text(`seat:${i}`)).toBeFalsy();
    expectLocked(face);
  }
  s.flush(50);
  const heights: number[] = [];
  for (const i of Object.keys(assignments)) {
    const seal = piece(`seal:${i}`);
    expectLocked(seal);
    expect(Math.hypot(seal.getPosition().x, seal.getPosition().z)).toBeLessThan(0.001);
    heights.push(seal.getPosition().y);
    expect(piece(`target:${i}`).getPosition().y).toBeLessThan(0);
  }
  heights.slice(1).forEach((height, i) => expect(heights[i] - height).toBeGreaterThan(0.25));
  expect(picks()).toEqual(assignments);
  s.flush(43);
  const seal = piece('seal:1');
  expect(seal.data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/generic/sun.obj'));
  expect(seal.getPosition().y).toBeGreaterThan(1.1);
  expect(seal.getRotation().z).toBeGreaterThan(0);
  s.game.Player.Red.seated = true;
  s.game.onPlayerChangeColor('Red');
  expect(piece('start').interactable).toBeFalsy();
  s.flush(15);
  expect(seal.isDestroyed()).toBe(true);
  expect(text('targetName:1')).toBeTruthy();
  expect(paths()).toHaveLength(2);
  expect(text('targetName:2')).toBeFalsy();
  expect(piece('crest:2').data.Nickname).toBeFalsy();
  expect(piece('target:2').getPosition().y).toBeLessThan(0);
  const crest = piece('crest:1');
  s.game.onObjectRotate(crest, 180, 180, 'White', 180, 0);
  expect(ready()).toBe(false);
  s.flush(30);
  const p = crest.getPosition();
  expect(Math.hypot(p.x, p.z)).toBeGreaterThan(11.55);
  expect(Math.hypot(p.x, p.z)).toBeLessThan(31);
  expect(p.y).toBeGreaterThan(2);
  expectLocked(crest, piece('target:1'));
  s.flush(160);
  expectLanding();
  expect(paths()).toHaveLength(12);
  const second = piece('crest:2');
  const name = second.data.Nickname;
  s.dropOn(crest, second);
  s.rotate(piece('offer:1:2'), 0, true, 'Red');
  expect(piece('crest:1').data.Nickname).toBe(name);
});

test('a bad drop locks until the crest is home', () => {
  deal();
  s.flush();
  const crest = piece('crest:1');
  s.dropOn(crest, piece('start'), 'White', 0);
  expectLocked(crest);
  s.flush(3);
  expectLocked(crest);
  s.game.onObjectRotate(crest, 180, 180, 'White', 180, 0);
  expect(ready()).toBe(false);
  s.flush();
  expectLanding();
});

test('the offer approach and the trade lock the original pieces', () => {
  deal();
  s.flush();
  const [first, second] = [piece('crest:1'), piece('crest:2')];
  const [target1, target2] = [piece('target:1'), piece('target:2')];
  s.dropOn(first, second, 'White', 0);
  const offer = piece('offer:1:2');
  expectLocked(offer, first);
  s.flush(3);
  expectLocked(offer, first);
  s.game.onObjectRotate(offer, 180, 180, 'White', 180, 0);
  expect(picks()).toEqual(assignments);
  s.flush();
  expect(offer.interactable && !offer.getLock()).toBe(true);
  s.flip(offer, 0);
  expectLocked(first, second, target1, target2);
  expect(offer.isDestroyed()).toBe(true);
  s.flush();
  expectLocked(target1, target2);
  for (const [key, medal] of [
    ['crest:1', second],
    ['crest:2', first],
    ['target:1', target2],
    ['target:2', target1],
  ] as const) {
    expect(piece(key).getGUID()).toBe(medal.getGUID());
  }
  swap(1, 2);
  expectLanding();
});

test('a reciprocal drop moves each crest to the other seat', () => {
  deal();
  s.flush();
  const [first, second] = [piece('crest:1'), piece('crest:2')];
  s.dropOn(first, second);
  s.dropOn(second, first, 'White', 0);
  expectLocked(first, second);
  s.flush();
  expect(piece('crest:1').getGUID()).toBe(second.getGUID());
  swap(1, 2);
  expectLanding();
});

test('the recipient can drop their crest on the incoming offer', () => {
  deal();
  s.flush();
  const [recipient, sender] = [piece('crest:1'), piece('crest:2')];
  s.dropOn(sender, recipient);
  expect(offers()).toEqual([[2, 1]]);
  expect(picks()).toEqual(assignments);
  s.dropOn(recipient, piece('offer:2:1'));
  expect(offers()).toHaveLength(0);
  expect(piece('crest:2').getGUID()).toBe(recipient.getGUID());
  swap(1, 2);
  expectLanding();
});

test('another player can accept the middle offer without disturbing other trades', () => {
  deal();
  s.flush();
  s.game.Player.Purple.seated = true;
  s.game.onPlayerChangeColor('Purple');
  const pending = [
    [2, 1],
    [3, 1],
    [4, 1],
    [3, 5],
    [5, 6],
  ];
  for (const [origin, target] of pending) {
    s.dropOn(piece(`crest:${origin}`), piece(`crest:${target}`));
  }
  expect(offers()).toEqual(expect.arrayContaining(pending));
  expect(offers()).toHaveLength(pending.length);
  const unrelated = piece('offer:5:6');
  s.dropOn(piece('crest:1'), piece('offer:3:1'), 'Purple');
  expect(offers()).toEqual([[5, 6]]);
  expect(unrelated.isDestroyed()).toBe(false);
  swap(1, 3);
  expectLanding();
});

test('another player can complete a reciprocal crest drop', () => {
  deal();
  s.flush();
  for (const color of ['Red', 'Orange'] as const) {
    s.game.Player[color].seated = true;
    s.game.onPlayerChangeColor(color);
  }
  const [first, second] = [piece('crest:1'), piece('crest:2')];
  s.dropOn(first, second, 'White');
  expect(offers()).toEqual([[1, 2]]);
  s.dropOn(second, first, 'Orange');
  expect(offers()).toHaveLength(0);
  swap(1, 2);
  expectLanding();
});

test('overlapping offers do not pick a trade by arrival order', () => {
  deal();
  s.flush();
  const recipient = piece('crest:1');
  for (const seat of [2, 3]) {
    s.dropOn(piece(`crest:${seat}`), recipient);
  }
  const [first, second] = [piece('offer:2:1'), piece('offer:3:1')];
  let p = second.getPosition();
  first.setPosition([p.x, p.y + 0.3, p.z]);
  s.dropOn(recipient, second);
  expect(offers()).toEqual([
    [2, 1],
    [3, 1],
  ]);
  expect(picks()).toEqual(assignments);

  /* A crest is an explicit choice even if a different offer covers it. */
  const sender = piece('crest:3');
  p = sender.getPosition();
  first.setPosition([p.x, p.y + 0.3, p.z]);
  s.dropOn(recipient, sender);
  expect(offers()).toHaveLength(0);
  swap(1, 3);
  expectLanding();
});

test('a ready during an offer cancels the flight', () => {
  deal();
  s.flush();
  const target = piece('crest:2');
  s.dropOn(piece('crest:1'), target, 'White', 3);
  const offer = piece('offer:1:2');
  expectLocked(offer);
  s.flip(target, 16);
  expect(offer.isDestroyed()).toBe(true);
  expectLocked(target);
  s.flush();
  expect(Object.keys(s.state().offers ?? {})).toHaveLength(0);
  expectLanding();
});

test('a second offer retargets the first midflight', () => {
  deal();
  s.flush();
  const target = piece('crest:3');
  s.dropOn(piece('crest:1'), target, 'White', 3);
  const first = piece('offer:1:3');
  s.dropOn(piece('crest:2'), target, 'White', 3);
  const second = piece('offer:2:3');
  expectLocked(first, second);
  s.flush(3);
  expectLocked(first, second);
  s.flush();
  for (const p of [first, second]) {
    expect(p.interactable && !p.getLock()).toBe(true);
  }
  const [p, q] = [first.getPosition(), second.getPosition()];
  expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeCloseTo(3.48, 7);
  expect(first.getScale().x).toBeCloseTo(1.54, 7);
  /* Only three seats have live offers. */
  expect(paths()).toHaveLength(15);
  s.dropOn(piece('crest:4'), target);
  expect(first.isDestroyed()).toBe(false);
  expect(first.getScale().x).toBeLessThan(1.54);
  s.turn(piece('offer:4:3'), 15);
  expect(first.getScale().x).toBeCloseTo(1.54, 7);
  s.flip(target);
  expect(paths()).toHaveLength(12);
});

type Token = [number, number, number, string];

function tradeTokens() {
  const found: Token[] = [];
  for (const p of s.objects()) {
    const tag = p.getGMNotes() as string;
    if (['dz:swap:offer:', 'dz:swap:target:', 'dz:swap:crest:'].some((prefix) => tag.startsWith(prefix))) {
      found.push([p.getPosition().x, p.getPosition().z, p.getScale().x, tag]);
    }
  }
  return found;
}

function expectPathClear(line: Data, pieces: Token[]) {
  const [a, b] = (line.points as Parameters<typeof axes>[0][]).map(axes);
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const length = Math.hypot(dx, dz);
  expect(length).toBeGreaterThan(4);
  for (const [x, z, radius, tag] of pieces) {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / length ** 2));
    const gap = Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz) - radius;
    expect(gap, tag).toBeGreaterThan(line.thickness / 2);
  }
}

test.each(Array.from({ length: 15 }, (_, i) => i + 2))(
  'the paths clear all crests and offers at a table of %i',
  (count) => {
    deal(count);
    s.flush();
    const target = piece(`crest:${count}`);
    for (let seat = 1; seat < count; seat += 1) {
      s.dropOn(piece(`crest:${seat}`), target);
    }
    const lines = paths();
    expect(lines).toHaveLength(3 * count);
    const found = tradeTokens();
    expect(found).toHaveLength(3 * count - 1);
    for (const line of lines) {
      expectPathClear(line, found);
    }
  }
);

test('a redraft takes two clicks and removes the trade paths', () => {
  deal();
  s.flush();
  const lines = piece('lines');
  expect(s.press(piece('redraft'), 'White', piece('crest:1'))).toBe(false);
  clickControl(s, 'dz:swap:redraft');
  expect(picks()).toEqual(assignments);
  expect(text('status')).toContain('Redraft again');
  clickControl(s, 'dz:swap:redraft');
  expect(lines.isDestroyed()).toBe(true);
  expect(stage()).toBe('draft');
});

test('the last ready flip starts play unless a crest reopens trading', () => {
  deal(2);
  s.flush();
  s.flip(piece('crest:1'));
  s.flip(piece('crest:2'), 30);
  expect(stage()).toBe('swap');
  s.flip(piece('crest:1'));
  expect(stage()).toBe('swap');
  s.flip(piece('crest:1'));
  expect(s.find('dz:map')).toBeDefined();
});

test('setup hides the trade controls until a seat change cancels the build', () => {
  deal(2);
  s.flush();
  s.flip(piece('crest:1'));
  s.flip(piece('crest:2'), 15);
  expect(text('help')).toContain('reopen');
  const web = s.game.WebRequest;
  const get = web.get;
  const requests: [string, unknown][] = [];
  web.get = (url: string, callback: unknown) => requests.push([url, callback]);
  clickControl(s, 'dz:swap:start', 'White', 12);
  expect(requests.length).toBeGreaterThan(0);

  const expectPaused = () => {
    expect(piece('crest:1').tooltip).toBe(false);
    for (const key of ['start', 'startTitle', 'redraft', 'back']) {
      expectLocked(piece(key));
      expect(piece(key).getPosition().y).toBeLessThan(0);
    }
    for (const key of ['how', 'reply', 'help', 'status']) {
      expect(text(key)).toBeFalsy();
    }
  };

  expectPaused();
  piece('start').destruct();
  s.flush(4);
  expectPaused();
  s.game.Player.Red.seated = true;
  s.game.onPlayerChangeColor('Red');
  web.get = get;
  for (const [url, callback] of requests) {
    get(url, callback);
  }
  s.flush();
  expectLanding();
  expect(piece('crest:1').tooltip).toBeTruthy();
  expect(text('help')).toContain('1 of 2 ready');
  expect(text('status')).toContain('Red');
});

describe('ready survives', () => {
  test.each(['repair', 'holding'])('%s', (action) => {
    deal(2);
    s.flush();
    s.flip(piece('crest:1'));
    s.flip(piece('crest:2'), 15);
    if (action === 'repair') {
      piece('start').destruct();
    } else {
      const crest = piece('crest:1');
      crest.held_by_color = 'White';
      clickControl(s, 'dz:swap:start', 'White', 80);
      expect(stage()).toBe('swap');
      crest.held_by_color = undefined;
    }
    s.flush();
    expect(s.find('dz:map')).toBeDefined();
  });
});

test('starting play removes the trade paths and keeps the seat inlays', () => {
  deal(2);
  s.flush();
  const lines = piece('lines');
  s.flip(piece('crest:1'));
  s.flip(piece('crest:2'), 20);
  expect(text('reply')).toBeFalsy();
  clickControl(s, 'dz:swap:start');
  expect(lines.isDestroyed()).toBe(true);
  const inlays = s.objects().filter((o) => {
    const tag = o.getGMNotes() as string;
    return tag.startsWith('dz:inlay:') && tag !== 'dz:inlay:rim';
  });
  expect(inlays).toHaveLength(2);
});

test('sixteen seats finish within five seconds at thirty frames a second', () => {
  deal(16, 30);
  s.flush(150);
  expectLanding();
});

test('the deal reuses single-face medals and locks in multi-state variants', () => {
  deal(16);
  s.flush();
  for (const [seat, faction] of Object.entries(assignments)) {
    const [guid, radius, lines] = drafts[faction];
    expect(lines).toBeGreaterThan(0);
    const crest = piece(`crest:${seat}`);
    if (faction === 'a'.repeat(32)) {
      expect(crest.getGUID()).not.toBe(guid);
    } else {
      expect(crest.getGUID()).toBe(guid);
    }
    expect(crest.getStateId()).toBe(-1);
    expect(Object.keys(crest.getVectorLines() ?? {})).toHaveLength(0);
    const scale = crest.getScale();
    expect(scale.x).toBeGreaterThan(radius);
    expect(scale.x).toBeCloseTo(2.05, 7);
    expect(scale.z).toBe(scale.x);
    expect(scale.y).toBe(1);
  }
});

test('loading during the deal skips the reveal', () => {
  deal();
  s.flush(81);
  const saved = s.save();
  s.discardCallbacks();
  s.start();
  s.game.onLoad(saved);
  s.flush(8);
  expectLanding();
});

test('a missing tile cancels the old callbacks', () => {
  deal();
  s.flush(76);
  piece('crest:1').destruct();
  s.flush(3);
  expectLanding();
  s.flush();
  expectLanding();
});
