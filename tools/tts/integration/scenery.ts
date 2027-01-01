/*
 * A two-faction deal loaded from the starter, ported from SceneryTable in test-scenery.py: the
 * draft is picked, both crests confirm the swap and the trade starts at once. The checks say which
 * pieces players can use after a deal or a saved game.
 */
import { expect } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';

export const TANK_HEIGHTS: Record<string, number> = {
  'dz:tanks:rim': -0.5,
  'dz:tanks:1': -0.5,
  'dz:tanks:2': -0.5,
  'dz:revival:coin': 0.516,
};
export const PLANNER_TAGS = ['dz:wheel:', 'dz:mount:', 'dz:dial:'];
const PLANNERS = ['White', 'Red'].flatMap((owner) =>
  (
    [
      ['wheel', 'advanced'],
      ['mount', 1],
      ['dial', 0],
      ['dial', 1],
    ] as const
  ).map(([role, key]) => `dz:${role}:${owner}:${key}`)
);
const FIXED_SCENERY = [
  'dz:map',
  'dz:terrain:1',
  'dz:terrain:2',
  'dz:letters:1',
  'dz:storm',
  'dz:phase:title',
  'dz:phase:rail',
  ...Object.keys(TANK_HEIGHTS),
];
const SCENERY_COUNTS: Record<string, number> = {
  'dz:hand': 2,
  'dz:private': 2,
  'dz:inlay:': 3,
  'dz:table:': 1,
  'dz:bay:tray:': 12,
};

export const matching = (pieces: FakeObject[], prefix: string | readonly string[]) =>
  pieces.filter((piece) =>
    (typeof prefix === 'string' ? [prefix] : prefix).some((p) => (piece.getGMNotes() as string).startsWith(p))
  );
export const hiddenColors = (piece: FakeObject) => new Set(Object.values((piece.hidden ?? {}) as Data) as string[]);
export const forceSteps = (opening: Data) => (opening.steps as Data[]).filter((step) => step.kind === 'forces');

export type SceneryTable = ReturnType<typeof createSceneryTable>;

