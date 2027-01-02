/* Deal distinct leader portraits so each tile can find its own well. */
import { expect } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

/* The four-seat snap tests use the first four rosters. */
export const SIZES = [3, 5, 6, 8, 7, 9, 4, 2, 1];
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

export function roster(count: number, sizes = SIZES) {
  const fixtures = responses();
  const rules = fixtures['rulesets/r'];
  const base = rules.factions[1];
  const faction = fixtures['factions/' + base.id];
  rules.factions = [];
  for (let seat = 1; seat <= count; seat += 1) {
    const letter = LETTERS[seat - 1]!;
    const variant = { ...base, id: letter.repeat(32), name: letter, familyId: letter, slug: letter };
    rules.factions.push(variant);
    const size = sizes[(seat - 1) % sizes.length]!;
    const values = ['2', 'X', '5', '0', '7', '5', 'E', '10', '4'];
    const members = Array.from({ length: size }, (_, i) => ({
      memberId: String(i + 1),
      name: `Leader ${i + 1}`,
      strength: values[i],
    }));
    const portraits = members.map((m) => ({
      memberId: m.memberId,
      front: `/published/leaders/${letter}/${m.memberId}.jpg?v=one`,
    }));
    fixtures['factions/' + variant.id] = {
      ...faction,
      leaders: portraits,
      data: { ...faction.data, leaders: members },
    };
  }
  return fixtures;
}

const picks = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: LETTERS[i]!.repeat(32), seat: i + 1, ready: true }));

export const point = (piece: FakeObject) => {
  const p = piece.getPosition();
  return [p.x, p.z] as [number, number];
};
export const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

export type LeaderTable = ReturnType<typeof createLeaderTable>;

export function createLeaderTable(
  count = 4,
  { pauseAtWells = false, sizes = SIZES } = {},
  s: TestSession = createTestSession(roster(count, sizes))
) {
  const g = s.game;
  const objects = () => s.objects();
  const wells = () => objects().filter((p) => (p.getGMNotes() as string).startsWith('dz:leaderSlot:'));
  s.load(JSON.stringify({ stage: 'swap', count, rule: 'kiss', picks: picks(count) }));
  s.flip(s.find('dz:swap:start'), 0);
  if (pauseAtWells) {
    for (let i = 0; i < 600 && wells().length === 0; i += 1) {
      s.flush(1);
    }
  } else {
    s.flush();
  }
  const play = s.state();
  expect(play).not.toHaveProperty('queue');
  const colors = play.seats as PlayerSeatColor[];
  const zones: Record<string, FakeObject> = Object.fromEntries(
    objects()
      .filter((p) => p.getGMNotes() === 'dz:private')
      .map((p) => [p.data.FogColor, p])
  );
  const tiles: Record<string, FakeObject> = Object.fromEntries(
    objects()
      .filter((p) => (p.getGMNotes() as string).startsWith('dz:leader:'))
      .map((p) => [p.data.CustomImage.ImageURL, p])
  );
  const faces = play.previews.leaders as Record<string, string[]>;
  const well = (seat: number, index: number) => s.find(`dz:leaderSlot:${seat}:${index}`);

  return {
    s,
    g,
    colors,
    zones,
    tiles,
    faces,
    well,
    wells,
    /* Runs the script again with this state, as a reload does. */
    load(state: Data) {
      s.load(JSON.stringify(state));
    },
    scale: () => s.modules().Tabletop.scale(colors.length) as number,
    expectPrivate(piece: FakeObject, owner: string) {
      expect(piece.getLock()).toBe(true);
      expect(piece.interactable).toBe(false);
      const hidden = new Set(Object.values(piece.hidden ?? {}) as string[]);
      expect(hidden.has(owner)).toBe(false);
      for (const color of [...colors, 'Grey', 'Black'].filter((c) => c !== owner)) {
        expect(hidden.has(color), color).toBe(true);
      }
    },
  };
}
