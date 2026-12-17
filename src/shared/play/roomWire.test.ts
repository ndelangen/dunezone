import { expect, it } from 'vite-plus/test';

import { serverMessageSchema } from './protocol';
import { packRoomUpdate, unpackRoomUpdate } from './roomWire';

const now = 1_767_225_600_023;
const frame = {
  type: 'update',
  epoch: 'game',
  baseSequence: 11,
  sequence: 12,
  serverNow: now,
  phaseCooldownMs: 800,
  historySteps: 5,
  activity: {
    carries: [],
    carryMoves: [
      { id: 'carry', position: [1, 0.387327, -1.12], orientation: 91, expiresAt: now + 8000, sourceSeq: -1 },
    ],
    removedCarries: ['old-carry'],
    pointers: [],
    pointerMoves: [
      { connectionId: 'player', position: [1.3152223, 0, -0.5], updatedAt: now - 7, sourceSeq: 0 },
      { connectionId: 'legacy', position: [0, 0.38, 0], updatedAt: now },
    ],
    removedPointers: [],
  },
} satisfies Parameters<typeof packRoomUpdate>[0];

it('packs and restores motion exactly, including optional sequence numbers and removals', () => {
  const packed = packRoomUpdate(frame);
  expect(packed).not.toHaveProperty('baseSequence');
  expect(packed.activity).toEqual({
    carryMoves: [['carry', 1, 0.387327, -1.12, 91, 8000, -1]],
    removedCarries: ['old-carry'],
    pointerMoves: [
      ['player', 1.3152223, 0, -0.5, -7, 0],
      ['legacy', 0, 0.38, 0, 0],
    ],
  });
  const expanded = unpackRoomUpdate(JSON.parse(JSON.stringify(packed)));
  expect(expanded).toEqual(frame);
  expect(serverMessageSchema.parse(expanded)).toEqual(serverMessageSchema.parse(frame));
});

it('keeps already expanded messages readable and leaves unexpected fields visible to diagnostics', () => {
  expect(unpackRoomUpdate(frame)).toEqual(frame);
  const packed = packRoomUpdate(frame);
  const withExtras = { ...packed, extra: true, activity: { ...packed.activity, extra: 1 } };
  expect(unpackRoomUpdate(withExtras)).toMatchObject({ extra: true, activity: { extra: 1 } });
});

it('rejects invalid compact motion before it reaches the room view', () => {
  const packed = packRoomUpdate(frame);
  for (const invalid of [
    { ...packed, serverNow: undefined },
    { ...packed, activity: { pointerMoves: [['player', 1, 2, 3, '4']] } },
    { ...packed, activity: { pointerMoves: [['player', 1, 2, 3, 4, 5, 'extra']] } },
    { ...packed, activity: { carryMoves: [['carry', 1, 2, 3, 4, -now - 1]] } },
    { ...packed, activity: { pointers: null } },
  ]) {
    expect(serverMessageSchema.safeParse(unpackRoomUpdate(invalid)).success).toBe(false);
  }
});
