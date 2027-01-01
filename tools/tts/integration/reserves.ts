import * as Motion from '../runtime/motion';
/*
 * Reserve bags, tile stacks and the Tanks, ported from the FIXTURE and TANKS Lua in
 * test-reserves.py. The pieces are spawned before the session starts, as the fixture ran before
 * the script.
 */
import { seatColors as available } from '../seatColors';
import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createTestSession } from './session';

type ReserveSetup = {
  count: number;
  seat: number;
  kinds: number;
  amount: number;
  star?: string;
  hue?: string;
  planet?: boolean;
};

export type ReserveTable = ReturnType<typeof createReserveTable>;

export function createReserveTable() {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  const spawn = (data: Data) => g.spawnObjectData({ data }) as FakeObject;

  function tile(tag: string, x: number, z: number) {
    const o = spawn({
      Name: 'Custom_Tile',
      GMNotes: tag,
      Transform: { posX: x, posY: 1, posZ: z, rotY: 135, rotZ: 180, scaleX: 0.5 },
    });
    o.type = 'Tile';
    return o;
  }

  function reserve(tag: string) {
    return spawn({
      Name: 'Custom_Model_Bag',
      GMNotes: tag,
      ContainedObjects: [],
      Transform: { posX: 3, posY: 1, posZ: 23 },
    });
  }

  /*
   * A tile stack has a shared face and a count. TTS replaces the last tile while keeping its GUID.
   * No simulated bag members are involved.
   */
  function stack(tag: string, n: number) {
    const pile = tile(tag, 0, 0);
    pile.data.Number = n;
    pile.getQuantity = () => pile.data.Number;
    pile.takeObject = (params: Data) => {
      const loose = tile(tag, 0, 0);
      loose.setPosition(params.position);
      g.Wait.frames(() => params.callback_function(loose), 1);
      pile.data.Number -= 1;
      if (pile.data.Number === 1) {
        const id = pile.getGUID() as string;
        const last = tile(tag, 0, 0);
        s.world.delete(last.getGUID());
        last.getGUID = () => id;
        last.isDestroyed = () => s.world.get(id) !== last;
        s.world.set(id, last);
      }
      return loose;
    };
    return pile;
  }

  const crest = tile('dz:faction:1', 5, -23);
  const other = tile('dz:faction:2', -5, 23);
  const tank = tile('dz:tanks:1', 0, -18.55);
  const guards = reserve('dz:reserve:1:1');
  const elites = reserve('dz:reserve:1:2');
  const enemy = reserve('dz:reserve:2:1');
  const guard = tile('dz:troop:1:1', 0, 0);
  const notes = { notice: undefined as string | undefined };
  g.printToColor = (message: string) => {
    notes.notice = message;
  };

  type Draw = { index: number; unit: FakeObject };
  let draws: Draw[] = [];

  function checkReserveDraw(params: Data) {
    if (params.smooth || !Number.isInteger(params.index) || params.guid) {
      throw new Error('A reserve draw takes an index and no smooth move.');
    }
    const last = draws.at(-1);
    if (last && last.index <= params.index) {
      throw new Error('Draws must run from the last index down.');
    }
  }

  /*
   * Fresh entries have no usable GUID. Deliberately return the entries in reverse order, so only a
   * draw using their actual indices can pass.
   */
  function fill(bag: FakeObject, seat: number, count: number, scale: number) {
    const entries = bag.data.ContainedObjects as Data[];
    for (let i = 0; i < count; i += 1) {
      entries[i] = {
        GMNotes: `dz:troop:${seat}:1`,
        Name: 'Custom_Tile',
        Transform: { scaleX: scale / 2, scaleZ: scale / 2, rotY: 99, rotZ: 180 },
      };
    }
    bag.getObjects = () => entries.map((entry, i) => ({ guid: '', index: i, gm_notes: entry.GMNotes })).reverse();
    draws = [];
    bag.takeObject = (params: Data) => {
      checkReserveDraw(params);
      const unit = spawn(entries.splice(params.index, 1)[0]!);
      unit.setPosition(params.position);
      unit.setRotation(params.rotation);
      draws.push({ index: params.index, unit });
      return unit;
    };
  }

  s.start();
  const running = () => s.session().session;
  const m = () => s.modules();
  const play = () => running().state.play as unknown as Data;
  const setPlay = (value: Data) => {
    running().state.play = playState(value);
  };
  /* The TANKS prelude that ran with the script: two seats and a small roster. */
  function prelude() {
    running().seats = ['White', 'Red'];
    setPlay({
      count: 2,
      tanks: [
        { seat: 1, troops: [{ name: 'Guard' }, { name: 'Elite' }, { name: 'Scout', home: [7, 1, -23] }] },
        { seat: 2, troops: [{ name: 'Guard' }] },
      ],
    });
  }
  prelude();

  function reloadTanks(covered?: boolean) {
    m().Tanks.start(playState(play()), covered);
    s.flush();
  }

  const table = {
    s,
    g,
    modules: m,
    play,
    setPlay,
    notes,
    get draws() {
      return draws;
    },
    crest,
    other,
    tank,
    guards,
    elites,
    enemy,
    guard,
    /* Runs the script again on the same table, as a reload does. */
    rerun() {
      s.start();
      prelude();
    },
    tile,
    reserve,
    stack,
    fill,
    /* One station's reserve bag of a table of count, with its troop home spot. */
    station(count: number, seat: number, amount: number, sample: boolean) {
      play().count = count;
      (running().seats as PlayerSeatColor[])[seat - 1] = available[seat - 1]!;
      const a = ((seat - 1) * Math.PI * 2) / count;
      const scale = m().Tabletop.scale(count) as number;
      const z = 7.6 * scale - (m().Tabletop.radius(count) as number);
      const point = (x: number) => [
        x * scale * Math.cos(a) - z * Math.sin(a),
        1,
        z * Math.cos(a) + x * scale * Math.sin(a),
      ];
      const spot = point(-7.5);
      const row: Data = { seat, troops: [{ name: 'Guard', home: spot }] };
      play().tanks = [row];
      const bag = reserve(`dz:reserve:${seat}:1`);
      bag.setPosition(point(-6.1));
      fill(bag, seat, amount, scale);
      if (sample) {
        guard.setPosition(spot);
      }
      return [bag, spot, row] as const;
    },
    fillTanks(count: number, troops: number, leaders: number) {
      for (const object of s.objects()) {
        object.destruct();
      }
      const token = '/published/token-discs/t/test.jpg';
      const value: Data = { count, tanks: [] };
      setPlay(value);
      for (let i = 1; i <= count; i += 1) {
        value.tanks[i - 1] = { seat: i, name: available[i - 1], token };
        for (let j = 1; j <= troops + leaders; j += 1) {
          const data = m().Pieces.tile('Casualty', token, undefined, j <= troops ? 1 : 1.8, false);
          data.GMNotes = j <= troops ? `dz:troop:${i}:${j}` : `dz:leader:${i}`;
          data.Transform.posZ = -19;
          spawn(data);
        }
      }
      m().Tanks.start(playState(value));
      s.flush();
      return (m().Tabletop.radius(count) as number) - 9.27 * (m().Tabletop.scale(count) as number);
    },
    reloadTanks,
    revealTanks() {
      m().Tanks.reveal(playState(play()));
      s.flush();
    },
    tankBounds: () => [m().Vats.inner, m().Vats.outer, m().Vats.halfAngle] as number[],
    casualty(tag: string, count: number) {
      const data = m().Pieces.tile('Fallen', '/published/token-discs/t/test.jpg', undefined, 1, true);
      data.GMNotes = tag;
      data.Transform.posZ = -19;
      if (count > 1) {
        data.Name = 'Custom_Tile_Stack';
        data.Number = count;
      }
      const o = spawn(data);
      o.isSmoothMoving = () => false;
      return o;
    },
    manualTanks(value: boolean) {
      play().manualTanks = value;
      reloadTanks();
    },
    /* What the last free revival reported through its callback, and how often it did. */
    revivals: { revived: undefined as number | undefined, callbacks: 0 },
    /* Returns [true], or [undefined, reason] when the revival cannot start. */
    freeRevival(amount: number) {
      return m().Tanks.free(
        playState(play()),
        1,
        amount,
        (n: number) => {
          table.revivals.revived = n;
          table.revivals.callbacks += 1;
        },
        'White'
      ) as [true] | [undefined, string];
    },
    nextPhase() {
      play().phases = [{ id: 'battle' }];
      m().Tanks.phase(playState(play()));
    },
    /* Records manual exits by seat and the number of change notices. */
    watchTanks() {
      const watched = { exits: [] as number[], changes: 0 };
      m().Tanks.onManual = (_: unknown, seat: number) => watched.exits.push(seat);
      m().Tanks.onChanged = () => {
        watched.changes += 1;
      };
      return watched;
    },
    occupied: () => m().Tanks.casualties(playState(play())) as Record<number, unknown>,
    resumeTanks() {
      const pending = Motion.save();
      s.discardCallbacks();
      for (const object of s.objects()) {
        Motion.cancel(tableObject(object));
      }
      Motion.restore(pending);
      reloadTanks();
    },
    saveReturn: () => [play(), Motion.save()] as const,
    restoreReturn(value: Data, moves: ReturnType<typeof Motion.save>) {
      setPlay(value);
      Motion.restore(moves);
    },
    revival() {
      const value = play();
      value.phases = [{ id: 'revival' }];
      value.phaseStep = 0;
      value.order ??= value.tanks;
      reloadTanks();
      m().Order.phase(playState(value));
      m().Revival.phase(playState(value));
      s.flush();
      return s.find('dz:tanks:1');
    },
    reviveOne(duration?: number) {
      s.find('dz:revival:coin').menu['Revive one troop']!('White');
      s.flush(duration);
    },
    color: undefined as PlayerColor | undefined,
    plates({ count, seat, kinds, amount, star, hue, planet }: ReserveSetup) {
      for (const object of s.objects()) {
        object.destruct();
      }
      running().seats = m().Seating.resize(count);
      table.color = (running().seats as PlayerSeatColor[])[seat - 1]!;
      g.Player[table.color].seated = true;
      const token = '/published/faction-tokens/t/token.jpg';
      const troops = [];
      const art = [];
      for (let i = 1; i <= kinds; i += 1) {
        troops.push({
          name: 'Troops',
          troopId: i,
          hasBack: true,
          count: amount,
          vector: i === 1 ? '/obj/troop/atreides.obj' : undefined,
          star,
          hue,
          planet: planet ? 'Caladan' : undefined,
        });
        art.push({ troopId: i, front: token, back: '/published/faction-troops/t/back.jpg' });
      }
      const kits = [
        {
          seat,
          variant: { id: 'test', name: 'Test', variantName: 'Test' },
          extras: [],
          definition: {
            cardbacks: {},
            token,
            tokenBack: token,
            troops: art,
            data: {
              rules: { spiceCount: 1, startText: '', revivalText: '' },
              name: 'Test',
              themeColor: '#FF6633',
              troops,
              leaders: [],
            },
          },
        },
      ];
      if (planet) {
        Object.assign(kits[0]!.definition.data, {
          planets: [{ name: 'Caladan', image: '/image/planet/08.png', description: 'Home' }],
        });
      }
      const [plan] = m().Layout.plan({ name: 'Test', sectors: [], territories: [] }, kits, [], { front: token });
      setPlay({ count, tanks: m().Tanks.roster(kits, plan), order: m().Order.prepare(kits) });
      for (const data of plan) {
        const tag = (data.GMNotes ?? '') as string;
        if (/^dz:(reserve|troop:|faction:|planet:|bribes:|alliancePlate:|alliance:|offerLabel:)/.test(tag)) {
          spawn(data);
        }
      }
      return m().Tabletop.station(count, seat, -3.44, 6.74) as Data;
    },
    point(x: number, depth = 6.74) {
      return m().Tabletop.station(play().count, play().tanks[0].seat, x, depth) as Data;
    },
    spiceSpot: (index: number) =>
      m().SpiceSpot.position(playState(play()), play().tanks[0].seat, index) as Data | undefined,
    atHome: (piece: FakeObject) => m().Tanks.atHome(playState(play()), tableObject(piece), play().tanks[0].seat),
    placementGuide() {
      const value = play();
      value.opening = { steps: [{ kind: 'forces', ready: true }], index: 1, ordered: true };
      m().Order.phase(playState(value));
      s.turn(s.find('dz:order:' + value.tanks[0].seat), 15, table.color);
    },
    oldPlates() {
      const row = play().tanks[0];
      delete row.centered;
      for (const kind of ['bribes', 'alliancePlate', 'alliance', 'offerLabel']) {
        s.find(`dz:${kind}:${row.seat}`).destruct();
      }
      (row.troops as Data[]).forEach((troop, i) => {
        const key = `${row.seat}:${i + 1}`;
        const p = table.point(-6.1 + i * 2.9, 7.6);
        troop.home = [p.x, 1, p.z];
        s.find('dz:reserve:' + key).setPosition([p.x, 0.51, p.z]);
        s.find('dz:troop:' + key).setPosition(troop.home);
      });
      m().SpiceSpot.restore(playState(play()));
    },
  };
  return table;
}
