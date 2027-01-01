/* Ported from test-beacon.py: the moving battle marker and reloads. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { axes } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let play: Data;
let phase: Data;
let beacon: Data;
let coin: FakeObject;
let sample: Data | undefined;

const hover = (p: Data) => {
  sample = p;
  return 0.693;
};

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  const g = s.game;
  g.Time = {
    get time() {
      return s.now() / 60;
    },
  };
  g.Player.White.getPointerPosition = () => g.Player.White.pointer;
  sample = undefined;
  const spawn = g.spawnObjectData;
  g.spawnObjectData = (params: Data) => {
    const piece = spawn(params) as FakeObject;
    const component = () => {
      const c: Data = { enabled: true };
      c.set = (key: string, value: unknown) => {
        c[key] = value;
      };
      return c;
    };
    if ((params.data.GMNotes ?? '').startsWith('dz:beacon:')) {
      [piece.mesh, piece.collider] = [component(), component()];
      piece.getComponent = (kind: string) => (kind === 'MeshRenderer' ? piece.mesh : undefined);
      piece.getComponentsInChildren = () => [piece.collider];
    }
    return piece;
  };
  const board = s.spawnObjectData({ data: { GMNotes: 'dz:map' } }) as FakeObject;
  const phases = responses().catalogue.phases as Data[];
  /* Exercise the second group of phase medallions. */
  const index = 11 + phases.findIndex((entry) => entry.id === 'battle');
  play = {
    map: board.getGUID(),
    phases: [...Array.from({ length: 11 }, () => ({ ...phases[0] })), ...phases],
    phaseStep: index,
  };
  reload();
  coin = s.find(`dz:phase:${(index % 11) + 1}`);
});

afterEach(() => {
  s.uninstall();
});

function reload() {
  s.discardCallbacks();
  s.start();
  ({ Phase: phase, Beacon: beacon } = s.modules());
  phase.start(play);
}

const session = () => s.session();
const parts = () => s.objects().filter((p) => (p.getGMNotes() as string).startsWith('dz:beacon'));
const tags = (pieces: FakeObject[]) => pieces.map((p) => p.getGMNotes() as string).sort((a, b) => a.localeCompare(b));
const lines = (piece: FakeObject) => Object.values(piece.lines ?? {}) as Data[];
const firstY = (piece: FakeObject) => axes(lines(piece)[0].points[0])[1];

function expectInert(piece: FakeObject) {
  expect(piece.getLock()).toBeTruthy();
  expect(piece.interactable).toBe(false);
  expect(piece.data.DragSelectable).toBe(false);
  expect(piece.data.Hands).toBe(false);
  expect(piece.getPosition().y).toBeGreaterThan(0);
  expect(piece.collider.enabled).toBe(false);
  if (piece.type === 'BlockSquare') {
    expect(piece.data.ColorDiffuse.a).toBe(0);
    expect(piece.mesh.enabled).toBe(false);
  }
}

function expectOverCoin() {
  const home = coin.getPosition();
  const disc = s.find('dz:beacon');
  const expected = disc.getLock() ? ['dz:beacon'] : ['dz:beacon', 'dz:beacon:scan', 'dz:beacon:projection'];
  expect(tags(parts())).toEqual([...expected].sort((a, b) => a.localeCompare(b)));
  for (const piece of parts()) {
    expect(piece.getPosition().x).toBeCloseTo(home.x, 7);
    expect(piece.getPosition().z).toBeCloseTo(home.z, 7);
  }
  expect(disc.getPosition().y).toBeGreaterThan(home.y);
  return disc;
}

function show() {
  beacon.show(play, hover);
  s.flush(45);
  return expectOverCoin();
}

function targetInnerRadius() {
  const target = s.find('dz:beacon:target');
  return Math.min(
    ...lines(target).flatMap((line) =>
      (Object.values(line.points) as Data[]).map((p) => {
        const [x, , z] = axes(p);
        return Math.hypot(x, z);
      })
    )
  );
}

