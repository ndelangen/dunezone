import type { ActivityChange, ServerClock, ServerMessage } from './protocol';

type Update = Extract<ServerMessage, { type: 'update' }> & ServerClock;
type PointerMove = ActivityChange['pointerMoves'][number];
type CarryMove = ActivityChange['carryMoves'][number];

function packPointer({ connectionId, position, updatedAt, sourceSeq }: PointerMove, now: number) {
  return [connectionId, ...position, updatedAt - now, ...(sourceSeq === undefined ? [] : [sourceSeq])];
}

function packCarry({ id, position, orientation, expiresAt, sourceSeq }: CarryMove, now: number) {
  return [id, ...position, orientation, expiresAt - now, ...(sourceSeq === undefined ? [] : [sourceSeq])];
}

/** Motion keeps its full precision and uses the frame clock as the origin of its timestamps. */
export function packRoomUpdate({ activity, baseSequence: _baseSequence, ...frame }: Update) {
  const packed = {
    ...activity,
    carryMoves: activity.carryMoves.map((move) => packCarry(move, frame.serverNow)),
    pointerMoves: activity.pointerMoves.map((move) => packPointer(move, frame.serverNow)),
  };
  return { ...frame, activity: Object.fromEntries(Object.entries(packed).filter(([, entries]) => entries.length)) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

/** Older envelopes carry both sequences. A malformed supplied value stays visible to validation. */
function baseSequence(frame: Record<string, unknown>) {
  if (frame.baseSequence !== undefined) {
    return {};
  }
  if (isSafeInteger(frame.sequence)) {
    return { baseSequence: frame.sequence - 1 };
  }
  return {};
}

function unpackMove(entry: unknown, now: number, width: number, decode: (fields: unknown[], at: number) => object) {
  if (!Array.isArray(entry)) {
    return entry;
  }
  if (entry.length !== width && entry.length !== width + 1) {
    return entry;
  }
  const offset: unknown = entry[width - 1];
  return isSafeInteger(offset) ? decode(entry, now + offset) : entry;
}

function unpackMoves(entries: unknown, now: number, width: number, decode: (fields: unknown[], at: number) => object) {
  if (!Array.isArray(entries)) {
    return entries;
  }
  return entries.map((entry: unknown) => unpackMove(entry, now, width, decode));
}

function pointerMove([connectionId, x, y, z, , sourceSeq]: unknown[], updatedAt: number) {
  return { connectionId, position: [x, y, z], updatedAt, sourceSeq };
}

function carryMove([id, x, y, z, orientation, , sourceSeq]: unknown[], expiresAt: number) {
  return { id, position: [x, y, z], orientation, expiresAt, sourceSeq };
}

/** Expands the wire representation before validation and preserves fields inspected by privacy probes. */
export function unpackRoomUpdate(frame: unknown): unknown {
  if (!isRecord(frame)) {
    return frame;
  }
  if (frame.type !== 'update') {
    return frame;
  }
  if (!isRecord(frame.activity)) {
    return frame;
  }
  const activity = {
    carries: [],
    carryMoves: [],
    removedCarries: [],
    pointers: [],
    pointerMoves: [],
    removedPointers: [],
    ...frame.activity,
  };
  const expanded = { ...frame, ...baseSequence(frame), activity };
  const now = frame.serverNow;
  if (!isSafeInteger(now)) {
    return expanded;
  }
  return {
    ...expanded,
    activity: {
      ...activity,
      pointerMoves: unpackMoves(activity.pointerMoves, now, 5, pointerMove),
      carryMoves: unpackMoves(activity.carryMoves, now, 6, carryMove),
    },
  };
}
