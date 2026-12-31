import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createStorm } from './storm';
import { sectorLines } from './stormBoard';
import { createTurnOrder } from './turnOrder';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a cut through a dash preserves the distance to the next dash on a stretched map', () => {
  const [line] = sectorLines(
    [
      [
        [0.5, 0.4375],
        [0.5, 0.25],
      ],
    ],
    64,
    { x: 2, z: 3 },
    0.1
  );
  expect(line.points).toEqual([
    [0, 0.1, (4 * 10) / 64],
    [0, 0.1, (5 * 10) / 64],
    [0, 0, (6 * 10) / 64],
    [0, 0.1, (7 * 10) / 64],
    [0, 0.1, (12 * 10) / 64],
    [0, 0, (13 * 10) / 64],
    [0, 0.1, (14 * 10) / 64],
    [0, 0.1, (16 * 10) / 64],
  ]);
  expect(line.thickness).toBe(0.033 / 2);
});

test('a stretch entirely in a gap or with no length adds no native line', () => {
  const lines = sectorLines(
    [
      [
        [0.5 + 5 / 64, 0.5],
        [0.5 + 7 / 64, 0.5],
      ],
      [
        [0.5, 0.5],
        [0.5, 0.5],
      ],
    ],
    64,
    { x: 1, z: 1 },
    0.1
  );
  expect(lines).toEqual([]);
});

function fixture() {
  const marker = {
    setDescription: vi.fn(),
    setLock: vi.fn(),
    setPosition: vi.fn(),
    setRotation: vi.fn(),
    interactable: true,
  };
  vi.stubGlobal('getObjectFromGUID', () => marker);
  vi.stubGlobal('Time', { delta_time: 5 });
  const frames = vi.fn<typeof Wait.frames>();
  vi.stubGlobal('Wait', { frames });
  const ring = { sectors: () => [0, 17], initial: () => 1, sectorAt: () => 2 };
  const storm = createStorm({
    top: 0.67,
    version: 'test',
    frame: 64,
    art: { radial: 15, tangent: 1, tint: '#FFFFFF', alpha: 0.28 },
    ring,
    distance: createTurnOrder(ring).distance,
    url: (path) => path,
    lettering: { start: vi.fn() },
    pieces: {
      board: { wedge: 0.55, sector: 0.56 },
      tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
      model: (path) => path,
      relief: vi.fn(),
    },
  });
  const play = { labels: [], count: 2, storm: 0, stormGuid: 'wind', sectors: [], roster: ['Guild', '[<Chöam>]'] };
  return { storm, play, marker, frames };
}

test('a save without an opening index still holds the marker for its initial storm', () => {
  const { storm, play } = fixture();
  expect(storm.advance({ ...play, opening: { steps: [{ kind: 'storm' }] } }, 1)).toBe(false);
});

test('the description names the next crest across zero and strips only markup', () => {
  const { storm, play, marker } = fixture();
  storm.refresh(play);
  expect(marker.setDescription).toHaveBeenCalledWith(
    'Sector 1\nFirst in storm order   Chöam\nFlip to advance one sector, type a distance or drop on a sector.'
  );
});

test('a typed move commits all laps before its first frame and keeps a lock acquired during flight', () => {
  const { storm, play, marker, frames } = fixture();
  expect(storm.advance(play, 37)).toBe(true);
  expect(play.storm).toBe(17);
  expect(marker.setPosition).not.toHaveBeenCalled();
  expect(storm.place(play, 2)).toBe(false);
  storm.hold(play, true);
  frames.mock.calls[0][0]();
  expect(marker.setRotation).toHaveBeenLastCalledWith([0, 440, 0]);
  expect(marker.interactable).toBe(false);
  storm.hold(play, false);
  expect(marker.interactable).toBe(true);
});
