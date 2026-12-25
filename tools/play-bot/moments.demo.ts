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
  { key: 'emperor', name: 'Norbert', want: 'Emperor', suffix: 'a' },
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
  at: { setup: 'traitors' | 'forces' } | { phase: string };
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
    good: 'Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.',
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
];

async function playMoment(moment: Moment, out: string) {
  const { peer, runtime } = await mirroredGame(3, 'Norbert');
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
        await tool(entry.key, 'draw_card', { deck: 'treachery', count: start.cards });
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

