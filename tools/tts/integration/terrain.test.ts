/* Ported from test-terrain.py: the board sweep, and saves made while the territories are still landing. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let terrain: Data;
let play: Data;
let pieces: FakeObject[];

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  /* The TTS frame counter and the animation clock stay in sync. */
  s.game.Time = {
    get time() {
      return s.now() / 60;
    },
  };
  s.start();
  terrain = s.modules().Terrain;
  const board = structuredClone(responses()['boards/plain']) as Data;
  play = { details: board.details, queue: terrain.plan(board, undefined) };
  pieces = [];
  spawn();
});

afterEach(() => {
  s.uninstall();
});

function spawn() {
  const data = (play.queue as Data[]).shift()!;
  const piece = s.spawnObjectData({ data }) as FakeObject;
  piece.setColorTint = (value: unknown) => {
    piece.tint = value;
  };
  pieces.push(piece);
  terrain.paint(piece, play);
}

const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

function expectHome() {
  pieces.forEach((piece, index) => {
    const t = piece.data.Transform;
    expect([t.posX, t.posZ, t.rotY, t.rotZ]).toEqual([index === 0 ? 0 : 6, 0, 0, 0]);
    expect(t.posY).toBe(index === 0 ? 0.604 : 0.6);
    expect(copy(piece.tint)).toEqual(copy(piece.data.ColorDiffuse));
    expect(play.details[index].landing).toBeUndefined();
    expect(piece.lines).toHaveLength(1);
  });
}

const gmNotes = (piece: FakeObject) => (Object.values(piece.getAttachments()) as Data[]).map((part) => part.gm_notes);

test('the sweep', () => {
  spawn();
  const [first, last] = pieces;
  s.flush(15);
  expect(first.getPosition().y).toBeGreaterThan(0.7);
  expect(last.getPosition().y).toBeLessThan(0.5);
  s.flush(46);
  expect(first.getPosition().y).toBe(0.604);
  expect(last.getPosition().y).toBeGreaterThan(0.7);
  s.flush(31);
  expectHome();
});

test('a stronghold band has round ends and sand borders cover sector dashes', () => {
  spawn();
  terrain.finish(play);
  const piece = pieces[1];
  /* A previous save drew one wide miter through all the corners. */
  const path = [
    [-0.2227, 1.2794],
    [-1.2435, 0.9945],
    [-0.8722, -1.1112],
  ];
  play.details[1].band = { tracks: [path], color: '#67371C' };
  piece.memo = '';
  terrain.paint(piece, play);
  const [first, second, outline] = copy(piece.lines) as { points: number[][] }[];
  expect(first.points).toHaveLength(2);
  expect(second.points).toHaveLength(2);
  expect(first.points[1]).toEqual(second.points[0]);
  expect(piece.getPosition().y + outline.points[0][1]).toBeGreaterThan(0.66);
  terrain.paint(piece, play);
  expect(piece.lines).toHaveLength(3);
});

test('a city uses one scale for the outline and the ink across reloads', () => {
  terrain.finish(play);
  const [tile] = pieces;
  let mounted: Record<string, Data> = {};
  const add = tile.addAttachment;
  tile.addAttachment = (part: FakeObject) => {
    mounted[part.getGMNotes() as string] = part.getData() as Data;
    return add(part);
  };
  const detail = play.details[0];
  detail.band = {
    tracks: [
      [
        [1.0437, 1.3842],
        [0.2356, 1.5425],
        [-0.2227, 1.2794],
        [-1.2435, 0.9945],
      ],
    ],
    color: '#67371C',
  };
  detail.decals = [{ model: '/obj/icon/city.obj', center: [0.0366, 0.8048], rotation: 0, size: 1.2958, outline: true }];
  for (const tag of ['dz:decal:1:1:rim', 'dz:decal:1:1']) {
    tile.addAttachment(s.spawnObjectData({ data: { GMNotes: tag, CustomMesh: { MeshURL: 'old' } } }));
  }
  terrain.paint(tile, play);
  s.flush();
  expect(Object.keys(tile.getAttachments())).toHaveLength(2);
  const ink = mounted['dz:decal:1:1:fit'];
  const edge = mounted['dz:decal:1:1:stroke'];
  expect(edge.CustomMesh.MeshURL).toBe(staticUrl('/obj/outline/icon-city.obj'));
  expect(ink.CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/city.obj'));
  for (const prop of ['scaleX', 'scaleZ', 'posX', 'posZ', 'rotY']) {
    expect(ink.Transform[prop], prop).toBe(edge.Transform[prop]);
  }
  expect(ink.Transform.scaleX).toBeGreaterThan(0.011);
  expect(ink.Transform.scaleX).toBeLessThan(0.0126);
  expect(ink.Transform.posY + 10 * ink.Transform.scaleY).toBeGreaterThan(
    edge.Transform.posY + 10 * edge.Transform.scaleY
  );
  mounted = {};
  terrain.paint(tile, play);
  s.flush();
  expect(Object.keys(mounted)).toEqual([]);
  expect(Object.keys(tile.getAttachments())).toHaveLength(2);
});

test('a homebrew symbol on the inset cannot cover the line', () => {
  terrain.finish(play);
  const [tile] = pieces;
  const detail = play.details[0];
  detail.band = {
    tracks: [
      [
        [-2, 0],
        [2, 0],
      ],
    ],
    color: '#67371C',
  };
  detail.decals = [
    { model: '/obj/icon/city.obj', center: [0, 0], rotation: 60, size: 1, outline: true },
    { model: '/obj/icon/city.obj', center: [0, 1], rotation: 60, size: 1, outline: false },
  ];
  terrain.paint(tile, play);
  s.flush();
  expect(gmNotes(tile)).toEqual(['dz:decal:1:2']);
});

test('a resume', () => {
  /* Save once with one territory flying and one still queued, then reopen the completed table.
   * Neither load should start a new sweep. */
  for (const frame of [15, 60]) {
    s.flush(frame);
    play = copy(play) as Data;
    s.discardCallbacks();
    s.start();
    terrain = s.modules().Terrain;
    for (const piece of pieces) {
      terrain.paint(piece, play);
    }
    if ((play.queue as Data[])[0]) {
      spawn();
    }
    expectHome();
  }
});

test('a slow download', () => {
  s.flush(120);
  spawn();
  expectHome();
});

test('a fast deal', () => {
  spawn();
  s.flush(6);
  terrain.finish(play);
  expectHome();
  s.flush(95);
  expectHome();
});
