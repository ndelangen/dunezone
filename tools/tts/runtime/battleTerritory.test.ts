import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createFiles } from './files';
import { createPieces } from './pieces';
import { createTerrain } from './terrain';
import type { Mark, Play } from './terrain';

afterEach(() => {
  vi.unstubAllGlobals();
});

function territory(index: number) {
  const draw = vi.fn<GObject['setVectorLines']>();
  const piece: Partial<GObject> = {
    getGMNotes: () => 'dz:terrain:' + index,
    getPosition: () => ({ x: 3, z: -2, y: 0.6 }) as Vector,
    isDestroyed: () => false,
    setVectorLines: draw,
    highlightOn: vi.fn(),
    highlightOff: vi.fn(),
  };
  return { piece: piece as GObject, draw, lines: () => draw.mock.lastCall![0] };
}

function board() {
  // The basin has a notch in the northeast. Its outer boundary and its hole wind the same way.
  const shell: Mark[] = [
    [-4, -4],
    [4, -4],
    [4, 0],
    [2, 0],
    [2, 4],
    [-4, 4],
    [-4, -4],
  ];
  const hole: Mark[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ];
  const labels = [
    { name: 'Custom basin', x: 1, y: 1 },
    { name: 'Polar Sink', polar: true, x: 1, y: 1 },
  ];
  const play: Play = {
    labels,
    details: [[shell, hole], [hole.toReversed()]].map((boundaries) => ({ boundaries, width: 0.07, decals: [] })),
  };
  const basin = territory(1);
  const pole = territory(2);
  const scan = vi.fn(() => [basin.piece, pole.piece]);
  vi.stubGlobal('getObjects', scan);
  const terrain = createTerrain({ pieces: createPieces(createFiles({}), () => 1), footprints: {} });
  terrain.paint(basin.piece, play);
  terrain.paint(pole.piece, play);
  return { terrain, play, scan, basin, pole };
}

test('the beacon finds holes, shared edges and concave terrain with one scan per board', () => {
  const { terrain, play, scan } = board();
  const hit = (x: number, z: number) => terrain.battleAt(play, { x, z });
  for (let frame = 0; frame < 60; frame++) {
    expect(hit(3, -2)).toEqual({ index: 2, name: 'Polar Sink' });
    expect(hit(6, -3)).toEqual({ index: 1, name: 'Custom basin' });
    expect(hit(4, -2)?.index).toBe(1);
    expect(hit(6, -1)).toBeUndefined();
    expect(hit(0, 9)).toBeUndefined();
  }
  expect(scan).toHaveBeenCalledOnce();
});

test('moving the beacon restores the old borders and marks every ring on the new territory', () => {
  const { terrain, play, basin, pole } = board();
  const original = basin.lines();
  const polar = pole.lines();
  terrain.battleHighlight(play, 1);
  expect(basin.lines().slice(0, 2)).toEqual(original);
  const rims = basin.lines().slice(2);
  expect(rims).toHaveLength(2);
  const [outside, inside] = rims.map(({ points }) => {
    const vertex = points[0];
    return Array.isArray(vertex) ? vertex[0] : vertex.x;
  });
  expect(outside).toBeLessThan(-4);
  expect(inside).toBeGreaterThan(-1);
  for (const { points, color } of rims) {
    expect(points[0]).toEqual(points.at(-1));
    expect(color).toMatchObject({ r: 201 / 255, g: 42 / 255, b: 42 / 255 });
  }
  terrain.battleHighlight(play, 2);
  expect(basin.lines()).toEqual(original);
  expect(pole.lines()).toHaveLength(2);
  terrain.battleHighlight(play);
  expect(pole.lines()).toEqual(polar);
});

test('guide expiry and repeated hover leave the battle target in place without redrawing it', () => {
  const { terrain, play, scan, basin, pole } = board();
  const timers: (() => void)[] = [];
  vi.stubGlobal('Wait', { time: (run: () => void) => timers.push(run) });
  const polar = pole.lines();
  const tint = { r: 0, g: 1, b: 1 };
  terrain.guide(basin.piece, play, tint, 2);
  terrain.guide(pole.piece, play, tint, 2);
  terrain.battleHighlight(play, 1);
  const marked = basin.lines();
  const draws = basin.draw.mock.calls.length;
  terrain.guide(basin.piece, play, tint, 1);
  for (let frame = 0; frame < 60; frame++) {
    terrain.battleHighlight(play, 1);
  }
  expect(timers).toHaveLength(2);
  for (const expire of timers) {
    expire();
  }
  expect(basin.draw).toHaveBeenCalledTimes(draws);
  expect(basin.lines()).toBe(marked);
  expect(pole.lines()).toEqual(polar);
  expect(scan).toHaveBeenCalledOnce();
});
