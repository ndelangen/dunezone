import type { TableEvent } from './model';
import { STORM_SECTOR_ANGLE, stormRotationForSector } from './stormSector';

/*
 * The roulette spin every viewer sees when the storm is placed at random (#3049).
 * The room has already drawn the sector; the spin only presents that move, so nothing here decides where the storm is.
 */

/** How long the marker spins, and how long the Place storm randomly action waits before it can be used again. */
export const STORM_SPIN_MS = 2000;
/** Whole laps the marker makes before it heads for the drawn sector. */
export const STORM_SPIN_LAPS = 2;
/* The shortest pause between two ticks: the first sectors pass faster than separate ticks can be heard. */
export const STORM_SPIN_TICK_GAP_MS = 45;

const TURN = Math.PI * 2;

/**
 * The id of the random placement that has just landed, or null when the table's newest event is anything else.
 * Only the newest event counts, so a table opened later, or a log that has moved on, starts no spin.
 */
export function stormSpinEventId(events: readonly TableEvent[]): string | null {
  const newest = events[0];
  return newest?.command === 'storm-random' && newest.status === 'accepted' ? newest.id : null;
}

/**
 * Where the spin ends: the drawn sector's rotation, the whole laps and then some further on from where the marker stands.
 * The marker turns the way the storm travels, so the rotation only grows, by two laps or more and less than three.
 */
export function stormSpinTarget(fromRotation: number, sectorIndex: number): number {
  const earliest = fromRotation + STORM_SPIN_LAPS * TURN;
  const rest = stormRotationForSector(sectorIndex);
  /* The epsilon keeps a marker already on the drawn sector at exactly the whole laps. */
  return rest + Math.ceil((earliest - rest) / TURN - 1e-9) * TURN;
}

/** How far through its travel the spin is: fastest at the start, easing out to rest on the sector. */
export function stormSpinProgress(elapsedMs: number): number {
  const time = Math.max(0, Math.min(1, elapsedMs / STORM_SPIN_MS));
  return 1 - (1 - time) ** 3;
}

export function stormSpinRotation(fromRotation: number, toRotation: number, elapsedMs: number): number {
  return fromRotation + (toRotation - fromRotation) * stormSpinProgress(elapsedMs);
}

/** How many sectors the marker has entered since the spin began; each new one is a tick. */
export function stormSpinSectorsPassed(fromRotation: number, rotation: number): number {
  return Math.max(0, Math.floor((rotation - fromRotation) / STORM_SECTOR_ANGLE + 0.5));
}
