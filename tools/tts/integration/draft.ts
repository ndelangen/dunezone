/* The draft table from test-draft.py: a large catalogue, the draft stage loaded and its pieces by kind. */
import { expect } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';

const HOST = 'White';
export const DRAFT_PREFIX = 'dz:draft:';
export const FLEET_01 = 'fleet-01';
export const FLEET_04 = 'fleet-04';
export const HOUSE_04_DAWN = 'House 04 / Dawn';
export const HOUSE_60_DAWN = 'House 60 / Dawn';
export const HOUSE_71_DAWN = 'House 71 / Dawn';
export const HOUSE_71_DRIFT_MOON = 'House 71 / Drift Moon';
export const HOUSE_71_QUERY = 'house 71';
export const NEXT_ARROW = 'dz:draft:next';
export const SCOPE_CONTROL = 'dz:draft:scope';
export const SEARCH_FIELD = 'dz:draft:search';

const pad = (n: number, width: number) => String(n).padStart(width, '0');
export const key32 = (n: number) => pad(n, 32);
export const dawnLabel = (index: number) => `House ${pad(index, 2)} / Dawn`;

/* Linked families sort last by name. One has a second, unlinked variant. */
export function catalogue(count = 72): Data[] {
  const rows: Data[] = Array.from({ length: count }, (_, i) => ({
    id: key32(i),
    slug: `fleet-${pad(i, 2)}`,
    familyId: `house-${i}`,
    name: `House ${pad(i, 2)}`,
    variantName: 'Dawn',
    linked: i >= 60 && i < 72,
    published: true,
    color: '#395457',
    token: `/published/faction-tokens/${key32(i)}/token.jpg?v=dawn`,
    emblemObj: '/obj/generic/choam.obj',
  }));
  rows.push({
    ...rows[71],
    id: 'a'.repeat(32),
    slug: 'silver-thread',
    linked: false,
    variantName: 'Drift Moon',
    token: `/published/faction-tokens/${'a'.repeat(32)}/token.jpg?v=silver`,
  });
  return rows;
}

const distance = (p: Data, q: Data) => Math.hypot(p.x - q.x, p.z - q.z);

function gapToCrest(crest: FakeObject, other: FakeObject) {
  const p = crest.getPosition();
  const q = other.getPosition();
  const scale = other.getScale();
  if (other.data.CustomMesh?.MeshURL === staticUrl('/obj/battle/choice.obj')) {
    /* The choice mesh extends 1.272 units horizontally and 0.384 vertically from its centre. */
    const x = Math.max(0, Math.abs(p.x - q.x) - 1.272 * scale.x);
    const z = Math.max(0, Math.abs(p.z - q.z) - 0.384 * scale.z);
    return Math.hypot(x, z) - crest.getScale().x;
  }
  return distance(p, q) - crest.getScale().x - scale.x;
}

