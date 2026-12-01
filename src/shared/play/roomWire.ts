import type { ServerClock, ServerMessage } from './protocol';

type Update = Extract<ServerMessage, { type: 'update' }> & ServerClock;

/** Motion keeps its full precision and uses the frame clock as the origin of its timestamps. */
export function packRoomUpdate({ activity, baseSequence: _baseSequence, ...frame }: Update) {
  const { carries, carryMoves, removedCarries, pointers, pointerMoves, removedPointers } = activity;
  return {
    ...frame,
    activity: {
      ...(carries.length ? { carries } : {}),
      ...(carryMoves.length
        ? {
            carryMoves: carryMoves.map(({ id, position, orientation, expiresAt, sourceSeq }) => [
              id,
              ...position,
              orientation,
              expiresAt - frame.serverNow,
              ...(sourceSeq === undefined ? [] : [sourceSeq]),
            ]),
          }
        : {}),
      ...(removedCarries.length ? { removedCarries } : {}),
      ...(pointers.length ? { pointers } : {}),
      ...(pointerMoves.length
        ? {
            pointerMoves: pointerMoves.map(({ connectionId, position, updatedAt, sourceSeq }) => [
              connectionId,
              ...position,
              updatedAt - frame.serverNow,
              ...(sourceSeq === undefined ? [] : [sourceSeq]),
            ]),
          }
        : {}),
      ...(removedPointers.length ? { removedPointers } : {}),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

/** Expands the wire representation before validation and preserves fields inspected by privacy probes. */
export function unpackRoomUpdate(frame: unknown): unknown {
  if (!isRecord(frame) || frame.type !== 'update' || !isRecord(frame.activity)) {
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
  const sequences =
    frame.baseSequence === undefined && isSafeInteger(frame.sequence) ? { baseSequence: frame.sequence - 1 } : {};
  const now = frame.serverNow;
  if (!isSafeInteger(now)) {
    return { ...frame, ...sequences, activity };
  }
  return {
    ...frame,
    ...sequences,
    activity: {
      ...activity,
      pointerMoves: Array.isArray(activity.pointerMoves)
        ? activity.pointerMoves.map((move: unknown) => {
            if (!Array.isArray(move) || (move.length !== 5 && move.length !== 6) || !isSafeInteger(move[4])) {
              return move;
            }
            const [connectionId, x, y, z, offset, sourceSeq] = move;
            return { connectionId, position: [x, y, z], updatedAt: now + offset, sourceSeq };
          })
        : activity.pointerMoves,
      carryMoves: Array.isArray(activity.carryMoves)
        ? activity.carryMoves.map((move: unknown) => {
            if (!Array.isArray(move) || (move.length !== 6 && move.length !== 7) || !isSafeInteger(move[5])) {
              return move;
            }
            const [id, x, y, z, orientation, offset, sourceSeq] = move;
            return { id, position: [x, y, z], orientation, expiresAt: now + offset, sourceSeq };
          })
        : activity.carryMoves,
    },
  };
}
