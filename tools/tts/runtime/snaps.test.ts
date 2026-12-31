import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createSnaps } from './snaps';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fixture(points: SnapPoint<VectorInput>[] = []) {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  vi.stubGlobal('getObjects', () => []);
  const setSnapPoints = vi.fn((next: SnapPoint<VectorInput>[]) => {
    points = next;
  });
  vi.stubGlobal('Global', { getSnapPoints: () => points, setSnapPoints });
  const snaps = createSnaps({
    seats: () => ['White', 'Red', 'Blue', 'Yellow'],
    identity: () => $multi(),
    snap: (sector) => $multi([sector, 1, 0], sector * 20),
    leaders: { slots: () => undefined, slotFor: vi.fn(), covered: vi.fn() },
  });
  return { snaps, setSnapPoints, points: () => points };
}

test('rebuilding snaps preserves personal tags, multi-tag points and malformed lookalikes', () => {
  const keep = [
    {},
    { tags: ['DZ:SNAP:CREST', 'mine'] },
    { tags: ['dz:snap:leader:4:2:extra'] },
    { tags: ['dz:snap:troop:-1:2'] },
  ];
  const { snaps, points } = fixture([...keep, { tags: ['DZ:SNAP:LEADER:01:2'] }, { tags: ['dz:snap:crest'] }]);
  snaps.start({ count: 4, ring: [0] });
  expect(points().slice(0, keep.length)).toEqual(keep);
  expect(points()).toHaveLength(keep.length + 18);
  const addTag = vi.fn();
  snaps.bind({ getGMNotes: () => 'dz:faction:1', getTags: () => [], addTag } as unknown as GObject);
  expect(addTag).toHaveBeenCalledExactlyOnceWith('dz:snap:crest');
});

test('troop snaps wait for this table and keep the original troop index after an empty home', () => {
  const { snaps, setSnapPoints, points } = fixture();
  const home: VectorTuple = [17, 2, 3];
  const play = {
    count: 4,
    ring: [0],
    opening: { index: 1, steps: [{ kind: 'traitors' }, { kind: 'forces' }] },
    tanks: [{ seat: 4, troops: [{}, { home }] }],
  };
  snaps.start(play);
  expect(points()).toHaveLength(18);
  play.opening.index = 2;
  snaps.refresh({ ...play });
  expect(setSnapPoints).toHaveBeenCalledTimes(1);
  snaps.refresh(play);
  snaps.refresh(play);
  expect(setSnapPoints).toHaveBeenCalledTimes(2);
  expect(points()[18]).toEqual({
    position: [17, 0.65, 3],
    rotation: [0, 270, 0],
    rotation_snap: true,
    tags: ['dz:snap:troop:4:2'],
  });
});
