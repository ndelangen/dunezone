import { describe, expect, test } from 'vite-plus/test';

import { applyPieceAction, initialSnapshot, returnablePiece } from '../commands';
import { freshTableState } from '../model';
import type { TablePiece, TableState } from '../model';
import { SPECTATOR_SEAT } from '../schema';
import { ACTION_POLICY } from './actionPolicy';
import { hostedFixturePlan } from './fixture';
import { Room } from './room';

type Identity = Parameters<Room['command']>[0];

const identity = (name: string, viewerSeat: string): Identity => ({
  connectionId: `${name}-connection`,
  userId: `${name}-user`,
  viewerSeat,
  displayName: name,
  color: '#d0c8b9',
});
const alice = identity('alice', 'harkonnen');
const bob = identity('bob', 'atreides');
const observer = identity('olga', SPECTATOR_SEAT);
const FACTIONS: Record<string, string> = { [alice.userId]: 'harkonnen', [bob.userId]: 'atreides' };
const LOOSE = 'treachery-card-loose';
const DECK = 'treachery-deck';

function room() {
  return new Room(
    { ...initialSnapshot(), roster: hostedFixturePlan.roster },
    () => ['harkonnen', 'atreides'],
    (id) => FACTIONS[id]
  );
}

const pieceById = (state: Pick<TableState, 'pieces'>, id: string) => state.pieces.find((piece) => piece.id === id);

describe('returning a piece to the game box', () => {
  test('moves the whole piece into the box instead of taking it out of the game, and logs who did it', () => {
    const state = freshTableState();
    const deck = pieceById(state, DECK)!;
    const next = applyPieceAction(state, { kind: 'box-return', pieceId: DECK }, 0, 'Fremen');
    expect(next.pieces).toHaveLength(state.pieces.length);
    expect(pieceById(next, DECK)).toMatchObject({ inventory: 'shared', items: deck.items.map(({ id }) => ({ id })) });
    expect(next.events[0]).toMatchObject({
      command: 'piece.box-return',
      status: 'accepted',
      message: `Fremen returned ${deck.label} to the game box.`,
    });
  });

  test('lies in the box with cards face down and tokens as they lay, so a face-down token stays hidden', () => {
    const state = freshTableState();
    const card = pieceById(state, LOOSE)!;
    const shown: TableState = {
      ...state,
      pieces: state.pieces.map((piece) =>
        piece === card ? { ...card, items: card.items.map((item) => ({ ...item, faceUp: true })) } : piece
      ),
    };
    const boxedCard = pieceById(applyPieceAction(shown, { kind: 'box-return', pieceId: LOOSE }, 0), LOOSE)!;
    expect(boxedCard.items.every((item) => !item.faceUp)).toBe(true);
    const troops = pieceById(state, 'harkonnen-force-stack')!;
    const hidden: TableState = {
      ...state,
      pieces: state.pieces.map((piece) =>
        piece === troops ? { ...troops, items: troops.items.map((item) => ({ ...item, faceUp: false })) } : piece
      ),
    };
    const boxedTroops = pieceById(applyPieceAction(hidden, { kind: 'box-return', pieceId: troops.id }, 0), troops.id)!;
    expect(boxedTroops.items.every((item) => !item.faceUp)).toBe(true);
    const shownTroops = pieceById(applyPieceAction(state, { kind: 'box-return', pieceId: troops.id }, 0), troops.id)!;
    expect(shownTroops.items).toEqual(troops.items);
  });

  test('clears the selection of the returned piece', () => {
    const state = { ...freshTableState(), selectedPieceId: 'harkonnen-force-stack' };
    expect(
      applyPieceAction(state, { kind: 'box-return', pieceId: 'harkonnen-force-stack' }, 0).selectedPieceId
    ).toBeNull();
  });

  test('refuses what a delete refuses: a locked piece, a marker and a faction token', () => {
    const state = freshTableState();
    const locked = { ...state, pieces: state.pieces.map((piece) => ({ ...piece, locked: piece.id === DECK })) };
    expect(() => applyPieceAction(locked, { kind: 'box-return', pieceId: DECK }, 0)).toThrow(/Unlock/);
    const token: TablePiece = {
      ...pieceById(state, 'harkonnen-force-loose')!,
      id: 'token',
      stackKey: 'faction-token:harkonnen',
    };
    const marker: TablePiece = { ...pieceById(state, LOOSE)!, id: 'marker', kind: 'marker' };
    const extra = { ...state, pieces: [...state.pieces, token, marker] };
    for (const pieceId of ['token', 'marker']) {
      expect(returnablePiece(pieceById(extra, pieceId)!)).toBe(false);
      expect(() => applyPieceAction(extra, { kind: 'box-return', pieceId }, 0)).toThrow(
        /cannot be returned to the game box/
      );
    }
  });

  test('the room treats it as it treats a delete', () => {
    expect(ACTION_POLICY['box-return']).toEqual(ACTION_POLICY.delete);
  });

  test('a seated player returns a piece, and it can be taken out of the box again', () => {
    const target = room();
    target.accept(target.command(bob, { kind: 'box-return', pieceId: LOOSE }, target.snapshot.revision));
    expect(pieceById(target.snapshot.table, LOOSE)).toMatchObject({ inventory: 'shared' });
    expect(target.snapshot.table.events[0]?.message).toBe('Atreides returned Treachery card to the game box.');
    /* Unlike a delete, nothing is kept for restoring: the piece is still in the game. */
    expect(target.snapshot.deletedPieces).toEqual([]);
  });

  test('a piece already in the box is not changed by a second return, and an observer cannot return one', () => {
    const target = room();
    target.accept(target.command(alice, { kind: 'box-return', pieceId: LOOSE }, target.snapshot.revision));
    expect(() => target.command(alice, { kind: 'box-return', pieceId: LOOSE }, target.snapshot.revision)).toThrow(
      'Drag this item onto the table before changing it.'
    );
    expect(() => target.command(observer, { kind: 'box-return', pieceId: DECK }, target.snapshot.revision)).toThrow(
      'Spectators can watch'
    );
    expect(pieceById(target.snapshot.table, DECK)?.inventory).toBeUndefined();
  });

  test('a stale table is refused, as a delete is', () => {
    const target = room();
    const seen = target.snapshot.revision;
    target.accept(target.command(alice, { kind: 'flip', pieceId: LOOSE }, seen));
    expect(() => target.command(bob, { kind: 'box-return', pieceId: DECK }, seen)).toThrow();
  });
});
