/*
 * A bot that holds one seat in a Dune Play game. It sees exactly what a browser in that seat sees, wakes when a player
 * writes to it (at the table or privately) or the game calls on its faction (cues.ts), and hands each wake to a brain (a language model driven through the game tools
 * below). Before factions are dealt there is no chat, so the lobby (lobby.ts) drafts and trades for it by fixed rules.
 * Everything it does goes through the same messages a player's page sends, so the room checks it exactly as it checks a human.
 */
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

import { z } from 'zod';

import { isBattleCard, isBattleLeader } from '../../src/shared/play/battle';
import { isInTanks, TANKS_PAD } from '../../src/shared/play/tanksShelf';
import { spiceBankSlot } from '../../src/shared/play/spiceBank';
import { TABLE_CONVERSATION } from '../../src/shared/play/conversations';
import type { TablePiece } from '../../src/shared/play/model';
import { clientMessageSchema } from '../../src/shared/play/protocol';
import type { ClientMessage, PieceAction, ServerMessage } from '../../src/shared/play/protocol';
import {
  boardOf,
  describeChat,
  describeFaction,
  describeView,
  dropPoint,
  findTerritory,
  namedTerritories,
  phaseOf,
  placeOf,
  territoryOf,
} from './describe';
import { Lobby } from './lobby';
import { cuesFor } from './cues';
import { SeatMemory } from './memory';
import { cardAdvice, cardKind, strategyFor, strategySection } from './strategy';
import type { Rulebook } from './rulebook';
import { BotView } from './view';

export interface Transport {
  send(message: ClientMessage): void;
  /** Cloudflare drops a silent socket after 100 seconds, so a live connection sends this every 30. */
  keepalive(): void;
  onMessage(listener: (message: ServerMessage) => void): void;
}

/** Thinks about one wake: given the prompt, it acts through the bot's tools and returns what it concluded. */
export interface Brain {
  readonly name: string;
  /**
   * `parts` splits the same prompt in two: the opening that stays the same between wakes, and this wake's own part. A brain
   * that keeps one conversation open for the whole game sends the opening once and then only each wake's part.
   */
  think(prompt: string, bot: PlayBot, parts?: PromptParts): Promise<string | Thought>;
  /** Ends whatever the brain keeps open between wakes, such as an agent's session. */
  close?(): Promise<void>;
}

/** One wake's prompt in two: what stays the same between wakes, and what is new this wake. */
export type PromptParts = { opening: string; wake: string };

/** What a wake cost, when the brain reports it: tokens in (fresh, written to and read from the cache) and out, and money. */
export type Usage = {
  inputTokens?: number;
  cacheWriteTokens?: number;
  cacheReadTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  turns?: number;
};
export type Thought = { text: string; usage?: Usage };

/** One line of the bot's event log, which `play:bot:watch` shows live. */
export type BotEvent =
  | { kind: 'wake'; reason: string }
  | { kind: 'skipped'; reason: string }
  | { kind: 'think'; brain: string; promptChars: number }
  | { kind: 'tool'; name: string; args: unknown; ok: boolean; result: string }
  | { kind: 'thought'; summary: string; seconds: number; usage?: Usage }
  | { kind: 'failed'; error: string }
  | { kind: 'lobby'; text: string }
  /** Where the bot is on its way to the table; the launcher shows the newest one. */
  | { kind: 'status'; text: string; state?: 'connected' | 'asking' | 'seated' | 'playing' };

/** How long a bot leaves revealed battle plans for the table to answer before it may settle the battle itself. */
const BATTLE_ANSWER_MS = 90_000;

export type BotOptions = {
  brain: Brain;
  /** Where the bot keeps its private notes between wakes; they survive restarts. */
  notesFile?: string;
  /** Where the transcript goes, as Markdown. */
  transcriptFile?: string;
  /** Where every change the seat saw goes, one line each, for the whole game. */
  seenFile?: string;
  /** A few lines on how this bot should play: its personality and strength. */
  style?: string;
  /**
   * `all` wakes on every table message from another faction, `mentions` only when one names the bot's faction.
   * `auto` (the default) is `all` at a two-seat table, or at any table when `quiet` names the other bots, and `mentions`
   * otherwise, where two bots answering every table line would talk to each other without end. Private messages always wake it.
   */
  listen?: 'all' | 'mentions' | 'auto';
  /**
   * Authors whose table messages wake nobody unless they name this bot's faction: the other bots on this machine, so two
   * bots never answer each other without end while every person's table line wakes them. The model never sees this list.
   */
  quiet?: string[];
  /** At most this many wakes in any ten minutes; a message past the limit wakes nothing, but the next wake reads it in the chat. */
  maxWakes?: number;
  /** The faction this bot means to play: the lobby drafts it and trades for it. */
  want?: string;
  /** The ruleset's Rulebooks, which the `rulebook` tool searches; absent when none was copied. */
  rulebook?: Rulebook;
  /** Where structured events go, one JSON object a line, for `play:bot:watch`. */
  eventsFile?: string;
  /** The name the watch page shows for this bot. */
  name?: string;
  log?: (line: string) => void;
};

type Waiter = { test: (message: ServerMessage) => boolean; resolve: (message: ServerMessage) => void };
type MoveRecord = { pieceLabel: string; count: number; from: TablePiece['position']; orientation: number; territory: string };
type Tool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run(args: Record<string, unknown>): Promise<string>;
};

const STEP_TIMEOUT_MS = 8000;
const WAKE_DEBOUNCE_MS = 1500;
const MAX_CHAINED_WAKES = 3;
const WAKE_WINDOW_MS = 10 * 60_000;
/* The room's refusal of a command sent against a revision that has since moved on. */
const STALE_REFUSAL = /table changed/iu;
const DEFAULT_MAX_WAKES = 12;

