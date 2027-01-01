/*
 * A two-player table at its battle stations with White's troop and spice dials, ported from
 * CommitmentTest in test-commitments.py. The fixture sets how White's troops are paid for and
 * whether they have a back face.
 */
import { expect } from 'vite-plus/test';

import { parseXml } from './auction';
import { finishSetup } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';

export type DealOptions = {
  freeStrength?: number;
  twoSided?: boolean;
  configure?: (definition: Data) => void;
};

export type CommitmentTable = ReturnType<typeof dealCommitments>;

export function dealCommitments(mode: string, { freeStrength, twoSided = false, configure }: DealOptions = {}) {
  const fixtures = responses();
  fixtures['rulesets/r'].battleDialing = mode;
  const definition = fixtures['factions/' + 'a'.repeat(32)];
  const troop = definition.data.troops[0];
  const art = definition.troops[0];
  const front = { ...troop.faces[0], strength: 0.5, supportCost: 1 };
  if (freeStrength !== undefined) {
    Object.assign(front, { strength: freeStrength, supportCost: 0 });
  }
  Object.assign(troop, { count: 8, faces: [front] });
  if (twoSided) {
    troop.hasBack = true;
    troop.faces.push({ ...front, side: 'back', name: 'Élite\n[Guard]\t<>\u007F', strength: 0.5, supportCost: 1 });
    art.back = art.front;
    /* A different group with the same name still owns a separate supply. */
    definition.data.troops.push({ ...troop, troopId: 'u', count: 2, hasBack: false, faces: [front] });
    definition.troops.push({ ...art, troopId: 'u' });
  }
  configure?.(definition);

  const s = createTestSession(fixtures);
  const g = s.game;
  const picks = ['a', 'b'].map((letter, i) => ({ id: letter.repeat(32), seat: i + 1, ready: false }));
  s.load(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  g.Player.Red.seated = true;
  g.Player.Red.steam_id = 'guest';
  g.onPlayerChangeColor('Red');
  s.flip(s.find('dz:swap:crest:1'));
  s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
  finishSetup(s);

  const discs = new Map<number, FakeObject>();
  const collect = () => {
    discs.clear();
    for (const o of s.objects()) {
      const tag = o.getGMNotes() as string;
      if (tag.startsWith('dz:dial:White:')) {
        discs.set(Number(tag.split(':').at(-1)), o);
      }
    }
  };
  collect();
  const privateLines: [string, string][] = [];
  const publicLines: string[] = [];
  g.printToColor = (text: string, color: string) => privateLines.push([text, color]);
  g.printToAll = (text: string) => publicLines.push(text);

  const state = () => s.state();
  const disc = (index: number) => {
    const found = discs.get(index);
    if (!found) {
      throw new Error(`No disc ${index}`);
    }
    return found;
  };

  return {
    s,
    g,
    discs,
    disc,
    private: privateLines,
    public: publicLines,
    state,
    dial: () => state().wheels.White as Data,
    /* Runs the script again with this state, as a reload does. */
    load(saved: Data) {
      s.load(JSON.stringify(saved));
    },
    number(index: number, value: number) {
      expect(g.onObjectNumberTyped(disc(index), 'White', value)).toBeTruthy();
    },
    expectMounts() {
      const mounts = s.objects().filter((o) => (o.getGMNotes() as string).startsWith('dz:mount:White:'));
      const keys = [...discs.keys()].sort((a, b) => a - b);
      const dials = keys.filter((i) => i !== 0).map((i) => discs.get(i)!);
      if (discs.has(0)) {
        dials.push(discs.get(0)!);
      }
      expect(mounts).toHaveLength(Math.floor((dials.length + 2) / 3));
      const sorted = [...mounts].sort((a, b) => (a.getGMNotes() as string).localeCompare(b.getGMNotes() as string));
      sorted.forEach((mount, index) => {
        const column = index + 1;
        expect(mount.getGMNotes()).toBe(`dz:mount:White:${column}`);
        expect(mount.getLock()).toBe(true);
        expect(mount.interactable).toBeFalsy();
        const hidden = Object.values(mount.hidden ?? {});
        expect(hidden).toContain('Red');
        expect(hidden).not.toContain('White');
        const group = dials.slice(3 * (column - 1), 3 * column);
        expect(mount.data.CustomMesh.MeshURL).toBe(staticUrl(`/obj/wheel/mount-${group.length}.obj`));
        const [start, end] = [group[0]!.getPosition(), group.at(-1)!.getPosition()];
        expect(mount.getPosition().x).toBeCloseTo(start.x, 7);
        expect(mount.getPosition().z).toBeCloseTo((start.z + end.z) / 2, 7);
      });
    },
  };
}

/* The top-level elements of a flat panel, with their attributes and text. */
export function elements(xml: string) {
  return [...parseXml(xml).querySelector('root')!.children].map((node) => ({
    tag: node.tagName,
    text: node.textContent,
    attributes: Object.fromEntries([...node.attributes].map((attribute) => [attribute.name, attribute.value])),
  }));
}
