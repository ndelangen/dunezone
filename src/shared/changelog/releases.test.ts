import { describe, expect, test } from 'vite-plus/test';

import { RELEASES, releaseCardPath } from './releases';

describe('the changelog', () => {
  test('lists releases newest first, each on a real day', () => {
    for (const release of RELEASES) {
      expect(release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${release.date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(release.date);
    }
    const dates = RELEASES.map((release) => release.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(new Set(dates).size).toBe(dates.length);
  });

  test('gives every release a headline and at least one change, each said once', () => {
    for (const release of RELEASES) {
      expect(release.title.trim()).not.toBe('');
      expect(release.title.length).toBeLessThanOrEqual(48);
      expect(release.changes.length).toBeGreaterThan(0);
      const lines = release.changes.map((change) => change.text);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  test('speaks to players, not to the repository', () => {
    for (const change of RELEASES.flatMap((release) => release.changes)) {
      expect(change.text).not.toMatch(/#\d+|https?:\/\/|`/);
      expect(change.text).toMatch(/[.!?]$/);
    }
  });

  test('gives each release a card address that changes when its words do', () => {
    const [release] = RELEASES;
    expect(releaseCardPath(release!)).toMatch(/^\/social\/changelog\/\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.png$/);
    expect(releaseCardPath({ ...release!, title: `${release!.title}!` })).not.toBe(releaseCardPath(release!));
  });
});