export function createDraftTable() {
  const fixtures = responses();
  const rules = fixtures['rulesets/r'] as Data;
  rules.factions = catalogue();
  const requests: string[] = [];
  const s = createTestSession(fixtures, {
    fetch: (key) => {
      requests.push(key);
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return structuredClone(fixtures[key]);
    },
  });
  const g = s.game;
  /* The Python draft probes ran on a clock: Time.time follows the frames and Wait.time counts them. */
  g.Time = {
    get time() {
      return s.now() / 60;
    },
  };

  const t = {
    s,
    g,
    fixtures,
    rules,
    requests,
    /* The catalogue rows. Replace them in place, as the Python suite did, before the next load. */
    get rows(): Data[] {
      return rules.factions as Data[];
    },
    set rows(next: Data[]) {
      rules.factions = next;
    },
    load(state: Data) {
      s.discardCallbacks();
      s.load(JSON.stringify(state));
    },
    loadDraft(count = 2, options: Data = {}) {
      t.load({ stage: 'draft', count, rule: 'kiss', ...options });
    },
    loadAll(count = 2, options: Data = {}) {
      t.loadDraft(count, { allFactions: true, ...options });
    },
    linkedPicks: () => t.rows.filter((row) => row.linked).map((row) => ({ id: row.id, enabled: true })),
    state: () => s.state(),
    find: (tag: string) => s.find(tag),
    pieces: (kind = 'crest') => s.objects().filter((o) => (o.getGMNotes() as string).startsWith(`dz:draft:${kind}:`)),
    parked: () => t.pieces('parked'),
    captions: () => t.pieces('caption'),
    search(text: string, color = HOST, editing = false) {
      const field = s.find(SEARCH_FIELD);
      field.input!.value = text;
      g[field.input!.input_function](field, color, text, editing);
      if (!editing) {
        s.flush();
      }
    },
    toggleScope: (color = HOST) => clickControl(s, SCOPE_CONTROL, color),
    addRandom: (color = HOST) => clickControl(s, 'dz:draft:random', color),
    startDraft: (color = HOST, duration?: number) => clickControl(s, 'dz:draft:start', color, duration),
    pickFactions(count = 2) {
      for (let i = 1; i <= count; i += 1) {
        s.flip(s.find(`dz:draft:crest:${i}`));
      }
    },
    chat(text: string, color = HOST) {
      return g.onChat(text, g.Player[color]) as unknown;
    },
    draftRows: () => t.state().draft as Data[],
    selectedIds: () =>
      new Set(
        t
          .draftRows()
          .filter((row) => row.enabled)
          .map((row) => row.id as string)
      ),
    nicknames: () => t.pieces().map((piece) => piece.data.Nickname as string),
    positions() {
      return new Map(
        t.pieces().map((piece) => [piece.data.Nickname as string, [piece.getPosition().x, piece.getPosition().z]])
      );
    },
    /* Checks artwork and identity for the families players have seen, and returns their GUIDs by artwork. */
    expectTokenGuids() {
      const selected = new Set(t.draftRows().map((row) => row.id));
      const expected = new Map<string, Data>();
      for (const row of t.rows) {
        if (selected.has(row.id)) {
          expected.set(
            'https://dune.zone/api/tts/v1/images/' + (row.token as string).replace(/^\/published\//, ''),
            row
          );
        }
      }
      const tiles = [...t.pieces(), ...t.pieces('pool'), ...t.parked()];
      for (const tile of tiles) {
        expect(tile.data.Name).toBe('Custom_Tile');
        const image = tile.data.CustomImage;
        expect(image.ImageURL).toBe(image.ImageSecondaryURL);
        const row = expected.get(image.ImageURL)!;
        expect(row, image.ImageURL).toBeDefined();
        if ((tile.getGMNotes() as string).startsWith('dz:draft:parked:')) {
          expect(tile.getGMNotes()).toBe('dz:draft:parked:' + row.id);
        } else {
          const label = (tile.data.Nickname as string).replaceAll(/\s+/g, ' ');
          expect(label.endsWith(`${row.name} / ${row.variantName}`), label).toBe(true);
        }
      }
      const guids = new Map(tiles.map((tile) => [tile.data.CustomImage.ImageURL as string, tile.getGUID() as string]));
      expect(guids.size, 'A family can only have one physical crest').toBe(tiles.length);
      return guids;
    },
    expectPool(count: number) {
      const small = t.pieces('pool');
      expect(small).toHaveLength(count);
      /* A family has one physical crest, including picks on other pages. */
      const names = [...t.pieces(), ...small].map((o) => /House \d+/.exec(o.data.Nickname)![0]);
      expect(new Set(names).size).toBe(names.length);
    },
    expectSelectedRow(numbers: Iterable<number>) {
      const crests = new Map<number, FakeObject>();
      for (const o of [...t.pieces(), ...t.pieces('pool')]) {
        crests.set(Number(/House (\d+)/.exec(o.data.Nickname)![1]), o);
      }
      const selected = new Map<string, [number, number]>();
      for (const i of numbers) {
        const p = crests.get(i)!.getPosition();
        expect(Math.abs(p.z - 7.65), String(i)).toBeLessThanOrEqual(0.1);
        selected.set(crests.get(i)!.getGUID() as string, [p.x, p.z]);
      }
      const xs = [...selected.values()].map(([x]) => x);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(Math.abs(xs[0] + xs.at(-1)!)).toBeLessThanOrEqual(0.1);
      for (const crest of t.pieces()) {
        if (!selected.has(crest.getGUID() as string)) {
          expect(crest.getPosition().z).toBeLessThan(2.5);
        }
      }
      return selected;
    },
    /* No two crests or controls overlap. */
    expectSpacing() {
      const crests = [...t.pieces(), ...t.pieces('pool')];
      const keys = ['prev', 'next', 'start', 'random', 'options', 'scope', 'eye'];
      const neighbours = [...crests, ...keys.map((key) => s.find(DRAFT_PREFIX + key))];
      crests.forEach((crest, i) => {
        for (const other of neighbours.slice(i + 1)) {
          if (other.getPosition().y < 0) {
            continue;
          }
          expect(gapToCrest(crest, other), `${crest.data.Nickname} ${other.getGMNotes()}`).toBeGreaterThan(0);
        }
      });
    },
    distance,
  };
  t.loadDraft();
  return t;
}

export type DraftTable = ReturnType<typeof createDraftTable>;
