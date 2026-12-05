// @vitest-environment jsdom

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vite-plus/test';

import { handChanges, handFaces, useHandChanges } from './handChanges';
import type { HandFace } from './handChanges';

afterEach(cleanup);

const up = (id: string): HandFace => ({ id, faceUp: true });
const down = (id: string): HandFace => ({ id, faceUp: false });

test('a hand that only changed its order has no changes', () => {
  expect(handChanges([up('a'), down('b')], [down('b'), up('a')])).toBe(0);
  expect(handChanges([], [])).toBe(0);
});

test('counts each piece that arrived, left, or was turned over, once', () => {
  expect(handChanges([up('a')], [up('a'), down('b')])).toBe(1);
  expect(handChanges([up('a'), down('b')], [up('a')])).toBe(1);
  expect(handChanges([up('a'), down('b')], [up('a'), up('b')])).toBe(1);
  /* b left, c arrived, a turned over. */
  expect(handChanges([up('a'), down('b')], [down('a'), up('c')])).toBe(3);
});

test('reads each piece of the hand by the side its first item shows', () => {
  expect(
    handFaces([
      { id: 'a', items: [{ faceUp: true }] },
      { id: 'b', items: [{ faceUp: false }, { faceUp: true }] },
      { id: 'c', items: [] },
    ])
  ).toEqual([up('a'), down('b'), down('c')]);
});

type Props = { hand: readonly HandFace[] | undefined; open: boolean };
const hook = (initial: Props) =>
  renderHook(({ hand, open }: Props) => useHandChanges(hand, open), { initialProps: initial });

test('the hand the table starts with counts nothing', () => {
  expect(hook({ hand: [up('a'), up('b')], open: false }).result.current).toBe(0);
});

test('counts what changed while the Panel was shut, and nothing once it is opened or shut again', () => {
  const { result, rerender } = hook({ hand: [up('a')], open: false });
  rerender({ hand: [up('a'), down('b'), down('c')], open: false });
  expect(result.current).toBe(2);
  rerender({ hand: [up('a'), down('b'), down('c')], open: true });
  expect(result.current).toBe(0);
  rerender({ hand: [up('a'), down('b'), down('c')], open: false });
  expect(result.current).toBe(0);
});

test('a change seen with the Panel open is not counted after it shuts', () => {
  const { result, rerender } = hook({ hand: [up('a')], open: true });
  rerender({ hand: [up('a'), up('b')], open: true });
  expect(result.current).toBe(0);
  rerender({ hand: [up('a'), up('b')], open: false });
  expect(result.current).toBe(0);
  rerender({ hand: [up('b')], open: false });
  expect(result.current).toBe(1);
});

test('a change undone while the Panel was shut counts nothing', () => {
  const { result, rerender } = hook({ hand: [up('a')], open: false });
  rerender({ hand: [down('a')], open: false });
  expect(result.current).toBe(1);
  rerender({ hand: [up('a')], open: false });
  expect(result.current).toBe(0);
});

test('a table that shows no hand counts nothing, and the hand that comes back is compared with the one last seen', () => {
  const { result, rerender } = hook({ hand: [up('a')], open: false });
  rerender({ hand: undefined, open: false });
  expect(result.current).toBe(0);
  rerender({ hand: [up('a'), up('b')], open: false });
  expect(result.current).toBe(1);
});

test('a hand that first arrives later is where the count starts', () => {
  const { result, rerender } = hook({ hand: undefined, open: false });
  rerender({ hand: [up('a')], open: false });
  expect(result.current).toBe(0);
});
