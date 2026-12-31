import { expect, test, vi } from 'vite-plus/test';

import { dealFrame } from './sessionDeal';
import { fixture } from './sessionPieces';

function piece(id: number): GObjectData {
  return {
    Name: 'Custom_Model',
    GMNotes: 'dz:shield:' + id,
    Transform: { posX: id, posY: 1, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

test('the loader starts up to four models per frame and counts existing downloads toward sixteen', () => {
  for (const [loading, count] of [
    [0, 4],
    [12, 4],
    [13, 3],
    [15, 1],
    [16, 0],
    [17, 0],
  ]) {
    const pieces = [1, 2, 3, 4, 5].map(piece);
    const queue = pieces.slice();
    const place = vi.fn((_data: GObjectData) => true);
    expect(dealFrame(queue, loading, place)).toBe(true);
    expect(place.mock.calls.map(([data]) => data)).toEqual(pieces.slice(0, count));
    expect(queue).toEqual(pieces.slice(count));
  }
});

test('ten contained objects give a piece the entire next frame', () => {
  const nine = { ...piece(1), ContainedObjects: Array.from({ length: 9 }, (_, i) => piece(i)) };
  const ten = { ...piece(2), ContainedObjects: [...nine.ContainedObjects, piece(9)] };
  const last = piece(3);
  const queue = [piece(0), nine, ten, last];
  expect(dealFrame(queue, 0, () => true)).toBe(true);
  expect(queue).toEqual([ten, last]);
  expect(dealFrame(queue, 0, () => true)).toBe(true);
  expect(queue).toEqual([last]);
});

test('a failed spawn leaves that piece and every later piece in the save', () => {
  const first = piece(1);
  const failed = piece(2);
  const last = piece(3);
  const queue = [first, failed, last];
  expect(dealFrame(queue, 0, (data) => data !== failed)).toBe(false);
  expect(queue).toEqual([failed, last]);
});

test('only the case and numbered shields wait for their textures before leaving storage', () => {
  for (const tag of ['dz:case', 'dz:shield:01', 'dz:shield:0']) {
    expect(fixture(tag)).toBe(true);
  }
  for (const tag of [undefined, 'dz:case:1', 'dz:shield:', 'dz:shield:01:2', 'dz:shield:-1', 'dz:mount:Red:1']) {
    expect(fixture(tag)).toBe(false);
  }
});
