import { expect } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
/*
 * Setup card transfers on a two-seat table, ported from the CARDS and FIXTURE Lua in
 * test-opening-cards.py. Decks deal into recorded hands, and each table begins an opening with
 * the traitor, treachery and fate decks it asks for.
 */
import { duringSetup } from './fixtures';
import { createTestSession } from './session';

export const SHARED_CASE = 'More decks and tokens';
const ROLE = 'dz:traitors';
const TRICKS = 'dz:supply:treachery';
export const FATE = 'dz:supply:fate';

export type OpeningTable = ReturnType<typeof createOpeningTable>;

/* `onStart` runs after the script starts, the first time and on each reload, as fixture Lua did. */
export function createOpeningTable(onStart?: (table: OpeningTable) => void) {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  const hands: Record<string, FakeObject[]> = { White: [], Red: [], Green: [] };
  const calls: [number, string][] = [];
  const counts = { shuffles: undefined as number | undefined };
  for (const [color, hand] of Object.entries(hands)) {
    g.Player[color].getHandCount = () => 1;
    g.Player[color].getHandObjects = () => hand;
  }
  function deal(piece: FakeObject, n: number, color: string) {
    if (!(piece.is_face_down && n > 0 && !piece.isDestroyed())) {
      throw new Error('Only a live face-down pile deals.');
    }
    const data = piece.data;
    calls.push([n, color]);
    for (let i = 0; i < n; i += 1) {
      const card: Data = data.ContainedObjects ? data.ContainedObjects.pop() : data;
      card.Transform = { posX: 0, posY: 1, posZ: 23 };
      hands[color]!.push(g.spawnObjectData({ data: card }));
    }
    if (data.ContainedObjects?.length === 1) {
      const last = data.ContainedObjects.pop();
      last.Transform.rotZ = 180;
      piece.remainder = g.spawnObjectData({ data: last });
    }
    if (!data.ContainedObjects || data.ContainedObjects.length === 0) {
      piece.destruct();
    }
  }
  const spawn = g.spawnObjectData;
  g.spawnObjectData = (params: Data) => {
    const piece = spawn(params) as FakeObject;
    if (piece.type !== 'Deck' && piece.type !== 'Card') {
      return piece;
    }
    piece.shuffle = () => {
      counts.shuffles = (counts.shuffles ?? 0) + 1;
      piece.shuffles = (piece.shuffles ?? 0) + 1;
    };
    piece.deal = (n: number, color: string) => deal(piece, n, color);
    return piece;
  };

  const m = () => s.modules();
  let play: Data = {};
  let snapshot = '';
  const result = { completed: 0, problem: undefined as string | undefined };
  const report = (reason?: string) => {
    result.completed += 1;
    result.problem = reason ?? undefined;
  };

  function start() {
    s.start();
    s.session().session.seats = ['White', 'Red'];
    onStart?.(table);
  }

  function packet(tag: string, n: number, first = 0) {
    const cards = Array.from({ length: n }, (_, i) => {
      const name = String(first + i + 1);
      const card: { front: string; back: string; asset?: { data: { battlePriority: number } } } = {
        front: `/published/cards/${name}/face.jpg?v=two`,
        back: '/published/cards/a/back.jpg?v=one',
      };
      if (tag === TRICKS && i < 2) {
        card.asset = { data: { battlePriority: i + 1 } };
      }
      return card;
    });
    const data = m().Pieces.deck('Cards', cards);
    Object.assign(data.Transform, { posX: 5, posY: 0.64, posZ: 4, rotZ: 180 });
    data.GMNotes = tag;
    for (const card of (data.ContainedObjects ?? [data]) as Data[]) {
      card.GMNotes = tag;
    }
    return data;
  }

  const table = {
    s,
    g,
    hands,
    calls,
    counts,
    result,
    left: undefined as unknown as FakeObject,
    right: undefined as unknown as FakeObject,
    supply: undefined as FakeObject | undefined,
    get play() {
      return play;
    },
    packet,
    pile: (tag: string, n: number, first?: number) => g.spawnObjectData({ data: packet(tag, n, first) }) as FakeObject,
    shield(piece: FakeObject) {
      piece.zones[0] = g.spawnObjectData({ data: { Name: 'FogOfWarTrigger', GMNotes: 'dz:private' } });
    },
    begin(n: number, treachery = 3, fate?: number) {
      play = {
        opening: {
          index: 1,
          count: 2,
          traitors: n,
          treachery,
          steps: [{ kind: 'traitors' }, { kind: 'treachery' }],
          players: [
            { seat: 1, count: 2 },
            { seat: 2, count: 1 },
          ],
        },
      };
      s.session().session.state.play = duringSetup(play);
      const plan: GObjectData[] = [];
      if (n > 0) {
        const a = Math.floor(n / 2);
        plan.push(packet(ROLE, a), packet(ROLE, n - a, a));
      }
      let draw: GObjectData | undefined;
      let bag: GObjectData | undefined;
      if (play.opening.treachery > 0) {
        draw = packet(TRICKS, play.opening.treachery, 200);
        plan.push(draw);
      }
      if (fate) {
        bag = m().SharedCase.case([packet(FATE, fate, 300)]);
        plan.push(bag!);
      }
      m().OpeningCards.prepare(play.opening, plan);
      if (n > 0) {
        table.left = g.spawnObjectData({ data: plan[0] });
        table.right = g.spawnObjectData({ data: plan[1] });
        [table.left, table.right].forEach((piece, i) => {
          const p = m().Tabletop.station(2, i + 1, -5.04, -1.07);
          piece.setName('Traitors');
          piece.setPosition([p.x, 0.7, p.z]);
        });
        table.shield(table.left);
        table.shield(table.right);
      }
      table.supply = draw && g.spawnObjectData({ data: draw });
      if (bag) {
        g.spawnObjectData({ data: bag });
      }
      m().OpeningCards.start(play);
      s.flush();
    },
    showTreachery() {
      play.opening.index = 2;
      if (play.opening.fate) {
        m().Extras.reveal(duringSetup(play), true);
      }
      s.flush();
    },
    /* Runs an action and records how it finished, as act() did in the fixture. */
    run(action: string, seat?: number, delay?: number) {
      result.completed = 0;
      result.problem = undefined;
      m().OpeningCards.act(duringSetup(play), action, seat, report);
      s.flush(delay);
    },
    act(action: string, seat?: number, error?: string) {
      table.run(action, seat);
      expect(result.completed).toBe(1);
      if (error) {
        expect(result.problem).toContain(error);
      } else {
        expect(result.problem).toBeUndefined();
      }
    },
    pack() {
      result.completed = 0;
      result.problem = undefined;
      m().OpeningCards.pack(duringSetup(play), report);
      s.flush();
      expect(result.completed).toBe(1);
      return result.problem;
    },
    /* Saves, drops the old session's callbacks, runs the script again and restores the opening. */
    reload() {
      snapshot = s.save();
      s.discardCallbacks();
      start();
      play = JSON.parse(snapshot) as Data;
      s.session().session.state.play = duringSetup(play);
      m().Pieces.resumeSheets(play.queue);
      m().SharedCase.restore(play.queue);
      m().OpeningCards.start(play);
      s.flush();
    },
    stage() {
      m().OpeningCards.stage(play);
      s.flush();
    },
    nextSheet: () => (m().Pieces.sheetId() as number) + 1,
    /* The traitor cards on the table and how many piles hold them. */
    traits() {
      let total = 0;
      let piles = 0;
      for (const piece of s.objects()) {
        if (piece.type === 'Card' || piece.type === 'Deck') {
          const n = ((piece.data.ContainedObjects ?? [piece.data]) as Data[]).filter(
            (item) => item.GMNotes === ROLE
          ).length;
          if (n > 0) {
            total += n;
            piles += 1;
          }
        }
      }
      return [total, piles];
    },
  };
  start();
  return table;
}
