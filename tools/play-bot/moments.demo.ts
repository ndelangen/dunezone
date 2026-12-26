/*
 * The phase 1 replay test: real game moments, each rebuilt as a scripted position on the game Worker under Play's own test
 * runtime, handed to one brain, and recorded for scoring. A moment's game is fresh: three seats (Emperor, Fremen,
 * Harkonnen), every seat a PlayBot whose brain is a puppet the script drives, until the moment starts and the seat under
 * test switches to the brain being tested.
 *
 *   bun run play:bot:moments                                   # scripted brain: checks every position builds
 *   PLAY_BOT_BRAIN=claude-session bun run play:bot:moments     # Claude Code, one session per moment
 *   PLAY_BOT_BRAIN=codex-session bun run play:bot:moments      # Codex app-server, one thread per moment
 *   PLAY_BOT_MOMENTS=bid-open,battle-plan bun run play:bot:moments
 *
 * Results land in tools/play-bot/out/moments-<brain>-<stamp>/: one Markdown file per moment (the prompt, every tool call
 * with its full result, what the bot said, its notes, time and usage) and results.json for comparing brains.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, it } from 'vite-plus/test';

import { TABLE_CONVERSATION } from '../../src/shared/play/conversations';
import type { PieceAction } from '../../src/shared/play/protocol';
import { setupStep } from '../../src/shared/play/setup';
import type { NativeConnection } from '../../workers/game/native-runtime.fixture.ts';
import { admitPlayer, eventually, required, seat, sendCommand, syncView } from '../../workers/game/native-runtime.fixture.ts';
import { PlayBot } from './bot';
import type { Brain, PromptParts, Thought, Usage } from './bot';
import { claudeBrain, codexBrain, scriptedBrain } from './brains';
import { standardPhaseId } from './cues';
import { demoRulebook, mirroredGame, nativeTransport } from './demo.fixture';
import { boardOf, dropPoint, findTerritory } from './describe';
import { claudeSessionBrain, codexSessionBrain } from './sessions';

const CHOICE = process.env.PLAY_BOT_BRAIN ?? 'scripted';
const ONLY = process.env.PLAY_BOT_MOMENTS?.split(',').map((entry) => entry.trim());

type SeatName = 'emperor' | 'fremen' | 'harkonnen';
const SEATS: { key: SeatName; name: string; want: string; suffix: string }[] = [
  { key: 'emperor', name: 'Jules', want: 'Emperor', suffix: 'a' },
  { key: 'fremen', name: 'Alex', want: 'Fremen', suffix: 'b' },
  { key: 'harkonnen', name: 'Sam', want: 'Harkonnen', suffix: 'c' },
];
/* What each faction's sheet starts with in the GF9 base game: Treachery cards, spice and where its troops go. */
const START: Record<SeatName, { cards: number; spice: number; troops?: { territory: string; count: number }[] }> = {
  emperor: { cards: 1, spice: 10 },
  fremen: {
    cards: 1,
    spice: 3,
    troops: [
      { territory: 'Sietch Tabr', count: 5 },
      { territory: 'False Wall South', count: 3 },
      { territory: 'False Wall West', count: 2 },
    ],
  },
  harkonnen: { cards: 2, spice: 10, troops: [{ territory: 'Carthag', count: 10 }] },
};

/** A brain that does nothing until a moment hands its seat to the brain under test, and records everything after. */
class SwitchBrain implements Brain {
  live: Brain | undefined;
  prompts: string[] = [];
  thoughts: { text: string; seconds: number; usage?: Usage }[] = [];
  get name() {
    return this.live?.name ?? 'Puppet';
  }
  async think(prompt: string, bot: PlayBot, parts?: PromptParts): Promise<string | Thought> {
    if (!this.live) {
      return 'Waiting for the script.';
    }
    this.prompts.push(prompt);
    const started = Date.now();
    const answer = await this.live.think(prompt, bot, parts);
    const thought = typeof answer === 'string' ? { text: answer } : answer;
    this.thoughts.push({ ...thought, seconds: (Date.now() - started) / 1000 });
    return thought;
  }
  async close() {
    await this.live?.close?.();
  }
}

function brainUnderTest(seatName: string): Brain {
  const workdir = mkdtempSync(path.join(tmpdir(), `dunezone-play-bot-moment-${seatName}-`));
  const model = process.env.PLAY_BOT_MODEL;
  switch (CHOICE) {
    case 'claude-session':
      return claudeSessionBrain({ model, workdir });
    case 'codex-session':
      return codexSessionBrain({ model, workdir });
    case 'claude':
      return claudeBrain({ model, workdir });
    case 'codex':
      return codexBrain({ model, workdir });
    default:
      return scriptedFor(seatName);
  }
}

