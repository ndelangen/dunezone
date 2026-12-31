import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createRack } from './rack';

afterEach(() => {
  vi.unstubAllGlobals();
});

function tile() {
  return {
    Name: 'Custom_Tile',
    GMNotes: 'dz:draft:crest:1',
    ColorDiffuse: { r: 1, g: 1, b: 1, a: 1 },
    CustomImage: { CustomTile: { Thickness: 0.25 } },
    Transform: { posX: 2, posY: 0.65, posZ: 4, rotX: 0, rotY: 0, rotZ: 0, scaleX: 2, scaleY: 1, scaleZ: 2 },
  };
}

test('a multi-face crest omits only its active one-based state', () => {
  const crest = vi.fn(tile);
  const rack = createRack(crest);
  const rows = ['one', 'two', 'three'].map((id) => ({ name: 'Fremen', id }));
  const data = tile();
  vi.stubGlobal('spawnObjectData', vi.fn());
  rack.spawn({ rows, enabled: true, index: 2 }, data);
  expect(crest.mock.calls).toEqual([
    [rows[0], 4, true],
    [rows[2], 4, true],
  ]);
  expect(data).toMatchObject({
    States: {
      '1': { GMNotes: 'dz:draft:variant:one', Transform: { rotY: 180 } },
      '3': { GMNotes: 'dz:draft:variant:three', DragSelectable: false },
    },
  });
  expect(data).not.toHaveProperty('States.2');
});

test('taking a crest during its exit cancels the last frame and restores the live stroke', () => {
  const rack = createRack(tile);
  const family = { rows: [{ id: 'one', name: 'Fremen' }], enabled: true, index: 1 };
  const frames = vi.fn<typeof Wait.frames>();
  vi.stubGlobal('Wait', { frames });
  vi.stubGlobal('Time', { time: 0 });
  const piece = {
    setGMNotes: vi.fn(),
    setName: vi.fn(),
    setDescription: vi.fn(),
    setVectorLines: vi.fn(),
    setLock: vi.fn(),
    highlightOff: vi.fn(),
    getGUID: () => 'abc123',
    isDestroyed: () => false,
    getScale: () => ({ x: 2 }),
    setScale: vi.fn(),
    setPosition: vi.fn(),
    setRotation: vi.fn(),
    setColorTint: vi.fn(),
    setInvisibleTo: vi.fn(),
  } as unknown as GObject;
  rack.store({ family, object: piece, choice: 'one' }, 0);
  expect(frames).toHaveBeenCalledOnce();
  const points3 = [{ x: 1, y: 0, z: 0 }];
  const data = { ...tile(), AttachedVectorLines: [{ points3, loop: true }] };
  expect(rack.take(family, data)).toBe(piece);
  frames.mock.calls[0][0]();
  expect(piece.setVectorLines).toHaveBeenLastCalledWith([{ points: points3, loop: true }]);
  expect(piece.setPosition).toHaveBeenCalledExactlyOnceWith([2, 0.65, 4]);
  expect(piece.interactable).toBe(true);
  expect(frames).toHaveBeenCalledOnce();
  expect(rack.take(family, data)).toBeUndefined();
});
