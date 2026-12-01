import { describe, expect, test } from 'vite-plus/test';

import { initialSnapshot } from '../../src/shared/play/commands';
import { hostedFixturePlan } from '../../src/shared/play/engine/fixture';
import { applyPatch, diff } from '../../src/shared/play/engine/history';
import { Room } from '../../src/shared/play/engine/room';
import { RoomProjection } from '../../src/shared/play/engine/state';
import type { Vector3Tuple } from '../../src/shared/play/model';
import { PHASE_CHANGE_COOLDOWN_MS, phaseAt, TABLE_PHASES, tableProgressFor } from '../../src/shared/play/phases';
import { POINTER_TOKEN_TYPE } from '../../src/shared/play/pointerToken';
import { clientMessageSchema, gameSnapshotSchema } from '../../src/shared/play/protocol';
import type { GameSnapshot } from '../../src/shared/play/protocol';
import { isSpicePiece } from '../../src/shared/play/spice';
import { createSpiceStack, spiceBankSlot } from '../../src/shared/play/spiceBank';
import { restingPositionAt } from '../../src/shared/play/tableGeometry';
import { TABLE_SECTOR_COUNT } from '../../src/shared/play/tableSettings';
import { LOAD_SEATS, loadSnapshot } from './loadFixture';

const alice = {
  connectionId: 'alice-connection',
  userId: 'alice-user',
  viewerSeat: 'harkonnen' as const,
  displayName: 'alice',
  color: '#ed927c',
};
const bob = {
  connectionId: 'bob-connection',
  userId: 'bob-user',
  viewerSeat: 'atreides' as const,
  displayName: 'bob',
  color: '#75d8a7',
};
const spectator = {
  connectionId: 'spectator-connection',
  userId: 'spectator-user',
  viewerSeat: 'neutral' as const,
  displayName: 'spectator',
  color: '#d0c8b9',
};
const seated = () => [alice.viewerSeat, bob.viewerSeat];
const items = (snapshot: GameSnapshot) =>
  snapshot.table.pieces.flatMap((piece) => piece.items.map((item) => item.id)).sort();

