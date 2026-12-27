import { describe, expect, test } from 'vite-plus/test';

import {
  CARRY_WINDOW_MS,
  MAX_CARRIED_RELEASES,
  RETIREMENT_MARGIN_MS,
  isBundleFile,
  parseReleaseBundleHistory,
  planCarriedBundles,
} from './recent-bundles';
import type { ReleaseBundleHistory } from './recent-bundles';

const HOUR = 60 * 60_000;
const now = 100 * HOUR;

function history(...releases: ReleaseBundleHistory['releases']): ReleaseBundleHistory {
  return { version: 1, releases };
}

describe('Carrying recent releases across a deploy', () => {
  test('the first deploy carries nothing and lists its own files as live', () => {
    const plan = planCarriedBundles(null, { release: 'b', files: ['startup-B.js', 'route-B.css', 'nested/x.js'] }, now);
    expect(plan.carry).toEqual([]);
    expect(plan.history).toEqual(
      history({ release: 'b', liveFrom: now, liveUntil: null, files: ['route-B.css', 'startup-B.js'] })
    );
  });

  test('the release live until now is carried, without the files this release shares with it', () => {
    const published = history({
      release: 'a',
      liveFrom: now - 5 * HOUR,
      liveUntil: null,
      files: ['shared-S.js', 'route-A.js'],
    });
    const plan = planCarriedBundles(published, { release: 'b', files: ['shared-S.js', 'route-B.js'] }, now);
    expect(plan.carry).toEqual(['route-A.js']);
    expect(plan.history.releases.map((entry) => [entry.release, entry.liveUntil])).toEqual([
      ['b', null],
      ['a', now + RETIREMENT_MARGIN_MS],
    ]);
  });

  test('every release live within the last day is carried, and older ones are dropped', () => {
    const published = history(
      { release: 'c', liveFrom: now - 2 * HOUR, liveUntil: null, files: ['route-C.js'] },
      { release: 'b', liveFrom: now - 10 * HOUR, liveUntil: now - 2 * HOUR, files: ['route-B.js'] },
      { release: 'a', liveFrom: now - 40 * HOUR, liveUntil: now - CARRY_WINDOW_MS - 1, files: ['route-A.js'] }
    );
    const plan = planCarriedBundles(published, { release: 'd', files: ['route-D.js'] }, now);
    expect(plan.carry).toEqual(['route-B.js', 'route-C.js']);
    expect(plan.history.releases.map((entry) => entry.release)).toEqual(['d', 'c', 'b']);
  });

  test('a busy day carries at most the newest few releases', () => {
    const releases = Array.from({ length: MAX_CARRIED_RELEASES + 3 }, (_, index) => ({
      release: `r${index}`,
      liveFrom: now - (index + 2) * HOUR,
      liveUntil: now - (index + 1) * HOUR,
      files: [`route-${index}.js`],
    }));
    const plan = planCarriedBundles(history(...releases), { release: 'next', files: [] }, now);
    expect(plan.history.releases).toHaveLength(MAX_CARRIED_RELEASES + 1);
    expect(plan.carry).toContain('route-0.js');
    expect(plan.carry).not.toContain(`route-${MAX_CARRIED_RELEASES}.js`);
  });

  test('a redeploy of the live release keeps it live and carries what it carried before', () => {
    const published = history(
      { release: 'b', liveFrom: now - HOUR, liveUntil: null, files: ['route-B.js'] },
      { release: 'a', liveFrom: now - 3 * HOUR, liveUntil: now - HOUR, files: ['route-A.js'] }
    );
    const plan = planCarriedBundles(published, { release: 'b', files: ['route-B.js'] }, now);
    expect(plan.carry).toEqual(['route-A.js']);
    expect(plan.history.releases[0]).toEqual({
      release: 'b',
      liveFrom: now - HOUR,
      liveUntil: null,
      files: ['route-B.js'],
    });
  });

  test('a rebuild of the live release that names its files differently keeps the earlier build too', () => {
    const published = history({ release: 'b', liveFrom: now - HOUR, liveUntil: null, files: ['route-B1.js'] });
    const plan = planCarriedBundles(published, { release: 'b', files: ['route-B2.js'] }, now);
    expect(plan.carry).toEqual(['route-B1.js']);
    expect(plan.history.releases[0]?.files).toEqual(['route-B1.js', 'route-B2.js']);
  });

  test('a list in another shape, or names that are not hashed chunks, carry nothing', () => {
    expect(parseReleaseBundleHistory({ version: 2, releases: [] })).toBeNull();
    expect(parseReleaseBundleHistory('nope')).toBeNull();
    const parsed = parseReleaseBundleHistory({
      version: 1,
      releases: [
        { release: 'a', liveFrom: 1, liveUntil: null, files: ['route-A.js', '../_headers', 'x/y.js', 7] },
        { release: 3, liveFrom: 1, liveUntil: null, files: [] },
      ],
    });
    expect(parsed?.releases).toEqual([{ release: 'a', liveFrom: 1, liveUntil: null, files: ['route-A.js'] }]);
    expect(isBundleFile('startup-RA-VXoLw.js')).toBe(true);
    expect(isBundleFile('basis_transcoder-o4Hde_L7.wasm')).toBe(true);
    expect(isBundleFile('../_headers')).toBe(false);
    expect(isBundleFile('.hidden')).toBe(false);
  });
});
