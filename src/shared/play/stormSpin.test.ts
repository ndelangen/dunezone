import { describe, expect, test } from 'vite-plus/test';

import type { TableEvent } from './model';
import { STORM_SECTOR_ANGLE, stormRotationForSector } from './stormSector';
import {
  STORM_SPIN_LAPS,
  STORM_SPIN_MS,
  stormSpinEventId,
  stormSpinProgress,
  stormSpinRotation,
  stormSpinSectorsPassed,
  stormSpinTarget,
} from './stormSpin';
import { TABLE_SECTOR_COUNT } from './tableSettings';

const TURN = Math.PI * 2;
const event = (id: string, command: string, status: TableEvent['status'] = 'accepted'): TableEvent => ({
  id,
  command,
  message: '',
  status,
});

describe('storm spin', () => {
  test('only a random placement that is the newest event starts a spin', () => {
    expect(stormSpinEventId([])).toBeNull();
    expect(stormSpinEventId([event('evt-009', 'storm-random'), event('evt-008', 'phase')])).toBe('evt-009');
    expect(stormSpinEventId([event('evt-010', 'storm'), event('evt-009', 'storm-random')])).toBeNull();
    expect(stormSpinEventId([event('evt-009', 'storm-random', 'rejected')])).toBeNull();
  });

  test('ends on the drawn sector from every sector, after two laps and before three', () => {
    for (let from = 0; from < TABLE_SECTOR_COUNT; from += 1) {
      for (let to = 0; to < TABLE_SECTOR_COUNT; to += 1) {
        const start = stormRotationForSector(from);
        const travel = stormSpinTarget(start, to) - start;
        expect(travel).toBeGreaterThanOrEqual(STORM_SPIN_LAPS * TURN - 1e-6);
        expect(travel).toBeLessThan((STORM_SPIN_LAPS + 1) * TURN - 1e-6);
        const offRest = (stormSpinTarget(start, to) - stormRotationForSector(to)) / TURN;
        expect(offRest).toBeCloseTo(Math.round(offRest), 8);
      }
    }
  });

  test('a draw of the sector the storm already stands in still spins, exactly the whole laps', () => {
    const start = stormRotationForSector(7);
    expect(stormSpinTarget(start, 7) - start).toBeCloseTo(STORM_SPIN_LAPS * TURN, 8);
  });

  test('spins on from a rotation earlier moves have wound up', () => {
    const start = stormRotationForSector(3) + 5 * TURN;
    const travel = stormSpinTarget(start, 4) - start;
    expect(travel).toBeGreaterThanOrEqual(STORM_SPIN_LAPS * TURN);
    expect(travel).toBeLessThan((STORM_SPIN_LAPS + 1) * TURN);
  });

  test('starts fast and eases out to rest', () => {
    expect(stormSpinProgress(-50)).toBe(0);
    expect(stormSpinProgress(0)).toBe(0);
    expect(stormSpinProgress(STORM_SPIN_MS)).toBe(1);
    expect(stormSpinProgress(STORM_SPIN_MS * 4)).toBe(1);
    /* Each tenth of the spin covers less ground than the one before. */
    const steps = Array.from(
      { length: 10 },
      (_, index) =>
        stormSpinProgress(((index + 1) * STORM_SPIN_MS) / 10) - stormSpinProgress((index * STORM_SPIN_MS) / 10)
    );
    for (let index = 1; index < steps.length; index += 1) {
      expect(steps[index]).toBeLessThan(steps[index - 1]!);
    }
    expect(stormSpinProgress(STORM_SPIN_MS / 2)).toBeGreaterThan(0.8);
  });

  test('the rotation runs from where the marker stood to the target', () => {
    expect(stormSpinRotation(1, 14, 0)).toBe(1);
    expect(stormSpinRotation(1, 14, STORM_SPIN_MS)).toBe(14);
    expect(stormSpinRotation(1, 14, STORM_SPIN_MS / 2)).toBeCloseTo(1 + 13 * 0.875, 8);
  });

  test('counts a sector once the marker is more in it than in the last', () => {
    expect(stormSpinSectorsPassed(2, 2)).toBe(0);
    expect(stormSpinSectorsPassed(2, 2 + STORM_SECTOR_ANGLE * 0.49)).toBe(0);
    expect(stormSpinSectorsPassed(2, 2 + STORM_SECTOR_ANGLE * 0.51)).toBe(1);
    expect(stormSpinSectorsPassed(2, 2 + STORM_SECTOR_ANGLE * 36)).toBe(36);
    expect(stormSpinSectorsPassed(2, 1)).toBe(0);
  });
});
