import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createFiles } from '../runtime/files';
import { createModels } from '../runtime/pieceModels';
import type { Territory } from '../runtime/pieceModels';
import { tint } from '../runtime/pieceTint';
import { onlyFor } from '../runtime/tableHands';
import { createTerrain } from '../runtime/terrain';
import type { Face } from '../runtime/terrain';
import { createTerrainSkin } from '../runtime/terrainSkin';
import type { SkinPlay } from '../runtime/terrainSkin';
import { createFakeTable } from './fakeTable';
import { tableObject } from './fixtures';

const custom = { id: 'sun', front: '/published/custom-board-skins/x/skin.jpg' };
const stock = { id: 'stock:fancy', shading: 'skins/' + 'a'.repeat(64) + '.fancy.png' };
const first = 'dz:terrain:1';
const staged = 'dz:skin:staging';
let table: ReturnType<typeof createFakeTable>;

afterEach(() => {
  vi.unstubAllGlobals();
  table.uninstall();
});

function board(covered = false, size = 2) {
  table = createFakeTable({ fetch: vi.fn() });
  table.install();
  const files = createFiles({ '/obj/copperplate/collider.obj': 'a'.repeat(64) + '.obj' });
  const pieces = { ...createModels(files), tint };
  const terrain = createTerrain({ pieces, footprints: {} });
  const territories: Territory[] = Array.from({ length: size }, (_, i) => ({
    type: i === 0 ? 'sand' : 'rock',
    x: i * 3,
    z: 0,
    name: 'Tile ' + i,
    model: 'boards/abc/' + i + '.obj',
  }));
  const details: Face[] = territories.map(() => ({
    boundaries: [
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, -1],
      ],
    ],
    width: 0.07,
    decals: [],
  }));
  const play: SkinPlay = {
    territories,
    details,
    labels: territories,
    opening: covered ? { index: 1, steps: [{ kind: 'traitors' }, { kind: 'forces' }] } : undefined,
  };
  const initial = pieces.landscape({ territories });
  for (const [i, data] of initial.entries()) {
    if (covered) {
      details[i].landing = { x: territories[i].x, y: data.Transform.posY, z: 0, tint: data.ColorDiffuse! };
      data.Transform.posY -= 5;
    }
    table.spawnObjectData({ data });
  }
  const live = { play };
  const skins = createTerrainSkin({ pieces, table: { onlyFor }, terrain }, () => live.play);
  return { play, skins, terrain, live, done: vi.fn(), details };
}

test('switches map art under the pieces and keeps the battle index, transforms and attached details', () => {
  const { play, skins, terrain, done } = board();
  const original = table.find(first);
  const token = table.spawnObjectData({ data: { Name: 'Chip', Transform: { posX: 0, posY: 0.72, posZ: 0 } } });
  original.data.ChildObjects = [{ GUID: 'abc123', GMNotes: 'dz:decal:1:1' }];
  const old = structuredClone(original.data);
  const point = { x: 0, z: 0 };
  expect(terrain.battleAt(play, point)?.index).toBe(1);
  skins.apply(play, custom, done);
  expect(skins.busy()).toBe(true);
  expect(table.find(staged).hidden).toContain('White');
  expect(original.data).toEqual(old);
  expect(original.isDestroyed()).toBe(false);
  const other = vi.fn();
  skins.apply(play, stock, other);
  expect(other).toHaveBeenCalledWith(false);
  table.flush();
  expect(done).toHaveBeenCalledWith(true);
  expect(skins.busy()).toBe(false);
  expect(original.isDestroyed()).toBe(true);
  expect(play.skin).toBe(custom);
  const tile = table.find(first);
  expect(tile.data.CustomMesh.MeshURL).toMatch(/0-skin\.obj$/);
  expect(tile.data.CustomMesh.DiffuseURL).toMatch(/custom-board-skins\/x\/skin\.png$/);
  expect(tile.data.ColorDiffuse).toEqual(tint('#ffffff'));
  expect(tile.data.Transform).toEqual(old.Transform);
  expect(tile.data.ChildObjects).toEqual([{ GMNotes: 'dz:decal:1:1' }]);
  expect(tile.lines.length).toBeGreaterThan(0);
  expect(tile.hidden).toEqual([]);
  expect(terrain.battleAt(play, point)?.index).toBe(1);
  skins.apply(play, stock, done);
  table.flush();
  expect(table.find(first).data.CustomMesh.DiffuseURL).toMatch(/fancy\.png$/);
  expect(table.find(first).data.ColorDiffuse).toEqual(old.ColorDiffuse);
  skins.apply(play, undefined, done);
  table.flush();
  expect(table.find(first).data.CustomMesh).toEqual(old.CustomMesh);
  expect(play.skin).toBeUndefined();
  expect(token.isDestroyed()).toBe(false);
  expect(token.getPosition()).toEqual({ x: 0, y: 0.72, z: 0 });
  expect(table.objects()).toHaveLength(3);
});