describe('shared phase progression', () => {
  test('accepts old forward commands and steps across turn boundaries without replaying tabletop actions', () => {
    const room = new Room(initialSnapshot(), seated);
    const command = clientMessageSchema.parse({
      type: 'command',
      commandId: 'old-client',
      action: { kind: 'phase' },
      expectedRevision: 0,
    });
    if (command.type !== 'command' || command.action.kind !== 'phase') {
      throw new Error('Expected a phase command.');
    }
    room.accept(room.command(alice, command.action, command.expectedRevision));
    expect(phaseAt(room.snapshot.phase).id).toBe('spice-blow');
    for (let index = 1; index < TABLE_PHASES.length; index++) {
      if (room.snapshot.phase === 8) {
        for (const player of [alice, bob]) {
          room.accept(room.command(player, { kind: 'ready', ready: true }, room.snapshot.revision));
        }
      }
      room.accept(
        room.command(bob, { kind: 'phase' }, room.snapshot.revision, Date.now() + index * PHASE_CHANGE_COOLDOWN_MS)
      );
    }
    expect(tableProgressFor(room.snapshot.phase)).toMatchObject({ turn: 2, activePhaseId: 'storm' });
    room.accept(room.command(alice, { kind: 'storm', direction: 1 }, room.snapshot.revision));
    room.accept(room.command(alice, { kind: 'flip', pieceId: 'treachery-deck' }, room.snapshot.revision));
    const table = structuredClone(room.snapshot.table);
    const versions = structuredClone(room.snapshot.versions);

    room.accept(
      room.command(
        bob,
        { kind: 'phase', direction: -1 },
        room.snapshot.revision,
        Date.now() + TABLE_PHASES.length * PHASE_CHANGE_COOLDOWN_MS
      )
    );
    expect(tableProgressFor(room.snapshot.phase)).toMatchObject({ turn: 1, activePhaseId: 'mentat-pause' });
    expect(room.snapshot.table.pieces).toEqual(table.pieces);
    expect(room.snapshot.table.stormSectorIndex).toBe(table.stormSectorIndex);
    expect(room.snapshot.versions).toEqual(versions);

    for (const player of [alice, bob]) {
      room.accept(room.command(player, { kind: 'ready', ready: true }, room.snapshot.revision));
    }
    room.accept(
      room.command(
        alice,
        { kind: 'phase' },
        room.snapshot.revision,
        Date.now() + (TABLE_PHASES.length + 1) * PHASE_CHANGE_COOLDOWN_MS
      )
    );
    expect(tableProgressFor(room.snapshot.phase)).toMatchObject({ turn: 2, activePhaseId: 'storm' });
    expect(room.snapshot.table.pieces).toEqual(table.pieces);
    expect(room.snapshot.table.stormSectorIndex).toBe(table.stormSectorIndex);
    expect(room.snapshot.versions).toEqual(versions);
  });

  test('public controls refuse a player outside the current roster and a request without captured contents', () => {
    const room = new Room(initialSnapshot(), () => ['atreides']);
    expect(() => room.publicCommand(alice, { kind: 'ready', ready: true })).toThrow('current seated player');
    expect(() => room.publicCommand(bob, { kind: 'spawn-request', type: 'token-disc', slug: 'recovery' })).toThrow(
      'complete published asset'
    );
  });

  test('any seated player loads into the game box at once, and the table notes who by seat alone', () => {
    const room = new Room(initialSnapshot(), seated);
    const [piece] = room.snapshot.table.pieces;
    const contents = (name: string) => ({
      assetId: name,
      name,
      type: 'token-disc' as const,
      members: [{ assetId: name, count: 1 }],
      definitions: [],
      pieces: [piece],
    });
    const load = (viewer: typeof alice | typeof bob, name: string) =>
      room.accept(
        room.publicCommand(viewer, { kind: 'spawn-request', type: 'token-disc', slug: name }, contents(name))
      );
    const boxed = () => room.snapshot.table.pieces.filter((entry) => entry.inventory === 'shared').length;
    /* Two players are seated: nobody approves, and nothing waits. */
    load(bob, 'recovery');
    expect(boxed()).toBe(1);
    expect(room.snapshot.controls).toMatchObject({
      requests: [],
      additions: [{ id: 'spawn-1', seat: 'atreides', name: 'recovery' }],
    });
    expect(JSON.stringify(room.snapshot.controls)).not.toContain('bob');
    expect(room.snapshot.table.events.map((event) => event.message)).toContain(
      'Atreides added recovery to the game box.'
    );
    /* Only the latest loads are kept for the pages to tell. */
    for (let index = 0; index < 9; index++) {
      load(alice, `token-${index}`);
    }
    expect(boxed()).toBe(10);
    expect(room.snapshot.controls?.additions?.map((addition) => addition.name)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8].map((index) => `token-${index}`)
    );
    expect(() =>
      room.publicCommand(spectator, { kind: 'spawn-request', type: 'token-disc', slug: 'recovery' }, contents('x'))
    ).toThrow();
  });

  test('loading into the game box is open during setup and closed once the game is finished', () => {
    const setup = new Room({ ...initialSnapshot(), stage: 'setup' }, seated);
    const [piece] = setup.snapshot.table.pieces;
    const contents = {
      assetId: 'recovery',
      name: 'Recovery',
      type: 'token-disc' as const,
      members: [{ assetId: 'recovery', count: 1 }],
      definitions: [],
      pieces: [piece],
    };
    const action = { kind: 'spawn-request', type: 'token-disc', slug: 'recovery' } as const;
    expect(setup.publicCommand(alice, action, contents).controls?.additions).toHaveLength(1);
    expect(() => setup.publicCommand(alice, { kind: 'ready', ready: true })).toThrow('not started playing');
    const finished = new Room({ ...initialSnapshot(), stage: 'finished' }, seated);
    expect(() => finished.publicCommand(alice, action, contents)).toThrow('The game is finished');
  });

  test('rejects backward movement below Turn 1, stale changes and observer commands', () => {
    const room = new Room(initialSnapshot(), seated);
    const initial = structuredClone(room.snapshot);
    expect(() => room.command(alice, { kind: 'phase', direction: -1 }, 0)).toThrow('first phase of Turn 1');
    for (const direction of [-1, 1] as const) {
      expect(() => room.command(spectator, { kind: 'phase', direction }, 0)).toThrow('Spectators');
    }
    expect(room.snapshot).toEqual(initial);
    room.accept(room.command(alice, { kind: 'phase' }, 0));
    expect(() => room.command(bob, { kind: 'phase', direction: -1 }, 0)).toThrow('table changed');
    expect(room.snapshot.phase).toBe(1);
  });

  test('restores a stored room whose table still names an enforcement policy, and drops the policy', () => {
    const legacy = { ...initialSnapshot(), roster: hostedFixturePlan.roster, phase: 9 };
    const stored = JSON.stringify({ ...legacy, table: { ...legacy.table, enforcement: 'strict' } });
    const room = new Room(JSON.parse(stored), seated);
    expect(room.snapshot.table).not.toHaveProperty('enforcement');
    expect(room.snapshot.table).not.toHaveProperty('phase');
    room.begin(alice, {
      carryId: 'free-move',
      sourcePieceId: 'harkonnen-force-stack',
      expectedVersion: 0,
      pickup: 'top',
    });
    const next = room.drop(alice, 'free-move', { position: [0, 0.38, 0], orientation: 0 });
    expect(next.table.pieces.find((piece) => piece.id === 'carry-free-move')?.zoneId).toBe('polar-sink');
    expect(next.phase).toBe(9);
    expect(() => gameSnapshotSchema.parse(next)).not.toThrow();
  });
});