export function createSceneryTable() {
  const fixtures = responses();
  for (const row of (fixtures['rulesets/r'].factions as Data[]).slice(0, 2)) {
    fixtures['factions/' + row.id].emblemObj = '/obj/emblem/atreides.obj';
  }
  const s = createTestSession(fixtures);
  const g = s.game;
  s.load(JSON.stringify({ stage: 'draft', count: 2, rule: 'kiss' }));
  for (let i = 1; i <= 2; i += 1) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
  clickControl(s, 'dz:draft:start');
  /* Red's seat is empty, so it doesn't hold up setup. */
  s.flip(s.find('dz:swap:crest:1'), 0);
  clickControl(s, 'dz:swap:start', 'White', 0);

  const find = (tag: string) => s.find(tag);
  const objects = () => s.objects();

  const table = {
    s,
    g,
    fixtures,
    find,
    /* Time follows the frame clock, as enableClock did in the Lua fixture. */
    enableClock() {
      g.Time = new Proxy({}, { get: () => (s.now as () => number)() / 60 });
    },
    reload(saved: string = s.save()) {
      s.discardCallbacks();
      /* TTS saves the lock but resets the script-only interaction flag. */
      for (const piece of objects()) {
        piece.interactable = true;
      }
      s.load(saved);
    },
    showMap() {
      const tile = find('dz:setup:coin');
      s.turn(tile, 15);
      expect(tile.data.Nickname).toContain('Place troops');
    },
    revealCoveredMap(legacy = false) {
      table.expectCovered(legacy);
      table.showMap();
    },
    expectCovered(legacy = false) {
      table.expectStations(false, legacy);
      const map = find('dz:map');
      expect(map.getPosition().y).toBeLessThan(0);
      expect(Object.keys(map.getVectorLines())).toHaveLength(0);
      const hidden = hiddenColors(map);
      for (const color of ['White', 'Red', 'Grey', 'Black']) {
        expect(hidden.has(color), color).toBe(true);
      }
      const pieces = objects();
      const tags = new Set(pieces.map((piece) => piece.getGMNotes() as string));
      for (const tag of [
        'dz:terrain:1',
        'dz:terrain:2',
        'dz:troop:1:1',
        'dz:troop:2:1',
        'dz:tanks:rim',
        'dz:letters:1',
      ]) {
        expect(tags.has(tag), tag).toBe(true);
      }
      table.expectParkedPieces(pieces, hidden, legacy ? 0 : -3);
      expect(find('dz:setup:coin').getPosition().y).toBeGreaterThan(0);
      expect(tags.has('dz:storm')).toBe(false);
      expect(s.state()).not.toHaveProperty('stormGuid');
    },
    expectParkedPieces(pieces: FakeObject[], hidden: Set<string>, ceiling: number) {
      const waiting = [
        'dz:terrain:',
        'dz:troop:',
        'dz:reserve:',
        'dz:planet:',
        'dz:reserves:',
        'dz:tanks:',
        'dz:revival:',
        'dz:letters:',
        'dz:preload:bay:',
      ];
      for (const piece of matching(pieces, waiting)) {
        const tag = piece.getGMNotes() as string;
        expect(piece.getPosition().y, tag).toBeLessThan(ceiling);
        expect(hiddenColors(piece), tag).toEqual(hidden);
        expect(piece.getLock(), tag).toBe(true);
        expect(piece.interactable, tag).toBeFalsy();
      }
    },
    expectPlanners(visible: boolean) {
      const pieces = matching(objects(), PLANNER_TAGS);
      if (visible) {
        expect(pieces.map((piece) => piece.getGMNotes() as string).sort((a, b) => a.localeCompare(b))).toEqual(
          [...PLANNERS].sort((a, b) => a.localeCompare(b))
        );
      }
      for (const piece of pieces) {
        table.expectPlannerPiece(piece, visible);
      }
    },
    expectPlannerPiece(piece: FakeObject, visible: boolean) {
      const tag = piece.getGMNotes() as string;
      const [, role, owner] = tag.split(':') as [string, string, string];
      const hidden = hiddenColors(piece);
      const interactable = visible && role !== 'mount';
      expect(piece.getPosition().y > 0, tag).toBe(visible);
      expect(!hidden.has(owner), tag).toBe(visible);
      expect(Boolean(piece.getLock()), tag).toBe(!visible || role !== 'dial');
      expect(Boolean(piece.interactable), tag).toBe(interactable);
      if (!interactable) {
        for (const color of ['Grey', 'Black', 'White', 'Red'].filter((c) => c !== owner)) {
          expect(hidden.has(color), `${tag} ${color}`).toBe(true);
        }
      }
    },
    expectStationPieces(byTag: Map<string, FakeObject>, seat: number, visible: boolean, legacy: boolean) {
      expect(byTag.has(`dz:receive:${seat}`)).toBe(false);
      for (const role of ['alliance', 'offerLabel', 'bribes']) {
        const tag = `dz:${role}:${seat}`;
        if (!visible && !legacy) {
          expect(byTag.has(tag), tag).toBe(false);
          continue;
        }
        const piece = byTag.get(tag)!;
        const movable = visible && role === 'alliance';
        expect(piece.getPosition().y > 0, role).toBe(visible);
        expect(Object.keys(piece.hidden ?? {}).length > 0, role).toBe(!visible);
        expect(Boolean(piece.interactable), role).toBe(movable);
        expect(Boolean(piece.getLock()), role).toBe(!movable);
      }
    },
    expectStations(visible: boolean, legacy = false) {
      table.expectPlanners(visible);
      for (const key of ['dz:bank', 'dz:purse:1', 'dz:faction:1']) {
        expect(find(key).getPosition().y, key).toBeGreaterThan(0);
      }
      const byTag = new Map(objects().map((piece) => [piece.getGMNotes() as string, piece]));
      for (const seat of [1, 2]) {
        table.expectStationPieces(byTag, seat, visible, legacy);
      }
      if (visible) {
        table.expectStationLayout();
      }
    },
    expectStationLayout() {
      const [crest, well] = [find('dz:faction:1'), find('dz:bribes:1')];
      expect(well.data.ChildObjects[1].CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/spice.obj'));
      expect(well.getRotation().y).toBeCloseTo(0, 7);
      expect(find('dz:bribes:2').getRotation().y).toBeCloseTo(180, 7);
      const fallback = find('dz:alliance:1');
      expect(fallback.data.Name).toBe('Custom_Tile');
      expect(fallback.getPosition().x).toBeCloseTo(-5.4, 7);
      expect(well.getPosition().x).toBeCloseTo(5.4, 7);
      expect(find('dz:offerLabel:1').getRotation().y).toBeCloseTo(180, 7);
      s.turn(crest, 15);
      expect(find('dz:bribes:1').getGUID()).toBe(well.getGUID());
      expect(well.interactable).toBe(false);
      s.turn(crest, -15);
    },
    expectTable(legacy = false) {
      table.expectStations(false, legacy);
      const pieces = objects();
      const tags = new Set(pieces.map((piece) => piece.getGMNotes() as string));
      for (const removed of ['dz:tanks:label', 'dz:bay:count', 'dz:bay:auction']) {
        expect(tags.has(removed), removed).toBe(false);
      }
      expect(matching(pieces, ['dz:bidder:', 'dz:auction:'])).toHaveLength(0);
      const scenery = FIXED_SCENERY.map(find);
      for (const [prefix, count] of Object.entries(SCENERY_COUNTS)) {
        const found = matching(pieces, prefix);
        expect(found, prefix).toHaveLength(count);
        scenery.push(...found);
      }
      for (const piece of scenery) {
        expect(piece.getLock(), piece.getGMNotes()).toBe(true);
        expect(piece.interactable, piece.getGMNotes()).toBe(false);
      }
      expect(find('dz:phase:1').getLock()).toBe(true);
      for (const name of [
        'Storm',
        'dz:setup:coin',
        'dz:bank',
        'dz:purse:1',
        'dz:shield:1',
        'dz:faction:1',
        'dz:items:1',
        'dz:reserve:1:1',
      ]) {
        expect(find(name).interactable, name).not.toBe(false);
      }
    },
  };
  return table;
}
