import { describe, expect, test } from 'vite-plus/test';

import { spawnSpiceAtInState, spawnSpiceInState } from './commands';
import { freshTableState } from './model';
import { isSpicePiece, SPICE_LAYER_HEIGHT, SPICE_LAYER_PITCH } from './spice';
import { createSpiceStack, isSpiceBankPosition, spiceBankSlot } from './spiceBank';
import {
  CONTACT_SHADOW_EPSILON,
  contactShadowHeightAt,
  contactShadowScale,
  restingPositionAt,
  stackTopHeight,
  TABLE_SURFACE_Y,
  visibleLayerCount,
} from './tableGeometry';
import { isCollisionFreePosition } from './tablePhysics';
import { applyDraftToState, draftForGesture, heldPieceFor, settleCarryAtPosition } from './tableState';

describe('shared Spice Bank', () => {
  test('adds each batch to one fixed Spice Bank stack with distinct items and actor counts', () => {
    const first = spawnSpiceInState(freshTableState(), 10, 'Alice');
    const source = first.pieces.find(isSpicePiece)!;
    const second = spawnSpiceInState(first, 2, 'Bob');
    const spice = second.pieces.filter(isSpicePiece);
    expect(spice.map((piece) => piece.items.length)).toEqual([12]);
    expect(spice[0]).toEqual({
      ...source,
      items: [...source.items, ...createSpiceStack(first.nextEventNumber, 2).items],
    });
    expect(second.selectedPieceId).toBe(source.id);
    expect(first.pieces.find(isSpicePiece)?.items).toHaveLength(10);
    expect(new Set(spice.flatMap((piece) => piece.items.map((item) => item.id))).size).toBe(12);
    expect(second.events.slice(0, 2).map((event) => event.message)).toEqual([
      'Bob spawned 2 spice.',
      'Alice spawned 10 spice.',
    ]);
    for (const piece of spice) {
      expect(isSpiceBankPosition(piece.position)).toBe(false);
      expect(
        isCollisionFreePosition(
          piece,
          piece.position,
          second.pieces.filter((other) => other !== piece)
        )
      ).toBe(true);
    }
  });

  test('spice dragged out of the Spice Bank lands where it was let go, and joins a spice stack there', () => {
    const first = spawnSpiceAtInState(freshTableState(), 3, [-2, 0.18, -2], 'Alice');
    const placed = first.pieces.filter(isSpicePiece);
    expect(placed).toHaveLength(1);
    expect(placed[0]!.items).toHaveLength(3);
    expect(placed[0]!.position[0]).toBeCloseTo(-2);
    expect(placed[0]!.position[2]).toBeCloseTo(-2);
    expect(first.events[0]).toMatchObject({
      command: 'spice.spawn',
      message: 'Alice took 3 spice from the Spice Bank.',
    });
    const second = spawnSpiceAtInState(first, 2, placed[0]!.position, 'Bob');
    expect(second.pieces.filter(isSpicePiece).map((piece) => piece.items.length)).toEqual([5]);
    expect(new Set(second.pieces.filter(isSpicePiece)[0]!.items.map((item) => item.id)).size).toBe(5);
  });

  test('does not move the spawn point or an obstructing piece', () => {
    const state = freshTableState();
    const position = createSpiceStack(state.nextEventNumber, 1).position;
    state.pieces[0] = { ...state.pieces[0], position };
    const before = structuredClone(state);
    expect(() => spawnSpiceInState(state, 2)).toThrow('blocking the Spice Bank spawn point');
    expect(state).toEqual(before);
  });

  test('does not add to a locked Spice Bank stack or place a second one', () => {
    const first = spawnSpiceInState(freshTableState(), 10);
    const state = { ...first, pieces: first.pieces.map((piece) => ({ ...piece, locked: true })) };
    const before = structuredClone(state);
    expect(() => spawnSpiceInState(state, 2)).toThrow('locked or being moved');
    expect(state).toEqual(before);
  });

  test('rejects invalid batches without changing the table', () => {
    const state = freshTableState();
    const before = structuredClone(state);
    for (const count of [0, -1, 11, 1.5, NaN, Infinity]) {
      expect(() => spawnSpiceInState(state, count)).toThrow('between 1 and 10');
    }
    expect(state).toEqual(before);
  });

  test('uses compact layered token geometry without changing other markers', () => {
    const piece = createSpiceStack(2, 10);
    expect(visibleLayerCount(piece)).toBe(10);
    expect(stackTopHeight(piece)).toBeCloseTo(SPICE_LAYER_HEIGHT + 9 * SPICE_LAYER_PITCH);
    expect(contactShadowScale(piece, false)[0]).toBeCloseTo(0.285);
    expect(visibleLayerCount({ ...piece, stackKey: null })).toBe(1);
    expect(contactShadowScale('marker', false)[0]).toBe(1);
  });

  test('grows like a troop stack: a layer per token up to eight, then ever less per token', () => {
    const stack = createSpiceStack(2, 1);
    const layers = (count: number) =>
      visibleLayerCount({
        ...stack,
        items: Array.from({ length: count }, (_, index) => ({ id: `s-${index}`, faceUp: true })),
      });
    expect([1, 4, 8, 9, 12, 20, 30, 60].map(layers)).toEqual([1, 4, 8, 9, 10, 12, 14, 17]);
  });

  test('keeps a spice shadow below its token just beyond the board rim', () => {
    const piece = createSpiceStack(2, 1);
    const position = restingPositionAt([5, 0, 0], piece);
    const shadowY = contactShadowHeightAt(position, piece);

    expect(position[1]).toBe(TABLE_SURFACE_Y);
    expect(shadowY).toBeCloseTo(TABLE_SURFACE_Y + CONTACT_SHADOW_EPSILON);
    expect(shadowY).toBeLessThan(position[1] + stackTopHeight(piece));
  });

  test('the ordinary local drop flow deletes only the peeled spice at the Spice Bank', () => {
    const state = spawnSpiceInState(freshTableState(), 10, 'Alice');
    const source = state.pieces.find(isSpicePiece)!;
    const draft = draftForGesture(source, 'top')!;
    const position = spiceBankSlot().position;
    const settled = settleCarryAtPosition(state, draft, position)!;
    expect(settled.position).toEqual(position);
    expect(heldPieceFor(state, settled)?.items.length).toBe(1);
    const returned = applyDraftToState(state, settled, 'Alice');
    expect(returned.pieces.find((piece) => piece.id === source.id)?.items.length).toBe(9);
    expect(returned.pieces.filter(isSpicePiece)).toHaveLength(1);
    expect(returned.events[0].message).toBe('Alice returned 1 spice to the Spice Bank.');
    expect(returned.pieces.filter((piece) => !isSpicePiece(piece))).toEqual(
      state.pieces.filter((piece) => !isSpicePiece(piece))
    );
    expect(returned.draftMove).toBeNull();
  });

  test('a locked source and an invalid withdrawal cannot be deleted', () => {
    const state = spawnSpiceInState(freshTableState(), 3);
    const source = state.pieces.find(isSpicePiece)!;
    const draft = { ...draftForGesture(source, 'top')!, position: spiceBankSlot().position };
    const locked = { ...state, pieces: state.pieces.map((piece) => ({ ...piece, locked: true })) };
    const rejected = applyDraftToState(locked, draft);
    expect(rejected.events[0].status).toBe('rejected');
    expect(rejected.pieces).toEqual(locked.pieces);
    const duplicate = { ...draft, withdrawals: [...draft.withdrawals, ...draft.withdrawals] };
    const repeated = applyDraftToState(state, duplicate);
    expect(repeated.events[0].status).toBe('rejected');
    expect(repeated.pieces).toEqual(state.pieces);
  });
});
