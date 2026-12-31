import { expect, test } from 'vite-plus/test';

import { bankDrawSpot, close } from './paymentCases';
import { updateCrestText } from './paymentCrests';

test('loading an old crest keeps the faction text and only updates the retired payment instructions', () => {
  const saved = [
    'Drop spice on another crest to pay or leave a bribe. Turn to receive bribes or payments.',
    'Drop on another crest to offer an alliance.',
    'Type an amount. Drop this crest on another crest. Turn for a bribe. Flip to cancel. Custom note.',
    'Flip to sit out of bidding or rejoin. During movement, flip when done.',
    'Keep this text. Turn for a bribe. Flip to cancel.',
    '',
  ].join('\n');
  const current = [
    'Drop spice on another crest to leave a stack by their shield. Drop it on your own crest to put it away.',
    'Drop your alliance stand here to offer an alliance.',
    'Type an amount. Drop this crest on another crest or the bank to pay. Flip to cancel. Custom note.',
    'Flip to sit out of bidding or rejoin. During movement or battle, flip when done.',
    'Keep this text. Turn for a bribe. Flip to cancel.',
    '',
  ].join('\n');
  expect(updateCrestText(saved)).toBe(current);
  expect(updateCrestText(current)).toBe(current);
});

test('the bank leaves room for a tile beside the ring and draws along the tangent', () => {
  const outer = 17.8;
  expect(bankDrawSpot({ x: 0, z: outer + 0.39 }, outer)).toBeUndefined();
  expect(bankDrawSpot({ x: 0, z: outer + 0.4 }, outer)).toEqual({ x: -1.74, z: outer + 0.4 });
  const spot = bankDrawSpot({ x: -12, z: 16 }, outer);
  expect(spot?.x).toBeCloseTo(-12 - 1.74 * 0.8);
  expect(spot?.z).toBeCloseTo(16 - 1.74 * 0.6);
});

test('a payment on the rim counts as a drop on the bank', () => {
  const bank = { x: 10, z: 12 };
  expect(close({ x: 10.75, z: 12 }, bank, 0.75)).toBe(true);
  expect(close({ x: 10.75, z: 12.01 }, bank, 0.75)).toBe(false);
});
