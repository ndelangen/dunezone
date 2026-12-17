import { useState } from 'react';

/*
 * What the Hand's icon in the Panel dock counts (#3051): the pieces of the hand that changed while its Panel was shut.
 * The hand as the viewer last saw it is kept in memory only, so a reload starts from the hand as it is then.
 */

/** One piece of the hand as the count reads it: which piece, and which side shows. */
export type HandFace = Readonly<{ id: string; faceUp: boolean }>;

/** The hand as the count reads it: each piece by the side its first item shows, as the Hand Panel groups a piece by that item. */
export function handFaces(
  pieces: readonly Readonly<{ id: string; items: readonly Readonly<{ faceUp: boolean }>[] }>[]
): HandFace[] {
  return pieces.map((piece) => ({ id: piece.id, faceUp: piece.items[0]?.faceUp ?? false }));
}

/** How many pieces differ between the hand last seen and the hand now: each one that arrived, left, or was turned over. */
export function handChanges(seen: readonly HandFace[], now: readonly HandFace[]): number {
  const before = new Map(seen.map((piece) => [piece.id, piece.faceUp]));
  const after = new Map(now.map((piece) => [piece.id, piece.faceUp]));
  const arrivedOrTurned = [...after].filter(([id, faceUp]) => before.get(id) !== faceUp).length;
  const left = [...before.keys()].filter((id) => !after.has(id)).length;
  return arrivedOrTurned + left;
}

/**
 * The changes to the hand since the viewer last had its Panel open: none while it is open, and none after it shuts until the hand changes again.
 * A table that shows no live hand (a past table, a spectator) passes none, and what was seen waits for the hand to come back.
 */
export function useHandChanges(hand: readonly HandFace[] | undefined, open: boolean): number {
  const [seen, setSeen] = useState(hand);
  if (!hand) {
    return 0;
  }
  /* The first hand is the one the viewer starts from. */
  if (!seen) {
    setSeen(hand);
    return 0;
  }
  const changes = handChanges(seen, hand);
  if (!open) {
    return changes;
  }
  /* An open Panel shows every change as it happens. */
  if (changes > 0) {
    setSeen(hand);
  }
  return 0;
}
