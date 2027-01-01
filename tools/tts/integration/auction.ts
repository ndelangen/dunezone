/*
 * The auction table the bidding suites share, ported from test-award.py. It starts the deck
 * controller on a two-seat bidding phase without a deal, with stand-in treachery cards that
 * record each native deal and arrive in the winner's hand after a delay.
 */
import { DOMParser } from 'linkedom';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession } from './session';
import type { TestSession } from './session';

export const AMBER_BID = 'Spice from Amber\nTurn 1 · Bidding · Card 1';
export const BLUE_BID = 'Spice from Blue\nTurn 1 · Bidding · Card 1';
const ROLE = 'dz:supply:treachery';

export function parseXml(xml: string | undefined) {
  return new DOMParser().parseFromString(`<root>${xml ?? ''}</root>`, 'text/xml');
}

/** The id of a player's bid option in the shared prompt, as bid_option_button found it. */
export function bidOptionButton(xml: string | undefined, label: string, color = 'White') {
  const panel = [...parseXml(xml).querySelectorAll('Panel')].find(
    (node) => node.getAttribute('id') === `bidOptions_${color}` && node.getAttribute('visibility') === color
  );
  for (const button of panel?.querySelectorAll('Button') ?? []) {
    const key = button.getAttribute('id') ?? '';
    if (button.getAttribute('onClick') === 'bidChoice' && button.textContent === label && key.startsWith('bidOption')) {
      return key;
    }
  }
  return undefined;
}

function attribute(attrs: string, name: string) {
  return new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1];
}

export type AuctionPlay = Data;

export type AuctionTable = ReturnType<typeof createAuctionTable>;