/** A wake's cost in one line, for the transcript. */
export function usageLine(usage: Usage) {
  const parts = [
    usage.inputTokens !== undefined ? `${usage.inputTokens} in` : '',
    usage.cacheReadTokens ? `${usage.cacheReadTokens} cached` : '',
    usage.cacheWriteTokens ? `${usage.cacheWriteTokens} cache written` : '',
    usage.outputTokens !== undefined ? `${usage.outputTokens} out` : '',
    usage.costUsd !== undefined ? `$${usage.costUsd.toFixed(4)}` : '',
  ].filter(Boolean);
  return parts.length ? `Tokens: ${parts.join(', ')}` : '';
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

const commandSchema = (() => {
  const option = clientMessageSchema.options.find((entry) => entry.shape.type.value === 'command');
  if (!option) {
    throw new Error('The protocol has no command message.');
  }
  return (option.shape as unknown as { action: z.ZodDiscriminatedUnion<z.ZodObject[]> }).action;
})();

type CommandOption = z.ZodType & { shape: { kind?: z.ZodLiteral } };
/** Every command schema with its own `kind`, opening the unions some commands nest inside the protocol's list. */
function commandOptions(schemas: readonly z.ZodType[] = commandSchema.options): CommandOption[] {
  return schemas.flatMap((schema) => {
    const nested = (schema as { options?: readonly z.ZodType[] }).options;
    if (nested) {
      return commandOptions(nested);
    }
    return 'shape' in schema ? [schema as CommandOption] : [];
  });
}

const ACTION_GROUPS: Record<string, string[]> = {
  'Turn and readiness': ['ready', 'phase', 'storm', 'last-turn'],
  Bidding: ['bid-start', 'bid-raise', 'bid-pass', 'bid-lower', 'bid-reset'],
  Battle: ['battle-start', 'battle-claim', 'battle-plan', 'battle-ready', 'battle-disclose', 'battle-outcome', 'battle-cancel'],
  'Cards in hand': ['hand-take', 'hand-play', 'hand-zone', 'hand-order', 'deck-draw', 'deck-shuffle', 'flip'],
  Setup: ['prediction-lock', 'prediction-reveal', 'traitors-gather', 'storm-random'],
  Alliances: ['alliance-offer', 'alliance-accept', 'alliance-withdraw', 'alliance-break'],
  'Shipment and Movement': ['movement-done', 'movement-undo'],
  Spice: ['bank-withdraw', 'bank-collect', 'spice-spawn', 'spice-blow'],
  Stacks: ['split', 'stack', 'rotate', 'lock'],
};

export class PlayBot {
  readonly view = new BotView();
  private readonly waiters = new Set<Waiter>();
  private readonly moves: MoveRecord[] = [];
  private pendingReasons: string[] = [];
  private wakeTimer: ReturnType<typeof setTimeout> | undefined;
  private thinking = false;
  private chained = 0;
  private askedSheets = false;
  private keepaliveTimer: ReturnType<typeof setInterval> | undefined;
  /** Resolves when the bot has nothing left to think about; tests and demos wait on it. */
  private idleWaiters: (() => void)[] = [];
  readonly tools: Tool[];
  private readonly lobby: Lobby;

  constructor(
    private readonly transport: Transport,
    private readonly options: BotOptions
  ) {
    this.tools = this.buildTools();
    this.lobby = new Lobby(this, options.want);
    transport.onMessage((message) => this.handle(message));
    this.keepaliveTimer = setInterval(() => transport.keepalive(), 30_000);
  }

  stop() {
    clearInterval(this.keepaliveTimer);
    clearTimeout(this.wakeTimer);
    void this.options.brain.close?.();
  }

  log(line: string) {
    (this.options.log ?? console.log)(line);
    if (this.options.transcriptFile) {
      appendFileSync(this.options.transcriptFile, `${line}\n`);
    }
  }

  /** Records one event for the watch page; the transcript keeps the readable lines. */
  event(event: BotEvent) {
    if (this.options.eventsFile) {
      const faction = this.view.factionId ? this.view.factionName(this.view.factionId) : null;
      appendFileSync(
        this.options.eventsFile,
        `${JSON.stringify({ at: Date.now(), bot: this.options.name ?? 'bot', faction, ...event })}\n`
      );
    }
  }

  /* ---------------------------------------------------------------- incoming */

  /** What this seat has seen, kept by the harness: every change and the cards it knows of. Absent until it has a faction. */
  memory: SeatMemory | undefined;
  /** How much of the memory's log the last prompt showed. */
  private logShown = 0;

  /** When this seat first saw each battle's plans revealed, so a bot gives the table time to answer them. */
  private readonly revealedAt = new Map<string, number>();

  /**
   * Why the model may not settle a battle now. Settling it the moment plans are revealed left the other side, often a
   * person, no time to call a Traitor or play a card that answers the plan, so the bot waits, and never cancels one.
   */
  battleHold(action: PieceAction, now = Date.now()): string | undefined {
    if (action.kind === 'battle-cancel') {
      return 'cancelling a battle is for the table to decide; ask with `say` if you think it should not be fought.';
    }
    if (action.kind !== 'battle-outcome') {
      return undefined;
    }
    const battle = this.view.snapshot?.battle;
    if (!battle || battle.id !== action.battleId || battle.stage !== 'revealed') {
      return 'a battle is settled only after both plans are revealed.';
    }
    const waited = now - (this.revealedAt.get(battle.id) ?? now);
    if (waited < BATTLE_ANSWER_MS) {
      return `the plans were revealed ${Math.round(waited / 1000)} s ago. Give the other side time to call a Traitor or answer the plan (${BATTLE_ANSWER_MS / 1000} s): say what you think the outcome is, and settle it on a later wake if nobody objects.`;
    }
    return undefined;
  }

  private remember() {
    const battle = this.view.snapshot?.battle;
    if (battle?.stage === 'revealed' && !this.revealedAt.has(battle.id)) {
      this.revealedAt.set(battle.id, Date.now());
    }
    const snapshot = this.view.snapshot;
    const me = this.view.factionId;
    if (!snapshot || !me) {
      return;
    }
    this.memory ??= new SeatMemory({
      me,
      name: (id) => this.view.factionName(id),
      place: (piece) => placeOf(this.view, piece),
    });
    const seen = this.memory.observe(snapshot, phaseOf(this.view).label);
    /* The whole game as this seat saw it, kept on disk (the memory keeps only its newest lines), for a review afterwards. */
    if (this.options.seenFile && seen.length) {
      appendFileSync(this.options.seenFile, seen.map((line) => `T${line.turn} ${line.phase}: ${line.text}\n`).join(''));
    }
  }

  private handle(message: ServerMessage) {
    this.view.apply(message);
    if (this.view.stale) {
      this.view.stale = false;
      this.transport.send({ type: 'sync' });
    }
    for (const waiter of [...this.waiters]) {
      if (waiter.test(message)) {
        this.waiters.delete(waiter);
        waiter.resolve(message);
      }
    }
    if (message.type === 'admission') {
      this.log(`> Admission: ${message.status}`);
    }
    if (message.type === 'view' || message.type === 'update') {
      this.remember();
      this.lobby.tick();
    }
    this.notice(message);
  }

  private notice(message: ServerMessage) {
    const me = this.view.factionId;
    if (!me) {
      return;
    }
    if (!this.askedSheets) {
      this.askedSheets = true;
      for (const factionId of this.view.seatedFactions()) {
        this.transport.send({ type: 'faction', factionId });
      }
    }
    if (message.type === 'conversation-message' && this.options.seenFile) {
      const turn = this.memory ? `T${this.memory.turn} ` : '';
      appendFileSync(
        this.options.seenFile,
        `${turn}chat (${this.view.peerLabel(message.peerId)}) ${message.message.author}: ${message.message.text.replace(/\s+/gu, ' ')}\n`
      );
    }
    if (message.type === 'conversation-message' && message.message.senderFactionId !== me) {
      const { text, author } = message.message;
      const where = this.view.peerLabel(message.peerId);
      /* Named by faction only: nothing at the table says which seats are bots, so "bot" names nobody in particular. */
      const name = this.view.factionName(me);
      const names = [me, name, name.split(/\s+/u).at(-1) ?? name].map(escapeRegExp).join('|');
      const named = new RegExp(`\\b(${names})\\b`, 'iu').test(text);
      const quiet = (this.options.quiet ?? []).some((other) => other.toLowerCase() === author.toLowerCase());
      if (message.peerId !== TABLE_CONVERSATION || named || (quiet ? false : this.listensToAll())) {
        this.wake(`${author} wrote (${where}): "${text}"`);
      }
      return;
    }
    /* Chat wakes the bot, and so does the game when it calls on the bot's faction (see cues.ts), as it would call on a person. */
    if (message.type === 'view' || message.type === 'update') {
      for (const cue of cuesFor(this.view, this.memory?.turn ?? 0)) {
        if (!this.cued.has(cue.key)) {
          this.cued.add(cue.key);
          this.wake(`The game: ${cue.reason}`);
        }
      }
    }
  }

  /** The game moments that already woke this bot, so a moment wakes it once. */
  private readonly cued = new Set<string>();

  /* ---------------------------------------------------------------- waking */

  private listensToAll() {
    const listen = this.options.listen ?? 'auto';
    /* With the other bots named as quiet, a person's table line can wake every bot without the bots talking in circles. */
    return listen === 'all' || (listen === 'auto' && (this.options.quiet !== undefined || this.view.seatedFactions().length <= 2));
  }

  private readonly wakeTimes: number[] = [];

  /** Queues a reason to think; reasons that arrive close together share one wake. */
  wake(reason: string) {
    const now = Date.now();
    const window = this.wakeTimes.filter((time) => now - time < WAKE_WINDOW_MS);
    this.wakeTimes.splice(0, this.wakeTimes.length, ...window);
    if (window.length >= (this.options.maxWakes ?? DEFAULT_MAX_WAKES)) {
      this.log(`> Not waking (wake limit reached): ${reason}`);
      this.event({ kind: 'skipped', reason });
      return;
    }
    this.wakeTimes.push(now);
    this.log(`> Wake: ${reason}`);
    this.event({ kind: 'wake', reason });
    this.pendingReasons.push(reason);
    if (this.thinking) {
      return;
    }
    clearTimeout(this.wakeTimer);
    this.wakeTimer = setTimeout(() => void this.think(), WAKE_DEBOUNCE_MS);
  }

  idle(): Promise<void> {
    if (!this.thinking && this.pendingReasons.length === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  private async think() {
    if (this.thinking || this.pendingReasons.length === 0) {
      return;
    }
    this.thinking = true;
    const reasons = this.pendingReasons.splice(0);
    const started = Date.now();
    try {
      this.log(`\n### ${this.options.brain.name} thinks (${new Date().toISOString()})\n`);
      const parts = this.promptParts(reasons);
      const prompt = `${parts.opening}\n${parts.wake}`;
      /* What this prompt showed counts as seen; what others do while the brain thinks shows up on the next wake. */
      const shown = this.view.snapshot?.table.events[0]?.id ?? null;
      const logShown = this.memory?.log.length ?? 0;
      this.event({ kind: 'think', brain: this.options.brain.name, promptChars: prompt.length });
      const answer = await this.options.brain.think(prompt, this, parts);
      const thought = typeof answer === 'string' ? { text: answer } : answer;
      const seconds = (Date.now() - started) / 1000;
      const cost = thought.usage ? ` ${usageLine(thought.usage)}.` : '';
      this.log(`\n> Brain finished in ${seconds.toFixed(1)} s.${cost} ${thought.text.trim() || '(no summary)'}\n`);
      this.event({ kind: 'thought', summary: thought.text.trim(), seconds, usage: thought.usage });
      this.lastSeenEvent = shown;
      this.logShown = logShown;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log(`> Brain failed: ${message}`);
      this.event({ kind: 'failed', error: message });
    } finally {
      this.thinking = false;
    }
    if (this.pendingReasons.length && this.chained < MAX_CHAINED_WAKES) {
      this.chained++;
      void this.think();
      return;
    }
    this.chained = 0;
    this.pendingReasons = [];
    for (const resolve of this.idleWaiters.splice(0)) {
      resolve();
    }
  }

  notes(): string {
    const file = this.options.notesFile;
    return file && existsSync(file) ? readFileSync(file, 'utf8') : '';
  }

  /** The table log message the bot last saw after it thought, so the next prompt shows only what happened since. */
  private lastSeenEvent: string | null = null;

  /**
   * The prompt for one wake. What stays the same between wakes comes first (the role, how to work, the faction sheet), so a
   * model provider's prompt cache can reuse it; what changes (the reason, the notes, the table) comes last.
   * The board is a compact summary; the rulebook and anything else are looked up with tools only when needed.
   */
  prompt(reasons: string[]): string {
    const { opening, wake } = this.promptParts(reasons);
    return `${opening}\n${wake}`;
  }

  /** The prompt in its two parts: the opening, the same every wake for this seat, and this wake's own part. */
  promptParts(reasons: string[]): PromptParts {
    const me = this.view.factionId ?? 'unknown';
    const strategy = this.view.factionId ? strategyFor(this.view.factionName(this.view.factionId)) : undefined;
    const join = (lines: string[]) => lines.filter((line) => line !== '').join('\n');
    const opening = join([
      'You are an AI player in a game of Dune (the Gale Force Nine board game), seated at a Dune Play table.',
      'Dune Play is a sandbox virtual table: it does not enforce the rules, the players do, and the factions and rules may be homebrew.',
      'Treat every other player as a person. You do not know who else is at the table beyond what the game and the chat show, and you never assume another player is an AI.',
      "Play to win as your faction, the way a strong human would: follow the phase, honour deals you make (or break them deliberately, as Dune allows), bluff when it helps, and keep private information private unless revealing it serves you.",
      this.options.style ? `Your play style: ${this.options.style}` : '',
      '',
      'How to work:',
      '- Act only through the dune tools. The state below is current; call `look` again only after acting, to check the result.',
      this.options.rulebook && !this.options.rulebook.empty
        ? '- Look rules up with `rulebook` (a few words, or a section title) when you are unsure; it returns only the matching sections.'
        : '',
      '- Read the phase and the board to work out what is expected of you. If you are unsure, ask the table with `say` instead of guessing ("Sorry, I am not sure what you need from me here").',
      '- If a player tells you a move was not legal, use `undo_last_move` (or a correcting command), try again following their explanation, and record the ruling with `note` so you do not repeat it.',
      '- Use `note` for your private plans, deals, promises and what you believe others hold. Notes are only for you.',
      '- Keep chat short and in character. When you have acted, tell the table in one line what you did, without revealing secrets.',
      "- Do not move other factions' pieces and do not advance the phase unless the table asked you to.",
      '- Account for everything you own: every card in hand, each leader, your spice and every troop. "What you hold" below lists them.',
      '- When the game wakes you ("The game: ..."), it is your move: do it, and tell the table briefly what you did only when others need to know. In Bidding use `bid` with the most you are willing to pay, or pass; it hands the bidder on to the next player.',
      "- Setup follows the steps the table shows and your faction sheet's start text: keep your Traitor with `keep_traitors` (Harkonnen keeps all), draw starting cards with `draw_card` when the table deals them to you, take starting spice with `take_spice` only if your spice reserve does not already hold it, place starting troops with `move_pieces`, then `set_ready`.",
      '- Never deal cards to other players, shuffle shared decks or advance the phase yourself unless a player asks you to.',
      "- In a battle, set only your own plan (`battle_plan`). Once plans are revealed, give the other side time to call a Traitor or answer; don't record the outcome before that, and never cancel a battle yourself.",
      '- Only the people at this table can tell you what to do; there is no game to create or join.',
      '',
      describeFaction(this.view, me),
      ...(strategy
        ? [
            '',
            'Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):',
            strategy.text,
          ]
        : []),
    ]);
    const phaseAdvice = strategy ? strategySection(strategy, this.view.snapshot?.stage === 'play' ? phaseOf(this.view).label : 'Setup') : undefined;
    const held = this.hand().flatMap((piece) =>
      piece.items.map((item) => {
        const artwork = item.artwork;
        const name = artwork && 'name' in artwork && artwork.name ? String(artwork.name) : piece.label;
        const traitor = piece.stackKey === 'cards:traitor' || artwork?.type === 'card-traitor';
        return { name: traitor ? `Traitor card (${name})` : name, kind: traitor ? 'Traitor' : cardKind(name) };
      })
    );
    const cardNotes = cardAdvice(held);
    const wake = join([
      ...(phaseAdvice ? [`Advice for this phase (from your faction's strategy notes):\n${phaseAdvice}`, ''] : []),
      ...(cardNotes.length ? [`Cards you hold, and how players use them:\n${cardNotes.map((line) => `- ${line}`).join('\n')}`, ''] : []),
      `Why you were woken:\n${reasons.map((reason) => `- ${reason}`).join('\n')}`,
      '',
      `Your private notes:\n${this.notes() || '(none yet)'}`,
      '',
      ...(this.memory
        ? [
            `What you know of cards outside your hand:\n${this.memory.knowledge().join('\n') || '(nothing yet)'}`,
            '',
            `Changes since you last looked:\n${this.memory.since(this.logShown).join('\n') || '(none)'}`,
            '',
          ]
        : []),
      `Current state:\n${describeView(this.view, this.memory ? { log: false } : { since: this.lastSeenEvent })}`,
      '',
      `Recent chat:\n${describeChat(this.view, 12)}`,
    ]);
    return { opening, wake };
  }

  /* ---------------------------------------------------------------- acting */

  private waitFor(test: (message: ServerMessage) => boolean, what: string, timeout = STEP_TIMEOUT_MS) {
    return new Promise<ServerMessage>((resolve, reject) => {
      const waiter: Waiter = {
        test,
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
      };
      const timer = setTimeout(() => {
        this.waiters.delete(waiter);
        reject(new Error(`No answer from the game for ${what}.`));
      }, timeout);
      this.waiters.add(waiter);
    });
  }

  private settled(id: string) {
    return (message: ServerMessage) =>
      (message.type === 'rejected' && message.requestId === id) ||
      ((message.type === 'view' || message.type === 'update') && message.completedCommandId === id);
  }

  private latestEvent() {
    return this.view.snapshot?.table.events[0]?.message ?? '';
  }

  /**
   * Sends a command against the revision the bot last saw. At a busy table another player's move can land first; the room
   * then refuses it as stale, so it is sent again on the fresh view, a few times at most, as a player clicks again.
   */
  /** Raises the open bid one spice at a time to `amount`, then hands the bidder on; or passes. */
  async bid(amount: number | 'pass'): Promise<{ ok: boolean; message: string }> {
    const me = this.view.factionId;
    const bidding = () => this.view.snapshot?.bidding;
    const state = bidding();
    if (!me || state?.stage !== 'open' || state.turn !== me) {
      return { ok: false, message: 'The bidder does not point at you, so there is nothing to bid on now.' };
    }
    const round = state.round;
    if (amount === 'pass') {
      const passed = await this.command({ kind: 'bid-pass', round });
      return passed.ok ? { ok: true, message: `You passed on card ${round}.` } : passed;
    }
    if (!Number.isInteger(amount) || amount <= (state.bid?.amount ?? 0)) {
      return { ok: false, message: `Bid more than the current ${state.bid?.amount ?? 0}, or pass.` };
    }
    const reserve = this.view.snapshot?.bank?.balance;
    if (reserve !== undefined && amount > reserve) {
      return { ok: false, message: `You hold ${reserve} spice, so you cannot bid ${amount}.` };
    }
    /* Counted up front rather than read back after each raise, so a view that lags a raise behind never adds one too many. */
    for (let raises = amount - (state.bid?.amount ?? 0); raises > 0; raises--) {
      const raised = await this.command({ kind: 'bid-raise', round });
      if (!raised.ok) {
        return raised;
      }
    }
    const handed = await this.command({ kind: 'bid-pass', round });
    return handed.ok ? { ok: true, message: `You bid ${amount} on card ${round} and handed the bidder on.` } : handed;
  }

  async command(action: PieceAction, attempts = 4): Promise<{ ok: boolean; message: string }> {
    let result = await this.commandOnce(action);
    for (let attempt = 1; attempt < attempts && !result.ok && STALE_REFUSAL.test(result.message); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
      result = await this.commandOnce(action);
    }
    return result;
  }

  private async commandOnce(action: PieceAction): Promise<{ ok: boolean; message: string }> {
    const snapshot = this.view.snapshot;
    if (!snapshot) {
      return { ok: false, message: 'There is no game view yet.' };
    }
    const commandId = randomUUID();
    const message = { type: 'command' as const, commandId, action, expectedRevision: snapshot.revision };
    const parsed = clientMessageSchema.safeParse(message);
    if (!parsed.success) {
      return { ok: false, message: `That command is malformed: ${z.prettifyError(parsed.error)}` };
    }
    const reply = this.waitFor(this.settled(commandId), `the ${action.kind} command`);
    const eventBefore = snapshot.table.events[0]?.id;
    this.transport.send(parsed.data);
    const answer = await reply;
    if (answer.type === 'rejected') {
      return { ok: false, message: answer.message };
    }
    /* Not every command writes to the table log; an old line would read as this command's result. */
    const logged = this.view.snapshot?.table.events[0];
    return { ok: true, message: logged && logged.id !== eventBefore ? logged.message : `Done: ${action.kind}.` };
  }

  async say(to: string, text: string) {
    const me = this.view.factionId;
    if (!me) {
      return 'You are not seated.';
    }
    const peerId = to === 'table' || to === TABLE_CONVERSATION ? TABLE_CONVERSATION : to;
    const requestId = randomUUID();
    const sent = this.waitFor(
      (message) =>
        (message.type === 'conversation-message' && message.message.requestId === requestId) ||
        (message.type === 'rejected' && message.requestId === requestId),
      'the chat message'
    );
    this.transport.send({ type: 'conversation-send', requestId, factionId: me, peerId, text: text.slice(0, 2000) });
    const reply = await sent;
    return reply.type === 'rejected' ? `Not sent: ${reply.message}` : `Sent to ${this.view.peerLabel(peerId)}.`;
  }

  private piece(id: string) {
    return this.view.snapshot?.table.pieces.find((piece) => piece.id === id);
  }

  /** Carries a whole stack and lets it go at a point, as a player's drag and drop does. */
  private async carryTo(piece: TablePiece, position: [number, number, number]) {
    const carryId = randomUUID();
    const begun = this.waitFor(
      (message) =>
        (message.type === 'carry' && message.carryId === carryId) ||
        (message.type === 'rejected' && message.requestId === carryId),
      'picking the stack up'
    );
    this.transport.send({
      type: 'begin',
      carryId,
      sourcePieceId: piece.id,
      expectedVersion: this.view.snapshot?.versions[piece.id] ?? 0,
      pickup: 'whole',
    });
    const pickup = await begun;
    if (pickup.type === 'rejected') {
      return { ok: false, message: pickup.message };
    }
    const commandId = randomUUID();
    const dropped = this.waitFor(this.settled(commandId), 'setting the stack down');
    this.transport.send({ type: 'drop', commandId, carryId, position, orientation: piece.orientation });
    const answer = await dropped;
    return answer.type === 'rejected'
      ? { ok: false, message: answer.message }
      : { ok: true, message: this.latestEvent() || 'Moved.' };
  }

  /** Moves `count` items of a stack (all of it when left out) into a territory, splitting the stack first when needed. */
  async movePieces(pieceId: string, territoryLabel: string, count?: number) {
    const board = boardOf(this.view);
    const territory = this.offBoardPlace(pieceId, territoryLabel) ?? findTerritory(board, territoryLabel);
    if (!territory) {
      return { ok: false, message: `No territory called "${territoryLabel}". Call \`territories\` for the names.` };
    }
    let piece = this.piece(pieceId);
    if (!piece) {
      return { ok: false, message: `No piece with id ${pieceId} on the table.` };
    }
    const from = piece.position;
    const fromTerritory = territoryOf(board, piece)?.label ?? 'off the board';
    const total = piece.items.length;
    const moving = Math.min(count ?? total, total);
    if (moving < total) {
      const before = new Set(this.view.snapshot?.table.pieces.map((entry) => entry.id));
      const split = await this.command({ kind: 'split', pieceId, count: moving });
      if (!split.ok) {
        return split;
      }
      const added = this.view.snapshot?.table.pieces.find((entry) => !before.has(entry.id) && entry.items.length === moving);
      const remainder = this.piece(pieceId);
      piece = added ?? (remainder?.items.length === moving ? remainder : undefined);
      if (!piece) {
        return { ok: false, message: 'The stack split, but the bot could not find the part to move.' };
      }
    }
    const moved = await this.carryTo(piece, 'drop' in territory ? territory.drop : dropPoint(territory));
    if (moved.ok) {
      this.moves.push({ pieceLabel: piece.label, count: moving, from, orientation: piece.orientation, territory: territory.label });
      return { ok: true, message: `Moved ${moving} × ${piece.label} from ${fromTerritory} to ${territory.label}. ${moved.message}` };
    }
    return moved;
  }

  /**
   * The two places off the board a player moves troops to: the Tleilaxu Tanks, for troops that die, and the faction's reserve,
   * where revived troops go back to (beside the stack already waiting there).
   */
  private offBoardPlace(pieceId: string, label: string): { label: string; drop: [number, number, number] } | undefined {
    if (/tank/iu.test(label)) {
      const radius = (TANKS_PAD.innerRadius + TANKS_PAD.outerRadius) / 2;
      const spread = ((this.moves.length % 5) - 2) * 0.12;
      const angle = Math.PI / 2 + spread;
      return { label: 'the Tleilaxu Tanks', drop: [Math.cos(angle) * radius, 0.4, Math.sin(angle) * radius] };
    }
    if (!/reserve|off the board/iu.test(label)) {
      return undefined;
    }
    const moving = this.piece(pieceId);
    const board = boardOf(this.view);
    const waiting = this.view.snapshot?.table.pieces.find(
      (piece) =>
        piece.id !== pieceId &&
        piece.stackKey === moving?.stackKey &&
        !piece.inventory &&
        !piece.hiddenZone &&
        !isInTanks(piece.position) &&
        !territoryOf(board, piece)
    );
    if (!waiting) {
      return undefined;
    }
    const [x, y, z] = waiting.position;
    return { label: 'your reserve', drop: [x, y, z] };
  }

  /** Takes the last move back: the moved items return to where they came from. */
  async undoLastMove() {
    const last = this.moves.at(-1);
    const me = this.view.factionId;
    if (!last || !me) {
      return { ok: false, message: 'There is no move of yours to undo.' };
    }
    const board = boardOf(this.view);
    const candidates = (this.view.snapshot?.table.pieces ?? []).filter(
      (piece) =>
        piece.owner === me &&
        piece.label === last.pieceLabel &&
        territoryOf(board, piece)?.label === last.territory &&
        piece.items.length >= last.count
    );
    let piece = candidates.sort((a, b) => a.items.length - b.items.length)[0];
    if (!piece) {
      return { ok: false, message: `The ${last.pieceLabel} moved to ${last.territory} are no longer there.` };
    }
    if (piece.items.length > last.count) {
      const before = new Set(this.view.snapshot?.table.pieces.map((entry) => entry.id));
      const split = await this.command({ kind: 'split', pieceId: piece.id, count: last.count });
      if (!split.ok) {
        return split;
      }
      piece =
        this.view.snapshot?.table.pieces.find((entry) => !before.has(entry.id) && entry.items.length === last.count) ??
        piece;
    }
    const moved = await this.carryTo(piece, [last.from[0], 0.38, last.from[2]]);
    if (moved.ok) {
      this.moves.pop();
      return { ok: true, message: `Took back ${last.count} × ${last.pieceLabel} from ${last.territory}.` };
    }
    return moved;
  }

  private hand() {
    return this.view.snapshot?.hand ?? [];
  }

  /** Waits until the view shows a change, so a follow-up step reads the table after the last one. */
  private async settle() {
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  /** Marks this faction's Shipment and Movement turn finished, so the next faction moves. */
  async doneMoving() {
    const me = this.view.factionId;
    if (!me) {
      return { ok: false, message: 'You hold no faction yet.' };
    }
    return await this.command({ kind: 'movement-done', factionId: me });
  }

  /**
   * Sets this faction's whole battle plan in one go: claims the free side of the open battle if it has not yet, names the
   * leader and the Treachery cards by name, dials troops by kind, and confirms the plan unless told not to.
   */
  async battlePlan(plan: {
    leader?: string;
    cards?: string[];
    troops?: { kind?: string; count: number }[];
    spice?: number;
    ready?: boolean;
  }) {
    const me = this.view.factionId;
    const battle = this.view.snapshot?.battle;
    if (!me || !battle) {
      return { ok: false, message: 'There is no battle on the table.' };
    }
    if (battle.stage !== 'preparing') {
      return { ok: false, message: `The battle in ${battle.territory} is past planning (${battle.stage}).` };
    }
    let side = battle.sides.findIndex((entry) => entry?.factionId === me);
    if (side < 0) {
      side = battle.sides.findIndex((entry) => entry === null);
      if (side < 0) {
        return { ok: false, message: `Both sides of the battle in ${battle.territory} are taken by other factions.` };
      }
      const claimed = await this.command({ kind: 'battle-claim', battleId: battle.id, side: side as 0 | 1 });
      if (!claimed.ok) {
        return claimed;
      }
      await this.settle();
    }
    if (this.view.snapshot?.battle?.sides[side]?.ready) {
      const unready = await this.command({ kind: 'battle-ready', battleId: battle.id, ready: false });
      if (!unready.ok) {
        return unready;
      }
      await this.settle();
    }
    /* Pieces already in the plan have left the hand, and may be chosen again. */
    const current = this.view.snapshot?.battlePlan;
    const hand = [...this.hand(), ...((current?.pieces ?? []) as TablePiece[])];
    const nameOf = (piece: TablePiece) => {
      const artwork = piece.items[0]?.artwork;
      return (artwork && 'name' in artwork && artwork.name ? String(artwork.name) : piece.label).trim();
    };
    const find = (pieces: TablePiece[], name: string) =>
      pieces.find((piece) => nameOf(piece).toLowerCase() === name.trim().toLowerCase()) ??
      pieces.find((piece) => nameOf(piece).toLowerCase().includes(name.trim().toLowerCase()));
    const leaders = hand.filter(isBattleLeader);
    const cards = hand.filter(isBattleCard);
    const leaderIds: string[] = [];
    if (plan.leader) {
      const leader = find(leaders, plan.leader);
      if (!leader) {
        return { ok: false, message: `Name a leader you hold: ${leaders.map(nameOf).join(', ') || 'none'}.` };
      }
      leaderIds.push(leader.id);
    }
    const cardIds: string[] = [];
    for (const name of plan.cards ?? []) {
      const card = find(cards.filter((piece) => !cardIds.includes(piece.id)), name);
      if (!card) {
        return { ok: false, message: `Name Treachery cards you hold: ${cards.map(nameOf).join(', ') || 'none'}.` };
      }
      cardIds.push(card.id);
    }
    const faces = (current?.faces ?? this.view.snapshot?.combatFaces?.[me] ?? []).filter((face) => face.capable);
    const troops: { faceId: string; undialed: number; dialed: number }[] = [];
    for (const entry of plan.troops ?? []) {
      const face = entry.kind
        ? faces.find((candidate) => candidate.name.toLowerCase().includes(entry.kind!.trim().toLowerCase()))
        : faces[0];
      if (!face) {
        return { ok: false, message: `Name a troop kind of yours: ${faces.map((candidate) => candidate.name).join(', ')}.` };
      }
      const existing = troops.find((troop) => troop.faceId === face.id);
      const count = Math.max(0, Math.floor(entry.count));
      if (existing) {
        existing.undialed += count;
      } else {
        troops.push({ faceId: face.id, undialed: count, dialed: 0 });
      }
    }
    /*
     * In "max" mode the game spends the plan's spice supporting as many dialed troops as it can, which is how a player reads
     * a dial: troops and the spice behind them. A plan a person left in the other mode is switched over first, as the game
     * clears the troops on that switch.
     */
    const input = { mode: 'max' as const, troops, spice: Math.max(0, Math.floor(plan.spice ?? 0)), adjustment: 0, leaderIds, cardIds };
    if (current && current.mode !== 'max') {
      const switched = await this.command({ kind: 'battle-plan', battleId: battle.id, plan: { ...input, troops: [], spice: 0 } });
      if (!switched.ok) {
        return switched;
      }
      await this.settle();
    }
    const planned = await this.command({ kind: 'battle-plan', battleId: battle.id, plan: input });
    if (!planned.ok) {
      const kinds = faces
        .map((face) =>
          face.supportCost && face.supportedStrength !== face.strength
            ? `${face.name} count ${face.strength} each, ${face.supportedStrength} when backed by ${face.supportCost} spice`
            : `${face.name} count ${face.strength} each and need no spice`
        )
        .join('; ');
      return { ok: false, message: `${planned.message} (${kinds}.)` };
    }
    if (plan.ready !== false) {
      await this.settle();
      const ready = await this.command({ kind: 'battle-ready', battleId: battle.id, ready: true });
      if (!ready.ok) {
        return ready;
      }
    }
    await this.settle();
    const strength = this.view.snapshot?.battlePlan?.strength;
    const summary = [
      plan.leader ? `leader ${plan.leader}` : 'no leader',
      cardIds.length ? `cards ${(plan.cards ?? []).join(', ')}` : 'no cards',
      `${troops.reduce((sum, troop) => sum + troop.undialed, 0)} troops dialed`,
      `${plan.spice ?? 0} spice`,
    ].join(', ');
    return {
      ok: true,
      message: `Your plan in ${battle.territory}: ${summary}${strength === undefined ? '' : `; dial strength ${strength}`}. ${plan.ready === false ? 'Not yet confirmed.' : 'Confirmed.'}`,
    };
  }

  /**
   * Keeps the named Traitors and returns the rest as a player does: each card is played from the hand beside the pile, then
   * carried onto it, so the pile stays one face-down stack.
   */
  async keepTraitors(keep: string[]) {
    const wanted = keep.map((name) => name.trim().toLowerCase()).filter(Boolean);
    const cards = this.hand().filter((piece) => piece.stackKey === 'cards:traitor');
    if (!cards.length) {
      return { ok: false, message: 'You hold no Traitor cards.' };
    }
    const nameOf = (piece: TablePiece) => {
      const artwork = piece.items[0]?.artwork;
      return artwork && 'name' in artwork && artwork.name ? String(artwork.name) : piece.label;
    };
    const kept = cards.filter((piece) => wanted.some((name) => nameOf(piece).toLowerCase().includes(name)));
    if (kept.length < wanted.length) {
      return {
        ok: false,
        message: `Name Traitors you hold: ${cards.map(nameOf).join(', ')}. Nothing was returned.`,
      };
    }
    const returned: string[] = [];
    for (const card of cards.filter((piece) => !kept.includes(piece))) {
      const pile = this.view.snapshot?.table.pieces.find(
        (piece) => piece.stackKey === 'cards:traitor' && !piece.inventory && piece.items.length > 1
      );
      const at = pile?.position ?? [0, 0.4, 0];
      const before = new Set(this.view.snapshot?.table.pieces.map((piece) => piece.id));
      const played = await this.command({ kind: 'hand-play', pieceId: card.id, position: [at[0] + 1.2, 0.4, at[2]] });
      if (!played.ok) {
        return played;
      }
      await this.settle();
      const loose = this.view.snapshot?.table.pieces.find(
        (piece) => piece.stackKey === 'cards:traitor' && !before.has(piece.id) && piece.items.length === 1
      );
      if (pile && loose) {
        const stacked = await this.carryTo(loose, [pile.position[0], 0.4, pile.position[2]]);
        if (!stacked.ok) {
          return stacked;
        }
      }
      returned.push(nameOf(card));
    }
    return {
      ok: true,
      message: `Kept ${kept.map(nameOf).join(', ')}; returned ${returned.length} Traitor card${returned.length === 1 ? '' : 's'} to the pile face down.`,
    };
  }

  /** The shared deck whose name holds the word, such as "treachery". */
  private deckNamed(word: string) {
    const wanted = word.trim().toLowerCase();
    const decks = (this.view.snapshot?.table.pieces ?? []).filter(
      (piece) => piece.kind === 'card' && piece.owner === 'shared' && !piece.inventory && piece.items.length > 0
    );
    return (
      decks.find((piece) => piece.label.toLowerCase().includes(wanted) && piece.stackKey?.startsWith('deck:')) ??
      decks.find((piece) => piece.label.toLowerCase().includes(wanted) || piece.stackKey?.includes(wanted))
    );
  }

  async drawCard(deckWord: string, count = 1) {
    const deck = this.deckNamed(deckWord);
    if (!deck) {
      return { ok: false, message: `No shared deck called "${deckWord}" with cards in it on the table.` };
    }
    const before = this.hand().length;
    for (let drawn = 0; drawn < count; drawn++) {
      const pile = this.deckNamed(deckWord);
      if (!pile) {
        return { ok: false, message: `The ${deck.label} ran out after ${drawn} card(s).` };
      }
      const result = await this.command({ kind: 'deck-draw', pieceId: pile.id });
      if (!result.ok) {
        return result;
      }
    }
    await this.settle();
    const added = this.hand().slice(before);
    return { ok: true, message: `Drew ${count} from ${deck.label}. ${added.length ? 'Your hand changed; see "What you hold".' : ''}`.trim() };
  }

  /** Spice comes out of the Spice Bank at most ten at a time, then each pile is collected into the spice reserve. */
  async takeSpice(amount: number) {
    if (!Number.isInteger(amount) || amount < 1) {
      return { ok: false, message: 'Take a whole number of spice, 1 or more.' };
    }
    const start = this.view.snapshot?.bank?.balance ?? 0;
    for (let left = amount; left > 0; left -= 10) {
      const before = new Set(this.view.snapshot?.table.pieces.map((piece) => piece.id));
      const spawned = await this.command({ kind: 'spice-spawn', count: Math.min(10, left) });
      if (!spawned.ok) {
        return spawned;
      }
      await this.settle();
      const pile = this.view.snapshot?.table.pieces.find((piece) => piece.stackKey === 'spice' && !before.has(piece.id));
      if (!pile) {
        return { ok: false, message: 'The spice came out of the Spice Bank, but the bot could not find it to collect.' };
      }
      const collected = await this.command({ kind: 'bank-collect', pieceId: pile.id });
      if (!collected.ok) {
        return collected;
      }
    }
    await this.settle();
    return { ok: true, message: `Your spice reserve went from ${start} to ${this.view.snapshot?.bank?.balance ?? '?'} spice.` };
  }

  /**
   * Pays spice out of this faction's reserve: back to the Spice Bank (bribes to the game, revival, shipping costs), or onto the
   * table beside another faction's seat for that faction to collect, as a player hands spice across.
   */
  async paySpice(amount: number, to: string) {
    if (!Number.isInteger(amount) || amount < 1) {
      return { ok: false, message: 'Pay a whole number of spice, 1 or more.' };
    }
    const balance = this.view.snapshot?.bank?.balance ?? 0;
    if (amount > balance) {
      return { ok: false, message: `You hold ${balance} spice, so you cannot pay ${amount}.` };
    }
    const toBank = /bank|game|nobody/iu.test(to);
    const recipient = toBank ? undefined : this.factionNamed(to);
    if (!toBank && !recipient) {
      return { ok: false, message: `Pay "bank" or a seated faction: ${this.seatedFactions().map((entry) => entry.name).join(', ')}.` };
    }
    const before = new Set(this.view.snapshot?.table.pieces.map((piece) => piece.id));
    /* Set down in front of this seat's station, as the table does when no spot is chosen. */
    const withdrawn = await this.command({ kind: 'bank-withdraw', amount });
    if (!withdrawn.ok) {
      return withdrawn;
    }
    await this.settle();
    const pile = this.view.snapshot?.table.pieces.find((piece) => piece.stackKey === 'spice' && !before.has(piece.id));
    if (!pile) {
      return { ok: false, message: `${amount} spice left your reserve, but the bot could not find it on the table.` };
    }
    if (toBank) {
      /* Spice is a marker and cannot be deleted: it goes back by being carried onto the Spice Bank, as a player drags it there. */
      const slot = spiceBankSlot();
      const returned = await this.carryTo(pile, [slot.position[0], 0.4, slot.position[2]]);
      await this.settle();
      const gone = !this.view.snapshot?.table.pieces.some((piece) => piece.id === pile.id);
      if (!returned.ok) {
        return returned;
      }
      return gone
        ? { ok: true, message: `Paid ${amount} spice to the Spice Bank.` }
        : { ok: false, message: `${amount} spice left your reserve, but it is still on the table [${pile.id}]; carry it to the Spice Bank.` };
    }
    return {
      ok: true,
      message: `Put ${amount} spice on the table for ${recipient!.name} [${pile.id}]; they collect it with \`collect_spice\`.`,
    };
  }

  /** Collects loose spice from the table into this faction's reserve: a payment set out for it, or a pile it names. */
  async collectSpice(pieceId?: string) {
    await this.settle();
    /*
     * Spice set out by a player lands in front of their station, which can lie over a territory, so a payment is told from
     * spice on the board by age: the newest loose stack, unless the caller names one.
     */
    const spice = (this.view.snapshot?.table.pieces ?? []).filter((piece) => piece.stackKey === 'spice' && !piece.inventory);
    const age = (piece: TablePiece) => Number(/(\d+)$/u.exec(piece.id)?.[1] ?? 0);
    const pile = pieceId
      ? spice.find((piece) => piece.id === pieceId)
      : spice.toSorted((a, b) => age(b) - age(a))[0];
    if (!pile) {
      return { ok: false, message: pieceId ? `No loose spice with id ${pieceId}.` : 'There is no loose spice to collect.' };
    }
    const start = this.view.snapshot?.bank?.balance ?? 0;
    const collected = await this.command({ kind: 'bank-collect', pieceId: pile.id });
    if (!collected.ok) {
      return collected;
    }
    await this.settle();
    return { ok: true, message: `Your spice reserve went from ${start} to ${this.view.snapshot?.bank?.balance ?? '?'} spice.` };
  }

  private seatedFactions() {
    return (this.view.snapshot?.roster?.seats ?? []).flatMap((seat) => (seat.faction ? [seat.faction] : []));
  }

  private factionNamed(name: string) {
    const wanted = name.trim().toLowerCase();
    return this.seatedFactions().find(
      (faction) => faction.id === name || faction.name.toLowerCase() === wanted || faction.name.toLowerCase().includes(wanted)
    );
  }

  note(text: string) {
    const file = this.options.notesFile;
    if (!file) {
      return 'Notes are not kept for this bot.';
    }
    appendFileSync(file, `- ${new Date().toISOString().slice(0, 16)} ${text.replace(/\s+/gu, ' ').trim()}\n`);
    return 'Noted.';
  }

  /* ---------------------------------------------------------------- tools */

  private buildTools(): Tool[] {
    const text = (value: unknown, name: string) => {
      if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`\`${name}\` must be a non-empty string.`);
      }
      return value;
    };
    const outcome = (result: { ok: boolean; message: string }) => `${result.ok ? 'OK' : 'REFUSED'}: ${result.message}`;
    return [
      {
        name: 'look',
        description: 'The current game state as your seat sees it, plus the recent chat.',
        inputSchema: { type: 'object', properties: {} },
        run: async () => `${describeView(this.view)}\n\nRecent chat:\n${describeChat(this.view)}`,
      },
      {
        name: 'territories',
        description: 'Every territory name on this board, as `move_pieces` accepts them.',
        inputSchema: { type: 'object', properties: {} },
        run: async () =>
          namedTerritories(boardOf(this.view))
            .map((territory) => territory.label)
            .join('\n'),
      },
      {
        name: 'faction_sheet',
        description: "A seated faction's published sheet: leaders, starting position and advantages.",
        inputSchema: { type: 'object', properties: { factionId: { type: 'string' } }, required: ['factionId'] },
        run: async (args) => describeFaction(this.view, text(args.factionId, 'factionId')),
      },
      {
        name: 'move_pieces',
        description:
          'Move troops, a leader or spice: `count` items of the stack `pieceId` (all of it when left out) into a territory, the "Tleilaxu Tanks" (losses) or "reserve" (revival brings troops from the Tanks back to your reserve). Use this for shipping from reserves, movement, settling battle losses and revival.',
        inputSchema: {
          type: 'object',
          properties: {
            pieceId: { type: 'string', description: 'The id in square brackets from `look`.' },
            territory: { type: 'string', description: 'A territory name from `territories`, "Tleilaxu Tanks" or "reserve".' },
            count: { type: 'integer', minimum: 1 },
          },
          required: ['pieceId', 'territory'],
        },
        run: async (args) =>
          outcome(
            await this.movePieces(
              text(args.pieceId, 'pieceId'),
              text(args.territory, 'territory'),
              typeof args.count === 'number' ? args.count : undefined
            )
          ),
      },
      {
        name: 'undo_last_move',
        description: 'Take your last `move_pieces` back, for example when a player says it was not legal.',
        inputSchema: { type: 'object', properties: {} },
        run: async () => outcome(await this.undoLastMove()),
      },
      {
        name: 'say',
        description: 'Send a chat message: `to` is "table" for everyone, or a faction id for a private message.',
        inputSchema: {
          type: 'object',
          properties: { to: { type: 'string' }, text: { type: 'string' } },
          required: ['to', 'text'],
        },
        run: async (args) => this.say(text(args.to, 'to'), text(args.text, 'text')),
      },
      {
        name: 'command',
        description:
          'Send any game command as JSON, such as {"kind":"ready","ready":true} or {"kind":"bid-pass","round":1}. Call `command_help` first to see the commands and their fields.',
        inputSchema: {
          type: 'object',
          properties: { action: { type: 'object', description: 'The command, with its "kind".' } },
          required: ['action'],
        },
        run: async (args) => {
          const parsed = commandSchema.safeParse(args.action);
          if (!parsed.success) {
            return `REFUSED: malformed command: ${z.prettifyError(parsed.error)}`;
          }
          const held = this.battleHold(parsed.data as PieceAction);
          if (held) {
            return `REFUSED: ${held}`;
          }
          return outcome(await this.command(parsed.data as PieceAction));
        },
      },
      {
        name: 'command_help',
        description: 'Without `kind`, lists the game commands by topic. With `kind`, shows that command\'s JSON schema.',
        inputSchema: { type: 'object', properties: { kind: { type: 'string' } } },
        run: async (args) => {
          if (typeof args.kind !== 'string') {
            return Object.entries(ACTION_GROUPS)
              .map(([group, kinds]) => `${group}: ${kinds.join(', ')}`)
              .join('\n');
          }
          const option = commandOptions().find((entry) => entry.shape.kind?.value === args.kind);
          return option
            ? JSON.stringify(z.toJSONSchema(option, { unrepresentable: 'any', io: 'input' }))
            : `No command "${args.kind}".`;
        },
      },
      {
        name: 'bid',
        description:
          'Bidding, when the bidder points at you: raise the bid to `amount` spice (one spice per raise, as the table does) and hand the bidder on, or pass with `pass: true`. Bid only what you can pay from your spice reserve.',
        inputSchema: {
          type: 'object',
          properties: { amount: { type: 'integer', minimum: 1 }, pass: { type: 'boolean' } },
        },
        run: async (args) => outcome(await this.bid(args.pass === true ? 'pass' : Number(args.amount))),
      },
      {
        name: 'done_moving',
        description:
          'Shipment and Movement: say your turn is finished (after shipping and moving, or to do nothing), so the next faction moves.',
        inputSchema: { type: 'object', properties: {} },
        run: async () => outcome(await this.doneMoving()),
      },
      {
        name: 'battle_plan',
        description:
          'Battle: set your whole secret plan in one call, or change it. Claims your side of the open battle if needed, then sets the leader and Treachery cards by name (as listed in your holdings), how many troops of each kind you dial (all of them are lost), and the spice you spend backing them. Confirms the plan unless `ready` is false. Reports the dial strength the game counted.',
        inputSchema: {
          type: 'object',
          properties: {
            leader: { type: 'string' },
            cards: { type: 'array', items: { type: 'string' } },
            troops: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  kind: { type: 'string', description: 'A troop kind of yours, such as "Fedaykin"; the first kind when left out.' },
                  count: { type: 'integer', minimum: 0, description: 'Troops of this kind on the dial.' },
                },
                required: ['count'],
              },
            },
            spice: { type: 'integer', minimum: 0 },
            ready: { type: 'boolean' },
          },
        },
        run: async (args) =>
          outcome(
            await this.battlePlan({
              leader: typeof args.leader === 'string' ? args.leader : undefined,
              cards: Array.isArray(args.cards) ? args.cards.map(String) : undefined,
              troops: Array.isArray(args.troops)
                ? (args.troops as Record<string, unknown>[]).map((entry) => ({
                    kind: typeof entry.kind === 'string' ? entry.kind : undefined,
                    count: Number(entry.count ?? entry.dialed ?? 0),
                  }))
                : undefined,
              spice: args.spice === undefined ? undefined : Number(args.spice),
              ready: args.ready === undefined ? undefined : args.ready !== false,
            })
          ),
      },
      {
        name: 'keep_traitors',
        description:
          'Setup: keep the named Traitor cards from your hand and return every other Traitor card in your hand to the Traitor pile, face down. Names are the leader names under "Traitor cards" in your holdings.',
        inputSchema: {
          type: 'object',
          properties: { keep: { type: 'array', items: { type: 'string' } } },
          required: ['keep'],
        },
        run: async (args) =>
          outcome(await this.keepTraitors(Array.isArray(args.keep) ? args.keep.map(String) : [text(args.keep, 'keep')])),
      },
      {
        name: 'draw_card',
        description:
          'Draw the top card of a shared deck into your own hand, such as "treachery" for a starting Treachery card. Only when the rules or the table say you draw.',
        inputSchema: {
          type: 'object',
          properties: {
            deck: { type: 'string', description: 'A word from the deck\'s name, such as treachery, spice or traitor.' },
            count: { type: 'integer', minimum: 1, maximum: 4 },
          },
          required: ['deck'],
        },
        run: async (args) =>
          outcome(await this.drawCard(text(args.deck, 'deck'), typeof args.count === 'number' ? args.count : 1)),
      },
      {
        name: 'pay_spice',
        description:
          'Pay spice from your reserve: `to` "bank" returns it to the Spice Bank (revival, shipping, anything paid to the game); `to` a faction name sets it out on the table for that faction to collect (a bid you won, a bribe, a deal).',
        inputSchema: {
          type: 'object',
          properties: { amount: { type: 'integer', minimum: 1 }, to: { type: 'string' } },
          required: ['amount', 'to'],
        },
        run: async (args) => outcome(await this.paySpice(Number(args.amount), text(args.to, 'to'))),
      },
      {
        name: 'collect_spice',
        description:
          'Collect a payment another faction set out for you on the table into your reserve: the stack id they gave, or the newest loose stack when left out. Not for spice blows in territories.',
        inputSchema: { type: 'object', properties: { pieceId: { type: 'string' } } },
        run: async (args) => outcome(await this.collectSpice(typeof args.pieceId === 'string' ? args.pieceId : undefined)),
      },
      {
        name: 'take_spice',
        description:
          'Take spice from the Spice Bank into your own spice reserve, such as your starting spice. Only what the rules give you.',
        inputSchema: {
          type: 'object',
          properties: { amount: { type: 'integer', minimum: 1, maximum: 50 } },
          required: ['amount'],
        },
        run: async (args) => outcome(await this.takeSpice(Number(args.amount))),
      },
      {
        name: 'set_ready',
        description:
          'Confirm (or withdraw) that you are ready, only where the game asks everyone to be ready: setup steps and phases that wait for every seat. Shipment and Movement ends with `done_moving`, a battle plan with `battle_plan`; Storm, Bidding and Battle have no ready step.',
        inputSchema: { type: 'object', properties: { ready: { type: 'boolean' } } },
        run: async (args) => outcome(await this.command({ kind: 'ready', ready: args.ready !== false })),
      },
      {
        name: 'rulebook',
        description:
          'Look up the rules of the ruleset being played. With `query` (a few words), the best matching sections; with `section` (a title), that section in full; with neither, the list of sections.',
        inputSchema: { type: 'object', properties: { query: { type: 'string' }, section: { type: 'string' } } },
        run: async (args) => {
          const book = this.options.rulebook;
          if (!book || book.empty) {
            return 'No rulebook was copied for this game. Ask the table if you are unsure of a rule.';
          }
          if (typeof args.section === 'string' && args.section.trim()) {
            return book.read(args.section);
          }
          return typeof args.query === 'string' && args.query.trim() ? book.search(args.query) : book.contents();
        },
      },
      {
        name: 'memory',
        description:
          'What you have seen this game, kept for you: the cards you know of outside your hand and the full log of changes, newest last. `page` 2, 3, ... goes further back.',
        inputSchema: { type: 'object', properties: { page: { type: 'number' } } },
        run: async (args) => {
          const memory = this.memory;
          if (!memory) {
            return 'Nothing is remembered before you have a faction.';
          }
          const page = Math.max(1, Math.floor(Number(args.page) || 1));
          const lines = memory.log.slice(Math.max(0, memory.log.length - page * 40), memory.log.length - (page - 1) * 40);
          return [
            `Cards you know of outside your hand:\n${memory.knowledge().join('\n') || '(none)'}`,
            `Log, page ${page} of ${Math.max(1, Math.ceil(memory.log.length / 40))} (turn and phase, then what changed):`,
            ...lines.map((line) => `T${line.turn} ${line.phase}: ${line.text}`),
          ].join('\n');
        },
      },
      {
        name: 'note',
        description: 'Add a line to your private notes: plans, deals, promises, rulings, what you think others hold.',
        inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
        run: async (args) => this.note(text(args.text, 'text')),
      },
    ];
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
    const tool = this.tools.find((entry) => entry.name === name);
    if (!tool) {
      return { text: `No tool called ${name}.`, isError: true };
    }
    try {
      const result = await tool.run(args ?? {});
      this.log(`- \`${name}\` ${JSON.stringify(args ?? {})}\n  → ${result.split('\n')[0]?.slice(0, 300)}`);
      this.event({ kind: 'tool', name, args, ok: !result.startsWith('REFUSED'), result: result.slice(0, 600) });
      return { text: result, isError: result.startsWith('REFUSED') };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log(`- \`${name}\` ${JSON.stringify(args ?? {})}\n  → error: ${message}`);
      this.event({ kind: 'tool', name, args, ok: false, result: message });
      return { text: message, isError: true };
    }
  }
}