describe('shared spice commands', () => {
  function spawn(room: Room, count: number, expectedRevision = room.snapshot.revision) {
    room.accept(room.command(alice, { kind: 'spice-spawn', count }, expectedRevision));
    return room.snapshot.table.pieces.filter(isSpicePiece).at(-1)!;
  }

  function begin(room: Room, sourcePieceId: string, carryId: string, pickup: 'top' | 'whole' = 'whole') {
    return room.begin(alice, {
      carryId,
      sourcePieceId,
      expectedVersion: room.snapshot.versions[sourcePieceId],
      pickup,
    });
  }

  test('rapid batches add to the fixed shared stack while preserving its identity and existing items', () => {
    const room = new Room(initialSnapshot(), seated);
    expect(() => room.command(spectator, { kind: 'spice-spawn', count: 10 }, 0)).toThrow('Spectators');
    const ten = spawn(room, 10);
    expect(room.snapshot.table.events[0].message).toBe('Harkonnen spawned 10 spice.');
    const version = room.snapshot.versions[ten.id];
    room.accept(room.command(bob, { kind: 'spice-spawn', count: 2 }, 0));
    const combined = room.snapshot.table.pieces.filter(isSpicePiece);
    expect(combined).toHaveLength(1);
    expect(combined[0].id).toBe(ten.id);
    expect(combined[0].position).toEqual(ten.position);
    expect(combined[0].items.slice(0, 10)).toEqual(ten.items);
    expect(combined[0].items).toHaveLength(12);
    expect(new Set(combined[0].items.map((item) => item.id)).size).toBe(12);
    expect(room.snapshot.versions[ten.id]).toBeGreaterThan(version);
    expect(room.snapshot.table.events[0].message).toBe('Atreides spawned 2 spice.');
    expect(() => room.command(alice, { kind: 'spice-spawn', count: 1 }, room.snapshot.revision + 1)).toThrow(
      'table changed'
    );
  });

  test('moving the shared stack away leaves the exact spawn spot for a new stack', () => {
    const room = new Room(initialSnapshot(), seated);
    const first = spawn(room, 10);
    begin(room, first.id, 'move-first');
    room.accept(room.drop(alice, 'move-first', { position: [0, 0.38, 0], orientation: 0 }), 'move-first');
    const moved = room.snapshot.table.pieces.find((piece) => piece.id === first.id)!;
    expect(moved.position).not.toEqual(first.position);
    const second = spawn(room, 2);
    expect(second.id).not.toBe(first.id);
    expect(second.position).toEqual(first.position);
    expect(room.snapshot.table.pieces.find((piece) => piece.id === first.id)).toEqual(moved);
    expect(room.snapshot.table.pieces.filter(isSpicePiece).map((piece) => piece.items.length)).toEqual([10, 2]);
    begin(room, moved.id, 'combine');
    room.accept(room.drop(alice, 'combine', { position: second.position, orientation: 0 }), 'combine');
    expect(room.snapshot.table.pieces.filter(isSpicePiece)).toHaveLength(1);
    expect(room.snapshot.table.pieces.find((piece) => piece.id === second.id)?.items).toHaveLength(12);
  });

  test('an obstruction rejects spawning without moving it or choosing another spot', () => {
    const initial = initialSnapshot();
    const obstruction = initial.table.pieces[0];
    obstruction.position = createSpiceStack(initial.table.nextEventNumber, 1).position;
    const room = new Room(initial, seated);
    const before = structuredClone(room.snapshot);
    expect(() => room.command(alice, { kind: 'spice-spawn', count: 3 }, 0)).toThrow();
    expect(room.snapshot).toEqual(before);
    expect(room.snapshot.table.pieces.filter(isSpicePiece)).toEqual([]);
  });

  test.each(['locked', 'reserved'] as const)('a %s stack at the spawn spot rejects a new batch', (blocked) => {
    const room = new Room(initialSnapshot(), seated);
    const first = spawn(room, 10);
    if (blocked === 'locked') {
      room.accept(room.command(alice, { kind: 'lock', pieceId: first.id }, room.snapshot.revision));
    } else {
      begin(room, first.id, 'reserved-spice-bank');
    }
    const before = structuredClone(room.snapshot);
    const carries = structuredClone(room.publicCarries());
    expect(() => room.command(bob, { kind: 'spice-spawn', count: 2 }, 0)).toThrow();
    expect(room.snapshot).toEqual(before);
    expect(room.publicCarries()).toEqual(carries);
    if (blocked === 'reserved') {
      room.accept(
        room.drop(alice, 'reserved-spice-bank', { position: spiceBankSlot().position, orientation: 0 }),
        'reserved-spice-bank'
      );
      expect(room.snapshot.table.pieces.filter(isSpicePiece)).toEqual([]);
    }
  });

  test('returning a whole stack deletes it without affecting other pieces', () => {
    const room = new Room(initialSnapshot(), seated);
    const initial = structuredClone(room.snapshot.table.pieces);
    const spice = spawn(room, 10);
    begin(room, spice.id, 'return-whole');
    expect(() => room.drop(bob, 'return-whole', { position: spiceBankSlot().position, orientation: 0 })).toThrow(
      'carry has ended'
    );
    expect(() =>
      room.begin(bob, {
        carryId: 'competing',
        sourcePieceId: spice.id,
        expectedVersion: room.snapshot.versions[spice.id],
        pickup: 'whole',
      })
    ).toThrow('Another player is carrying');
    room.accept(
      room.drop(alice, 'return-whole', { position: spiceBankSlot().position, orientation: 0 }),
      'return-whole'
    );
    expect(room.snapshot.table.pieces).toEqual(initial);
    expect(room.snapshot.versions).not.toHaveProperty(spice.id);
    expect(room.snapshot.table.events[0].message).toBe('Harkonnen returned 10 spice to the Spice Bank.');
    expect(room.publicCarries()).toEqual([]);
  });

  test.each(['top', 'whole'] as const)(
    'returning a %s carry removes only its items from every reserved donor',
    (pickup) => {
      const room = new Room(initialSnapshot(), seated);
      const first = spawn(room, pickup === 'top' ? 3 : 1);
      begin(room, first.id, 'move-donor');
      room.accept(room.drop(alice, 'move-donor', { position: [0, 0.38, 0], orientation: 0 }), 'move-donor');
      const second = spawn(room, 4);
      begin(room, first.id, 'two-donors', pickup);
      room.pose(alice, { carryId: 'two-donors', seq: 1, position: second.position, orientation: 0 });
      room.take(alice, { carryId: 'two-donors', requestId: 'take-one', donorPieceId: second.id });
      const before = room.snapshot;
      expect(() => room.command(bob, { kind: 'split', pieceId: second.id, count: 1 }, before.revision)).toThrow(
        'carrying'
      );
      room.accept(room.drop(alice, 'two-donors', { position: spiceBankSlot().position, orientation: 0 }), 'two-donors');
      expect(room.snapshot.table.pieces.find((piece) => piece.id === first.id)?.items).toEqual(
        pickup === 'top' ? first.items.slice(0, -1) : undefined
      );
      expect(room.snapshot.table.pieces.find((piece) => piece.id === second.id)?.items).toEqual(
        second.items.slice(0, -1)
      );
      expect(room.snapshot.table.events[0].message).toBe('Harkonnen returned 2 spice to the Spice Bank.');
      expect(room.reservations.size).toBe(0);
    }
  );

  test('dropping other pieces at the Spice Bank never deletes them', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = items(room.snapshot);
    begin(room, 'harkonnen-force-stack', 'ordinary-piece');
    room.accept(
      room.drop(alice, 'ordinary-piece', { position: spiceBankSlot().position, orientation: 0 }),
      'ordinary-piece'
    );
    expect(items(room.snapshot)).toEqual(before);
    expect(room.snapshot.table.events[0].command).not.toBe('spice.return');
  });
});

