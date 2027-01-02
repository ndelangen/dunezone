/* Ported from test-scenery-reload.py: scenery and saved positions while the board loads. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { createSceneryTable, hiddenColors } from './scenery';
import type { SceneryTable } from './scenery';
import { staticUrl } from './session';
import { chooseSetupOption, setupPanel } from './setupOptions';

let t: SceneryTable;

beforeEach(() => {
  t = createSceneryTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const lines = (piece: FakeObject) => Object.values(piece.getVectorLines() ?? {}) as Data[];
const spawn = (data: Data) => t.g.spawnObjectData({ data }) as FakeObject;

test('a reload closes saved Options and the cog opens a fresh panel', () => {
  t.s.flush();
  t.g.UI.getXml = () => t.s.ui.xml;
  clickControl(t.s, 'dz:phase:info');
  expect(setupPanel(t.s).getAttribute('raycastTarget')).toBe('true');
  t.reload();
  expect(t.s.ui.xml).not.toContain('setupOptions');
  clickControl(t.s, 'dz:phase:info');
  chooseSetupOption(t.s, 'cancel');
  expect(t.s.ui.xml).not.toContain('setupOptions');
});

test('a reload clears the progress meter saved while the last pieces settle', () => {
  t.g.UI.getXml = () => t.s.ui.xml;
  const { session } = t.s.session();
  for (let frame = 0; frame < 180 && session.state.play?.queue?.length !== 0; frame++) {
    t.s.flush(1);
  }
  expect(t.s.state().queue).toHaveLength(0);
  t.g.Time = { delta_time: 0.5 };
  t.g.onUpdate();
  expect(t.s.ui.xml).toContain('setupProgress');
  t.reload();
  expect(t.s.state().queue).toBeUndefined();
  expect(t.s.ui.xml).not.toContain('setupProgress');
});

test('a fresh deal and a reload keep the scenery inert', () => {
  t.s.flush();
  t.showMap();
  t.expectTable();
  const custom = spawn({ Name: '3DText', Locked: true, GMNotes: 'Player note' });
  t.reload();
  t.expectTable();
  expect(custom.interactable).toBe(true);
});

test('the round board support keeps the terrain height and the sector lines', () => {
  t.s.flush();
  t.showMap();
  const board = find('dz:map');
  expect(board.data.Name).toBe('Custom_Model');
  const mesh = board.data.CustomMesh;
  expect(mesh.ColliderURL).toBe(mesh.MeshURL);
  expect(mesh.MeshURL).toBe(staticUrl('/obj/medal/collider.obj'));
  expect(mesh.DiffuseURL).toBeUndefined();
  expect(mesh.Convex).toBe(false);
  const scale = board.getScale();
  expect(scale.x).toBe(scale.z);
  expect(scale.x).toBeCloseTo(15.23, 7);
  expect(board.getPosition().y + 0.125 * scale.y).toBeCloseTo(0.588, 7);
  expect(board.data.Nickname).toBe('Plain');
  expect(board.data.Description).toContain(t.s.state().title);
  expect(lines(board)).toHaveLength(1);
  const first = board.positionToWorld(lines(board)[0]!.points[0]);
  expect(first[0]).toBeCloseTo(-15, 7);
  expect(first[1]).toBeCloseTo(0.66, 7);
  expect(first[2]).toBeCloseTo(15, 7);
});

test('a reload replaces only the square board support, once', () => {
  t.s.flush();
  t.showMap();
  const original = find('dz:map');
  const terrain = find('dz:terrain:1').getGUID();
  original.data.Name = 'backgammon_piece_white';
  original.data.CustomMesh = undefined;
  original.setScale({ x: 32.8, y: 0.68, z: 32.8 });
  t.reload();
  expect(original.isDestroyed()).toBe(true);
  const board = find('dz:map');
  expect(board.data.Name).toBe('Custom_Model');
  expect(board.data.Nickname).toBe('Plain');
  expect(board.getGUID()).toBe(t.s.state().map);
  expect(board.interactable).toBeFalsy();
  expect(lines(board)).toHaveLength(1);
  t.reload();
  expect(find('dz:map').getGUID()).toBe(board.getGUID());
  expect(find('dz:terrain:1').getGUID()).toBe(terrain);
});

test('saving during the board upgrade reuses the spawning base', () => {
  t.s.flush();
  t.showMap();
  const old = find('dz:map');
  /* TTS returns a detached copy of the object data. */
  old.getData = () => ({
    Name: 'backgammon_piece_white',
    GMNotes: 'dz:map',
    Locked: true,
    Transform: { posX: 0, posY: 0.51, posZ: 0, scaleX: 32.8, scaleY: 0.68, scaleZ: 32.8 },
  });
  const saved = t.s.save();
  t.s.discardCallbacks();
  t.s.start();
  t.g.onLoad(saved);
  const pending = find('dz:base:' + old.getGUID());
  expect(old.isDestroyed()).toBe(false);
  expect(t.s.state().map).toBe(old.getGUID());
  const base = find('dz:base:' + find('dz:map').getGUID());
  const guid = base.getGUID;
  const check = t.g.Wait.condition;
  let waitedForRegistration = false;
  base.getGUID = () => '';
  t.g.Wait.condition = (done: () => void, registered: () => boolean, ...rest: unknown[]) => {
    expect(registered()).toBeFalsy();
    waitedForRegistration = true;
    t.g.Wait.condition = check;
    base.getGUID = guid;
    return check(done, registered, ...rest);
  };
  t.reload();
  expect(waitedForRegistration).toBe(true);
  expect(old.isDestroyed()).toBe(true);
  expect(find('dz:map').getGUID()).toBe(pending.getGUID());
  expect(lines(find('dz:map'))).toHaveLength(1);
});

