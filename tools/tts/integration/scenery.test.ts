/* Ported from test-scenery.py: which pieces players can use after a deal or a saved game. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { tint } from '../runtime/pieceTint';
import { clickControl } from './controls';
import type { Data } from './fakeTable';
import { createSceneryTable, forceSteps, hiddenColors, matching, TANK_HEIGHTS } from './scenery';
import type { SceneryTable } from './scenery';
import { sessionOptions, staticUrl } from './session';
import { setupOptionId } from './setupOptions';

let t: SceneryTable;

beforeEach(() => {
  t = createSceneryTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const lines = (tag: string) => Object.keys(find(tag).getVectorLines());

test('only a single click on the Options cog opens the panel and it never turns the phase', () => {
  t.s.flush();
  const tile = find('dz:phase:info');
  const home = tile.getPosition();
  const before = t.s.state().opening.index;
  expect(t.s.press(tile, 'White', find('dz:setup:coin'))).toBe(false);
  t.s.flip(tile);
  t.s.turn(tile, 30);
  t.s.dropOn(tile, find('dz:phase:1'));
  expect(tile.getPosition()).toEqual(home);
  expect(tile.getRotation()).toMatchObject({ y: 0, z: 0 });
  expect(t.s.ui.xml ?? '').not.toContain('setupOptions');
  t.g.Player.Red.seated = true;
  clickControl(t.s, 'dz:phase:info', 'Red');
  setupOptionId(t.s, 'sheets');
  expect(t.s.state().opening.index).toBe(before);
});

test('a saved rail replaces the square Options tile with a white cog and brass trim', () => {
  t.s.flush();
  const original = find('dz:phase:info');
  original.destruct();
  const square = t.s.spawnObjectData({
    data: {
      Name: 'Custom_Model',
      GMNotes: 'dz:phase:info',
      CustomMesh: { MeshURL: staticUrl('/obj/battle/choice.obj'), TypeIndex: 0 },
    },
  });
  t.reload();
  const tile = find('dz:phase:info');
  expect(square.isDestroyed()).toBe(true);
  expect(tile.data.Name).toBe('Custom_Model');
  expect(tile.data.CustomMesh.TypeIndex).toBe(0);
  expect(tile.getColorTint()).toMatchObject({ r: 115 / 255, g: 97 / 255, b: 84 / 255 });
  const { brass, body } = sessionOptions().rimTints;
  expect(tile.data.AttachedVectorLines).toMatchObject([{ color: tint(brass) }, { color: tint(body) }]);
  expect(tile.getName()).toBe('Options');
});

test('a saved rail regains one usable Options cog even if the old table had none', () => {
  t.s.flush();
  find('dz:phase:info').destruct();
  t.reload();
  const tile = find('dz:phase:info');
  t.s.spawnObjectData({ data: structuredClone(tile.getData()) });
  const size = { ...tile.getScale() };
  tile.setScale([2, 1, 2]);
  t.reload();
  expect(matching(t.s.objects(), 'dz:phase:info')).toEqual([tile]);
  expect(tile.getScale()).toEqual(size);
  expect(tile.getAttachments()).toMatchObject([{ gm_notes: '/obj/decal/cog.obj' }]);
  expect(tile.getLock()).toBe(false);
  expect(tile.interactable).toBe(true);
});

test('the setup track spawns in its loading state', () => {
  const seen: Data = {};
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: Data) => {
    const data = params.data;
    if (data.GMNotes === 'dz:phase:rail') {
      seen.railAlpha = data.ColorDiffuse.a;
    }
    if (data.GMNotes === 'dz:phase:title') {
      seen.firstTitle = data.Text.Text;
    }
    if (data.GMNotes === 'dz:phase:1') {
      seen.firstDiscY = data.Transform.posY;
    }
    if (data.GMNotes === '/obj/decal/cog.obj') {
      seen.cogTint = data.ColorDiffuse;
    }
    return spawn(params);
  };
  t.s.flush();
  expect(seen.railAlpha).toBe(0);
  expect(seen.firstTitle).toBe('Setting out pieces');
  expect(seen.firstDiscY).toBeLessThan(0);
  expect(seen.cogTint).toMatchObject({ r: 1, g: 1, b: 1 });
  const coin = find('dz:phase:1');
  expect(hiddenColors(coin).has('Grey')).toBe(true);
  t.showMap();
  expect(coin.getPosition().y).toBeGreaterThan(0);
  expect(hiddenColors(coin).size).toBe(0);
});

test('the map waits for troops across the before-forces step and a reload', () => {
  t.s.flush();
  expect(find('dz:setup:coin').data.Nickname).toContain('Forecast');
  t.expectCovered();
  t.reload();
  t.expectCovered();
  expect(find('dz:revival:coin').getPosition().y).toBeLessThan(-3);
  t.showMap();
  t.expectTable();
  for (const key of ['dz:map', 'dz:terrain:1', 'dz:terrain:2']) {
    expect(hiddenColors(find(key)).size, key).toBe(0);
  }
  expect(find('dz:map').getPosition().y).toBeCloseTo(0.51, 7);
  expect(find('dz:terrain:1').getPosition().y).toBeCloseTo(0.604, 7);
  t.s.turn(find('dz:setup:coin'), 15);
  t.reload();
  expect(find('dz:terrain:1').getPosition().y).toBeCloseTo(0.604, 7);
  expect(lines('dz:map')).toHaveLength(1);
});

test('troops and planets wait through treachery, then return to their own spots', () => {
  t.fixtures['factions/' + 'a'.repeat(32)].data.planets = [
    { name: 'Home', image: '/image/planet/08.png', description: 'Home' },
  ];
  t.s.flush();
  const saved = t.s.state();
  const forces = forceSteps(saved.opening)[0];
  saved.opening.steps = [
    { kind: 'treachery', title: 'Deal treachery', text: 'Trade', symbol: '/vector/icon/treachery.svg' },
    forces,
  ];
  saved.opening.index = 1;
  t.reload(JSON.stringify(saved));
  t.revealCoveredMap();
  for (const seat of [1, 2]) {
    const troop = find(`dz:troop:${seat}:1`);
    expect(troop.getPosition().y).toBeCloseTo(0.65, 7);
    expect(troop.getLock()).toBeFalsy();
    expect(troop.interactable).toBe(true);
    expect(hiddenColors(troop).size).toBe(0);
    expect(troop.getQuantity()).toBe(4);
  }
  const pieces = t.s.objects();
  const worlds = matching(pieces, 'dz:planet:');
  const wells = matching(pieces, 'dz:reserve:');
  expect([worlds.length, wells.length]).toEqual([1, 1]);
  for (const piece of [...worlds, ...wells]) {
    expect(piece.getLock()).toBe(true);
    expect(piece.getPosition().y).toBeCloseTo(0.51, 7);
    expect(hiddenColors(piece).size).toBe(0);
  }
  expect(worlds[0]!.interactable).toBeFalsy();
  expect(wells[0]!.interactable).toBe(true);
});

function waitForRise(tag: string, height: number, frames: number) {
  for (let i = 0; i < frames; i += 1) {
    t.s.flush(1);
    if (find(tag).getPosition().y > height) {
      return;
    }
  }
  throw new Error(`${tag} did not rise above ${height} in ${frames} frames`);
}

function startPlacementAnimation() {
  t.s.rotate(find('dz:setup:coin'), 15, false, 'White', 0);
  waitForRise('dz:tanks:rim', -1, 240);
}

const tankPositions = () =>
  Object.fromEntries(Object.keys(TANK_HEIGHTS).map((tag) => [tag, { ...find(tag).getPosition() } as Data]));

test('the Tanks rise in place and settle within the first 69 frames', () => {
  t.enableClock();
  t.s.flush();
  startPlacementAnimation();
  const start = tankPositions();
  t.s.flush(32);
  const midway = tankPositions();
  for (const [tag, height] of Object.entries(TANK_HEIGHTS)) {
    const piece = find(tag);
    expect(piece.getLock(), tag).toBe(true);
    expect(piece.interactable, tag).toBeFalsy();
    expect(start[tag]!.y, tag).toBeLessThan(piece.getPosition().y);
    expect(piece.getPosition().y, tag).toBeLessThan(height);
  }
  expect(find('dz:tanks:1').getPosition().y).toBeGreaterThan(find('dz:tanks:2').getPosition().y);
  t.s.flush(35);
  for (const [tag, height] of Object.entries(TANK_HEIGHTS)) {
    const p = find(tag).getPosition();
    expect([p.x, p.z], tag).toEqual([midway[tag]!.x, midway[tag]!.z]);
    expect(p.y, tag).toBeCloseTo(height, 7);
  }
});

test('a save during the Tanks arrival settles without a second flight', () => {
  t.enableClock();
  t.s.flush();
  t.expectCovered();
  const tile = find('dz:setup:coin');
  startPlacementAnimation();
  t.s.flush(20);
  const [first, last] = [find('dz:terrain:1'), find('dz:terrain:2')];
  expect(first.getPosition().y).toBeLessThan(0);
  expect(last.getPosition().y).toBeLessThan(0);
  t.s.rotate(tile, 15, false, 'White', 12);
  const rising = Object.fromEntries(Object.keys(TANK_HEIGHTS).map((tag) => [tag, find(tag)]));
  for (const [tag, piece] of Object.entries(rising)) {
    expect(piece.getPosition().y, tag).toBeLessThan(TANK_HEIGHTS[tag]!);
  }
  const staged = t.s.state();
  expect(staged.opening.steps[staged.opening.index - 1].kind).toBe('forces');
  expect(find('dz:letters:1').getPosition().y).toBeLessThan(-3);
  t.reload();
  for (const [tag, piece] of Object.entries(rising)) {
    expect(find(tag).getGUID(), tag).toBe(piece.getGUID());
    expect(piece.getPosition().y, tag).toBeCloseTo(TANK_HEIGHTS[tag]!, 7);
    expect(piece.getLock(), tag).toBe(true);
    expect(piece.interactable, tag).toBeFalsy();
  }
  expect(first.getPosition().y).toBe(0.604);
  expect(last.getPosition().y).toBe(0.6);
  expect(find('dz:map').getScale().x).toBeCloseTo(15.23);
  expect(find('dz:letters:1')).toBeTruthy();
  expect(find('dz:troop:1:1').getQuantity()).toBe(4);
  expect(find('dz:troop:1:1').getLock()).toBeFalsy();
});

test('a reload during the placement batch keeps spawned tiles and finishes the queue', () => {
  /* A previous build deferred the entire batch to the placement step. */
  t.s.flush();
  const saved = t.s.state();
  saved.opening.index += 1;
  saved.assembling = true;
  const first = find('dz:terrain:1');
  const [firstTag, firstGuid] = [first.getGMNotes(), first.getGUID()];
  const last = find('dz:terrain:2');
  saved.queue = [structuredClone(last.getData())];
  last.destruct();
  t.reload(JSON.stringify(saved));
  t.expectTable();
  const tags = t.s.objects().map((piece) => piece.getGMNotes() as string);
  for (const tag of ['dz:terrain:1', 'dz:terrain:2', 'dz:troop:1:1', 'dz:troop:2:1']) {
    expect(
      tags.filter((x) => x === tag),
      tag
    ).toHaveLength(1);
  }
  expect(find(firstTag).getGUID()).toBe(firstGuid);
  const resumed = t.s.state();
  expect(resumed).not.toHaveProperty('queue');
  expect(resumed).not.toHaveProperty('assembling');
  expect(resumed.later).toBeTruthy();
});