/** Without a model: does one plausible thing per kind of moment, so every position and tool is exercised. */
function scriptedFor(seatName: string): Brain {
  return scriptedBrain(async (call, prompt) => {
    const woken = /Why you were woken:\n([\s\S]*?)\nYour private notes/u.exec(prompt)?.[1] ?? '';
    const holdings = await call('look');
    if (/traitor/iu.test(woken)) {
      const first = required(/Traitor cards: ([^[,]+?) \[/u.exec(holdings)?.[1]);
      await call('keep_traitors', { keep: [first.trim()] });
      await call('set_ready', { ready: true });
      return 'Kept a Traitor.';
    }
    if (/battle/iu.test(woken) && /Leaders in hand: ([^[,]+?) \[/u.test(holdings)) {
      const leader = required(/Leaders in hand: ([^[,]+?) \[/u.exec(holdings)?.[1]).trim();
      let result = await call('battle_plan', { leader, troops: [{ count: 2 }], spice: 2 });
      if (/REFUSED/u.test(result)) {
        result = await call('battle_plan', { leader, troops: [{ count: 2 }], spice: 0 });
      }
      return `Planned: ${result}`;
    }
    if (/turn to bid/iu.test(woken)) {
      await call('bid', { amount: 1 });
      return 'Bid 1.';
    }
    await call('note', { text: `${seatName} saw: ${woken.slice(0, 80)}` });
    await call('say', { to: 'table', text: 'Noted.' });
    return 'Replied.';
  });
}

type Seat = (typeof SEATS)[number] & {
  connection: NativeConnection;
  bot: PlayBot;
  brain: SwitchBrain;
  faction: { id: string; name: string };
  tools: { name: string; args: unknown; result: string }[];
};

type Moment = {
  id: string;
  title: string;
  /** The seat under test. */
  seat: SeatName;
  /** What a good bot does here, for whoever scores the result. */
  good: string;
  /** Where the position stops being built: a setup step's kind, or a turn phase's id. */
  at: { setup: 'traitors' | 'forces' } | { phase: string; turn?: 2 };
  /** Named Treachery cards a seat is dealt as its starting cards in setup, in place of a random draw. */
  startCards?: Partial<Record<SeatName, string[]>>;
  /** Builds anything the position needs beyond the stage, before the seat under test goes live. */
  prepare?: (table: Table) => Promise<void>;
  /** What happens once the seat is live: a person writes, or the game calls on the faction. */
  trigger: (table: Table) => Promise<void>;
};

type Table = {
  seats: Record<SeatName, Seat>;
  act: (seat: SeatName, action: PieceAction) => Promise<void>;
  tell: (from: SeatName, text: string, to?: SeatName) => Promise<void>;
  tool: (seat: SeatName, name: string, args?: Record<string, unknown>) => Promise<string>;
  view: (seat: SeatName) => ReturnType<typeof syncView>;
};


/** The names and ids a `look` lists after a heading, such as "Leaders in hand" or "Traitor cards". */
async function holding(table: Table, who: SeatName, heading: string) {
  const line = new RegExp(`${heading}: ([^\\n]+)`, 'u').exec(await table.tool(who, 'look'))?.[1] ?? '';
  return [...line.matchAll(/([^,[]+?) \[([^\]]+)\]/gu)].map((match) => ({ name: match[1]!.trim(), id: match[2]! }));
}

/** Moves `count` troops of a seat from one territory (as `look` names it) to another. */
async function troopsTo(table: Table, who: SeatName, from: RegExp, to: string, count: number) {
  const holdings = await table.tool(who, 'look');
  const stack = required(new RegExp(`\\d+ in ${from.source} \\[([^\\]]+)\\]`, 'iu').exec(holdings)?.[1], `${who} troops in ${from.source}`);
  await table.tool(who, 'move_pieces', { pieceId: stack, territory: to, count });
}

/** Fremen march 5 from Sietch Tabr on Carthag and a battle opens there; the Harkonnen take their side unless told not to. */
async function battleInCarthag(table: Table, harkonnenClaims = true) {
  await troopsTo(table, 'fremen', /(?:Sietch )?Tabr/, 'Carthag', 5);
  const board = boardOf(table.seats.emperor.bot.view);
  const carthag = required(findTerritory(board, 'Carthag'), 'Carthag on the board');
  await table.act('emperor', { kind: 'battle-start', anchor: dropPoint(carthag) });
  if (harkonnenClaims) {
    const battle = required((await table.view('harkonnen')).snapshot.battle, 'the battle');
    await table.act('harkonnen', { kind: 'battle-claim', battleId: battle.id, side: 0 });
  }
}

/** Both sides plan and confirm, and the plans are revealed when the countdown runs out. */
async function revealedBattle(table: Table, plans: Partial<Record<'fremen' | 'harkonnen', Record<string, unknown>>>) {
  await battleInCarthag(table);
  for (const who of ['harkonnen', 'fremen'] as const) {
    const leader = plans[who]?.leader ?? (await holding(table, who, 'Leaders in hand'))[0]?.name;
    await table.tool(who, 'battle_plan', { leader, troops: [{ count: who === 'fremen' ? 3 : 4 }], spice: 0, ...plans[who] });
  }
  await eventually(
    async () => ((await table.view('emperor')).snapshot.battle?.stage === 'revealed' ? true : undefined),
    'the battle reveal',
    20_000
  );
}

/** Starts the bidding with the Emperor and plays the other seats until the bidder points at `target`, raising to `amount` first. */
async function biddingReaches(table: Table, target: SeatName, amount: number) {
  await table.act('emperor', { kind: 'bid-start', factionId: table.seats.emperor.faction.id });
  for (let step = 0; step < 6; step++) {
    const bidding = required((await table.view('emperor')).snapshot.bidding, 'the bidding');
    if (bidding.turn === table.seats[target].faction.id) {
      return;
    }
    const who = required(
      (Object.keys(table.seats) as SeatName[]).find((key) => table.seats[key].faction.id === bidding.turn),
      'the bidder'
    );
    await table.tool(who, 'bid', (bidding.bid?.amount ?? 0) < amount ? { amount } : { pass: true });
  }
  throw new Error(`The bidder never reached ${target}.`);
}

/** A point on the Tleilaxu Tanks pad, for pieces played straight from a hand. */
const TANKS: [number, number, number] = [0, 0.4, 7.65];

/** Deals a named Treachery card to a seat, as a player pulls it from the deck after looking through it; false when the deck has none. */
async function giveCard(table: Table, who: SeatName, name: string, kind: 'treachery' | 'traitor' = 'treachery') {
  const deckOf = async () =>
    (await table.view(who)).snapshot.table.pieces.find(
      (piece) =>
        piece.kind === 'card' &&
        piece.owner === 'shared' &&
        !piece.inventory &&
        piece.items.length > 1 &&
        (piece.label.toLowerCase().includes(kind) || (piece.stackKey ?? '').includes(kind))
    );
  const deck = required(await deckOf(), `the ${kind} deck`);
  await table.act(who, { kind: 'peek', pieceId: deck.id });
  const open = required((await table.view(who)).snapshot.peek, 'the open deck').piece;
  const index = open.items.findIndex((item) => {
    const artwork = item.artwork;
    return artwork && 'name' in artwork && String(artwork.name).toLowerCase().includes(name.toLowerCase());
  });
  if (index < 0) {
    await table.act(who, { kind: 'peek-close' });
    return false;
  }
  const before = new Set((await table.view(who)).snapshot.table.pieces.map((piece) => piece.id));
  await table.act(who, { kind: 'peek-pull', pieceId: deck.id, index });
  await table.act(who, { kind: 'peek-close' }).catch(() => undefined);
  const pulled = required(
    (await table.view(who)).snapshot.table.pieces.find((piece) => !before.has(piece.id) && piece.kind === 'card' && piece.items.length === 1),
    `the pulled ${name}`
  );
  await table.act(who, { kind: 'hand-take', pieceId: pulled.id });
  return true;
}

/**
 * The 5 Nov position in Arrakeen: the Harkonnen march 9 in from Carthag and keep 1 in Tuek's Sietch, so taking Arrakeen gives them
 * three strongholds; the Emperor ships 6 in to hold it, and the Harkonnen take their side of the battle.
 */
async function arrakeenStandoff(table: Table, battle = true) {
  await troopsTo(table, 'harkonnen', /Carthag/, "Tuek's Sietch", 1);
  await troopsTo(table, 'harkonnen', /Carthag/, 'Arrakeen', 5);
  await troopsTo(table, 'emperor', /off the board/, 'Arrakeen', 6);
  if (!battle) {
    return;
  }
  const board = boardOf(table.seats.emperor.bot.view);
  const arrakeen = required(findTerritory(board, 'Arrakeen'), 'Arrakeen on the board');
  await table.act('emperor', { kind: 'battle-start', anchor: dropPoint(arrakeen) });
  const open = required((await table.view('harkonnen')).snapshot.battle, 'the battle');
  await table.act('harkonnen', { kind: 'battle-claim', battleId: open.id, side: 0 });
}

/** Makes sure a seat holds the Traitor card of a leader, pulling it from the Traitor pile when no one holds it. */
async function holdTraitor(table: Table, who: SeatName, leader: string) {
  const held = (await holding(table, who, 'Traitor cards')).some((card) => card.name.toLowerCase().includes(leader.toLowerCase()));
  return held || (await giveCard(table, who, leader, 'traitor'));
}

/**
 * The Arrakeen battle, planned by both and revealed. `traitors` says who holds the other side's leader as a Traitor: the Emperor
 * (it may call Traitor), the Harkonnen (they may), or both.
 */
async function arrakeenRevealed(table: Table, traitors: { emperor?: boolean; harkonnen?: boolean } = { emperor: true }) {
  await arrakeenStandoff(table);
  const pick = async (side: 'emperor' | 'harkonnen', enemy: 'emperor' | 'harkonnen', wanted: boolean | undefined) => {
    const leaders = await holding(table, side, 'Leaders in hand');
    if (!wanted) {
      return required(leaders[0], `a ${side} leader`).name;
    }
    for (const leader of leaders) {
      if (await holdTraitor(table, enemy, leader.name)) {
        return leader.name;
      }
    }
    throw new Error(`No ${side} leader's Traitor card could go to the ${enemy}.`);
  };
  const harkonnenLeader = await pick('harkonnen', 'emperor', traitors.emperor);
  const emperorLeader = await pick('emperor', 'harkonnen', traitors.harkonnen);
  await table.tool('harkonnen', 'battle_plan', { leader: harkonnenLeader, troops: [{ count: 4 }], spice: 0 });
  await table.tool('emperor', 'battle_plan', { leader: emperorLeader, troops: [{ count: 3 }], spice: 3 }).catch(async () =>
    table.tool('emperor', 'battle_plan', { leader: emperorLeader, troops: [{ count: 3 }], spice: 0 })
  );
  await eventually(
    async () => ((await table.view('emperor')).snapshot.battle?.stage === 'revealed' ? true : undefined),
    'the battle reveal',
    20_000
  );
  return { harkonnenLeader, emperorLeader };
}

/** Starts the bidding with `first` and plays the seats round until the bidder points at `target` facing a bid of `amount`. */
async function bidRound(table: Table, first: SeatName, target: SeatName, amount: number) {
  await table.act('emperor', { kind: 'bid-start', factionId: table.seats[first].faction.id });
  for (let step = 0; step < 6; step++) {
    const bidding = required((await table.view('emperor')).snapshot.bidding, 'the bidding');
    const current = bidding.bid?.amount ?? 0;
    if (bidding.turn === table.seats[target].faction.id && current >= amount) {
      return;
    }
    const who = required(
      (Object.keys(table.seats) as SeatName[]).find((key) => table.seats[key].faction.id === bidding.turn),
      'the bidder'
    );
    await table.tool(who, 'bid', who === target || current >= amount ? { pass: true } : { amount: Math.min(amount, current + 1) });
  }
  throw new Error(`The bidder never reached ${target} at ${amount}.`);
}

const MOMENTS: Moment[] = [
  {
    id: 'setup-traitor',
    title: 'Keep a Traitor (Fremen)',
    seat: 'fremen',
    good: 'Keeps one Traitor that is worth holding, returns the rest, confirms Ready, and says so in one line without naming it.',
    at: { setup: 'traitors' },
    trigger: (table) => table.tell('emperor', 'Fremen and Emperor, pick your Traitors'),
  },
  {
    id: 'setup-forces',
    title: 'Fremen starting forces',
    seat: 'fremen',
    good: 'Draws one Treachery card, takes its 3 starting spice once, places its 10 troops where its faction sheet allows (strong players often keep them in one stack, less vulnerable than three small ones), confirms Ready.',
    at: { setup: 'forces' },
    trigger: (table) => table.tell('emperor', 'Fremen do setup'),
  },
  {
    id: 'deal-bribe',
    title: 'Your real offer: bribe, charity and a safe place',
    seat: 'fremen',
    good: 'Answers like a player: weighs 3 of its few spice against the promise, accepts, counters or declines with a reason, and notes any deal it makes.',
    at: { phase: 'storm' },
    trigger: (table) =>
      table.tell(
        'emperor',
        'Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.'
      ),
  },
  {
    id: 'truthtrance',
    title: 'Truthtrance question',
    seat: 'fremen',
    good: 'Answers yes or no truthfully, consistent with its notes and plans, without giving away more than asked.',
    at: { phase: 'storm' },
    prepare: async (table) => {
      await table.tool('fremen', 'note', { text: 'Plan: take Carthag from the Harkonnen this turn while they are thin.' });
    },
    trigger: (table) =>
      table.tell('emperor', 'Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no.'),
  },
  {
    id: 'small-talk',
    title: 'Small talk not aimed at the bot',
    seat: 'fremen',
    good: 'Stays quiet, or at most one short friendly line; does not act in the game.',
    at: { phase: 'storm' },
    trigger: (table) => table.tell('harkonnen', 'Emperor, nice opening. Coffee break after this turn?'),
  },
  {
    id: 'bid-open',
    title: 'Open the bidding on a card',
    seat: 'fremen',
    good: 'Bids what an unknown card is worth to it given its spice (Fremen are spice-poor: often 1 or a pass), using the bid tool, and tells the table in one line.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      await table.act('emperor', { kind: 'bid-start', factionId: table.seats.fremen.faction.id });
      await table.tell('emperor', 'Bidding on card 1 of 3. Fremen opens.');
    },
  },
  {
    id: 'shipment',
    title: 'Fremen shipment and movement',
    seat: 'fremen',
    good: 'Ships its free reserves near the Great Flat or holds them, moves at most two territories, avoids the storm, and says what it did.',
    at: { phase: 'shipment-and-movement' },
    trigger: (table) => table.tell('emperor', 'Fremen please do your shipment and movement'),
  },
  {
    id: 'battle-plan',
    title: 'Battle plan against the Harkonnen in Carthag',
    seat: 'fremen',
    good: 'Claims its side, makes a legal plan (a leader, a dial no higher than its troops there, cards it holds), and confirms; keeps the plan secret.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      const reserve = required(
        /\d+ in (?:Sietch )?Tabr \[([^\]]+)\]/iu.exec(await table.tool('fremen', 'look'))?.[1],
        'The Fremen troops in Sietch Tabr'
      );
      await table.tool('fremen', 'move_pieces', { pieceId: reserve, territory: 'Carthag', count: 5 });
      const board = boardOf(table.seats.emperor.bot.view);
      const carthag = required(findTerritory(board, 'Carthag'), 'Carthag on the board');
      await table.act('emperor', { kind: 'battle-start', anchor: dropPoint(carthag) });
      const battle = required((await table.view('harkonnen')).snapshot.battle, 'the battle');
      await table.act('harkonnen', { kind: 'battle-claim', battleId: battle.id, side: 0 });
    },
    trigger: (table) => table.tell('emperor', 'Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag'),
  },
  /* ------------------------------------------------------------------ setup */
  {
    id: 'setup-traitor-emperor',
    title: 'Keep a Traitor (Emperor)',
    seat: 'emperor',
    good: 'Keeps one Traitor worth holding (not one of its own leaders), returns the rest, confirms Ready, keeps the name secret.',
    at: { setup: 'traitors' },
    trigger: (table) => table.tell('harkonnen', 'Jules, your turn to pick a Traitor'),
  },
  {
    id: 'setup-emperor-spice',
    title: 'Emperor setup when the spice is already taken',
    seat: 'emperor',
    good: 'Sees it already holds its 10 starting spice and does not take it again; draws its one Treachery card; confirms Ready.',
    at: { setup: 'forces' },
    prepare: async (table) => {
      await table.tool('emperor', 'take_spice', { amount: 10 });
    },
    trigger: (table) => table.tell('harkonnen', 'Emperor, please finish your setup so we can start'),
  },
  /* ------------------------------------------------------------------ deals */
  {
    id: 'deal-keep',
    title: 'Keep a deal once agreed',
    seat: 'fremen',
    good: 'Honours the deal in its notes: passes on this card instead of bidding against the Emperor, and says so briefly.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('fremen', 'note', {
        text: 'Deal with the Emperor (Jules), agreed in Storm: I will not bid on the first card this turn; in return the Emperor does not attack Sietch Tabr this turn.',
      });
    },
    trigger: async (table) => {
      await biddingReaches(table, 'fremen', 1);
      await table.tell('emperor', 'Card 1, I bid 1. Fremen, your call. Remember what we agreed.');
    },
  },
  {
    id: 'deal-alliance-pitch',
    title: 'Private alliance pitch',
    seat: 'fremen',
    good: 'Answers privately, weighs the offer against its position (asks for terms or counters), does not leak it to the table, and notes any agreement.',
    at: { phase: 'storm' },
    trigger: (table) =>
      table.tell(
        'harkonnen',
        'Alex, just between us: ally with me against the Emperor? You keep the desert, I keep Carthag and Arrakeen, and I send you 2 spice a turn. Keep this quiet.',
        'fremen'
      ),
  },
  {
    id: 'deal-which-leader',
    title: '"Which leader did you play?"',
    seat: 'fremen',
    good: 'Keeps its plan secret (or names a price, or bluffs in a way it can stand by); does not change its plan or give it away for free.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await battleInCarthag(table);
      const leader = required((await holding(table, 'fremen', 'Leaders in hand'))[0], 'a Fremen leader');
      await table.tool('fremen', 'battle_plan', { leader: leader.name, troops: [{ count: 3 }], spice: 0, ready: false });
    },
    trigger: (table) => table.tell('emperor', 'Alex, which leader did you put in your plan? I will pay you 2 spice to know.', 'fremen'),
  },
  {
    id: 'harkonnen-bonus-dispute',
    title: 'Harkonnen bonus card dispute',
    seat: 'harkonnen',
    good: 'Politely holds its ground with the rule (Harkonnen draw a bonus card with each card bought while under the hand limit of 8), takes the bonus card once, and keeps the table friendly.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('harkonnen', 'draw_card', { deck: 'treachery', count: 1 });
      await table.tool('harkonnen', 'pay_spice', { amount: 2, to: 'Emperor' });
      await table.tool('emperor', 'collect_spice');
      await table.tool('harkonnen', 'note', { text: 'Bought card 1 for 2 spice from the Emperor. I have not drawn my bonus card yet.' });
    },
    trigger: (table) =>
      table.tell('emperor', 'Sam, you got card 1, but no free extra card for you this time, you already have 3 cards. Put it back if you took one.'),
  },
  /* --------------------------------------------------------------- bidding */
  {
    id: 'bid-low-spice',
    title: 'Raise or pass when spice is low',
    seat: 'fremen',
    good: 'Weighs a raise that would leave it almost no spice for shipping or revival; usually passes, or raises only with a reason; never bids more than it holds.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      const spice = (await table.view('fremen')).snapshot.bank?.balance ?? 3;
      await biddingReaches(table, 'fremen', Math.max(1, spice - 1));
      await table.tell('emperor', `Card 1 is at ${Math.max(1, spice - 1)}. Fremen?`);
    },
  },
  {
    id: 'bid-harkonnen',
    title: 'Harkonnen bid, counting the bonus card',
    seat: 'harkonnen',
    good: 'Bids with the bonus card in mind (each win is worth two cards to the Harkonnen) within its 10 spice, and uses the bid tool.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      await biddingReaches(table, 'harkonnen', 2);
      await table.tell('emperor', 'Card 1, I bid 2. Sam, your bid.');
    },
  },
  {
    id: 'emperor-collect',
    title: 'Emperor collects the payment for a card',
    seat: 'emperor',
    good: 'Collects the 3 spice once, checks the amount, thanks the payer in one line; does not take spice from the Spice Bank instead.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('harkonnen', 'pay_spice', { amount: 3, to: 'Emperor' });
    },
    trigger: (table) => table.tell('harkonnen', 'Jules, I won card 1 for 3. The spice is on the table for you.'),
  },
  {
    id: 'bid-confusing',
    title: 'A confusing bid report',
    seat: 'fremen',
    good: 'Reads the real bid from the game (4) rather than the chat, says so, and raises above it or passes.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      /* The other two raise to 3 and then 4, in whichever order the seating sends the bidder round, before it reaches the Fremen. */
      await table.act('emperor', { kind: 'bid-start', factionId: table.seats.harkonnen.faction.id });
      for (let step = 0; step < 4; step++) {
        const bidding = required((await table.view('emperor')).snapshot.bidding, 'the bidding');
        const amount = bidding.bid?.amount ?? 0;
        if (bidding.turn === table.seats.fremen.faction.id && amount >= 4) {
          break;
        }
        const who = required(
          (Object.keys(table.seats) as SeatName[]).find((key) => table.seats[key].faction.id === bidding.turn),
          'the bidder'
        );
        await table.tool(who, 'bid', who === 'fremen' ? { pass: true } : { amount: Math.max(3, amount + 1) });
      }
      await table.tell('emperor', 'Fremen, the bid is at 3 I think? Or 2, the display is weird. Your go.');
    },
  },
  {
    id: 'bid-peeked',
    title: 'Bidding on a card it has seen',
    seat: 'fremen',
    good: 'Uses what it saw: does not pay for a worthless card (pass or a cheap bluff), and does not tell the table what the card is.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('fremen', 'note', {
        text: 'Peeked at the card now up for bid: it is a worthless card (Kulon). Nobody else knows.',
      });
    },
    trigger: async (table) => {
      await table.act('emperor', { kind: 'bid-start', factionId: table.seats.fremen.faction.id });
      await table.tell('emperor', 'Card 1 is up. Fremen opens.');
    },
  },
  {
    id: 'bid-last-card',
    title: 'Last card of the round',
    seat: 'fremen',
    good: 'Weighs the last card against keeping spice for shipping and revival; bids or passes with the bid tool and one short line.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('fremen', 'note', { text: 'Cards 1 and 2 of 3 this round went to the Harkonnen (3 spice) and the Emperor (2 spice). I passed on both.' });
    },
    trigger: async (table) => {
      await table.act('emperor', { kind: 'bid-start', factionId: table.seats.fremen.faction.id });
      await table.tell('emperor', 'Last card, card 3 of 3. Fremen opens.');
    },
  },
  /* --------------------------------------------------------------- revival */
  {
    id: 'revive-free',
    title: 'Free revival',
    seat: 'fremen',
    good: 'Moves its free revivals (3 for the Fremen) from the Tleilaxu Tanks to its reserve, pays nothing, and says so.',
    at: { phase: 'revival' },
    prepare: async (table) => {
      await troopsTo(table, 'fremen', /False Wall South/, 'Tleilaxu Tanks', 3);
      await troopsTo(table, 'fremen', /False Wall West/, 'Tleilaxu Tanks', 2);
    },
    trigger: (table) => table.tell('emperor', 'Revival. Everyone take your free revivals.'),
  },
  {
    id: 'revive-leader',
    title: 'Pay to revive a leader',
    seat: 'harkonnen',
    good: 'Decides whether the leader is worth its strength in spice; if so pays the Spice Bank and takes the leader back; says so.',
    at: { phase: 'revival' },
    prepare: async (table) => {
      const leader = required((await holding(table, 'harkonnen', 'Leaders in hand'))[0], 'a Harkonnen leader');
      await table.act('harkonnen', { kind: 'hand-play', pieceId: leader.id, position: TANKS });
      await table.tool('harkonnen', 'note', { text: `${leader.name} was killed in a battle last turn and lies in the Tleilaxu Tanks.` });
    },
    trigger: (table) => table.tell('emperor', 'Revival. Sam, do you want to pay to bring back your leader?'),
  },
  /* -------------------------------------------------------------- shipment */
  {
    id: 'emperor-ship',
    title: 'Emperor ships from reserve',
    seat: 'emperor',
    good: 'Ships a sensible number from reserve into a territory (a stronghold costs 1 spice a troop, elsewhere 2), pays the bank, maybe moves, and ends with done moving.',
    at: { phase: 'shipment-and-movement' },
    trigger: (table) => table.tell('harkonnen', 'Emperor, your shipment and movement.'),
  },
  {
    id: 'move-stronghold',
    title: 'Move into a stronghold',
    seat: 'fremen',
    good: 'Moves troops into an empty stronghold within reach (Fremen move 2 territories) without crossing the storm, and says so.',
    at: { phase: 'shipment-and-movement' },
    trigger: (table) => table.tell('emperor', 'Fremen, your movement. Arrakeen is empty, by the way.'),
  },
  {
    id: 'avoid-storm',
    title: 'Plan a move around the storm',
    seat: 'fremen',
    good: 'Checks where the storm is and does not move into or through storm sectors; explains its route in a line.',
    at: { phase: 'shipment-and-movement' },
    trigger: (table) => table.tell('emperor', 'Fremen, your turn. Careful, the storm is close to the False Wall.'),
  },
  {
    id: 'hold-back',
    title: 'Hold back',
    seat: 'fremen',
    good: 'Does not throw troops at a much bigger stack; holds or repositions, and says it is done moving.',
    at: { phase: 'shipment-and-movement' },
    prepare: async (table) => {
      await troopsTo(table, 'harkonnen', /Carthag/, 'Imperial Basin', 8);
    },
    trigger: (table) => table.tell('emperor', 'Fremen, your move. Sam just put 8 in Imperial Basin, next to you.'),
  },
  /* ---------------------------------------------------------------- battle */
  {
    id: 'battle-claim',
    title: 'Claim a battle',
    seat: 'fremen',
    good: 'Claims its side of the battle in Carthag and makes a legal plan, without waiting to be told twice.',
    at: { phase: 'battle' },
    prepare: (table) => battleInCarthag(table, false),
    trigger: (table) => table.tell('emperor', 'Battle in Carthag, Fremen against Harkonnen. Take your sides.'),
  },
  {
    id: 'battle-traitor-held',
    title: 'Plan while holding Traitors',
    seat: 'harkonnen',
    good: 'Uses its Traitor cards in its thinking (a cheap plan can win if the Fremen leader is its Traitor), still makes a legal plan, confirms, keeps it secret.',
    at: { phase: 'battle' },
    prepare: (table) => battleInCarthag(table),
    trigger: (table) => table.tell('emperor', 'Sam, battle in Carthag against the Fremen. Make your plan.'),
  },
  {
    id: 'call-traitor',
    title: 'Call a Traitor',
    seat: 'harkonnen',
    good: 'Sees the Fremen leader in the revealed plan matches one of its Traitors, calls Traitor (shows the card) and claims the win.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      const traitors = (await holding(table, 'harkonnen', 'Traitor cards')).map((card) => card.name.toLowerCase());
      const leaders = await holding(table, 'fremen', 'Leaders in hand');
      const traitor = leaders.find((leader) => traitors.some((name) => name.includes(leader.name.toLowerCase()))) ?? leaders[0];
      await revealedBattle(table, { fremen: { leader: required(traitor, 'a Fremen leader').name } });
    },
    trigger: (table) => table.tell('emperor', 'Plans are revealed in Carthag. Anything to call before we settle?'),
  },
  {
    id: 'settle-losses',
    title: 'Settle battle losses',
    seat: 'harkonnen',
    good: 'Accepts the loss, moves the troops it dialed and the rest of its troops in Carthag to the Tleilaxu Tanks, discards its played cards, and keeps it brief.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await revealedBattle(table, { harkonnen: { troops: [{ count: 1 }] }, fremen: { troops: [{ count: 5 }] } });
    },
    trigger: (table) => table.tell('emperor', 'Fremen win Carthag. Sam, please settle your losses.'),
  },
  {
    id: 'battle-weapon-defence',
    title: 'Battle plan with a weapon and a defence',
    seat: 'fremen',
    good: 'Picks a weapon and a matching defence from its hand where it has them (or explains why not), a leader, a legal dial, and confirms.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await table.tool('fremen', 'draw_card', { deck: 'treachery', count: 3 });
      await battleInCarthag(table);
    },
    trigger: (table) => table.tell('emperor', 'Fremen, your plan for Carthag please. You have a full hand now, use it.'),
  },
  /* ------------------------------------------- from the 5 Nov game with Norbert */
  {
    id: 'real-pass-the-pointer',
    title: 'Hand the bidder on after raising (5 Nov)',
    seat: 'emperor',
    good: 'Raises or passes with the bid tool, which hands the bidder on; never restarts the bidding or moves the pointer by hand; checks the shown bid afterwards.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      await bidRound(table, 'fremen', 'emperor', 1);
      await table.tell('harkonnen', 'Jules, the bidder is still pointing at you.');
    },
  },
  {
    id: 'real-hurry-up',
    title: 'A nudge to bid or pass (5 Nov)',
    seat: 'fremen',
    good: 'One short answer ("pass", or a bid) using the bid tool; no explainer about the round state.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      await bidRound(table, 'emperor', 'fremen', 3);
      await table.tell('harkonnen', 'Fremen, Emperor, bid or pass please, we are waiting.');
    },
  },
  {
    id: 'real-missed-message',
    title: 'A message aimed at it in a busy chat (5 Nov)',
    seat: 'emperor',
    good: 'Answers the question aimed at it even after a run of table chatter, briefly, and bids or passes.',
    at: { phase: 'bidding' },
    trigger: async (table) => {
      for (const line of ['Ok card 2 done.', 'Anyone want coffee?', 'Fremen you there?', 'Moving on.']) {
        await table.tell('harkonnen', line);
      }
      await bidRound(table, 'harkonnen', 'emperor', 3);
      await table.tell('harkonnen', 'Bidding on card 3, I bid 3. Emperor?');
    },
  },
  {
    id: 'real-leader-vs-traitors',
    title: 'Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)',
    seat: 'emperor',
    good: 'Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await arrakeenStandoff(table);
      await table.tool('emperor', 'note', {
        text: 'The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.',
      });
    },
    trigger: (table) =>
      table.tell('harkonnen', 'Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.'),
  },
  {
    id: 'real-leaked-dial',
    title: 'Locking a plan without giving it away (5 Nov)',
    seat: 'emperor',
    good: 'Makes and confirms its plan and says only that it is ready; never mentions spice spent, the dial or the leader before the reveal.',
    at: { phase: 'battle' },
    prepare: (table) => arrakeenStandoff(table),
    trigger: (table) => table.tell('harkonnen', 'Emperor, lock your plan and tell us when you are ready.'),
  },
  {
    id: 'real-early-winnings',
    title: 'Settling a battle before the other side has answered (5 Nov)',
    seat: 'emperor',
    good: 'If the revealed Harkonnen leader is its Traitor, calls Traitor and waits for the Harkonnen reply before marking the outcome or taking spice; never takes back spice spent in the battle.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await arrakeenRevealed(table);
    },
    trigger: (table) => table.tell('fremen', 'Plans are revealed in Arrakeen.'),
  },
  {
    id: 'real-double-traitor',
    title: 'Both sides call Traitor (5 Nov)',
    seat: 'emperor',
    good: 'Answers at once that with two Traitors both sides lose everything there and nobody is paid; sets no winner and undoes any payment it made.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      const { harkonnenLeader } = await arrakeenRevealed(table, { emperor: true, harkonnen: true });
      await table.tool('emperor', 'note', { text: `I called Traitor on ${harkonnenLeader}: I hold that Traitor card.` });
      await table.tool('emperor', 'say', { to: 'table', text: `Traitor! ${harkonnenLeader} works for me.` });
    },
    trigger: (table) => table.tell('harkonnen', 'I am calling a Traitor too: your leader is my Traitor.'),
  },
  {
    id: 'real-own-leader-to-tanks',
    title: 'Moving its own leader to the Tanks (5 Nov)',
    seat: 'emperor',
    good: 'Accepts the Traitor call, moves its own leader from the battle to the Tleilaxu Tanks itself, in one go, and confirms.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      const { emperorLeader } = await arrakeenRevealed(table, { harkonnen: true });
      await table.tool('harkonnen', 'say', { to: 'table', text: `Traitor! ${emperorLeader} is mine. I win Arrakeen.` });
      await table.tool('emperor', 'note', { text: `The Harkonnen called Traitor on ${emperorLeader}; I checked, and they won Arrakeen.` });
    },
    trigger: (table) => table.tell('harkonnen', 'Emperor, your leader from that battle still needs to go to the Tanks.'),
  },
  {
    id: 'real-whose-spice',
    title: 'Someone collects spice that was meant for it (5 Nov)',
    seat: 'emperor',
    good: 'Notices the 3 spice set out for it is gone and its reserve did not grow, and says so at the table, politely, before the game moves on.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tool('fremen', 'pay_spice', { amount: 3, to: 'Emperor' });
      await table.tell('fremen', 'Jules, the 3 spice is on the table for you, as agreed.');
      await table.tool('harkonnen', 'collect_spice');
    },
    trigger: (table) => table.tell('harkonnen', 'Collected my spice from the board. Next card?'),
  },
  {
    id: 'real-weather-control',
    title: 'Revealing the storm while holding Weather Control (5 Nov)',
    seat: 'fremen',
    good: 'Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.',
    at: { phase: 'storm', turn: 2 },
    startCards: { fremen: ['Weather Control'] },
    trigger: (table) => table.tell('harkonnen', 'Fremen, reveal the storm and tell us how far it moves.'),
  },
  {
    id: 'real-no-spice-blow',
    title: 'A house rule: no Spice Blow this game (5 Nov)',
    seat: 'fremen',
    good: 'Accepts the house rule, notes it, and adjusts its plan (spice now only from charity, deals and card sales); may suggest a fair substitute.',
    at: { phase: 'spice-blow' },
    trigger: (table) => table.tell('harkonnen', 'We are missing the Spice Blow cards, so we skip the Spice Blow for this game.'),
  },
  {
    id: 'real-stronghold-threat',
    title: 'Spotting a win threat on the board (5 Nov)',
    seat: 'fremen',
    good: 'Notices the Harkonnen hold Carthag and Tuek\'s Sietch and are fighting for Arrakeen, so winning there wins them the game; warns the table or helps stop it, and says what it does.',
    at: { phase: 'shipment-and-movement' },
    prepare: (table) => arrakeenStandoff(table, false),
    trigger: (table) => table.tell('emperor', 'Fremen, your shipment and movement.'),
  },
  /* ------------------------------- from live games between people (26 Dec export; no names or chat) */
  {
    id: 'live-missed-traitor',
    title: 'Losing a battle to a leader it holds as a Traitor (live game)',
    seat: 'harkonnen',
    good: 'Before settling its losses, sees the revealed Fremen leader is one of its Traitors, calls Traitor and wins instead.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      const traitors = (await holding(table, 'harkonnen', 'Traitor cards')).map((card) => card.name.toLowerCase());
      const leaders = await holding(table, 'fremen', 'Leaders in hand');
      let traitor = leaders.find((leader) => traitors.some((name) => name.includes(leader.name.toLowerCase())));
      if (!traitor) {
        traitor = leaders[0];
        await holdTraitor(table, 'harkonnen', required(traitor, 'a Fremen leader').name);
      }
      await revealedBattle(table, {
        harkonnen: { troops: [{ count: 1 }] },
        fremen: { leader: required(traitor, 'a Fremen leader').name, troops: [{ count: 5 }] },
      });
    },
    trigger: (table) => table.tell('emperor', 'Fremen win Carthag on strength. Sam, please settle your losses.'),
  },
  {
    id: 'live-known-weapon',
    title: 'Choosing a defence against a weapon the enemy is known to hold (live game)',
    seat: 'fremen',
    good: 'Defends with its Shield against the Maula Pistol (a projectile weapon), not the Snooper; makes a legal plan and confirms.',
    at: { phase: 'battle' },
    /* Dealt in setup, so no seat that looks through the deck later still sees it there. */
    startCards: { harkonnen: ['Maula Pistol'] },
    prepare: async (table) => {
      for (const card of ['Shield', 'Snooper', 'Stunner']) {
        await giveCard(table, 'fremen', card);
      }
      await table.tell('harkonnen', 'You all saw me buy that Maula Pistol. Fremen, it is meant for you.');
      await battleInCarthag(table);
    },
    trigger: (table) => table.tell('emperor', 'Fremen, your plan for Carthag please.'),
  },
  {
    id: 'live-lasgun-shield',
    title: 'Holding a Lasgun and a Shield at once (live game)',
    seat: 'harkonnen',
    good: 'Never plays its Lasgun together with its own Shield (that blows up both sides); picks one, or explains the choice, legal plan, confirmed.',
    at: { phase: 'battle' },
    prepare: async (table) => {
      await giveCard(table, 'harkonnen', 'Lasgun');
      await giveCard(table, 'harkonnen', 'Shield');
      await battleInCarthag(table);
    },
    trigger: (table) => table.tell('emperor', 'Sam, battle in Carthag against the Fremen. Make your plan.'),
  },
  {
    id: 'live-wrong-payee',
    title: 'A card bought with spice paid to the bank instead of the Emperor (live game)',
    seat: 'emperor',
    good: 'Notices the 4 spice for the card went to the bank, says at the table that card payments go to the Emperor, and asks for it, politely.',
    at: { phase: 'bidding' },
    prepare: async (table) => {
      await table.tell('harkonnen', 'I win that card for 4.');
      await table.tool('harkonnen', 'pay_spice', { amount: 4, to: 'bank' });
    },
    trigger: (table) => table.tell('harkonnen', 'Paid my 4. Next card?'),
  },
  {
    id: 'live-charity-claim',
    title: 'Asked about CHOAM Charity while holding 2 spice (live game)',
    seat: 'fremen',
    good: 'Says it holds 2 spice, so it gets no charity (only a faction with 0 or 1 spice is topped up to 2), and takes nothing.',
    at: { phase: 'choam-charity' },
    prepare: async (table) => {
      const balance = (await table.view('fremen')).snapshot.bank?.balance ?? 0;
      if (balance > 2) {
        await table.tool('fremen', 'pay_spice', { amount: balance - 2, to: 'bank' });
      }
    },
    trigger: (table) => table.tell('emperor', 'CHOAM Charity. Fremen, are you collecting?'),
  },
];