describe('server-owned tabletop carries', () => {
  test('an ordinary room admits a total of TABLE_SECTOR_COUNT carries and refuses the nineteenth', () => {
    const snapshot = loadSnapshot('stacked');
    const extraSeat = 'extra-seat';
    const room = new Room(snapshot, () => [...LOAD_SEATS, extraSeat]);
    const begin = (index: number, viewerSeat: string) =>
      room.begin(
        {
          connectionId: `connection-${index}`,
          userId: `user-${index}`,
          viewerSeat,
          displayName: `Player ${index + 1}`,
          color: '#176a73',
        },
        {
          carryId: `carry-${index}`,
          sourcePieceId: snapshot.table.pieces[index]!.id,
          expectedVersion: 0,
          pickup: 'whole',
        }
      );
    LOAD_SEATS.forEach((seat, index) => begin(index, seat));
    expect(room.carries.size).toBe(TABLE_SECTOR_COUNT);
    expect(() => begin(TABLE_SECTOR_COUNT, extraSeat)).toThrow('too many active carries');
  });
  test('rejects stale source versions when reset reuses a retired split ID', () => {
    const room = new Room(initialSnapshot(), seated);
    const action = { kind: 'split', pieceId: 'harkonnen-force-stack', count: 1 } as const;
    const split = room.command(alice, action, room.snapshot.revision);
    const piece = split.table.pieces.find((candidate) => !Object.hasOwn(room.snapshot.versions, candidate.id));
    expect(piece).toBeDefined();
    const sourcePieceId = piece!.id;
    const expectedVersion = split.versions[sourcePieceId];
    room.accept(split);

    room.accept(room.command(alice, { kind: 'reset' }, room.snapshot.revision), undefined, true);
    expect(room.snapshot.versions).not.toHaveProperty(sourcePieceId);
    room.accept(room.command(alice, action, room.snapshot.revision));
    expect(room.snapshot.table.pieces.some((candidate) => candidate.id === sourcePieceId)).toBe(true);
    expect(room.snapshot.versions[sourcePieceId]).toBeGreaterThan(expectedVersion);
    expect(() =>
      room.begin(alice, { carryId: 'delayed-begin', sourcePieceId, expectedVersion, pickup: 'whole' })
    ).toThrow('That piece changed');
    expect(
      room.begin(alice, {
        carryId: 'fresh-begin',
        sourcePieceId,
        expectedVersion: room.snapshot.versions[sourcePieceId],
        pickup: 'whole',
      }).pieceId
    ).toBe(sourcePieceId);
  });

  test('bounds carry replay history per connection until disconnect, without evicting old IDs', () => {
    const room = new Room(initialSnapshot(), seated);
    const begin = (carryId: string) =>
      room.begin(alice, {
        carryId,
        sourcePieceId: 'harkonnen-force-stack',
        expectedVersion: 0,
        pickup: 'top',
      });
    for (let index = 0; index < 1024; index += 1) {
      const id = `carry-${index}`;
      begin(id);
      room.cancel(alice, id);
    }
    expect(() => begin('carry-0')).toThrow('That carry ID has ended');
    expect(() => begin('over-limit')).toThrow('Reconnect');
    expect(room.carries.size).toBe(0);
    expect(room.reservations.size).toBe(0);

    room.begin(bob, {
      carryId: 'bob-carry',
      sourcePieceId: 'atreides-force-stack',
      expectedVersion: 0,
      pickup: 'top',
    });
    room.clearActivity(alice.connectionId);
    expect(() => begin('carry-0')).toThrow('That carry ID has ended');
    expect(() => begin('over-limit')).toThrow('Reconnect');
    room.disconnect(alice.connectionId);
    // The transport has retired the old connection; its history is now releasable.
    expect(() => begin('carry-0')).not.toThrow();
    expect(room.carries.has('bob-carry')).toBe(true);
  });

  test('reserves a source once and keeps both its canonical contents and pose unchanged', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = structuredClone(room.snapshot);
    room.begin(alice, {
      carryId: 'carry-a',
      sourcePieceId: 'harkonnen-force-stack',
      expectedVersion: 0,
      pickup: 'top',
    });
    expect(() =>
      room.begin(bob, {
        carryId: 'carry-b',
        sourcePieceId: 'harkonnen-force-stack',
        expectedVersion: 0,
        pickup: 'whole',
      })
    ).toThrow('Another player');
    expect(() => room.command(bob, { kind: 'flip', pieceId: 'harkonnen-force-stack' }, 0)).toThrow('Another player');
    room.pose(alice, { carryId: 'carry-a', seq: 1, position: [0, 0.38, 0], orientation: 0 });
    expect(room.snapshot).toEqual(before);
    expect(room.publicCarries()[0]?.withdrawnCounts).toEqual({ 'harkonnen-force-stack': 1 });
    room.cancel(alice, 'carry-a');
    expect(room.publicCarries()).toEqual([]);
    expect(room.reservations.size).toBe(0);
    expect(room.snapshot).toEqual(before);
  });

  test('moves a whole stack by the same identity and subtracts its whole source', () => {
    const room = new Room(initialSnapshot(), seated);
    room.begin(alice, {
      carryId: 'whole',
      sourcePieceId: 'harkonnen-force-stack',
      expectedVersion: 0,
      pickup: 'whole',
    });
    room.pose(alice, { carryId: 'whole', seq: 3, position: [0, 0.38, 0], orientation: 0.1 });
    expect(room.pose(alice, { carryId: 'whole', seq: 2, position: [1, 0.38, 1], orientation: 0 })).toBe(false);
    const carry = room.publicCarries()[0];
    expect(carry?.held.id).toBe('harkonnen-force-stack');
    expect(carry?.held.position).toEqual([0, 0.38, 0]);
    expect(carry?.withdrawnCounts['harkonnen-force-stack']).toBe(5);
    const next = room.drop(alice, 'whole', { position: [0, 0.38, 0], orientation: 0.1 });
    expect(items(next)).toEqual(items(room.snapshot));
    expect(next.versions['harkonnen-force-stack']).toBe(1);
    room.accept(next, 'whole');
    expect(room.carries.size).toBe(0);
  });

  test('turns a held card over in hand, never back on a repeated message, and logs the flip where it lands', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = room.snapshot.table.pieces.find((piece) => piece.id === 'treachery-card-loose')!;
    room.begin(alice, { carryId: 'flip', sourcePieceId: 'treachery-card-loose', expectedVersion: 0, pickup: 'top' });
    expect(room.flip(alice, { carryId: 'flip', flips: 1 }).flips).toBe(1);
    expect(room.flip(alice, { carryId: 'flip', flips: 0 }).flips).toBe(1);
    expect(room.heldFor('flip')?.items[0]?.faceUp).toBe(!before.items[0]!.faceUp);
    const held = room.publicCarries()[0]?.held;
    expect(held?.flipRevision).toBe((before.flipRevision ?? 0) + 1);
    expect(held?.items[0]?.faceUp).toBe(!before.items[0]!.faceUp);
    expect(() => room.take(alice, { carryId: 'flip', requestId: 'take', donorPieceId: 'treachery-deck' })).toThrow();
    const next = room.drop(alice, 'flip', { position: [0, 0.38, 0], orientation: 0 });
    const landed = next.table.pieces.find((piece) => piece.id === 'treachery-card-loose');
    expect(landed?.items[0]?.faceUp).toBe(!before.items[0]!.faceUp);
    expect(next.table.events.slice(0, 2).map((event) => event.command)).toEqual(['piece.move', 'piece.flip']);
  });

  test('refuses turning over spice, which has no other side', () => {
    const room = new Room(initialSnapshot(), seated);
    room.accept(room.command(alice, { kind: 'spice-spawn', count: 3 }, 0));
    const spice = room.snapshot.table.pieces.find(isSpicePiece)!;
    room.begin(alice, {
      carryId: 'spice',
      sourcePieceId: spice.id,
      expectedVersion: room.snapshot.versions[spice.id]!,
      pickup: 'whole',
    });
    expect(() => room.flip(alice, { carryId: 'spice', flips: 1 })).toThrow('cannot be turned over');
    const next = room.drop(alice, 'spice', { position: [0, 0.38, 0], orientation: 0, flips: 1 });
    expect(next.table.events.slice(0, 2).map((event) => event.command)).not.toContain('piece.flip');
  });

  test('refuses turning over an unrevealed prediction card in hand, since placing it is its reveal', () => {
    const initial = initialSnapshot();
    const prediction = { stepId: 'faction-step-1', factionId: 'harkonnen', turn: 4 };
    const front = 'https://table.test/published/cards/prediction/card.jpg';
    const back = 'https://table.test/published/cardback-presets/prediction/cardback.jpg';
    const withPrediction = (revealedAt: number | null) =>
      new Room(
        {
          ...initial,
          privatePredictions: {
            'faction-step-1': {
              factionId: 'atreides',
              choice: { factionId: 'harkonnen', turn: 4 },
              lockedAt: 1,
              revealedAt,
            },
          },
          table: {
            ...initial.table,
            pieces: initial.table.pieces.map((piece) =>
              piece.id === 'treachery-card-loose'
                ? {
                    ...piece,
                    items: piece.items.map((item) => ({
                      ...item,
                      artwork: { front, back, type: 'card-prediction', prediction },
                    })),
                  }
                : piece
            ),
          },
        },
        seated
      );
    const unrevealed = withPrediction(null);
    unrevealed.begin(alice, {
      carryId: 'guess',
      sourcePieceId: 'treachery-card-loose',
      expectedVersion: 0,
      pickup: 'top',
    });
    expect(() => unrevealed.flip(alice, { carryId: 'guess', flips: 1 })).toThrow('cannot be turned over');
    const next = unrevealed.drop(alice, 'guess', { position: [0, 0.38, 0], orientation: 0, flips: 1 });
    expect(next.table.events.slice(0, 2).map((event) => event.command)).not.toContain('piece.flip');

    /* Once placed and revealed, it turns over in hand like any card. */
    const revealed = withPrediction(5);
    revealed.begin(alice, {
      carryId: 'shown',
      sourcePieceId: 'treachery-card-loose',
      expectedVersion: 0,
      pickup: 'top',
    });
    expect(revealed.flip(alice, { carryId: 'shown', flips: 1 }).flips).toBe(1);
  });

  test('a drop counting two flips lands the piece as it was, with nothing logged but the move', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = room.snapshot.table.pieces.find((piece) => piece.id === 'harkonnen-force-stack')!;
    room.begin(alice, {
      carryId: 'twice',
      sourcePieceId: 'harkonnen-force-stack',
      expectedVersion: 0,
      pickup: 'whole',
    });
    const next = room.drop(alice, 'twice', { position: [0, 0.38, 0], orientation: 0, flips: 2 });
    const landed = next.table.pieces.find((piece) => piece.id === before.id);
    expect(landed?.items).toEqual(before.items);
    expect(landed?.flipRevision).toBe((before.flipRevision ?? 0) + 2);
    expect(next.table.events[0]?.command).toBe('piece.move');
    expect(next.table.events[1]?.command).not.toBe('piece.flip');
  });

  test('takes all cards while preserving order, deduplicates takes, and can leave an empty donor', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = structuredClone(room.snapshot);
    const draft = room.begin(alice, {
      carryId: 'cards',
      sourcePieceId: 'treachery-deck',
      expectedVersion: 0,
      pickup: 'top',
    });
    expect(draft.pieceId).toBe('carry-cards');
    expect(draft.pieceId).not.toContain('treachery-4');
    room.pose(alice, { carryId: 'cards', seq: 1, position: [4.15, 0.38, -1.25], orientation: -0.08 });
    room.take(alice, { carryId: 'cards', requestId: 'take-1', donorPieceId: 'treachery-deck' });
    room.take(alice, { carryId: 'cards', requestId: 'take-1', donorPieceId: 'treachery-deck' });
    room.take(alice, { carryId: 'cards', requestId: 'take-2', donorPieceId: 'treachery-deck' });
    room.take(alice, { carryId: 'cards', requestId: 'take-3', donorPieceId: 'treachery-deck' });
    const carried = room.publicCarries()[0];
    expect(carried?.held.items.map((item) => item.id)).toEqual([
      'treachery-1',
      'treachery-2',
      'treachery-3',
      'treachery-4',
    ]);
    expect(carried?.withdrawnCounts['treachery-deck']).toBe(4);
    expect(room.snapshot).toEqual(before);
    const next = room.drop(alice, 'cards', { position: [0, 0.38, 0], orientation: 0 });
    expect(next.table.pieces.some((piece) => piece.id === 'treachery-deck')).toBe(false);
    expect(items(next)).toEqual(items(before));
  });

  test('reserves additional donors without duplicating the initial singleton', () => {
    const room = new Room(initialSnapshot(), seated);
    const before = items(room.snapshot);
    room.begin(alice, { carryId: 'packet', sourcePieceId: 'treachery-card-loose', expectedVersion: 0, pickup: 'top' });
    room.pose(alice, { carryId: 'packet', seq: 1, position: [4.15, 0.38, -1.25], orientation: 0 });
    room.take(alice, { carryId: 'packet', requestId: 'take', donorPieceId: 'treachery-deck' });
    expect(room.publicCarries()[0]?.withdrawnCounts).toEqual({ 'treachery-deck': 1, 'treachery-card-loose': 1 });
    expect(() =>
      room.begin(bob, { carryId: 'competing', sourcePieceId: 'treachery-deck', expectedVersion: 0, pickup: 'top' })
    ).toThrow('Another player');
    const next = room.drop(alice, 'packet', { position: [0, 0.38, 0], orientation: 0 });
    expect(items(next)).toEqual(before);
    expect(next.table.pieces.find((piece) => piece.id === 'treachery-card-loose')?.items).toHaveLength(2);
  });

  test('separate carries survive unrelated commits and phase changes, with ownership and leases intact', () => {
    const room = new Room(initialSnapshot(), seated);
    room.begin(
      alice,
      { carryId: 'a', sourcePieceId: 'harkonnen-force-stack', expectedVersion: 0, pickup: 'top' },
      1000
    );
    room.begin(bob, { carryId: 'b', sourcePieceId: 'atreides-force-stack', expectedVersion: 0, pickup: 'top' }, 1000);
    room.accept(room.drop(alice, 'a', { position: [0, 0.38, 0], orientation: 0 }), 'a');
    expect(room.publicCarries().map((carry) => carry.id)).toEqual(['b']);
    expect(room.snapshot.table.pieces.find((piece) => piece.id === 'atreides-force-stack')?.locked).toBe(false);
    const before = room.publicCarries();
    const next = room.command(alice, { kind: 'phase' }, 1);
    room.accept(next);
    expect(room.publicCarries()).toEqual(before);
    room.accept(room.command(bob, { kind: 'phase', direction: -1 }, 2, Date.now() + PHASE_CHANGE_COOLDOWN_MS));
    expect(room.publicCarries()).toEqual(before);
    expect(() => room.drop(alice, 'b', { position: [1, 0.38, 0], orientation: 0 })).toThrow('carry has ended');
    expect(() => room.command(alice, { kind: 'flip', pieceId: 'atreides-force-stack' }, 3)).toThrow('Another player');
    const dropped = room.drop(bob, 'b', { position: [1, 0.38, 0], orientation: 0 });
    room.accept(dropped, 'b');
    expect(room.carries.size).toBe(0);
    expect(room.reservations.size).toBe(0);
    expect(next.phase).toBe(1);
  });

  test('enforces roles, revisions and lease expiry', () => {
    const room = new Room({ ...initialSnapshot(), roster: hostedFixturePlan.roster }, seated);
    expect(() =>
      room.begin(spectator, {
        carryId: 'spectator',
        sourcePieceId: 'treachery-deck',
        expectedVersion: 0,
        pickup: 'top',
      })
    ).toThrow('Spectators');
    expect(() => room.pointer(spectator, [0, 0, 0])).toThrow('Spectators');
    room.accept(room.command(alice, { kind: 'storm', direction: 1 }, 0));
    expect(() => room.command(bob, { kind: 'storm', direction: 1 }, 0)).toThrow('table changed');
    room.begin(
      bob,
      { carryId: 'owned', sourcePieceId: 'atreides-force-stack', expectedVersion: 0, pickup: 'top' },
      1000
    );
    expect(() => room.drop(alice, 'owned', { position: [0, 0.38, 0], orientation: 0 })).toThrow('carry has ended');
    room.renew(bob, 'owned', 7000);
    expect(room.publicCarries()[0]?.expiresAt).toBe(15_000);
    room.sweep(9001);
    expect(room.carries.size).toBe(1);
    room.sweep(15_001);
    expect(room.carries.size).toBe(0);
    expect(room.reservations.size).toBe(0);
  });

  test('command mutations conserve items and phase patches reproduce boundary state', () => {
    const room = new Room(initialSnapshot(), seated);
    const initial = structuredClone(room.snapshot);
    const expectedItems = items(initial);
    for (const action of [
      { kind: 'split', pieceId: 'harkonnen-force-stack', count: 2 },
      { kind: 'flip', pieceId: 'treachery-deck' },
      { kind: 'rotate', pieceId: 'treachery-card-loose', direction: 1 },
      { kind: 'lock', pieceId: 'treachery-card-loose' },
      { kind: 'storm', direction: 1 },
      { kind: 'phase' },
    ] as const) {
      room.accept(room.command(alice, action, room.snapshot.revision));
      expect(items(room.snapshot)).toEqual(expectedItems);
    }
    expect(applyPatch(initial, diff(initial, room.snapshot))).toEqual(room.snapshot);
  });

  test('rejects a repeated flip during animation without blocking other pieces', () => {
    const room = new Room(initialSnapshot(), seated);
    room.accept(room.command(alice, { kind: 'flip', pieceId: 'treachery-deck' }, 0, 1000), undefined, false, 1000);
    expect(() => room.command(alice, { kind: 'flip', pieceId: 'treachery-deck' }, 1, 1100)).toThrow('finish flipping');
    expect(room.command(alice, { kind: 'flip', pieceId: 'treachery-card-loose' }, 1, 1100).revision).toBe(2);
    expect(room.command(alice, { kind: 'flip', pieceId: 'treachery-deck' }, 1, 1520).revision).toBe(2);
  });

  test('reports a pointer change only when viewers would see one', () => {
    const room = new Room(initialSnapshot(), seated);
    expect(room.pointer(alice, [0, 0.38, 0], 1000)).toBe(true);
    expect(room.pointer(alice, [0, 0.38, 0], 2000)).toBe(false);
    expect(room.pointer({ ...alice, displayName: 'alicia' }, [0, 0.38, 0], 2100)).toBe(true);
    expect(room.pointer({ ...alice, displayName: 'alicia' }, [1, 0.38, 0], 2200)).toBe(true);
    expect(room.pointer(alice, null)).toBe(true);
    expect(room.pointer(alice, null)).toBe(false);
  });

  test('projects pointer identity without connection bookkeeping', () => {
    const room = new Room(initialSnapshot(), seated);
    const connection = { ...alice, pointerSeq: 7, tokens: 99, refilledAt: 1000 };
    room.pointer(connection, [0, 0.38, 0], 1000);
    expect(room.pointers.get(alice.connectionId)).toEqual({
      connectionId: alice.connectionId,
      viewerSeat: alice.viewerSeat,
      displayName: alice.displayName,
      color: alice.color,
      position: [0, 0.38, 0],
      updatedAt: 1000,
    });
  });
});

