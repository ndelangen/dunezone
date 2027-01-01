import { expect } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
/*
 * The revival checklist with real tank splits, ported from RevivalTable in test-revival.py. The
 * session runs without onLoad: each test builds the play state it needs and starts the tanks,
 * the order and the revival phase directly, as the Python probes did.
 */
import { playState } from './fixtures';
import { createTestSession } from './session';
import type { TestSession } from './session';

const ICON = '/vector/icon/revival_standalone.svg';
const TOKEN = '/published/faction-tokens/t/token.jpg';

export type RevivalTable = ReturnType<typeof createRevivalTable>;

export type Status = 'Pending' | 'Moving' | 'Check' | 'Clear' | 'Passed' | 'Taken';

/**
 * `before` runs on the bare table before the session script starts, as a Lua prelude did.
 * `after` runs after every start, the first and each reload, as Lua appended to the script did.
 */
export function createRevivalTable(before?: (s: TestSession) => void, after?: (s: TestSession) => void) {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  g.Player.Action = { PickUp: 8, FlipOver: 5 };
  g.Player.Grey = { color: 'Grey', seated: false };
  const spawn = g.spawnObjectData;
  g.spawnObjectData = (params: Data) => {
    const o = spawn(params);
    o.interactable ??= true;
    o.createButton = (button: Data) => {
      o.button = button;
    };
    o.clearButtons = () => {
      o.button = undefined;
    };
    o.click = (color: string) => g.onPlayerAction(g.Player[color], g.Player.Action.PickUp, [o]);
    return o;
  };
  let notice: string | undefined;
  g.printToColor = (message: string) => {
    notice = message;
  };
  before?.(s);
  s.start();
  after?.(s);
  let play: Data = {};
  const m = () => s.modules();

  function tile(tag: string, count: number, x: number, z: number) {
    const data = m().Pieces.tile('Forces', TOKEN, undefined, 1, true, '#FDFDC0');
    Object.assign(data.Transform, { posX: x, posY: 0.6, posZ: z });
    data.GMNotes = tag;
    if (count > 1) {
      data.Name = 'Custom_Tile_Stack';
      data.Number = count;
    }
    return g.spawnObjectData({ data }) as FakeObject;
  }

  function step(index: number) {
    const { Phase, Tanks, Order, Revival } = m();
    play.phaseStep = index;
    Phase.start(playState(play));
    Tanks.phase(playState(play));
    Order.phase(playState(play));
    Revival.phase(playState(play));
    s.flush();
  }

  function prepare(count: number, text: string | undefined, multiple = false, saved?: string) {
    const running = s.session().session;
    running.seats = m().Seating.resize(count);
    play = saved
      ? (JSON.parse(saved) as Data)
      : {
          count,
          order: [],
          tanks: [],
          phases: [
            { id: 'revival', label: 'Custom', symbol: ICON, before: 'revival' },
            { id: 'revival', label: 'Revival', symbol: ICON },
            { id: 'battle', label: 'Battle', symbol: ICON },
          ],
          phaseStep: 1,
          storm: 0,
        };
    running.state.play = playState(play);
    if (!saved) {
      play.map = tile('dz:map', 1, 0, 0).getGUID();
      running.seats.forEach((color: string, index: number) => {
        const seat = index + 1;
        g.Player[color].seated = true;
        const row: Data = { seat, name: color, token: TOKEN, color: '#C27E25', revival: text, troops: [] };
        play.order[index] = row;
        play.tanks[index] = row;
        for (let kind = 1; kind <= (multiple ? 2 : 1); kind += 1) {
          const p = m().Tabletop.station(count, seat, 2 * kind - 3, 7.6);
          row.troops[kind - 1] = { width: 1, name: `Forces ${kind}`, home: [p.x, 0.65, p.z] };
          const tag = `dz:troop:${seat}:${kind}`;
          tile(tag, 6, 0, -19);
          tile(tag, 2, p.x, p.z);
        }
      });
    }
    m().Tanks.start(playState(play));
    step(play.phaseStep);
  }

  /** The stack at a seat's home for one troop kind. */
  function stock(seat: number, kind: number) {
    const home = play.tanks[seat - 1].troops[kind - 1].home as number[];
    return s.objects().find((piece) => {
      if (piece.getGMNotes() !== `dz:troop:${seat}:${kind}`) {
        return false;
      }
      const p = piece.getPosition();
      return (p.x - home[0]!) ** 2 + (p.z - home[2]!) ** 2 < 0.1;
    });
  }

  const table = {
    s,
    g,
    get play() {
      return play;
    },
    set play(value: Data) {
      play = value;
      s.session().session.state.play = playState(value);
    },
    get notice() {
      return notice;
    },
    modules: m,
    tile,
    step,
    prepare,
    stock,
    /** Starts a revival with the given rule text; null leaves the faction without one. */
    start(rule: string | null = '2 forces', multiple = false, count = 2) {
      prepare(count, rule ?? undefined, multiple);
      return table;
    },
    tanksArc() {
      const { Vats } = m();
      return [Vats.inner, Vats.outer, Vats.halfAngle] as number[];
    },
    dockSharedCase() {
      const { SharedCase } = m();
      const shared = SharedCase.ensure();
      SharedCase.dock(false, false);
      return shared as FakeObject;
    },
    casualty(seat: number, kind: string) {
      const piece = tile(`dz:${kind}:${seat}${kind === 'leader' ? '' : ':1'}`, 1, 0, -19);
      g.onObjectSpawn(piece);
      s.flush();
      return piece;
    },
    pendingSeats() {
      return (m().Order.revivalPending(playState(play)) as Data[]).map((row) => row.seat).join(',');
    },
    legacyBag() {
      stock(1, 1)!.destruct();
      play.tanks[0].troops[0].width = undefined;
      return g.spawnObjectData({
        data: {
          Name: 'Custom_Model_Bag',
          GMNotes: 'dz:reserve:1:1',
          ContainedObjects: [],
          Transform: { posX: 3, posY: 1, posZ: -23 },
        },
      }) as FakeObject;
    },
    /** Saves, drops pending callbacks and runs the script again on the saved state. */
    reload() {
      const saved = g.onSave() as string;
      const count = play.count as number;
      s.discardCallbacks();
      s.start();
      after?.(s);
      prepare(count, undefined, false, saved);
    },
    expectStatus(expected: Status, seat = 1) {
      const visible = s.objects().filter((piece) => piece.getGMNotes() === `dz:order:${seat}`);
      const claim = play.revival.claims[String(seat)];
      if (expected === 'Pending' || expected === 'Moving' || expected === 'Check') {
        expect(visible).toHaveLength(1);
        const crest = visible[0]!;
        expect(crest.getLock()).toBe(true);
        expect(crest.interactable).toBe(true);
        expect(crest.data.Nickname).not.toContain('Pending');
        if (expected === 'Pending') {
          expect(claim).toBeUndefined();
          expect(new Set(Object.keys(crest.menu))).toEqual(new Set(['Pass', 'Mark as revived']));
        } else {
          expect(claim.pending).toBeTruthy();
          expect(crest.data.Description).toContain(expected === 'Moving' ? 'land' : 'reserves');
        }
        return;
      }
      expect(visible).toHaveLength(0);
      if (expected === 'Clear') {
        expect(claim).toBeUndefined();
      } else if (expected === 'Passed') {
        expect(claim.passed).toBeTruthy();
      } else {
        expect(claim.manual || claim.count || claim.taken).toBeTruthy();
      }
    },
    expectStatusAfterReload(expected: Status, seat = 1) {
      table.reload();
      table.expectStatus(expected, seat);
    },
    expectProgress(expected: string) {
      const hint = s.find('dz:revival:coin').data.Description as string;
      expect(hint.match(/\b\d+ of \d+ done\b/g)).toEqual([expected]);
      expect(hint).toContain('Right-click to revive one troop. Pay its cost by hand.');
    },
    take(color = 'White') {
      s.find('dz:revival:coin').click(color);
      s.flush();
    },
    quantity(seat = 1, kind = 1) {
      return stock(seat, kind)!.getQuantity() as number;
    },
  };
  return table;
}
