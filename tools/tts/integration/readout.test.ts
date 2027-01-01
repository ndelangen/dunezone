/* Ported from test-readout.py: the printed troop faces on the battle wheel. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleTable } from './battle';
import type { BattleTable } from './battle';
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
let wheel: FakeObject;
let rim: string;
/* Record spawns too. A temporary copy of a private selection would still give it away. */
let prints: string[];
let delayed: string | undefined;

beforeEach(() => {
  t = createBattleTable('advanced', false, factions());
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

function expectFaces(indices: number[] = [], loose: string[] = []) {
  const expected: [string, string][] = [['dz:wheel-rim', rim]];
  for (const i of indices) {
    expected.push([`dz:readout:White:${i}`, t.s.find(`dz:dial:White:${i}`).data.CustomImage.ImageURL]);
  }
  expect(sorted(attachments(wheel))).toEqual(sorted(expected));
  const waiting = t.s
    .objects()
    .map((o) => o.getGMNotes() as string)
    .filter((tag) => tag.startsWith('dz:readout:'));
  expect(waiting.sort()).toEqual([...loose].sort());
}

test("only the reveal prints each player's faces", () => {
  const other = t.s.find('dz:wheel:Red:advanced');
  const redHome = other.getPosition();
  wheel.setPosition([-redHome.x, redHome.y, -redHome.z]);
  wheel.zones = [t.private];
  dial(2, 3);
  dial(4);
  dial(0, 2);
  dial(1, 1, 'Red');
  t.s.flip(wheel);
  expectFaces();
  wheel.zones = [];
  wheel.setPosition([0, 0.9, 0]);
  other.setPosition([5, 0.9, 0]);
  t.s.flip(wheel);
  reload();
  expect(wheel.xml).toContain('>SEALED<');
  expect(wheel.data.Description).not.toContain('Scout');
  t.s.rotate(other, 0, true, 'Red', 1);
  expect(prints).toHaveLength(0);
  expectFaces();
  t.s.flush();
  expectFaces([2, 4]);
  expect(wheel.data.Description).toContain('3 Scout (back)');
  /* Only the total strength. */
  expect((wheel.xml as string).split('>3<')).toHaveLength(2);
  expect(wheel.xml).toContain('>2/3<');
  const label = [...parseXml(wheel.xml).querySelectorAll('Text')].find((node) => node.textContent === 'supported')!;
  expect(label.getAttribute('fontSize')).toBe('34');
  expect(label.getAttribute('position')!.split(' ')[0]).toBe('80');
  expect(attachments(other)).toEqual([['dz:readout:Red:1', t.s.find('dz:dial:Red:1').data.CustomImage.ImageURL]]);
  t.s.flip(wheel);
  expectFaces();
  expect(wheel.xml).toBe('');
  expect(wheel.data.Description).not.toContain('Scout');
  expect(attachments(other)).toHaveLength(1);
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
  t.s.flip(wheel, 60);
  expectFaces([1, 3], [delayed]);
  expect(t.s.find(delayed).getPosition().y).toBe(-2);
  delayed = undefined;
}

test('a reload rebuilds only the missing print', () => {
  partialReveal();
  reload();
  expectFaces([1, 2, 3]);
  expect(prints).toHaveLength(4);
  expect(prints[3]).toBe('dz:readout:White:2');
  reload();
  expectFaces([1, 2, 3]);
  expect(prints).toHaveLength(4);
  t.s.flip(wheel);
  expectFaces();
});

test('a late print cannot join a new plan', () => {
  partialReveal();
  t.s.flip(wheel, 0);
  dial(4);
  t.s.flip(wheel);
  expectFaces([4]);
});

test('a reset discards a late print', () => {
  partialReveal();
  t.s.flip(wheel);
  expectFaces();
  reload();
  expectFaces();
});

test('a reload during the flip finishes the reveal once', () => {
  t.plan();
  t.s.flip(wheel, 1);
  expect(t.state().wheels.White.opening).toBeTruthy();
  expectFaces();
  reload();
  expectFaces([1]);
  expect(prints).toHaveLength(1);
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
  t.s.flip(wheel);
  expectFaces([1, 2, 3, 4]);
  expect(wheel.xml).not.toContain('>7 troops<');
  for (const name of ['2 Guard', '1 Scout (back)', '3 Ranger', '1 Pilot']) {
    expect(wheel.data.Description).toContain(name);
  }
  reload();
  expectFaces([1, 2, 3, 4]);
});

test('five faces keep the breakdown in the revealed wheel description', () => {
  for (let i = 1; i <= 5; i += 1) {
    dial(i);
  }
  expect(wheel.xml).toContain('>5 troops<');
  expect(wheel.data.Description).not.toContain('Warden');
  t.s.flip(wheel);
  expect(wheel.xml).toContain('>5 troops<');
  expect(wheel.data.Description).toContain('1 Warden');
  expectFaces();
});
