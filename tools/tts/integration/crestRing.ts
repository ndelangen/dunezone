import { expect } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
/*
 * Faction crests on the brass ring, ported from CrestRing in test-ring.py. A table seats the
 * players, spawns their crests and the map, then starts the ring and the storm directly. A dealt
 * table instead runs a real draft and trade.
 */
import { playState, tableObject } from './fixtures';
import { createTestSession, responses, staticUrl } from './session';

export const spot = (index: number, radius = 16.5) => {
  const a = ((20 * index + 10) * Math.PI) / 180;
  return [radius * Math.cos(a), -radius * Math.sin(a)] as [number, number];
};
export const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
const mod = (n: number, m: number) => ((n % m) + m) % m;
const RIM_PARTS = [
  'plain-body',
  'plain-brass',
  'plain-bevel',
  'station-body',
  'station-brass',
  'station-bevel',
  'station-seat',
  'compass',
];

export type CrestRingTable = ReturnType<typeof createCrestRing>;

/* A table without a deal: the crests and the map stand where a dealt table puts them. */
export function createCrestRing(n = 6, start = true) {
  const t = createRingSession();
  t.setTable(n);
  if (start) {
    t.begin();
  }
  return t;
}

/* A two-faction table dealt from a draft, with both crests confirmed for the trade. */
export function dealCrestRing() {
  const t = createRingSession(responses());
  t.s.start();
  t.g.onLoad(JSON.stringify({ stage: 'draft', count: 2, rule: 'kiss' }));
  t.s.flush();
  for (const seat of [1, 2]) {
    t.s.flip(t.s.find(`dz:draft:crest:${seat}`));
  }
  clickControl(t.s, 'dz:draft:start');
  /* Red's seat is empty, so White's ready crest starts setup. */
  t.s.flip(t.s.find('dz:swap:crest:1'));
  return t;
}

