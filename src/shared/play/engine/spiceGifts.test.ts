import { describe, expect, test } from 'vite-plus/test';

import { bribePilePosition, factionTokenUnder } from '../bribes';
import { factionTokenRingPose, factionTokenStackKey } from '../factionToken';
import type { TablePiece } from '../model';
import { clientMessageSchema } from '../protocol';
import { isSpicePiece } from '../spice';
import { createSpiceStack } from '../spiceBank';
import { planarDistance, restingPositionAt } from '../tableGeometry';
import { isOverlapFreePosition } from '../tablePhysics';
import { tableSeatAngles } from '../tableSettings';
import { hostedFixturePlan } from './fixture';
import { Room } from './room';

const harkonnen = {
  connectionId: 'harkonnen-connection',
  userId: 'harkonnen-user',
  viewerSeat: 'harkonnen',
  displayName: 'Krell',
  color: '#ed927c',
};
const observer = { ...harkonnen, connectionId: 'observer', userId: 'observer-user', viewerSeat: 'neutral' };

function factionToken(factionId: string, angle: number): TablePiece {
  const pose = factionTokenRingPose(angle);
  const piece: TablePiece = {
    id: `token-${factionId}`,
    label: factionId,
    owner: 'shared',
    color: '#888888',
    accent: '#cccccc',
    items: [{ id: `token-${factionId}-1`, faceUp: true }],
    stackKey: factionTokenStackKey(factionId),
    position: pose.position,
    orientation: pose.orientation,
    flipRevision: 0,
    zoneId: null,
    locked: false,
    kind: 'force',
  };
  return { ...piece, position: restingPositionAt(piece.position, piece) };
}

function room() {
  const snapshot = hostedFixturePlan.snapshot(hostedFixturePlan.roster);
  const angles = tableSeatAngles(hostedFixturePlan.roster.seatCount);
  const spice = createSpiceStack(900, 5);
  const pieces = [factionToken('harkonnen', angles[0]!), factionToken('atreides', angles[1]!), spice];
  const table = new Room(
    {
      ...snapshot,
      table: { ...snapshot.table, pieces },
      versions: Object.fromEntries(pieces.map((piece) => [piece.id, 0])),
      spiceReserves: { harkonnen: 0, atreides: 4 },
    },
    () => ['harkonnen', 'atreides'],
    (userId) => (userId === harkonnen.userId ? 'harkonnen' : undefined)
  );
  return { table, spice, atreides: pieces[1]! };
}

function carry(table: Room, sourcePieceId: string, carryId: string, pickup: 'top' | 'whole' = 'whole') {
  table.begin(harkonnen, {
    carryId,
    sourcePieceId,
    expectedVersion: table.snapshot.versions[sourcePieceId]!,
    pickup,
  });
}