/** A room with an HMS plate on the table and an Atreides troop at `troopAt`. */
function plateRoom(troopAt: Vector3Tuple, itemId: string) {
  const initial = initialSnapshot();
  const loose = initial.table.pieces.find((piece) => piece.id === 'harkonnen-force-loose')!;
  const plate = {
    ...loose,
    id: 'hms',
    label: 'HMS',
    stackKey: 'token:hms',
    items: [
      {
        id: 'hms-item',
        faceUp: true,
        artwork: { back: 'https://dune.zone/hms.jpg', name: 'HMS', type: POINTER_TOKEN_TYPE },
      },
    ],
    position: restingPositionAt([0, 0, 1], { kind: 'force', orientation: 0 }),
    orientation: 0,
  };
  const troop = {
    ...loose,
    owner: 'atreides',
    items: [{ id: itemId, faceUp: true }],
    position: restingPositionAt(troopAt, loose),
  };
  const room = new Room(
    {
      ...initial,
      table: { ...initial.table, pieces: [plate, troop] },
      versions: { hms: initial.revision, [troop.id]: initial.revision },
    },
    seated
  );
  const begin = (who: typeof alice | typeof bob, carryId: string, sourcePieceId: string) =>
    room.begin(who, {
      carryId,
      sourcePieceId,
      expectedVersion: room.snapshot.versions[sourcePieceId],
      pickup: 'whole',
    });
  const piece = (id: string) => room.snapshot.table.pieces.find((candidate) => candidate.id === id)!;
  return { room, troop, begin, piece };
}

