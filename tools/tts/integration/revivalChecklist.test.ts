/* Ported from test-revival-checklist.py: the revival checklist, crest actions and progress across reloads. */
import { afterEach, expect, test } from 'vite-plus/test';

import { isEmpty } from './auction';
import type { Data } from './fakeTable';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';
import { staticUrl } from './session';

let t: RevivalTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function start(rule: string | null = '2 forces', multiple = false, count = 2) {
  t?.s.uninstall();
  t = createRevivalTable().start(rule, multiple, count);
  return t;
}

const coin = (r: RevivalTable) => r.s.find('dz:revival:coin');

test('a manual mark and a pass can be corrected without moving troops', () => {
  const r = start('0 troops');
  const crest = r.s.find('dz:order:1');
  r.take();
  crest.menu['Mark as revived']('White');
  r.expectStatus('Taken');
  const undo = coin(r).menu['Undo revival mark (White)'];
  undo('Grey');
  r.expectStatus('Taken');
  undo('Red');
  r.expectStatus('Pending');
  crest.menu.Pass('White');
  r.expectStatus('Passed');
  r.reload();
  r.expectStatus('Passed');
  coin(r).menu['Undo pass (White)']('White');
  r.expectStatus('Pending');
  expect(r.quantity()).toBe(2);
});

test('any participant can pass or mark for another faction', () => {
  const r = start('2 forces', false, 3);
  const red = r.s.find('dz:order:2');
  red.menu.Pass('Grey');
  red.menu['Mark as revived']('Grey');
  r.expectStatus('Pending', 2);
  red.menu.Pass('Orange');
  r.expectStatus('Passed', 2);
  r.expectStatus('Pending', 3);
  coin(r).menu['Undo pass (Red)']('White');
  r.expectStatus('Pending', 2);
  r.take('Grey');
  r.g.Player.Red.seated = false;
  r.take('Red');
  expect(r.quantity(2)).toBe(2);
  red.menu['Mark as revived']('Red');
  r.expectStatus('Pending', 2);
  red.menu['Mark as revived']('Orange');
  r.expectStatus('Taken', 2);
  expect(r.quantity(2)).toBe(2);
  expect(r.quantity()).toBe(2);
});

test('a locked crest ignores turn, flip and number inputs', () => {
  const r = start();
  const crest = r.s.find('dz:order:1');
  const initial = crest.getRotation();
  for (const action of [
    () => r.s.turn(crest, 15),
    () => r.s.flip(crest),
    () => r.g.onObjectNumberTyped(crest, 'White', 2),
  ]) {
    action();
    r.s.flush();
    r.expectStatus('Pending');
    expect(r.quantity()).toBe(2);
    expect(isEmpty(r.play.turns.done)).toBe(true);
    expect([crest.getRotation().y, crest.getRotation().z]).toEqual([initial.y, initial.z]);
  }
  expect(crest.data.Description).toBeTruthy();
  expect(r.pendingSeats()).toBe('1,2');
});

test('a reload removes the old underlay and seats locked crests on the felt', () => {
  const r = start();
  const token = r.s.find('dz:order:1');
  expect(token.getVectorLines()).toHaveLength(0);
  token.setVectorLines([
    { loop: true, thickness: 0.135, points: Array.from({ length: 48 }, () => ({})) },
    { loop: false, thickness: 0.02, points: [{}, {}] },
  ]);
  token.setPosition([0, 0.58, 20.36]);
  r.reload();
  expect(token.getVectorLines()).toHaveLength(1);
  expect(token.getVectorLines()[0].thickness).toBeCloseTo(0.02, 7);
  expect(token.getPosition().y).toBeCloseTo(0.5, 7);
});

test('old crest callbacks cannot mark a replacement or a later revival', () => {
  const r = start();
  let crest = r.s.find('dz:order:1');
  const mark = crest.menu['Mark as revived'];
  crest.destruct();
  r.s.flush();
  mark('White');
  r.expectStatus('Pending');
  crest = r.s.find('dz:order:1');
  const oldPass = crest.menu.Pass;
  r.step(2);
  oldPass('White');
  expect(r.play.revival.claims['1']).toBeUndefined();
  r.step(4);
  expect(r.s.find('dz:order:1').getGUID()).toBe(crest.getGUID());
  oldPass('White');
  r.expectStatus('Pending');
  crest.menu.Pass('White');
  r.expectStatus('Passed');
});

