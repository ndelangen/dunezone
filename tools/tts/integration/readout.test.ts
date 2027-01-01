/* Ported from test-readout.py: the printed troop faces on the battle wheel. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleTable } from './battle';
import type { BattleTable } from './battle';
import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';
import { responses, staticUrl } from './session';

function factions() {
  const fixtures = responses();
  const amber = fixtures['factions/' + 'a'.repeat(32)];
  amber.data.leaders = [{ memberId: 'captain', name: 'Captain' }];
  amber.leaders = [{ memberId: 'captain', front: '/published/leaders/captain/leader.jpg?v=one' }];
  const guard = amber.data.troops[0];
  const front = guard.faces[0];
  guard.hasBack = true;
  guard.faces.push({ ...front, name: 'Scout', side: 'back' });
  amber.troops[0].back = '/published/faction-troops/v/scout.jpg?v=two';
  for (const name of ['Ranger', 'Pilot', 'Warden']) {
    amber.data.troops.push({ troopId: name, name, count: 4, faces: [{ ...front, name }] });
    amber.troops.push({ troopId: name, front: `/published/faction-troops/v/${name}.jpg` });
  }
  fixtures['factions/' + 'b'.repeat(32)].troops[0].front = '/published/faction-troops/b/guard.jpg';
  return fixtures;
}

let t: BattleTable;
let b: BattleStage;
let wheel: FakeObject;
let rim: string;
/* Record spawns too. A temporary copy of a private selection would still give it away. */
let prints: string[];
let delayed: string | undefined;

beforeEach(() => {
  t = createBattleTable('advanced', false, factions());
  b = createBattleStage(t);
  wheel = t.wheel;
  /* TTS exposes the saved child mesh as an attachment. The fake only registers children added through addAttachment. */
  const child = wheel.data.ChildObjects[0] as Data;
  rim = child.CustomMesh.MeshURL;
  if (rim !== staticUrl('/obj/wheel/rim.obj')) {
    throw new Error(`The wheel rim is ${rim}.`);
  }
  wheel.addAttachment(t.s.spawnObjectData({ data: child }));
  prints = [];
  delayed = undefined;
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (p: { data: Data; callback_function?: (o: FakeObject) => void }) => {
    const tag = (p.data.GMNotes ?? '') as string;
    if (tag.startsWith('dz:readout:')) {
      prints.push(tag);
      if (tag === delayed) {
        const tile = spawn({ data: p.data });
        t.s.wait(() => p.callback_function?.(tile), 150);
        return tile;
      }
    }
    return spawn(p);
  };
});

afterEach(() => {
  t.s.uninstall();
});

function reload() {
  const saved = t.state();
  t.s.discardCallbacks();
  t.load(saved);
}

function dial(index: number, count = 1, owner: PlayerColor = 'White') {
  expect(t.g.onObjectNumberTyped(t.s.find(`dz:dial:${owner}:${index}`), owner, count)).toBe(true);
}

const attachments = (piece: FakeObject) =>
  (Object.values(piece.getAttachments() as Data) as Data[]).map((a) => [a.gm_notes, a.url] as [string, string]);
const sorted = <T>(list: T[]) => [...list].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
const display = (owner: PlayerColor = 'White') => t.s.find(`dz:reveal:${owner}:advanced`);
const displays = (owner: PlayerColor = 'White') =>
  t.s.objects().filter((o) => o.getGMNotes() === `dz:reveal:${owner}:advanced`);

/* Both sides claim and mark ready on the battle panel. The countdown then reveals both plans. */
function ready() {
  b.claim();
  b.flip('left');
  b.flip('right', 'Red', 0);
  expect(t.state().battle.stage).toBe('countdown');
}

/* Runs the clock until the plans are committed, before the crests turn to disclose them. */
function launch() {
  ready();
  while (!t.state().wheels.White.opening) {
    t.s.flush(1);
  }
}

function reveal(duration?: number) {
  launch();
  t.s.flush(duration);
  return display();
}

function resolve() {
  b.flip('control');
  t.s.flush();
  expect(t.state().battle).toBeUndefined();
}

/* The private wheel keeps only its rim. The printed faces belong to the public display. */
function expectFaces(piece: FakeObject | undefined, indices: number[] = [], loose: string[] = []) {
  expect(attachments(wheel)).toEqual([['dz:wheel-rim', rim]]);
  const expected = indices.map(
    (i) => [`dz:readout:White:${i}`, t.s.find(`dz:dial:White:${i}`).data.CustomImage.ImageURL] as [string, string]
  );
  expect(piece ? sorted(attachments(piece)) : []).toEqual(sorted(expected));
  const waiting = t.s
    .objects()
    .map((o) => o.getGMNotes() as string)
    .filter((tag) => tag.startsWith('dz:readout:'));
  expect(waiting.sort()).toEqual([...loose].sort());
}