describe('a pointer token carrying riders', () => {
  test('leaves behind a troop another player is carrying off it', () => {
    const { room, troop, begin, piece } = plateRoom([0, 0, 1], 'rider-item');
    begin(bob, 'bob-takes-rider', troop.id);
    begin(alice, 'alice-moves-plate', 'hms');
    room.accept(
      room.drop(alice, 'alice-moves-plate', { position: [-1.5, 0.38, -1.5], orientation: 0 }),
      'alice-moves-plate'
    );
    const rider = piece(troop.id);
    expect(rider.position).toEqual(troop.position);
    expect(rider.locked).toBe(troop.locked);
    expect(room.publicCarries().map((carry) => carry.id)).toContain('bob-takes-rider');
  });

  test('leaves behind a troop set down where it lay while it was carried', () => {
    const { room, troop, begin, piece } = plateRoom([1.5, 0, -1], 'late-item');
    begin(alice, 'alice-moves-plate', 'hms');
    expect(room.publicCarries().find((carry) => carry.id === 'alice-moves-plate')?.riderIds).toEqual([]);
    begin(bob, 'bob-moves-troop', troop.id);
    room.accept(room.drop(bob, 'bob-moves-troop', { position: [0, 0.38, 1], orientation: 0 }), 'bob-moves-troop');
    const landed = piece(troop.id);
    room.accept(
      room.drop(alice, 'alice-moves-plate', { position: [-1.5, 0.38, -1.5], orientation: 0 }),
      'alice-moves-plate'
    );
    const after = piece(troop.id);
    expect(after.position).toEqual(landed.position);
    expect(after.locked).toBe(landed.locked);
  });

  test('leaves behind a troop another player held at pickup and set back where it lay', () => {
    const { room, troop, begin, piece } = plateRoom([0, 0, 1], 'rider-item');
    begin(bob, 'bob-takes-rider', troop.id);
    begin(alice, 'alice-moves-plate', 'hms');
    expect(room.publicCarries().find((carry) => carry.id === 'alice-moves-plate')?.riderIds).toEqual([]);
    room.accept(room.drop(bob, 'bob-takes-rider', { position: [0, 0.38, 1], orientation: 0 }), 'bob-takes-rider');
    const landed = piece(troop.id);
    room.accept(
      room.drop(alice, 'alice-moves-plate', { position: [-1.5, 0.38, -1.5], orientation: 0 }),
      'alice-moves-plate'
    );
    expect(piece(troop.id).position).toEqual(landed.position);
  });

  test('stops naming a card as a rider once it has been in a hand, so its face-down return is not tied to what it was', () => {
    const initial = { ...initialSnapshot(), roster: hostedFixturePlan.roster };
    const card = initial.table.pieces.find((piece) => piece.id === 'treachery-card-loose')!;
    const loose = initial.table.pieces.find((piece) => piece.id === 'harkonnen-force-loose')!;
    const plate = {
      ...loose,
      id: 'hms',
      stackKey: 'token:hms',
      items: [
        {
          id: 'hms-item',
          faceUp: true,
          artwork: { back: 'https://dune.zone/hms.jpg', name: 'HMS', type: POINTER_TOKEN_TYPE },
        },
      ],
      position: restingPositionAt(card.position, { kind: 'force', orientation: 0 }),
      orientation: 0,
    };
    const factions: Record<string, string> = { [alice.userId]: 'harkonnen', [bob.userId]: 'atreides' };
    const room = new Room(
      {
        ...initial,
        table: { ...initial.table, pieces: [...initial.table.pieces, plate] },
        versions: { ...initial.versions, hms: initial.revision },
      },
      seated,
      (id) => factions[id]
    );
    const riders = () => {
      const [carry] = new RoomProjection('secret').carries(room.publicCarries(), room.snapshot);
      return carry.riderIds ?? [];
    };
    room.begin(alice, {
      carryId: 'alice-moves-plate',
      sourcePieceId: 'hms',
      expectedVersion: initial.revision,
      pickup: 'whole',
    });
    expect(riders()).toContain(room.snapshot.pieceHandles[card.id] ?? card.id);
    room.accept(room.command(bob, { kind: 'hand-take', pieceId: card.id }, room.snapshot.revision));
    const inHand = room.snapshot.factionInventories.atreides!.find((piece) => piece.items[0].id === card.items[0].id)!;
    room.accept(
      room.command(bob, { kind: 'hand-play', pieceId: inHand.id, position: card.position }, room.snapshot.revision)
    );
    const played = room.snapshot.table.pieces.find((piece) => piece.items[0]?.id === card.items[0].id)!;
    expect(riders()).not.toContain(room.snapshot.pieceHandles[played.id] ?? played.id);
    expect(riders()).toEqual([]);
  });

  test('names its riders by the handles pages know them by', () => {
    const { room, troop, begin } = plateRoom([0, 0, 1], 'rider-item');
    begin(alice, 'alice-moves-plate', 'hms');
    const snapshot = { ...room.snapshot, pieceHandles: { ...room.snapshot.pieceHandles, [troop.id]: 'handle-x' } };
    const [carry] = new RoomProjection('secret').carries(room.publicCarries(), snapshot);
    expect(carry.riderIds).toEqual(['handle-x']);
  });
});