function carry(disc: FakeObject) {
  s.game.Player.White.pointer = { x: 2.125, y: 2.2, z: 3.25 };
  disc.setPosition([2, 1.8, 3]);
  expect(beacon.pick(disc, 'White')).toBe(true);
  s.flush(5);
}

function expectProjected(x: number, z: number, names: string[]) {
  for (const name of names) {
    const piece = s.find('dz:beacon:' + name);
    expectInert(piece);
    const p = piece.getPosition();
    expect(p.x, name).toBeCloseTo(x, 7);
    expect(p.z, name).toBeCloseTo(z, 7);
    expect(p.y + firstY(piece), name).toBeCloseTo(0.693, 7);
  }
}

const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

test('the tracker rises and the projection animates', () => {
  beacon.show(play, hover);
  const disc = expectOverCoin();
  const [start, home] = [disc.getPosition(), coin.getPosition()];
  expect(coin.getLock()).toBeFalsy();
  expect(s.find('dz:phase:1').getLock()).toBeTruthy();
  expect(disc.getLock()).toBeTruthy();
  expect(disc.interactable).toBeFalsy();
  s.flush(15);
  expectOverCoin();
  expect(disc.getPosition().y).toBeGreaterThan(start.y);
  s.flush(30);
  expectOverCoin();
  expect(disc.interactable).toBeTruthy();
  expect(disc.getLock()).toBeFalsy();
  expect(disc.use_gravity).toBe(false);
  expect(disc.getPosition().y).toBeGreaterThan(home.y + 1.4);
  expect(sample).toBeUndefined();
  const scan = s.find('dz:beacon:scan');
  const beam = s.find('dz:beacon:projection');
  expectInert(beam);
  expect(lines(beam)).toHaveLength(4);
  expect(beam.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/battle/projection.obj'));
  expect(beam.data.CustomMesh.CastShadows).toBe(false);
  expect(beam.data.ColorDiffuse.a).toBeGreaterThan(0);
  expect(beam.data.ColorDiffuse.a).toBeLessThan(0.5);
  expect(lines(scan)).toHaveLength(1);
  expectInert(scan);
  const [angle, height] = [disc.getRotation().y, scan.getPosition().y];
  s.flush(12);
  expect(disc.getRotation().y).not.toBe(angle);
  expect(scan.getPosition().y).toBeLessThan(height);
  for (let i = 0; i < 90; i += 1) {
    s.flush(1);
    const y = scan.getPosition().y + firstY(scan);
    expect(y).toBeGreaterThan(home.y + 0.1);
    expect(y).toBeLessThan(disc.getPosition().y - 0.07);
    expect(beam.getRotation().y).toBeCloseTo(disc.getRotation().y, 7);
    expect(beam.getPosition().y + beam.getScale().y).toBeCloseTo(disc.getPosition().y - 0.08, 7);
    const along = (y - beam.getPosition().y) / beam.getScale().y;
    expect(scan.getScale().x).toBeCloseTo(0.81 - 0.36 * along, 7);
  }
});

test('the translucent lens has one face and an open sight', () => {
  const disc = show();
  const tint = disc.data.ColorDiffuse;
  expect(tint.a).toBeGreaterThan(0);
  expect(tint.a).toBeLessThan(0.5);
  expect(tint.r).toBeLessThan(tint.g);
  expect(tint.g).toBeLessThan(tint.b);
  for (const line of lines(disc)) {
    expect(line.color.b).toBeGreaterThan(line.color.r);
    for (const point of Object.values(line.points) as Data[]) {
      const [x, y, z] = axes(point);
      expect(y).toBeGreaterThan(0.115);
      expect(Math.hypot(x, z) - line.thickness / 2).toBeGreaterThan(0.03);
    }
  }
});

test('a late projection collider is disabled, or cancelled on pickup', () => {
  let finishLoad: () => void = () => undefined;
  let loaded: () => boolean = () => false;
  s.game.Wait.condition = (callback: () => void, ready: () => boolean, timeout?: number) => {
    expect(timeout).toBeUndefined();
    [finishLoad, loaded] = [callback, ready];
  };
  for (const pickup of [false, true]) {
    const disc = show();
    const beam = s.find('dz:beacon:projection');
    beam.getComponentsInChildren = () => [];
    expect(loaded(), String(pickup)).toBe(false);
    if (pickup) {
      carry(disc);
      expect(beam.isDestroyed()).toBe(true);
      beam.getComponentsInChildren = () => {
        throw new Error('destroyed');
      };
    } else {
      beam.collider.enabled = true;
      beam.getComponentsInChildren = () => [beam.collider];
    }
    expect(loaded()).toBe(true);
    finishLoad();
    expect(beam.collider.enabled).toBe(false);
  }
});

test('the idle motion starts at the end of the rise, even late in a session', () => {
  s.flush(480);
  beacon.show(play, hover);
  s.flush(34);
  const disc = expectOverCoin();
  expect(disc.getRotation().y).toBeCloseTo(0, 7);
  expect(disc.getPosition().y).toBeCloseTo(coin.getPosition().y + 0.099 + 1.52, 7);
});

test('the beacon tracks the visible battle coin across pages and turns', () => {
  /* A homebrew track can have a second Battle at a different slot on page one. */
  play.phases[1] = play.phases[play.phaseStep];
  const secondPage = play.phaseStep as number;
  for (const [index, slot] of [
    [1, 2],
    [secondPage, secondPage - 11 + 1],
    [play.phases.length + 1, 2],
  ]) {
    play.phaseStep = index;
    phase.start(play);
    coin = s.find(`dz:phase:${slot}`);
    expect(coin.getLock(), String(index)).toBeFalsy();
    show();
  }
});

test('the turn keys reach the battle coin only while the beacon is idle', () => {
  const disc = show();
  session().session.state.play = play as never;
  const requests: [string, string, number][] = [];
  session().events.request = ((_play: Data, target: FakeObject, color: string, delta: number) =>
    requests.push([target.getGUID(), color, delta])) as never;
  for (const spin of [-15, 15]) {
    expect(s.game.tryObjectRotate(disc, spin, 0, 'White', 0, 0)).toBe(false);
  }
  expect(requests).toEqual([-1, 1].map((direction) => [coin.getGUID(), 'White', direction]));
  carry(disc);
  for (const spin of [-15, 15]) {
    expect(s.game.tryObjectRotate(disc, spin, 0, 'White', 0, 0)).toBe(false);
  }
  expect(requests).toHaveLength(2);
});

test('the beacon turns the replacement coin', () => {
  session().session.state.play = play as never;
  const disc = show();
  const tag = coin.getGMNotes();
  coin.destruct();
  s.flush(3);
  coin = s.find(tag);
  expect(expectOverCoin().getGUID()).toBe(disc.getGUID());
  const requests: string[] = [];
  session().events.request = ((_play: Data, target: FakeObject) => requests.push(target.getGUID())) as never;
  expect(s.game.tryObjectRotate(disc, 15, 0, 'White', 0, 0)).toBe(false);
  expect(requests).toEqual([coin.getGUID()]);
});

test('a drag projects one target at the pointer every frame', () => {
  const disc = show();
  expect(lines(disc).length).toBeGreaterThan(0);
  disc.setPosition([8, 4, -2]);
  const player = s.game.Player.White;
  player.pointer = { x: -5, y: 2, z: 4 };
  expect(beacon.pick(disc, 'White')).toBe(true);
  expect(targetInnerRadius()).toBeLessThan(0.1);
  expect(lines(disc)).toHaveLength(0);
  expect(Object.values(disc.hidden)).toContain('White');
  expect(Object.values(disc.hidden)).toContain('Red');
  expect(disc.getLock()).toBeFalsy();
  expect(tags(parts())).toEqual(['dz:beacon', 'dz:beacon:dashes', 'dz:beacon:target']);
  const dashes = s.find('dz:beacon:dashes');
  expect(lines(dashes)).toHaveLength(12);
  const angle = dashes.getRotation().y;
  const layers = ['target', 'dashes'];
  expectProjected(-5, 4, layers);
  for (let i = 1; i < 8; i += 1) {
    player.pointer = { x: -5 + i, y: 2, z: 4 - i };
    s.flush(1);
    expectProjected(-5 + i, 4 - i, layers);
  }
  expect(dashes.getRotation().y).not.toBe(angle);
  expect(disc.getPosition().x).toBe(8);
});

test('a drag falls back to the disc when the pointer is unavailable', () => {
  const disc = show();
  disc.setPosition([-3, 2, 7]);
  expect(beacon.pick(disc, 'White')).toBe(true);
  expectProjected(-3, 7, ['target', 'dashes']);
  expect(copy(beacon.drop(disc, 'White'))).toEqual({ x: -3, y: 0.693, z: 7 });
});

test('a handoff uses the pointer of the player who drops the marker', () => {
  const disc = show();
  carry(disc);
  s.game.Player.Red.getPointerPosition = () => ({ x: 3, y: 1, z: -2 });
  expect(copy(beacon.drop(disc, 'Red'))).toEqual({ x: 3, y: 0.693, z: -2 });
});

test('a drop uses the pointer and dissolves without touching troops', () => {
  const disc = show();
  expect(beacon.pick(coin, 'White')).toBeFalsy();
  expect(beacon.drop(coin, 'White')).toBeUndefined();
  carry(disc);
  expect(sample!.x).toBe(2.125);
  expect(sample!.z).toBe(3.25);
  expect(s.find('dz:beacon:target').getPosition().x).toBe(2.125);
  s.game.Player.White.pointer = { x: 1.1, y: 2, z: -0.3 };
  const point = beacon.drop(disc, 'White');
  expect(copy(point)).toEqual({ x: 1.1, y: 0.693, z: -0.3 });
  beacon.mark(point);
  expect(disc.isDestroyed()).toBe(true);
  expectProjected(1.1, -0.3, ['target', 'iris']);
  s.flush(9);
  expectProjected(1.1, -0.3, ['target', 'iris']);
  s.flush(14);
  const remaining = parts();
  expect(remaining).toHaveLength(1);
  const [target] = remaining;
  expectInert(target);
  expect(target.getGMNotes()).toBe('dz:beacon:target');
  expect(target.getPosition().x).toBe(1.1);
  expect(target.getPosition().z).toBe(-0.3);
  expect(target.getPosition().y + firstY(target)).toBeCloseTo(0.693, 7);
  const width = lines(target)[0].thickness;
  s.flush(10);
  expect(lines(target)[0].thickness).toBeLessThan(width);
  expect(lines(target)[0].color.a).toBeLessThan(1);
  s.flush();
  expect(parts()).toEqual([]);
  expect(coin.isDestroyed()).toBe(false);
});

test('a reload returns a carried beacon and removes a landed one', () => {
  const first = show();
  carry(first);
  reload();
  const second = show();
  expect(first.isDestroyed()).toBe(true);
  carry(second);
  const point = beacon.drop(second, 'White');
  beacon.mark(point);
  s.flush(8);
  reload();
  beacon.mark(point);
  s.flush();
  expect(parts()).toEqual([]);
});

test('a new battle supersedes a fading target', () => {
  const disc = show();
  carry(disc);
  beacon.mark(beacon.drop(disc, 'White'));
  s.flush(28);
  const next = show();
  carry(next);
  beacon.hide();
  s.flush();
  expect(parts()).toEqual([]);
});

test('a failed drop and a phase exit cancel old animations', () => {
  const first = show();
  carry(first);
  beacon.drop(first, 'White');
  beacon.show(play, hover);
  s.flush(8);
  expect(first.isDestroyed()).toBe(true);
  expectOverCoin();
  play.phaseStep += 1;
  phase.refresh(play);
  beacon.show(play, hover);
  s.flush();
  expect(parts()).toEqual([]);
  expect(coin.getLock()).toBeTruthy();
});
