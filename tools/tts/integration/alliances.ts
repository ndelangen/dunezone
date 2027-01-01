import { expect } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
/*
 * Alliance stands on dealt faction stations, ported from AllianceTable in test-alliances.py. The
 * session starts without onLoad: each table deals the stations, then starts the alliances and the
 * station layout directly, as the Lua fixture did.
 */
import { playState, tableObject } from './fixtures';
import { createTestSession } from './session';

export type AllianceTable = ReturnType<typeof createAllianceTable>;
export type Link = [from: number, to: number, id: number];

export function createAllianceTable(count = 6, troopCount?: number, planets?: Data[]) {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  const m = () => s.modules();
  const seats = () => s.session().session.seats as string[];

  function station(seat: number, total: number, kinds: number, worlds?: Data[]) {
    const { Kit, Tabletop } = m();
    const token = `/published/faction-tokens/${seat}/token.jpg`;
    const name = `Faction ${seat}`;
    const color = '#AA4400';
    const troops = Array.from({ length: kinds }, (_, i) => ({
      name: `Troop ${i + 1}`,
      troopId: i + 1,
      count: 3,
      front: token,
    }));
    const kit = Kit as unknown as (...args: unknown[]) => [Data[], string[]];
    const [pieces, warnings] = kit(
      {
        data: { name, themeColor: color, troops, rules: { spiceCount: 2 }, leaders: [], planets: worlds },
        troops,
        token,
        tokenBack: token,
        cardbacks: { alliance: token },
        alliance: `/published/alliance-cards/${seat}/card.jpg`,
      },
      { name, variantName: 'Test' },
      [],
      { front: token },
      seat
    );
    if (warnings.length > 0) {
      throw new Error(warnings[0]);
    }
    const scale = Tabletop.scale(total) as number;
    for (const piece of pieces) {
      const t = piece.object.Transform;
      const p = Tabletop.station(total, seat, piece.x, piece.z);
      Object.assign(t, {
        posX: p.x,
        posY: 0.65,
        posZ: p.z,
        scaleX: t.scaleX * scale,
        scaleY: t.scaleY * scale,
        scaleZ: t.scaleZ * scale,
        rotY: t.rotY - ((seat - 1) * 360) / total,
      });
      const object = g.spawnObjectData({ data: piece.object }) as FakeObject;
      if (object.type === 'Custom_Tile') {
        object.type = 'Tile';
      }
    }
    return { seat, name, color, troops, token, centered: true };
  }

  /* dealAlliances: seats the players, deals the stations and starts the alliances. */
  function deal(total: number, saved?: string, kinds?: number, worlds?: Data[]) {
    const running = s.session();
    running.setup.setSeats(total, true);
    const rows: Data[] = [];
    if (!saved) {
      g.spawnObjectData({
        data: { Name: 'Custom_Model', GMNotes: 'dz:map', Locked: true, Transform: { posX: 0, posY: 0.6, posZ: 0 } },
      });
      for (let seat = 1; seat <= total; seat += 1) {
        g.Player[seats()[seat - 1]!].seated = true;
        rows.push(station(seat, total, kinds ?? 1 + ((seat - 1) % 3), worlds));
      }
    }
    const play = saved ? (JSON.parse(saved) as Data) : { count: total, order: rows, tanks: rows };
    running.session.state.play = playState(play);
    m().Alliance.start(playState(play));
    m().Layout.stations(playState(play));
    s.flush();
  }

  s.start();
  deal(count, undefined, troopCount, planets);

  const table = {
    s,
    g,
    modules: m,
    play: () => s.session().session.state.play as unknown as Data,
    /* Runs the script again on the same table and deals from the save, as a reload did. */
    reload(saved = s.save(), total = count) {
      s.start();
      deal(total, saved);
    },
    deal,
    seatColor: (seat: number) => seats()[seat - 1]!,
    publicRadius: () => m().Tabletop.publicRadius(seats().length) as number,
    dimensions: () => {
      const total = seats().length;
      return [m().Tabletop.radius(total), m().Tabletop.scale(total)] as [number, number];
    },
    spiceSpot: (index: number, seat = 1) =>
      m().SpiceSpot.position(playState(table.play()), seat, index) as Data | undefined,
    /* Every hand and hidden zone stays clear of every station's spice spots. */
    publicSpots() {
      const zones = s.objects().filter((piece) => m().Tabletop.isHandOrHidden(tableObject(piece)));
      const play = table.play();
      for (let seat = 1; seat <= seats().length; seat += 1) {
        const radius = s.find(`dz:bribes:${seat}`).getScale().x as number;
        const slots = play.tanks[seat - 1].centered ? 7 : 6;
        for (let i = 1; i <= slots; i += 1) {
          const p = m().SpiceSpot.position(playState(play), seat, i);
          if (!p || zones.some((zone) => m().Plan.covers(tableObject(zone), p, -radius))) {
            return false;
          }
        }
      }
      return zones.length === 2 * seats().length;
    },
    startRing() {
      m().Ring.start(playState(table.play()));
      s.flush();
    },
    state: () => s.state().alliances as Data,
    expect(offers: Link[] = [], pairs: Link[] = []) {
      const saved = table.state();
      const links = (field: string) =>
        (Object.values(saved[field] ?? {}) as Data[]).map((p) => [p.from, p.to, p.id] as Link);
      const sorted = (list: Link[]) => [...list].sort((a, b) => a.join().localeCompare(b.join()));
      expect(sorted(links('offers'))).toEqual(sorted(offers));
      expect(sorted(links('pairs'))).toEqual(sorted(pairs));
      for (const offer of Object.values(saved.offers ?? {}) as Data[]) {
        expect(offer).not.toHaveProperty('hover');
      }
      for (const pair of Object.values(saved.pairs ?? {}) as Data[]) {
        expect(pair).not.toHaveProperty('remaining');
      }
      for (const o of s.objects()) {
        const notes = o.getGMNotes() as string;
        expect(notes.startsWith('dz:pact:') || notes.startsWith('dz:relation:dz:pact:'), notes).toBe(false);
        if (notes.startsWith('dz:alliance:')) {
          expect(Object.keys(o.menu), notes).toEqual([]);
        }
        if (notes.startsWith('dz:faction:')) {
          expect(o.menu).not.toHaveProperty(['Offer alliance']);
        }
      }
    },
    dropStand(source: number, target: string, actor: number, duration?: number) {
      const stand = s.find(`dz:alliance:${source}`);
      const color = table.seatColor(actor);
      stand.held_by_color = color;
      g.onObjectPickUp(color, stand);
      stand.held_by_color = undefined;
      s.dropOn(stand, s.find(target), color, duration);
    },
    offer(sender: number, target: number, actor = sender) {
      table.dropStand(sender, `dz:faction:${target}`, actor);
    },
    touch(source: number, target: number, actor: number) {
      table.dropStand(source, `dz:alliance:${target}`, actor);
    },
    pickUp(stand: FakeObject, seat: number) {
      stand.held_by_color = table.seatColor(seat);
      g.onObjectPickUp(stand.held_by_color, stand);
    },
    advance(seconds: number) {
      g.Time = { delta_time: seconds };
      g.onUpdate();
      s.flush();
    },
    expectHovering(sender: number, target: number, centered = true) {
      const stand = s.find(`dz:alliance:${sender}`);
      const p = stand.getPosition();
      const q = s.find(`dz:faction:${target}`).getPosition();
      if (centered) {
        expect(p.x).toBeCloseTo(q.x, 7);
        expect(p.z).toBeCloseTo(q.z, 7);
      }
      expect(p.y).toBeGreaterThan(q.y);
      expect(stand.use_gravity).toBe(false);
      expect(stand.getLock()).toBeFalsy();
      expect(stand.interactable).not.toBe(false);
      return p as Data;
    },
    /* Stands waiting on one crest spread out, a stand apart. */
    expectIncomingStands(groups: Record<number, number[]>) {
      const points = Object.entries(groups).flatMap(([target, senders]) =>
        senders.map((sender) => table.expectHovering(sender, Number(target), senders.length === 1))
      );
      const [, scale] = table.dimensions();
      points.forEach((p, i) => {
        for (const q of points.slice(i + 1)) {
          expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(2.16 * scale - 1e-6);
        }
      });
      return points.map((p) => [p.x, p.z] as [number, number]);
    },
    expectDocked(sender: number, seat: number) {
      const stand = s.find(`dz:alliance:${sender}`);
      const plate = s.find(`dz:alliancePlate:${seat}`);
      expect(stand.getPosition().x).toBeCloseTo(plate.getPosition().x, 7);
      expect(stand.getPosition().z).toBeCloseTo(plate.getPosition().z, 7);
      expect(stand.getPosition().y).toBeCloseTo(0.51 + 0.125 * (plate.getScale().y + stand.getScale().y), 7);
      expect(((((stand.getRotation().y - plate.getRotation().y) % 360) + 540) % 360) - 180).toBeCloseTo(0, 7);
      expect(stand.getRotation().z).toBe(0);
      expect(stand.use_gravity).not.toBe(false);
      expect(stand.getLock()).toBeFalsy();
      expect(stand.interactable).not.toBe(false);
      const tag = `dz:snap:alliance:${sender}`;
      expect(stand.hasTag(tag)).toBe(true);
      const points = Object.values(plate.getSnapPoints()) as Data[];
      expect(points).toHaveLength(1);
      expect(Object.values(points[0]!.tags)).toEqual([tag]);
      expect(points[0]!.rotation_snap).toBe(true);
    },
  };
  return table;
}
