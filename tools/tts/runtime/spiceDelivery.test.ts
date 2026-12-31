import { afterEach, expect, test, vi } from 'vite-plus/test';

import * as motion from './motion';
import { createPaymentLabel } from './paymentLabel';
import { createSpiceDelivery, settleReceipts } from './spiceDelivery';
import { paymentMemo, plateIndex, recipient, sameGroup } from './spiceTags';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('older receipts can still be collected without merging them into the current turn', () => {
  const group = '1:0:0:0:0:0:0:';
  for (const suffix of ['', 'old', `2:-3:${group}`, `2.0:3:${group}`, `2:3:${group}Red`]) {
    const memo = `dz:payment:012:${suffix}`;
    expect(recipient({ memo })).toBe(12);
    expect(sameGroup({ memo }, group)).toBe(false);
  }
  expect(recipient({ memo: 'dz:payment:12' })).toBeUndefined();
  expect(recipient({ memo: 'dz:payment: 12:3' })).toBeUndefined();
});

test('a saved plate needs its own seat and an exact slot number', () => {
  expect(plateIndex('dz:spicePlate:12:02', 12)).toBe(2);
  expect(plateIndex('dz:spicePlate:12:02', 1)).toBeUndefined();
  expect(plateIndex('dz:spicePlate:12:2:copy', 12)).toBeUndefined();
});

test('a sliding pile wins over the first gap and keeps the plate number on its original receipt', () => {
  vi.stubGlobal('getObjects', () => []);
  const label = createPaymentLabel(() => ['White', 'Red', 'Blue', 'Yellow']);
  const play = { count: 4, phaseStep: 0, paymentSerial: 9 };
  const memo = paymentMemo({ seat: 4, index: 6, serial: 8, group: label.group(play, 1) });
  const pile = { memo, isDestroyed: () => false, getLock: () => true } as GObject;
  vi.spyOn(motion, 'busy').mockImplementation((piece) => piece === pile);
  const row = [
    { x: 5, z: 8, index: 1, count: 0 },
    { x: 6, z: 8, index: 2, count: 3, pile, busy: true },
  ];
  const delivery = createSpiceDelivery({
    spots: { changed: vi.fn(), loose: 'dz:snap:spice', move: vi.fn(), row: () => row },
    table: { participating: () => true, notify: vi.fn() },
    deposit: vi.fn(),
    label,
  });
  expect(delivery.plan(play, { from: 1, to: 4, color: 'White' })).toMatchObject({
    index: 2,
    memo: 'dz:payment:4:6:8:1:0:0:0:0:0:0:',
    rotation: [0, 270, 0],
  });
  expect(play.paymentSerial).toBe(9);
  expect(delivery.plan(play, { from: 2, to: 4, color: 'Red' })).toMatchObject({
    index: 1,
    memo: 'dz:payment:4:1:10:2:0:0:0:0:0:0:',
  });
  expect(play.paymentSerial).toBe(10);
});

test('a shortfall reduces credit for the earliest payments first', () => {
  const confirm = vi.fn();
  const receipts = [2, 4, 1].map((amount) => ({ amount, confirm }));
  /* Three coins were already on the plate. Four of the seven new coins landed. */
  settleReceipts({ expected: 10, receipts }, 7, true);
  expect(confirm.mock.calls).toEqual([
    [0, true],
    [3, true],
    [1, true],
  ]);
});