test('names appear after the last territory and early tiles stop moving', () => {
  t.enableClock();
  t.s.flush();
  const moving = ['dz:letters:', 'dz:terrain:', 'dz:tanks:', 'dz:troop:'];
  const before = Object.fromEntries(
    matching(t.s.objects(), moving).map((o) => [o.getGMNotes() as string, o.getGUID() as string])
  );
  startPlacementAnimation();
  waitForRise('dz:terrain:1', 0.7, 200);
  t.s.flush(310);
  expect(find('dz:map').getPosition().y).toBeLessThan(0);
  expect(find('dz:map').getScale().x).toBeLessThan(0.1);
  expect(hiddenColors(find('dz:map')).has('Grey')).toBe(true);
  const [first, last] = [find('dz:terrain:1'), find('dz:terrain:2')];
  expect(first.getPosition().y).toBe(0.604);
  expect(last.getPosition().y).toBeGreaterThan(0.7);
  expect(find('dz:letters:1').getPosition().y).toBeLessThan(-3);
  t.s.flush(70);
  expect(first.getPosition().y).toBe(0.604);
  expect(last.getPosition().y).toBe(0.6);
  expect(find('dz:map').getScale().x).toBeCloseTo(15.23);
  const name = find('dz:letters:1');
  expect(name.getLock()).toBe(true);
  expect(name.getPosition().y).toBeGreaterThan(-0.5);
  t.s.flush(50);
  expect(name.getPosition().y).toBeCloseTo(-0.5, 7);
  for (const [tag, guid] of Object.entries(before)) {
    expect(find(tag).getGUID(), tag).toBe(guid);
    expect(hiddenColors(find(tag)).size, tag).toBe(0);
  }
  expect(last.getPosition().y).toBe(0.6);
});