test("only the reveal prints each player's faces", () => {
  dial(2, 3);
  dial(4);
  dial(0, 2);
  dial(1, 1, 'Red');
  expect(wheel.data.Description).not.toContain('Scout');
  launch();
  expect(prints).toHaveLength(0);
  expectFaces(undefined);
  t.s.flush();
  const face = display();
  expectFaces(face, [2, 4]);
  expect(prints.sort()).toEqual(['dz:readout:Red:1', 'dz:readout:White:2', 'dz:readout:White:4']);
  expect(face.data.Description).toContain('3 Scout (back)');
  /* Only the total strength. */
  expect((face.xml as string).split('>3<')).toHaveLength(2);
  expect(face.xml).toContain('>2/3<');
  const label = [...parseXml(face.xml).querySelectorAll('Text')].find((node) => node.textContent === 'supported')!;
  expect(label.getAttribute('fontSize')).toBe('34');
  expect(label.getAttribute('position')!.split(' ')[0]).toBe('80');
  expect(attachments(display('Red'))).toEqual([
    ['dz:readout:Red:1', t.s.find('dz:dial:Red:1').data.CustomImage.ImageURL],
  ]);
  resolve();
  expect(displays()).toHaveLength(0);
  expect(displays('Red')).toHaveLength(0);
  expectFaces(undefined);
  expect(wheel.data.Description).not.toContain('Scout');
});

test('a selected leader stays physical beside the private troop readout', () => {
  const redHome = t.s.find('dz:wheel:Red:advanced').getPosition();
  wheel.setPosition([-redHome.x, redHome.y, -redHome.z]);
  const leader = t.s.find('Captain');
  wheel.zones = [t.private];
  leader.zones = wheel.zones;
  dial(1);
  dial(3);
  const faces = () => [...parseXml(wheel.xml).querySelectorAll('Image')];
  const before = faces().map((face) => face.getAttribute('image'));
  expect(before).toHaveLength(2);
  t.s.dropOn(leader, wheel, 'White');
  expect((t.state().plans.White as Data[]).map((entry) => entry.guid)).toEqual([leader.getGUID()]);
  expect(faces().map((face) => face.getAttribute('image'))).toEqual(before);
  for (const face of faces()) {
    expect(face.getAttribute('visibility')).toBe('White');
    expect(face.getAttribute('raycastTarget')).toBe('false');
  }
});

function partialReveal() {
  dial(1);
  dial(2);
  dial(3);
  delayed = 'dz:readout:White:2';
  const face = reveal(60);
  expectFaces(face, [1, 3], [delayed]);
  expect(t.s.find(delayed).getPosition().y).toBe(-2);
  delayed = undefined;
  return face;
}

test('a reload rebuilds only the missing print', () => {
  partialReveal();
  reload();
  expectFaces(display(), [1, 2, 3]);
  const count = prints.length;
  expect(prints.at(-1)).toBe('dz:readout:White:2');
  reload();
  expectFaces(display(), [1, 2, 3]);
  expect(prints).toHaveLength(count);
  resolve();
  expectFaces(undefined);
});

test('a late print cannot join a new plan', () => {
  partialReveal();
  resolve();
  dial(4);
  expectFaces(reveal(), [4]);
});

test('a reset discards a late print', () => {
  partialReveal();
  resolve();
  expectFaces(undefined);
  reload();
  expectFaces(undefined);
});

test('a reload during the reveal finishes it once', () => {
  t.plan();
  launch();
  expect(t.state().wheels.White.opening).toBeTruthy();
  expect(prints).toHaveLength(0);
  reload();
  t.s.flush();
  expect(displays()).toHaveLength(1);
  expectFaces(display(), [1]);
  expect(prints.filter((tag) => tag.startsWith('dz:readout:White:'))).toEqual(['dz:readout:White:1']);
});

test('four faces show separate counts and support on the wheel', () => {
  [2, 1, 3, 1].forEach((count, i) => dial(i + 1, count));
  dial(0, 3);
  const ui = parseXml(wheel.xml);
  expect(
    [...ui.querySelectorAll('Image')].map((face) => face.getAttribute('position')!.split(' ').slice(0, 2))
  ).toEqual([25, -21, -67, -113].map((y) => ['-152', String(y)]));
  expect((wheel.xml as string).split('>supported<')).toHaveLength(5);
  const fractions = [...ui.querySelectorAll('Text')].filter((node) => node.textContent!.includes('/'));
  expect(fractions.length).toBeGreaterThan(0);
  expect(fractions.every((node) => node.getAttribute('position')!.startsWith('-80 '))).toBe(true);
  const face = reveal();
  expectFaces(face, [1, 2, 3, 4]);
  expect(face.xml).not.toContain('>7 troops<');
  for (const name of ['2 Guard', '1 Scout (back)', '3 Ranger', '1 Pilot']) {
    expect(face.data.Description).toContain(name);
  }
  reload();
  expectFaces(display(), [1, 2, 3, 4]);
});

test('five faces keep the breakdown in the revealed wheel description', () => {
  for (let i = 1; i <= 5; i += 1) {
    dial(i);
  }
  expect(wheel.xml).toContain('>5 troops<');
  expect(wheel.data.Description).not.toContain('Warden');
  const face = reveal();
  expect(face.xml).toContain('>5 troops<');
  expect(face.data.Description).toContain('1 Warden');
  expectFaces(face);
});