test('the replacement tile gets one city decal when the original download finishes late', () => {
  const { play, skins, terrain, details, done } = board();
  const tag = 'dz:decal:1:1';
  details[0].decals = [{ model: '/obj/icon/city.obj', center: [0, 0], rotation: 0, size: 1 }];
  const downloads: (() => void)[] = [];
  vi.stubGlobal('spawnObjectData', (params: Parameters<typeof table.spawnObjectData>[0]) => {
    const { data, callback_function: finish } = params;
    if (data.GMNotes !== tag || !finish) {
      return table.spawnObjectData(params);
    }
    const piece = table.spawnObjectData({ data });
    downloads.push(() => finish(piece));
    return piece;
  });

  terrain.paint(tableObject(table.find(first)), play);
  const originalDecal = table.find(tag);
  skins.apply(play, custom, done);
  table.flush();
  expect(done).toHaveBeenCalledWith(true);
  expect(downloads).toHaveLength(2);
  downloads[0]();
  expect(originalDecal.isDestroyed()).toBe(true);

  const replacement = tableObject(table.find(first));
  terrain.paint(replacement, play);
  expect(downloads).toHaveLength(2);
  downloads[1]();
  expect(replacement.getAttachments()).toMatchObject([{ gm_notes: tag }]);
  expect(table.objects()).toHaveLength(2);
});

test('a covered board stays hidden and its reveal uses the new tints', () => {
  const { play, skins, details, done } = board(true);
  skins.apply(play, custom, done);
  table.flush();
  expect(done).toHaveBeenCalledWith(true);
  expect(table.find(first).hidden).toContain('White');
  expect(table.find(first).getPosition().y).toBeLessThan(0);
  expect(details[0].landing?.tint).toEqual(tint('#FFFFFF'));
});

test.each(['reveal', 'new game', 'interrupted load', 'tile removed', 'download timeout'])(
  'keeps the previous skin if interrupted by %s',
  (cause) => {
    const { play, skins, live, done } = board(true, 6);
    const original = table.find(first);
    skins.apply(play, custom, done);
    expect(table.objects()).toHaveLength(10);
    if (cause === 'reveal') {
      play.opening!.index = 2;
    } else if (cause === 'new game') {
      live.play = {};
    } else if (cause === 'interrupted load') {
      skins.restore();
    } else if (cause === 'tile removed') {
      table.find(staged).destruct();
    } else {
      table.find(staged).loading_custom = true;
      vi.stubGlobal('Wait', {
        ...Wait,
        condition: (_run: unknown, _ready: unknown, _time: number, timeout: () => void) => timeout(),
      });
    }
    table.flush();
    expect(skins.busy()).toBe(false);
    expect(done).not.toHaveBeenCalledWith(true);
    expect(table.objects()).toHaveLength(6);
    expect(table.find(first)).toBe(original);
    expect(play.skin).toBeUndefined();
  }
);

test('only a complete and settled board can change skin', () => {
  const { play, skins, details, done } = board();
  play.queue = [];
  skins.apply(play, custom, done);
  delete play.queue;
  details[0].landing = { x: 0, y: 0.6, z: 0, tint: tint('#ffffff') };
  skins.apply(play, custom, done);
  delete details[0].landing;
  table.find(first).destruct();
  skins.apply(play, custom, done);
  expect(done.mock.calls).toEqual([[false], [false], [false]]);
  expect(table.objects()).toHaveLength(1);
});

test('a failed last move leaves all original colliders under the troops', () => {
  const { play, skins, done } = board();
  const originals = table.objects();
  skins.apply(play, stock, done);
  const copies = table.objects().filter((piece) => piece.getGMNotes() === staged);
  copies[1].setPosition = () => false;
  table.flush();
  expect(done).toHaveBeenCalledWith(false);
  expect(table.objects()).toEqual(originals);
  expect(play.skin).toBeUndefined();
  expect(skins.busy()).toBe(false);
});