test('the title counts factions still to revive after an undo and a reload', () => {
  const r = start('2 forces', false, 5);
  const title = () => {
    const label = r.s.find('dz:phase:title');
    const p = label.getPosition();
    expect([p.x, p.y, p.z]).toEqual([0, 0.56, 20.36]);
    return label.data.Text.Text as string;
  };
  expect(title()).toBe('Turn 1 / Revival (5 not ready)');
  r.s.find('dz:order:1').menu.Pass('White');
  expect(title()).toBe('Turn 1 / Revival (4 not ready)');
  coin(r).menu['Undo pass (White)']('White');
  expect(title()).toBe('Turn 1 / Revival (5 not ready)');
  r.take();
  r.s.find('dz:phase:title').setPosition([0, 0.56, 21.64]);
  r.reload();
  expect(title()).toBe('Turn 1 / Revival (4 not ready)');
  for (let seat = 2; seat <= 4; seat += 1) {
    r.s.find(`dz:order:${seat}`).menu['Mark as revived'](r.play.order[seat - 1].name);
    expect(title()).toBe(`Turn 1 / Revival (${5 - seat} not ready)`);
  }
  r.s.find('dz:order:5').menu['Mark as revived'](r.play.order[4].name);
  expect(title()).toBe('Turn 1 / Revival (all ready)');
  r.reload();
  expect(title()).toBe('Turn 1 / Revival (all ready)');
  for (const [step, name] of [
    [2, 'Battle'],
    [0, 'Custom'],
  ] as const) {
    r.step(step);
    expect(title().endsWith(name)).toBe(true);
    expect(title()).not.toContain('not ready');
  }
});

test('the remaining crests recentre and return to the normal order', () => {
  const r = start('2 forces', false, 3);
  const [white, red, orange] = [1, 2, 3].map((i) => r.s.find(`dz:order:${i}`));
  const ring = r.s.spawnObjectData({
    data: { Name: 'Custom_Tile', GMNotes: 'dz:faction:2', Transform: { posX: 5, posY: 1, posZ: 7, rotZ: 180 } },
  });
  expect(red.getPosition().x).toBeCloseTo(0, 7);
  red.menu.Pass('Red');
  expect(red.getGMNotes()).toBe('dz:parked:order:2');
  expect(red.getPosition().y).toBeLessThan(0);
  expect(red.interactable).toBe(false);
  expect(white.getPosition().x).toBeCloseTo(-orange.getPosition().x, 7);
  r.take();
  expect(orange.getPosition().x).toBeCloseTo(0, 7);
  expect(ring.getPosition().x).toBe(5);
  expect(ring.is_face_down).toBe(true);
  const undo = coin(r).menu['Undo pass (Red)'];
  r.g.Player.Red.seated = false;
  undo('Orange');
  r.expectStatus('Pending', 2);
  expect(red.interactable).toBe(true);
  expect(red.getPosition().x).toBeCloseTo(-orange.getPosition().x, 7);
  r.play.phases[0].allPlayersMustBeReady = true;
  r.step(0);
  [white, red, orange].forEach((crest, i) => {
    expect(crest.getGMNotes()).toBe(`dz:order:${i + 1}`);
    expect(crest.data.Nickname).toContain('Waiting');
    expect(crest.interactable).toBe(true);
    expect(crest.getLock()).toBe(false);
    expect(crest.menu).not.toHaveProperty('Pass');
    expect(crest.menu).not.toHaveProperty(['Mark as revived']);
  });
  expect(red.getPosition().x).toBeCloseTo(0, 7);
  r.s.flip(white);
  expect(white.data.Nickname).toContain('Ready');
});

test('a battle blocks clicks, flips and typed counts', () => {
  const r = start();
  r.play.battle = { stage: 'preparing', sides: {} };
  r.take();
  for (const tag of ['dz:revival:coin', 'dz:tanks:1', 'dz:order:1']) {
    const part = r.s.find(tag);
    r.s.flip(part);
    r.g.onObjectNumberTyped(part, 'White', 2);
    r.s.flush();
  }
  r.expectStatus('Pending');
  expect(r.quantity()).toBe(2);
  expect(isEmpty(r.play.revival.claims)).toBe(true);
});

test('a crest held before the revival parks when its holder releases it', () => {
  const r = start();
  r.play.phases[0].allPlayersMustBeReady = true;
  r.step(0);
  const crest = r.s.find('dz:order:1');
  crest.held_by_color = 'White';
  r.step(1);
  r.take();
  expect(r.pendingSeats()).toBe('2');
  expect(crest.getPosition().y).toBeGreaterThan(0);
  crest.held_by_color = '';
  r.g.onObjectDrop('White', crest);
  r.s.flush();
  expect(crest.getGMNotes()).toBe('dz:parked:order:1');
  expect(crest.getPosition().y).toBeLessThan(0);
});