describe('spice given on a faction token', () => {
  test('a payment goes into that faction’s spice reserve and off the table', () => {
    const { table, spice, atreides } = room();
    carry(table, spice.id, 'pay');
    table.accept(
      table.drop(harkonnen, 'pay', {
        position: atreides.position,
        orientation: 0,
        give: { as: 'payment', factionId: 'atreides' },
      }),
      'pay'
    );
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 0, atreides: 9 });
    expect(table.snapshot.table.pieces.filter(isSpicePiece)).toEqual([]);
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.pay',
      message: 'Harkonnen paid 5 spice to Atreides.',
    });
  });

  test('a bribe lands on that faction’s bribe pile, and the next bribe joins it', () => {
    const { table, spice, atreides } = room();
    const pile = bribePilePosition(table.snapshot.table.pieces, table.snapshot.roster, 'atreides')!;
    carry(table, spice.id, 'first', 'top');
    table.accept(
      table.drop(harkonnen, 'first', {
        position: atreides.position,
        orientation: 0,
        give: { as: 'bribe', factionId: 'atreides' },
      }),
      'first'
    );
    carry(table, spice.id, 'second', 'top');
    table.accept(
      table.drop(harkonnen, 'second', {
        position: atreides.position,
        orientation: 0,
        give: { as: 'bribe', factionId: 'atreides' },
      }),
      'second'
    );
    const stacks = table.snapshot.table.pieces.filter(isSpicePiece);
    const bribe = stacks.find((piece) => planarDistance(piece.position, pile) < 0.01);
    expect(bribe?.items).toHaveLength(2);
    expect(stacks.reduce((sum, piece) => sum + piece.items.length, 0)).toBe(5);
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 0, atreides: 4 });
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.bribe',
      message: 'Harkonnen bribed Atreides with 1 spice.',
    });
  });

  test('spice on the giver’s own token goes into its own reserve, or onto its own bribe pile', () => {
    const { table, spice } = room();
    const own = table.snapshot.table.pieces.find((piece) => piece.id === 'token-harkonnen')!;
    const pile = bribePilePosition(table.snapshot.table.pieces, table.snapshot.roster, 'harkonnen')!;
    carry(table, spice.id, 'bribe', 'top');
    table.accept(
      table.drop(harkonnen, 'bribe', {
        position: own.position,
        orientation: 0,
        give: { as: 'bribe', factionId: 'harkonnen' },
      }),
      'bribe'
    );
    const bribe = table.snapshot.table.pieces
      .filter(isSpicePiece)
      .find((piece) => planarDistance(piece.position, pile) < 0.01);
    expect(bribe?.items).toHaveLength(1);
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.bribe',
      message: 'Harkonnen moved 1 spice onto its own bribe pile.',
    });
    carry(table, spice.id, 'bank');
    table.accept(
      table.drop(harkonnen, 'bank', {
        position: own.position,
        orientation: 0,
        give: { as: 'payment', factionId: 'harkonnen' },
      }),
      'bank'
    );
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 4, atreides: 4 });
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.pay',
      message: 'Harkonnen moved 4 spice into its own spice reserve.',
    });
  });

  test('spice cannot be given away from a token, or by an observer', () => {
    const { table, spice } = room();
    carry(table, spice.id, 'away');
    expect(() =>
      table.drop(harkonnen, 'away', {
        position: [0, 0, 0],
        orientation: 0,
        give: { as: 'bribe', factionId: 'atreides' },
      })
    ).toThrow("a faction's token");
    expect(() =>
      table.begin(observer, { carryId: 'watch', sourcePieceId: spice.id, expectedVersion: 0, pickup: 'whole' })
    ).toThrow();
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 0, atreides: 4 });
  });

  test('a gift offered to one faction is refused when another faction’s token now stands there', () => {
    const { table, spice, atreides } = room();
    carry(table, spice.id, 'swapped');
    expect(() =>
      table.drop(harkonnen, 'swapped', {
        position: atreides.position,
        orientation: 0,
        give: { as: 'payment', factionId: 'emperor' },
      })
    ).toThrow("a faction's token");
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 0, atreides: 4 });
  });

  test('only spice can be given', () => {
    const { table, atreides } = room();
    const own = 'token-harkonnen';
    carry(table, own, 'token');
    expect(() =>
      table.drop(harkonnen, 'token', {
        position: atreides.position,
        orientation: 0,
        give: { as: 'payment', factionId: 'atreides' },
      })
    ).toThrow();
  });

  test('the wire carries the choice on the drop', () => {
    const drop = { type: 'drop', commandId: 'c', carryId: 'k', position: [0, 0, 0], orientation: 0 };
    expect(clientMessageSchema.safeParse({ ...drop, give: { as: 'bribe', factionId: 'atreides' } }).success).toBe(true);
    expect(clientMessageSchema.safeParse({ ...drop, give: { as: 'payment', factionId: 'atreides' } }).success).toBe(
      true
    );
    expect(clientMessageSchema.safeParse({ ...drop, give: { as: 'gift', factionId: 'atreides' } }).success).toBe(false);
    expect(clientMessageSchema.safeParse({ ...drop, give: 'bribe' }).success).toBe(false);
  });
});

