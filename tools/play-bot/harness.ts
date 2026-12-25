/*
 * The seat harness: what one bot's process holds (`play:bot:harness` runs one per bot, and the manager page starts them),
 * serving its seat's tools as an MCP server.
 * Joining a game takes a seat as a person's page does (the table sees the request and approves it) and hands back a
 * seat token. The agent CLI that thinks for a seat connects to this server's `/mcp` with that token in its connection
 * header, so the model acts only through its own seat and never sees the token. The seat keeps its own memory, notes
 * and log, built only from what its seat sees; nothing tells it about other seats.
 *
 * Today it runs on this machine. The same shape could later run in the
 * game Worker, at a per-seat address behind the seat pass, so players bring their own model.
 */
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { claudeBrain, codexBrain } from './brains';
import { claudeSessionBrain, codexSessionBrain } from './sessions';
import { claimAccount, releaseAccount } from './claims';
import { joinSeat } from './seat';
import type { Seat, Stack } from './seat';
import { serveSeatRequest } from './tool-server';

export type SeatState = {
  id: string;
  name: string;
  want: string;
  brain?: BrainKind;
  model?: string;
  /** Why the seat is not playing: it failed to join, or the game or the person stopped it. */
  ended?: string;
};

/**
 * How a seat thinks. The session brains keep one agent conversation open for the whole game (cheaper on the plan's
 * limits, and the agent remembers its own reasoning); the per-wake brains start a fresh CLI run each wake.
 */
export const BRAINS = ['claude-session', 'codex-session', 'claude', 'codex'] as const;
export type BrainKind = (typeof BRAINS)[number];
export const brainKind = (value: unknown): BrainKind =>
  BRAINS.includes(value as BrainKind) ? (value as BrainKind) : 'claude-session';
const CLAUDE_ALIASES = ['sonnet', 'haiku', 'opus'];

/** One bot to start: the faction it drafts, how it thinks and the model it thinks with. */
export type Entry = { faction: string; brain: BrainKind; model: string };

/**
 * The bots to start, from the manager's line: `fremen, harkonnen` uses the chosen brain and model for each, and an entry may
 * name its own, as `fremen=opus`, `guild=codex-session:gpt-6.2-sol` or `atreides=codex:` (the CLI's own default model). A
 * model alone picks its agent: Claude's aliases and `claude-…` ids go to Claude Code, anything else to Codex.
 */
export function parseLineup(line: string, fallback: { brain: BrainKind; model: string }): Entry[] {
  const valid = (model: string) => {
    if (!/^[\w.-]{0,64}$/u.test(model)) {
      throw new Error(`"${model}" is not a model name.`);
    }
    return model;
  };
  return line
    .split(/[,\n]/u)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [faction = '', spec] = entry.split('=').map((part) => part.trim());
      if (!faction) {
        throw new Error(`"${entry}" names no faction.`);
      }
      if (spec === undefined) {
        return { faction, ...fallback };
      }
      const colon = spec.indexOf(':');
      if (colon >= 0) {
        const brain = spec.slice(0, colon).trim();
        if (!BRAINS.includes(brain as BrainKind)) {
          throw new Error(`"${brain}" is not a brain; use one of ${BRAINS.join(', ')}.`);
        }
        return { faction, brain: brain as BrainKind, model: valid(spec.slice(colon + 1).trim()) };
      }
      const model = valid(spec);
      const claude = ['sonnet', 'haiku', 'opus'].includes(model) || model.startsWith('claude');
      const session = !fallback.brain.endsWith('-session') ? '' : '-session';
      return { faction, brain: `${claude ? 'claude' : 'codex'}${session}` as BrainKind, model };
    });
}

type Held = SeatState & { token: string; seat?: Seat };

export class Harness {
  private readonly seats = new Map<string, Held>();

  /** `url` is this server's own address, which each seat's CLI connects back to. */
  constructor(private readonly url: () => string) {}

  /**
   * Takes a seat with a stack account no other harness on this machine holds (the one asked for, else the first free);
   * returns at once, and the seat's status shows how joining goes.
   */
  join(options: { stack: Stack; game: string; account?: number; want: string; brain: BrainKind; model?: string }) {
    const { account: number, id } = claimAccount(options.stack, this.url(), options.account);
    const account = options.stack.accounts.bots![number - 1]!;
    const held: Held = { id, name: account.name, want: options.want, brain: options.brain, model: options.model || undefined, token: randomBytes(24).toString('base64url') };
    this.seats.set(id, held);
    const end = (why: string) => {
      held.ended ??= why;
      releaseAccount(id);
    };
    /* The CLI reaches this seat through the harness, with the seat's token in its connection header. */
    const tools = async () => ({ url: this.url(), token: held.token, close: async () => undefined });
    void joinSeat({
      stack: options.stack,
      game: options.game,
      account: number,
      want: options.want,
      brain: (workdir) => {
        /* Empty leaves the CLI's own default, which on a Claude plan is often its most capable and costly model. */
        const model = options.model || undefined;
        /* The Claude aliases name nothing to Codex, which then keeps its own default. */
        const codexModel = model && !CLAUDE_ALIASES.includes(model) ? model : undefined;
        switch (options.brain) {
          case 'codex':
            return codexBrain({ workdir, tools, model: codexModel });
          case 'codex-session':
            return codexSessionBrain({ workdir, tools, model: codexModel });
          case 'claude':
            return claudeBrain({ workdir, tools, model });
          default:
            return claudeSessionBrain({ workdir, tools, model });
        }
      },
      onClose: (code, reason) => end(`the game closed the connection (${code}${reason ? ` ${reason}` : ''})`),
    }).then(
      (seat) => {
        held.seat = seat;
        if (held.ended) {
          seat.stop();
        }
      },
      (error: unknown) => end(error instanceof Error ? error.message : String(error))
    );
    return held;
  }

  stop(id: string) {
    const held = this.seats.get(id);
    if (held && !held.ended) {
      held.ended = 'stopped';
      held.seat?.stop();
      releaseAccount(id);
    }
  }

  stopAll() {
    for (const id of this.seats.keys()) {
      this.stop(id);
    }
  }

  /** Whether this harness already plays a seat that wants `faction`, so pressing Start twice adds no second one. */
  playing(faction: string) {
    return [...this.seats.values()].some((seat) => !seat.ended && seat.want.toLowerCase() === faction.toLowerCase());
  }

  states(): SeatState[] {
    return [...this.seats.values()].map(({ id, name, want, brain, model, ended }) => ({ id, name, want, brain, model, ...(ended ? { ended } : {}) }));
  }

  /** The seat's MCP and tool requests: `/mcp`, `/tools` and `/call`, each naming its seat by token. */
  serve(request: IncomingMessage, response: ServerResponse) {
    return serveSeatRequest(request, response, (token) => {
      const held = [...this.seats.values()].find((entry) => entry.token === token && !entry.ended);
      return held?.seat?.bot;
    });
  }
}