test('a reload restores the hidden crest while another faction can revive', () => {
  const r = start();
  r.take();
  const crest = r.s.find('dz:parked:order:1');
  crest.setInvisibleTo([]);
  crest.setLock(false);
  crest.interactable = true;
  r.reload();
  expect(crest.getLock()).toBe(true);
  expect(crest.interactable).toBe(false);
  expect(Object.values(crest.hidden as Data)).toContain('White');
  r.expectStatus('Taken');
  r.expectStatus('Pending', 2);
  expect(r.s.find('dz:order:2').getPosition().x).toBeCloseTo(0, 7);
});

test('a held or private medal cannot take a revival', () => {
  const r = start();
  const medal = coin(r);
  medal.held_by_color = 'White';
  r.take();
  medal.held_by_color = '';
  medal.zones = [{ getGMNotes: () => 'dz:private' }];
  r.take();
  expect(r.quantity()).toBe(2);
  r.expectStatus('Pending');
});

test('a legacy phase state rebuilds one checklist and reuses the saved crests', () => {
  const r = start('2 forces', false, 6);
  r.step(2);
  const play = JSON.parse(r.g.onSave() as string) as Data;
  delete play.revival;
  play.phaseStep = 1;
  play.tanks[1].revival = '0 Revivals.';
  play.tanks[1].troops = [];
  r.s.start();
  r.prepare(6, undefined, false, JSON.stringify(play));
  const tags = r.s.objects().map((o) => o.getGMNotes() as string);
  for (let seat = 1; seat <= 6; seat += 1) {
    const tag = seat === 2 ? `dz:parked:order:${seat}` : `dz:order:${seat}`;
    expect(
      tags.filter((entry) => entry === tag),
      tag
    ).toHaveLength(1);
    expect(tags).not.toContain(`dz:revival:${seat}`);
  }
  r.expectProgress('1 of 6 done');
  r.take('Red');
  expect(r.notice).toContain('empty');
});

test('a reload clears old captions during and after the revival', () => {
  const r = start();
  r.take();
  const oldTags = ['dz:revival:title', 'dz:revival:count', 'dz:revival:1', 'dz:revival:2'];
  const present = () => new Set(r.s.objects().map((piece) => piece.getGMNotes() as string));
  expect(oldTags.some((tag) => present().has(tag))).toBe(false);
  for (const phase of [1, 2]) {
    r.step(phase);
    for (const tag of oldTags) {
      r.g.spawnObjectData({ data: { Name: '3DText', GMNotes: tag } });
    }
    r.reload();
    expect(
      oldTags.some((tag) => present().has(tag)),
      `phase ${phase}`
    ).toBe(false);
    if (phase === 1) {
      r.expectStatus('Taken');
      r.expectStatus('Pending', 2);
      r.expectProgress('1 of 2 done');
    } else {
      expect(coin(r).getLock()).toBe(true);
    }
  }
});

test('the token sits clear of the casualty arc', () => {
  const r = start('2 forces', false, 16);
  const medal = coin(r);
  const mesh = medal.data.CustomMesh;
  expect(mesh.MeshURL).toBe(staticUrl('/obj/vats/revival.obj'));
  expect(mesh.ColliderURL).toBe(staticUrl('/obj/vats/revival-collider.obj'));
  expect(medal.data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/revival_standalone.obj'));
  const [inner, outer, halfAngle] = r.tanksArc() as [number, number, number];
  const p = medal.getPosition();
  const radius = Math.hypot(p.x, p.z);
  expect(radius).toBeCloseTo((inner + outer) / 2, 7);
  expect(p.y).toBeCloseTo(0.516, 7);
  expect(mesh.DiffuseURL).toBe(staticUrl('/obj/wells/tray.png'));
  /* The tile follows the Tanks' arc. The width at the centre plus the clearance fixes its angle. */
  const centerGap = -p.x * Math.cos(halfAngle) + p.z * Math.sin(halfAngle);
  const angle = (medal.getRotation().y * Math.PI) / 180 - halfAngle;
  expect(centerGap).toBeCloseTo(0.89 + 0.12, 7);
  expect(radius * Math.sin(angle)).toBeCloseTo(centerGap, 7);
  medal.setPosition([0, 1, -19]);
  medal.setRotation([0, 90, 0]);
  r.g.onObjectDrop('White', medal);
  r.s.flush();
  const home = medal.getPosition();
  expect(home.x).toBeCloseTo(p.x, 7);
  expect(home.y).toBeCloseTo(p.y, 7);
  expect(home.z).toBeCloseTo(p.z, 7);
  expect((medal.getRotation().y * Math.PI) / 180 - halfAngle).toBeCloseTo(angle, 7);
});