test('an old save at the traitor choice parks the exposed map and its overlays', () => {
  t.s.flush();
  t.showMap();
  const before = t.s.state();
  for (const data of before.later as Data[]) {
    t.g.spawnObjectData({ data: structuredClone(data) });
  }
  delete before.later;
  const original = Object.fromEntries(Object.keys(TANK_HEIGHTS).map((tag) => [tag, find(tag).getGUID()]));
  const choices = ['traitors', 'returns'].map((kind) => ({
    kind,
    title: kind,
    text: 'Choose',
    ready: true,
    symbol: '/vector/icon/traitor.svg',
  }));
  before.opening.steps = [...choices, ...forceSteps(before.opening)];
  before.opening.index = 1;
  delete before.opening.shown;
  t.reload(JSON.stringify(before));
  t.expectCovered(true);
  t.s.turn(find('dz:setup:coin'), 15);
  t.expectCovered(true);
  t.reload();
  t.revealCoveredMap(true);
  for (const [tag, guid] of Object.entries(original)) {
    const piece = find(tag);
    expect(piece.getGUID(), tag).toBe(guid);
    expect(hiddenColors(piece).size, tag).toBe(0);
    expect(piece.interactable, tag).toBeFalsy();
  }
  expect(find('dz:revival:coin').getPosition().x).toBeLessThan(0);
  expect(find('dz:revival:coin').getPosition().y).toBeGreaterThan(0.5);
  expect(lines('dz:terrain:1')).toHaveLength(1);
  expect(find('dz:terrain:1').getPosition().y).toBeCloseTo(0.604, 7);
  expect(lines('dz:map')).toHaveLength(1);
  expect(find('Storm')).toBeTruthy();
});