function createRingSession(fixtures?: Data) {
  const s = createTestSession(fixtures, { host: false });
  const g = s.game;
  const m = () => s.modules();
  let play: Data = {};
  let map: FakeObject | undefined;
  const crest = (seat: number) => s.find('dz:faction:' + seat);

  const t = {
    s,
    g,
    modules: m,
    crest,
    play: () => play,
    map: () => map!,
    setTable(count: number) {
      s.start();
      const seats = s.session().session.seats as string[];
      seats.length = 0;
      play = { count, storm: 5, sectors: [], roster: [] };
      for (let seat = 1; seat <= count; seat += 1) {
        const color = seatColors[seat - 1]!;
        seats.push(color);
        play.roster.push(color);
        g.Player[color].seated = true;
        const p = m().Tabletop.station(count, seat, 4.67, 7.6);
        g.spawnObjectData({
          data: {
            Name: 'Custom_Tile',
            GMNotes: 'dz:faction:' + seat,
            Transform: { posX: p.x, posY: 0.56, posZ: p.z, rotZ: 0, scaleX: 0.95, scaleY: 1, scaleZ: 0.95 },
          },
        });
      }
      map = g.spawnObjectData({
        data: {
          Name: 'backgammon_piece_white',
          GMNotes: 'dz:map',
          Transform: { posX: 0, posY: 0.51, posZ: 0, scaleX: 32.8, scaleY: 0.68, scaleZ: 32.8 },
        },
      }) as FakeObject;
      play.map = map.getGUID();
    },
    begin(saved?: string) {
      if (saved) {
        play = JSON.parse(saved) as Data;
      }
      m().Ring.start(playState(play));
      m().Storm.start(tableObject(map!), playState(play));
      s.flush();
    },
    drop(token: FakeObject, color: PlayerColor) {
      const [moved] = m().Ring.drop(tableObject(token), playState(play), color) as [boolean?];
      if (moved) {
        m().Storm.refresh(playState(play));
      }
      s.flush();
    },
    canFlip: (token: FakeObject, color: PlayerColor) =>
      m().Payments.tryRotate(tableObject(token), color, 180, 0) as boolean,
    setPhases(count: number) {
      play.phases = Array.from({ length: count }, () => ({
        id: 'storm',
        label: 'Storm',
        symbol: '/vector/icon/storrm_standalone.svg',
      }));
      m().Phase.start(playState(play));
      s.flush();
    },
    block: (x: number, z: number) =>
      g.spawnObjectData({
        data: {
          Name: 'Custom_Tile',
          Locked: true,
          GMNotes: 'dz:spice',
          Transform: { posX: x, posY: 0.6, posZ: z, scaleX: 0.4, scaleZ: 0.4 },
        },
      }) as FakeObject,
    /* Runs the script again and loads the save, as a reload does. */
    reload(saved: string) {
      s.discardCallbacks();
      s.start();
      g.onLoad(saved);
      s.flush();
    },
    move(sector: number, radius = 16.5, seat = 1, color: PlayerColor = 'White') {
      const [x, z] = spot(sector, radius);
      const piece = crest(seat);
      piece.setPosition({ x, y: 1, z });
      t.drop(piece, color);
    },
    expectCrest(seat: number, sector: number) {
      const p = crest(seat);
      expect(play.ring[seat - 1]).toBe(sector);
      expect(m().Storm.ring()[seat - 1]).toBe(sector);
      const [x, z] = spot(sector);
      expect(p.getPosition().x).toBeCloseTo(x, 7);
      expect(p.getPosition().z).toBeCloseTo(z, 7);
      expect(p.getRotation().y).toBeCloseTo((100 + 20 * sector) % 360, 7);
      expect([p.getScale().x, p.getScale().z]).toEqual([1.3, 1.3]);
      return p;
    },
    expectRim(homes: number[]) {
      const frames = s.objects().filter((p) => p.getGMNotes() === 'dz:inlay:rim');
      expect(frames).toHaveLength(1);
      const frame = frames[0]!;
      expect(frame.getLock()).toBe(true);
      expect(frame.interactable).toBe(false);
      expect(frame.data.ColorDiffuse.a).toBe(0);
      const sectors = Object.fromEntries(RIM_PARTS.map((name) => [name, [] as number[]]));
      const names = new Map(RIM_PARTS.map((name) => [staticUrl(`/obj/rim/${name}.obj`), name]));
      for (const part of Object.values(frame.data.ChildObjects) as Data[]) {
        const mesh = part.CustomMesh;
        expect(names.has(mesh.MeshURL), mesh.MeshURL).toBe(true);
        const name = names.get(mesh.MeshURL)!;
        expect(mesh.DiffuseURL).toBeUndefined();
        expect(part.ColorDiffuse).toBeDefined();
        const collider = name.endsWith('-body') ? 'rim/support' : 'copperplate/collider';
        expect(mesh.ColliderURL).toBe(staticUrl(`/obj/${collider}.obj`));
        const tr = part.Transform;
        const angle = (tr.rotY * Math.PI) / 180;
        /* A sector's centre is 1650 model units along its local +Z. The compass sits at the centre of that bed. */
        const r = name === 'compass' ? 0 : 1650 * tr.scaleZ;
        const p = frame.positionToWorld({
          x: tr.posX + r * Math.sin(angle),
          y: tr.posY,
          z: tr.posZ + r * Math.cos(angle),
        }) as number[];
        const index = mod(Math.round((tr.rotY - 100) / 20), 18);
        expect(dist([p[0]!, p[2]!], spot(index))).toBeCloseTo(0, 7);
        sectors[name]!.push(index);
      }
      const all = Array.from({ length: 18 }, (_, i) => i);
      const byNumber = (a: number, b: number) => a - b;
      for (const [name, indices] of Object.entries(sectors)) {
        const expected = name.startsWith('plain-') ? all.filter((i) => !homes.includes(i)) : homes;
        expect([...indices].sort(byNumber), name).toEqual([...expected].sort(byNumber));
      }
      return frame;
    },
  };
  return t;
}