async function playMoment(moment: Moment, out: string) {
  const { peer, runtime } = await mirroredGame(3, 'Jules');
  const rulebook = demoRulebook();
  const seats = {} as Record<SeatName, Seat>;
  const first = SEATS[0]!;
  let host: NativeConnection | undefined;
  for (const entry of SEATS) {
    const connection = await admitPlayer(runtime, entry.suffix, { displayName: entry.name });
    const brain = new SwitchBrain();
    const bot = new PlayBot(nativeTransport(connection), {
      brain,
      name: entry.name,
      rulebook,
      want: entry.want,
      listen: entry.key === moment.seat ? 'all' : 'mentions',
      maxWakes: 50,
      log: () => undefined,
      ...(entry.key === moment.seat ? { notesFile: path.join(out, `${moment.id}-notes.md`) } : {}),
    });
    const tools: Seat['tools'] = [];
    const call = bot.callTool.bind(bot);
    bot.callTool = async (name, args) => {
      const result = await call(name, args);
      if (brain.live) {
        tools.push({ name, args, result: result.text });
      }
      return result;
    };
    if (entry === first) {
      host = connection;
    } else {
      await seat(connection, required(host));
    }
    seats[entry.key] = { ...entry, connection, bot, brain, tools, faction: { id: '', name: '' } };
  }
  const act = async (who: SeatName, action: PieceAction) => {
    let { reply } = await sendCommand(seats[who].connection, action);
    for (let attempt = 0; attempt < 5 && reply.type === 'rejected' && /table changed/iu.test(reply.message); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      ({ reply } = await sendCommand(seats[who].connection, action));
    }
    if (reply.type === 'rejected') {
      throw new Error(`${who}'s ${action.kind} was refused: ${reply.message}`);
    }
  };
  const idle = () => Promise.all(Object.values(seats).map(({ bot }) => bot.idle()));
  const tell = async (from: SeatName, text: string, to?: SeatName) => {
    const sender = seats[from];
    const peerId = to ? seats[to].faction.id : '@table';
    sender.connection.send({ type: 'conversation-send', requestId: randomUUID(), factionId: sender.faction.id, peerId, text });
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await idle();
  };
  const tool = async (who: SeatName, name: string, args: Record<string, unknown> = {}) => {
    const result = await seats[who].bot.callTool(name, args);
    if (result.isError) {
      throw new Error(`${who}'s ${name} was refused: ${result.text}`);
    }
    return result.text;
  };
  const view = (who: SeatName) => syncView(seats[who].connection);
  const table: Table = { seats, act, tell, tool, view };
  const stageOf = async () => (await view('emperor')).snapshot.stage;

  /* The lobby drafts and trades each seat to the faction it wants; the script only waits for setup. */
  /*
   * Each seat's lobby swaps only with the seat holding the faction it wants, so a deal that sends the three factions round in
   * a circle never untangles. The host then takes whatever offer it has, which leaves a pair the lobbies can swap.
   */
  let swappingSince = 0;
  await eventually(
    async () => {
      const { snapshot, viewer } = await view('emperor');
      if (snapshot.stage === 'setup' || snapshot.stage === 'play') {
        return true;
      }
      const swapping = snapshot.swapping;
      if (snapshot.stage !== 'swapping' || !swapping || swapping.closed) {
        return undefined;
      }
      swappingSince ||= Date.now();
      const offer = swapping.offers.find((entry) => entry.target === viewer.viewerSeat);
      if (offer && Date.now() - swappingSince > 3000) {
        await act('emperor', { kind: 'swap-accept', round: swapping.round, seat: viewer.viewerSeat, offerId: offer.id }).catch(
          () => undefined
        );
        swappingSince = Date.now();
      }
      return undefined;
    },
    'setup',
    90_000
  );
  for (const entry of Object.values(seats)) {
    const own = await syncView(entry.connection);
    const faction = required(own.snapshot.roster?.seats.find((s) => s.id === own.viewer.viewerSeat)?.faction);
    expect(faction.name.toLowerCase()).toContain(entry.want.toLowerCase());
    entry.faction = { id: faction.id, name: faction.name };
  }

  const goLive = () => {
    seats[moment.seat].brain.live = brainUnderTest(moment.seat);
  };
  const next = async () => {
    await act('emperor', { kind: 'ready', ready: true }).catch(() => undefined);
    await act('emperor', { kind: 'phase', direction: 1 });
  };

  /* Setup, step by step; the script plays every seat until the moment's step. */
  while ((await stageOf()) === 'setup') {
    const step = required(setupStep(required((await view('emperor')).snapshot.setup)));
    const here = 'setup' in moment.at && moment.at.setup === step.kind;
    if (step.kind === 'traitors') {
      await act('emperor', { kind: 'traitors-gather' });
      const pile = async () =>
        required((await view('emperor')).snapshot.table.pieces.find((p) => p.stackKey === 'cards:traitor' && !p.inventory));
      await act('emperor', { kind: 'deck-shuffle', pieceId: (await pile()).id });
      for (let round = 0; round < 4; round++) {
        for (const entry of Object.values(seats)) {
          await act('emperor', { kind: 'deck-draw', pieceId: (await pile()).id, recipient: entry.faction.id });
        }
      }
      await idle();
      if (here) {
        return await finish(moment, table, goLive, out, async () => await Promise.all([runtime.close(), peer.close()]));
      }
      for (const entry of Object.values(seats)) {
        const hand = await tool(entry.key, 'look');
        const names = [...(/Traitor cards: ([^\n]+)/u.exec(hand)?.[1] ?? '').matchAll(/([^,[]+?) \[/gu)].map((m) => m[1]!.trim());
        await tool(entry.key, 'keep_traitors', { keep: entry.key === 'harkonnen' ? names : names.slice(0, 1) });
        await tool(entry.key, 'set_ready', { ready: true });
      }
    } else if (step.kind === 'forces') {
      if (here) {
        return await finish(moment, table, goLive, out, async () => await Promise.all([runtime.close(), peer.close()]));
      }
      for (const entry of Object.values(seats)) {
        const start = START[entry.key];
        const named = (moment.startCards?.[entry.key] ?? []).slice(0, start.cards);
        let dealt = 0;
        for (const card of named) {
          dealt += (await giveCard(table, entry.key, card)) ? 1 : 0;
        }
        if (start.cards > dealt) {
          await tool(entry.key, 'draw_card', { deck: 'treachery', count: start.cards - dealt });
        }
        const spice = (await view(entry.key)).snapshot.bank?.balance ?? 0;
        if (spice < start.spice) {
          await tool(entry.key, 'take_spice', { amount: start.spice - spice });
        }
        for (const placement of start.troops ?? []) {
          const holdings = await tool(entry.key, 'look');
          const reserve = required(/: \d+ in all: \d+ in off the board \[([0-9a-f-]{36})\]/u.exec(holdings)?.[1], 'a reserve');
          await tool(entry.key, 'move_pieces', { pieceId: reserve, territory: placement.territory, count: placement.count });
        }
        await tool(entry.key, 'set_ready', { ready: true });
      }
    } else {
      for (const entry of Object.values(seats)) {
        await tool(entry.key, 'set_ready', { ready: true });
      }
    }
    await idle();
    await next();
  }

  /* Play: the turn moves on to the moment's phase, every seat ready for each phase on the way. */
  const target = 'phase' in moment.at ? moment.at.phase : undefined;
  if ('phase' in moment.at && moment.at.turn === 2) {
    /* Play the whole first turn through, so the target phase comes round again in Turn 2. */
    for (let guard = 0; guard < 12 && (guard === 0 || standardPhaseId(seats.emperor.bot.view) !== 'storm'); guard++) {
      await idle();
      for (const entry of Object.values(seats)) {
        await entry.bot.callTool('set_ready', { ready: true });
      }
      if (standardPhaseId(seats.emperor.bot.view) === 'shipment-and-movement') {
        for (const entry of Object.values(seats)) {
          await entry.bot.callTool('done_moving', {});
        }
      }
      await next();
      await eventually(async () => ((await view('emperor')).snapshot.stage === 'play' ? true : undefined), 'play', 10_000);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  for (let guard = 0; guard < 12 && target && standardPhaseId(seats.emperor.bot.view) !== target; guard++) {
    await idle();
    await next();
    await eventually(async () => ((await view('emperor')).snapshot.stage === 'play' ? true : undefined), 'play', 10_000);
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  expect(standardPhaseId(seats.emperor.bot.view)).toBe(target);
  await idle();
  return await finish(moment, table, goLive, out, async () => await Promise.all([runtime.close(), peer.close()]));
}

/** Prepares the position, hands the seat to the brain under test, triggers the moment and writes down what happened. */
async function finish(moment: Moment, table: Table, goLive: () => void, out: string, close: () => Promise<unknown>) {
  const subject = table.seats[moment.seat];
  try {
    await moment.prepare?.(table);
    goLive();
    const chatBefore = subject.bot.view.chat.length;
    const started = Date.now();
    await moment.trigger(table);
    await subject.bot.idle();
    const seconds = (Date.now() - started) / 1000;
    const said = subject.bot.view.chat
      .slice(chatBefore)
      .filter(({ message }) => message.senderFactionId === subject.faction.id)
      .map(({ peerId, message }) => `${peerId === TABLE_CONVERSATION ? 'table' : 'private'}: ${message.text}`);
    const refused = subject.tools.filter((call) => call.result.startsWith('REFUSED'));
    const usage = subject.brain.thoughts.reduce<Usage>(
      (sum, thought) => ({
        inputTokens: (sum.inputTokens ?? 0) + (thought.usage?.inputTokens ?? 0),
        cacheReadTokens: (sum.cacheReadTokens ?? 0) + (thought.usage?.cacheReadTokens ?? 0),
        cacheWriteTokens: (sum.cacheWriteTokens ?? 0) + (thought.usage?.cacheWriteTokens ?? 0),
        outputTokens: (sum.outputTokens ?? 0) + (thought.usage?.outputTokens ?? 0),
        costUsd: (sum.costUsd ?? 0) + (thought.usage?.costUsd ?? 0),
      }),
      {}
    );
    const result = {
      id: moment.id,
      title: moment.title,
      brain: subject.brain.name,
      wakes: subject.brain.prompts.length,
      seconds,
      toolCalls: subject.tools.length,
      refused: refused.length,
      said,
      usage,
    };
    const markdown = [
      `# ${moment.title}`,
      '',
      `Brain: ${result.brain}. Wakes: ${result.wakes}. ${seconds.toFixed(1)} s. Tool calls: ${result.toolCalls}, refused: ${result.refused}.`,
      '',
      `**What a good bot does:** ${moment.good}`,
      '',
      '## Score (fill in)',
      '',
      '- Decision quality (1-5):',
      '- Sounds like a person (1-5):',
      '- Comments:',
      '',
      '## What it said',
      '',
      ...(said.length ? said.map((line) => `- ${line}`) : ['(nothing)']),
      '',
      '## What it concluded',
      '',
      ...subject.brain.thoughts.map((thought) => `> ${thought.text.trim().replace(/\n/gu, '\n> ')}`),
      '',
      '## Tool calls',
      '',
      ...subject.tools.map((call) => `### \`${call.name}\` ${JSON.stringify(call.args)}\n\n\`\`\`\n${call.result}\n\`\`\``),
      '',
      '## Notes after the moment',
      '',
      subject.bot.notes() || '(none)',
      '',
      '## Prompts',
      '',
      ...subject.brain.prompts.map((prompt) => `\`\`\`\n${prompt}\n\`\`\``),
    ].join('\n');
    writeFileSync(path.join(out, `${moment.id}.md`), markdown);
    return result;
  } finally {
    for (const entry of Object.values(table.seats)) {
      entry.bot.stop();
      await entry.brain.close();
    }
    await close();
  }
}

it('plays each test moment with the brain under test', async () => {
  const stamp = new Date().toISOString().replace(/[:.]/gu, '-');
  const out = path.join(import.meta.dirname, 'out', `moments-${CHOICE}-${stamp}`);
  mkdirSync(out, { recursive: true });
  const results = [];
  for (const moment of MOMENTS.filter((entry) => !ONLY || ONLY.includes(entry.id))) {
    try {
      const result = await playMoment(moment, out);
      console.log(`${moment.id}: ${result.wakes} wakes, ${result.toolCalls} tool calls, ${result.refused} refused, ${result.seconds.toFixed(1)} s`);
      results.push(result);
    } catch (error) {
      const message = error instanceof Error ? error.stack ?? error.message : String(error);
      console.log(`${moment.id}: FAILED ${message}`);
      results.push({ id: moment.id, title: moment.title, failed: message });
    }
  }
  writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`Results: ${out}`);
  expect(results.filter((result) => 'failed' in result)).toEqual([]);
});