test('the ring menu sorts casualties outside revival and survives a reload', () => {
  t.s.flush();
  t.showMap();
  const crest = find('dz:faction:1');
  const other = find('dz:faction:2');
  crest.menu['Arrange the tanks by hand']('White');
  const troop = find('dz:troop:1:1').takeObject();
  const mark = find('dz:tanks:2');
  t.s.dropOn(troop, mark);
  expect(troop.getPosition().x).toBeCloseTo(mark.getPosition().x, 7);
  expect(other.menu['Sort the tanks by faction']).toBeDefined();
  t.reload();
  other.menu['Sort the tanks by faction']('White');
  t.s.flush();
  expect(troop.getPosition().x).toBeCloseTo(find('dz:tanks:1').getPosition().x, 7);
  expect(crest.menu['Arrange the tanks by hand']).toBeDefined();
});

test('a reload replaces the old Tanks token with one inert symbol', () => {
  t.s.flush();
  find('dz:tanks:1').destruct();
  const old = spawn({ Name: 'Custom_Tile', GMNotes: 'dz:tanks:1' });
  t.reload();
  let symbol = find('dz:tanks:1');
  expect(hiddenColors(symbol)).toEqual(hiddenColors(find('dz:map')));
  expect(symbol.interactable).toBeFalsy();
  t.showMap();
  expect(old.isDestroyed()).toBe(true);
  t.reload();
  const pieces = t.s.objects().filter((o) => o.getGMNotes() === 'dz:tanks:1');
  expect(pieces).toHaveLength(1);
  symbol = pieces[0]!;
  expect(symbol.getLock()).toBe(true);
  expect(symbol.interactable).toBeFalsy();
  expect(symbol.data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/emblem/atreides.obj'));
});

test('a reload during the deal protects existing terrain and queued station pieces', () => {
  t.s.flush();
  const saved = t.s.state();
  /* Older queues interleaved terrain and stations in one initial deal. */
  const allLater = saved.later as Data[];
  delete saved.later;
  const tile = find('dz:terrain:1');
  const queued = find('dz:terrain:2');
  saved.queue = [structuredClone(queued.getData()), ...allLater];
  queued.destruct();
  t.reload(JSON.stringify(saved));
  expect(tile.interactable).toBeFalsy();
  expect(find('dz:terrain:2')).toBeTruthy();
  t.revealCoveredMap(true);
  t.expectTable(true);
});

function queueLegacySupplies() {
  t.s.flush();
  const saved = t.s.state();
  const queue = (saved.queue = saved.later as Data[]);
  delete saved.later;
  for (const piece of t.s.objects()) {
    if ((piece.getGMNotes() as string).startsWith('dz:supply:')) {
      const data = structuredClone(piece.getData()) as Data;
      data.Transform.posY = 1.15;
      data.Locked = false;
      delete data.Memo;
      queue.push(data);
      piece.destruct();
    }
  }
  return saved;
}

function placeLegacyTrays(queue: Data[]) {
  for (const [key, x, z] of [
    ['treachery', -17.52, 4.5],
    ['storm', 19.92, 0],
    ['spice', 17.52, 4.5],
  ] as const) {
    spawn({ Name: 'BlockSquare', GMNotes: 'dz:bay:tray:' + key, Transform: { posX: x, posY: -0.59, posZ: z - 1.95 } });
  }
  const tagged = (prefix: string) => queue.find((p) => ((p.GMNotes as string) ?? '').startsWith(prefix))!;
  const spiceData = tagged('dz:supply:spice');
  queue.splice(queue.indexOf(spiceData), 1);
  const spice = spawn(spiceData);
  spice.setPosition({ x: 17.52, y: 2.65, z: 4.5 });
  spice.memo = 'dz:landing:[17.52,1.15,4.5]';
  const queuedStorm = tagged('dz:supply:storm');
  queuedStorm.Locked = false;
  Object.assign(queuedStorm.Transform, { posX: 19.92, posZ: 0 });
  const treachery = queue.find((piece) => piece.GMNotes === 'dz:supply:treachery')!;
  Object.assign(treachery.Transform, { posX: -17.52, posZ: 4.5 });
  queue.push({ Name: 'Custom_Model_Bag', GMNotes: 'dz:case', Transform: { posX: -19.92, posY: 1.15, posZ: -4.5 } });
  return [queuedStorm.GMNotes as string, spice.getGMNotes() as string] as const;
}

test('old trays move queued supplies and a landing card before dealing', () => {
  const saved = queueLegacySupplies();
  const [storm, spice] = placeLegacyTrays(saved.queue);
  t.reload(JSON.stringify(saved));
  for (const tag of ['dz:supply:treachery', storm, spice]) {
    expect(find(tag).getPosition().y, tag).toBeLessThan(0);
    expect(find(tag).getLock(), tag).toBe(true);
  }
  expect(find('dz:case').getPosition().y).toBeGreaterThan(0);
  expect(t.s.objects().some((o) => (o.getGMNotes() as string).startsWith('dz:bay:'))).toBe(false);
  t.showMap();
  for (const [tag, x, z] of [
    ['dz:supply:treachery', -19.03, 3.34],
    [storm, 19.03, -3.34],
    [spice, 19.03, 6.68],
    ['dz:case', -19.03, 6.68],
  ] as const) {
    const p = find(tag).getPosition();
    expect([p.x, p.y, p.z], tag).toEqual([x, 1.15, z]);
  }
  expect(t.s.state()).not.toHaveProperty('queue');
});