export function createAuctionTable(initial?: () => AuctionPlay) {
  const s: TestSession = createTestSession();
  const g = s.game;
  const calls: { object: FakeObject; color: string }[] = [];
  const hands: Record<string, FakeObject[]> = { White: [], Red: [] };
  const flags = { stall: false };
  let saved: string | undefined;
  let play: AuctionPlay = {};
  let decks: Data = {};
  let ring: Data = {};
  /* What the script does when it runs: the seats it names and any lines a test appends. */
  const script = {
    seats: ['White', 'Red'],
    afterStart: [] as ((session: ReturnType<TestSession['start']>) => void)[],
  };

  for (const [color, hand] of Object.entries(hands)) {
    g.Player[color].seated = true;
    g.Player[color].getHandCount = () => 1;
    g.Player[color].getHandObjects = () => hand;
  }

  function receive(object: FakeObject, color: string) {
    hands[color]!.push(object);
    decks.handChange({ type: 'Hand' }, object, play);
  }

  function card(x: number, tag = ROLE) {
    const o = s.spawnObjectData({
      data: { Name: 'CardCustom', GMNotes: tag, Transform: { posX: x, posY: 1, posZ: 0, rotZ: 180 } },
    });
    o.deal = (n: number, color: string) => {
      if (n !== 1 || !o.is_face_down) {
        throw new Error('A treachery card is dealt face down, one at a time.');
      }
      calls.push({ object: o, color });
      if (flags.stall) {
        return;
      }
      o.setPosition([30, 2, 20]);
      decks.drop(o, play, color);
      s.wait(() => receive(o, color), 16);
    };
    return o;
  }

  const pile: { second?: FakeObject; last?: FakeObject } = {};
  function pair() {
    const deck = s.spawnObjectData({
      data: {
        Name: 'Deck',
        ContainedObjects: [{ GMNotes: ROLE }, { GMNotes: ROLE }],
        Transform: { posX: -21.36, posY: 1, posZ: 0, rotZ: 180 },
      },
    });
    deck.takeObject = (opts: Data) => {
      deck.destruct();
      pile.second = card(opts.position[0]);
      pile.last = card(-21.36);
      s.wait(() => opts.callback_function(pile.second), 3);
    };
    return deck;
  }

  function bidButton(label: string) {
    for (const piece of s.objects()) {
      if (piece.getGMNotes() !== 'dz:auction:face') {
        continue;
      }
      for (const [, attrs, value] of (piece.xml ?? '').matchAll(/<Text ([^>]*)>([^<]*)<\/Text>/g)) {
        if (value === label && attrs.includes('onClick="Global/bidChoice"')) {
          return attribute(attrs, 'id');
        }
      }
    }
    return undefined;
  }

  function bidClick(label: string, color = 'White', frames?: number) {
    const id = bidButton(label);
    if (id) {
      decks.choose(play, color, id);
    }
    s.flush(frames);
    return id !== undefined;
  }

  function clickOpener(name: string, color = 'White') {
    const face = s.find('dz:auction:face');
    for (const [, attrs] of (face.xml as string).matchAll(/<[A-Za-z]+ ([^>]+)>/g)) {
      if (attribute(attrs, 'tooltip') === 'Start bid at ' + name) {
        const id = attribute(attrs, 'id');
        if (!id) {
          return false;
        }
        decks.choose(play, color, id);
        s.flush();
        return true;
      }
    }
    return false;
  }

  function payButton(label: string) {
    const xml = s.ui.xml ?? '';
    for (const [, attrs] of xml.matchAll(/<Button ([^>]*)>/g)) {
      if (attribute(attrs, 'tooltip') === label) {
        return attribute(attrs, 'id');
      }
    }
    for (const [, attrs, value] of xml.matchAll(/<Button ([^>]*)>([^<]*)<\/Button>/g)) {
      if (value === label && attrs.includes('onClick="bidChoice"')) {
        return attribute(attrs, 'id');
      }
    }
    return undefined;
  }

  function payBid(label: string, color = 'White', frames?: number) {
    if (!bidClick('Pay', color, 0)) {
      return false;
    }
    const id = payButton(label);
    if (id) {
      decks.choose(play, color, id);
    }
    s.flush(frames);
    return id !== undefined;
  }

  function setBid(color: string, amount: number) {
    const player = g.Player[color];
    const previous = player.showInputDialog;
    player.showInputDialog = (_title: string, _value: string, respond: (text: string, color: string) => void) =>
      respond(String(amount), color);
    const bid = play.bidder;
    const label = bid?.high ? String(bid.amount) : 'Bid';
    const clicked = bidClick(label, color, 0);
    player.showInputDialog = previous;
    return clicked;
  }

  function finishBid(color: string, frames?: number) {
    for (const label of ['Pass', 'Confirm', 'Take']) {
      if (bidButton(label)) {
        return bidClick(label, color, frames);
      }
    }
    s.flush(frames);
    return false;
  }

  function bidOption(label: string, color = 'White', frames?: number) {
    if (!bidClick('Options', color, 0)) {
      return false;
    }
    const id = bidOptionButton(s.ui.xml, label, color);
    if (id) {
      decks.choose(play, color, id);
    }
    s.flush(frames);
    return id !== undefined;
  }

  function dealLots(frames?: number) {
    if (bidButton('Lay out cards')) {
      bidClick('Lay out cards', 'White', frames);
    }
    if (frames === undefined && bidButton('Start bidding')) {
      bidClick('Start bidding', 'White');
    }
  }

  function win(color: string, amount = 3) {
    const other = color === 'White' ? 'Red' : 'White';
    const before = calls.length;
    if (play.bidder.turn !== (color === 'White' ? 1 : 2)) {
      finishBid(other);
    }
    if (!setBid(color, amount)) {
      throw new Error(`${color} could not bid ${amount}.`);
    }
    finishBid(color);
    if (play.bidder.turn) {
      finishBid(other);
    }
    if (play.bidder.turn || play.bidder.amount !== amount || calls.length !== before) {
      throw new Error(`${color} did not win the lot for ${amount}.`);
    }
  }

  function spiceCases(whiteCount: number) {
    const spiceCase = (tag: string, count: number, x: number, z: number) =>
      s.spawnObjectData({
        data: {
          Name: 'Custom_Model_Bag',
          GMNotes: tag,
          ContainedObjects: Array.from({ length: count }, () => ({ Name: 'Custom_Tile', GMNotes: 'dz:spice' })),
          Transform: { posX: x, posY: 1, posZ: z },
        },
      });
    [1, -1].forEach((side, i) => {
      const seat = i + 1;
      s.spawnObjectData({
        data: {
          Name: 'Custom_Tile',
          GMNotes: 'dz:faction:' + seat,
          Transform: { posX: 4.67 * side, posY: 0.74, posZ: -23.4 * side },
        },
      });
      spiceCase('dz:purse:' + seat, seat === 1 ? whiteCount : 6, 6.15 * side, -28.4 * side);
    });
    spiceCase('dz:bank', 20, 19.92, 4.5);
  }

  /* Time follows the frame clock, and Wait.condition gives up at its timeout as TTS does. */
  function enableClock() {
    g.Time = new Proxy({}, { get: () => s.now() / 60 });
    g.Wait.condition = (action: () => void, ready: () => boolean, seconds: number, timeout: () => void) => {
      const deadline = s.now() + seconds * 60;
      const check = () => {
        if (ready()) {
          action();
        } else if (s.now() >= deadline) {
          timeout();
        } else {
          s.wait(check, 1);
        }
      };
      check();
    };
  }

  const defaultPlay = () => ({
    count: 2,
    storm: 5,
    phaseStep: 0,
    phases: [{ id: 'bidding' }],
    tanks: [
      { seat: 1, name: 'Amber' },
      { seat: 2, name: 'Blue' },
    ],
    auction: { limits: { White: 2, Red: 3 } },
  });

  function start() {
    const session = s.start();
    session.session.seats = [...script.seats] as typeof session.session.seats;
    session.session.state.play = saved ? JSON.parse(saved) : (initial ?? defaultPlay)();
    play = session.session.state.play as AuctionPlay;
    decks = session.modules.decks as unknown as Data;
    ring = session.modules.kit.ring as unknown as Data;
    for (const hook of script.afterStart) {
      hook(session);
    }
    decks.start(play);
    s.flush();
  }

  /* Replaces the lot with a two-phase turn and a fresh draw, as prepare_turns did. */
  function prepareTurns() {
    lot.destruct();
    play.phases = [{ id: 'storm' }, { id: 'bidding' }];
    play.auction.count = 1;
    const turns = {
      draw: undefined as unknown as FakeObject,
      enter: (step: number) => {
        play.phaseStep = step;
        decks.phase(play);
        s.flush();
      },
      refill: () => {
        turns.draw = card(-19.03);
        turns.draw.setPosition([-19.03, 1, 3.34]);
      },
    };
    turns.refill();
    return turns;
  }

  /* A spice case for each seat and the bank, then a win at the default price. */
  function sale(winner = 'White', funds = 9) {
    spiceCases(funds);
    win(winner);
  }

  /** The spice in each case and the loose stacks still waiting, by name. */
  function balances() {
    const bags = ['dz:purse:1', 'dz:purse:2', 'dz:bank'].map((tag) => s.find(tag).getQuantity() as number);
    const stacks = s.objects().filter((o) => o.getGMNotes() === 'dz:spice');
    return {
      bags,
      pending: Object.fromEntries(stacks.map((o) => [o.getName(), Math.max(1, o.getQuantity())])),
      pendingCount: stacks.length,
      locked: stacks.some((o) => o.getLock()),
    };
  }

  /* `between` runs after the old callbacks are gone and before the new session starts. */
  function reload(between?: () => void) {
    saved = s.save();
    s.discardCallbacks();
    between?.();
    start();
  }

  const lot = card(-19.03);
  start();

  return {
    s,
    g,
    calls,
    hands,
    flags,
    script,
    lot,
    pile,
    get play() {
      return play;
    },
    get decks() {
      return decks;
    },
    get ring() {
      return ring;
    },
    receive,
    card,
    pair,
    bidButton,
    bidClick,
    clickOpener,
    payButton,
    payBid,
    setBid,
    finishBid,
    bidOption,
    dealLots,
    win,
    spiceCases,
    sale,
    balances,
    prepareTurns,
    enableClock,
    reload,
  };
}

/* Lua's JSON leaves an empty list as an empty table, so accept any empty value. */
export function isEmpty(value: unknown) {
  return value === undefined || value === null || (typeof value === 'object' && Object.keys(value).length === 0);
}

/** Checks the cases and loose spice as AuctionTable.balances did. */
export function expectBalances(
  table: AuctionTable,
  white = 9,
  red = 6,
  bank = 20,
  pending: Record<string, number> = {}
) {
  const { bags, pending: stacks, pendingCount, locked } = table.balances();
  if (bags.join() !== [white, red, bank].join()) {
    throw new Error(`Expected cases ${[white, red, bank].join(', ')}, found ${bags.join(', ')}`);
  }
  const sorted = (record: Record<string, number>) =>
    JSON.stringify(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
  if (sorted(stacks) !== sorted(pending) || pendingCount !== Object.keys(pending).length) {
    throw new Error(`Expected pending spice ${JSON.stringify(pending)}, found ${JSON.stringify(stacks)}`);
  }
  if (locked) {
    throw new Error('Pending spice is locked.');
  }
}