describe('spice given straight from the spice reserve', () => {
  function withReserve(harkonnenBalance: number) {
    const made = room();
    made.table.snapshot.spiceReserves.harkonnen = harkonnenBalance;
    return made;
  }
  const give = (
    table: Room,
    position: TablePiece['position'],
    as: 'bribe' | 'payment',
    factionId: string,
    amount = 3
  ) =>
    table.command(
      harkonnen,
      { kind: 'reserve-withdraw', amount, position, give: { as, factionId } },
      table.snapshot.revision
    );

  test('a payment goes from reserve to reserve and leaves the table alone', () => {
    const { table, atreides } = withReserve(10);
    const before = table.snapshot.table.pieces;
    table.accept(give(table, atreides.position, 'payment', 'atreides'));
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 7, atreides: 7 });
    expect(table.snapshot.table.pieces).toEqual(before);
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.pay',
      message: 'Harkonnen paid 3 spice to Atreides.',
    });
  });

  test('a bribe comes out of the reserve onto that faction’s bribe pile, joining one already there', () => {
    const { table, atreides } = withReserve(10);
    const pile = bribePilePosition(table.snapshot.table.pieces, table.snapshot.roster, 'atreides')!;
    table.accept(give(table, atreides.position, 'bribe', 'atreides'));
    table.accept(give(table, atreides.position, 'bribe', 'atreides', 2));
    const bribe = table.snapshot.table.pieces
      .filter(isSpicePiece)
      .filter((piece) => planarDistance(piece.position, pile) < 0.01);
    expect(bribe).toHaveLength(1);
    expect(bribe[0]!.items).toHaveLength(5);
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 5, atreides: 4 });
    expect(table.snapshot.table.events[0]).toMatchObject({
      command: 'spice.bribe',
      message: 'Harkonnen bribed Atreides with 2 spice.',
    });
  });

  test('more spice than a spawned stack holds still goes onto the pile', () => {
    const { table, atreides } = withReserve(30);
    table.accept(give(table, atreides.position, 'bribe', 'atreides', 25));
    expect(table.snapshot.spiceReserves.harkonnen).toBe(5);
  });

  test('spice from the reserve onto the giver’s own token goes onto its own bribe pile; a payment there is refused', () => {
    const { table } = withReserve(10);
    const own = table.snapshot.table.pieces.find((piece) => piece.id === 'token-harkonnen')!;
    expect(() => give(table, own.position, 'payment', 'harkonnen')).toThrow('already in your spice reserve');
    table.accept(give(table, own.position, 'bribe', 'harkonnen'));
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 7, atreides: 4 });
    expect(table.snapshot.table.events[0]).toMatchObject({
      message: 'Harkonnen moved 3 spice onto its own bribe pile.',
    });
  });

  test('a gift from the reserve is refused off a token, to the wrong token, or beyond the balance', () => {
    const { table, atreides } = withReserve(2);
    expect(() => give(table, [0, 0, 0], 'payment', 'atreides', 1)).toThrow("a faction's token");
    expect(() => give(table, atreides.position, 'payment', 'emperor', 1)).toThrow("a faction's token");
    expect(() => give(table, atreides.position, 'payment', 'atreides', 3)).toThrow('not enough spice');
    expect(table.snapshot.spiceReserves).toEqual({ harkonnen: 2, atreides: 4 });
  });
});

describe('bribe piles', () => {
  test('a bribe pile keeps clear of the token and stands on the table', () => {
    const { table } = room();
    const pieces = table.snapshot.table.pieces.filter((piece) => !isSpicePiece(piece));
    const pile = { ...createSpiceStack(1, 3) };
    const position = bribePilePosition(pieces, table.snapshot.roster, 'atreides')!;
    expect(isOverlapFreePosition(pile, restingPositionAt(position, pile), pieces)).toBe(true);
    expect(factionTokenUnder(pieces, position)).toBeUndefined();
  });
});
