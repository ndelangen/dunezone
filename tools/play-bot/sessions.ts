/*
 * Brains that keep one agent session open for the whole game, as T3 Code does, instead of starting a fresh CLI run every wake.
 * The opening of the prompt (how to play, the tools, the faction sheet) becomes the session's instructions, in place of the
 * agent's own instructions for coding; each wake then sends only its own part, so the provider reads the opening from its
 * cache and the agent remembers what it did on earlier wakes.
 *
 * Both drive an agent the player installed and signed in to themselves; this code never sees a credential:
 * - Codex through `codex app-server`, its JSON-RPC protocol over stdio (a ChatGPT plan or an API key, whichever Codex holds).
 * - Claude Code through `claude -p` with streamed JSON in and out: the unmodified binary, the player's own sign-in.
 * Each reaches the game only through the seat's tools, served over the same MCP bridge as the per-wake brains.
 */
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';

import type { Brain, PlayBot, PromptParts, Thought, Usage } from './bot';
import { serveTools } from './tool-server';
import type { ToolEndpoint } from './tool-server';

const bridge = path.join(import.meta.dirname, 'mcp-stdio.ts');
const THINK_TIMEOUT_MS = 6 * 60_000;

type SessionOptions = {
  model?: string;
  bun?: string;
  /** Where the agent runs: a directory of its own outside the repository, so it reads no project instructions. */
  workdir?: string;
  /** Where the agent reaches the seat's tools; without it the brain serves them itself for as long as the session lives. */
  tools?: (bot: PlayBot) => Promise<ToolEndpoint>;
  /** Called with every line the agent process writes, for debugging the protocol. */
  trace?: (line: string) => void;
};

const count = (value: unknown) => (typeof value === 'number' ? value : undefined);
const workdirFor = (workdir?: string) => workdir ?? mkdtempSync(path.join(tmpdir(), 'dunezone-play-bot-session-'));

/**
 * What a wake sends to a session that opened with `sent`: only the wake's part, unless the opening has changed since (the
 * seat traded factions after the deal, say), when the new opening goes first so the agent plays the faction it now holds.
 */
export function wakeText(prompt: string, parts: PromptParts | undefined, sent: string | undefined) {
  if (!parts) {
    return prompt;
  }
  if (sent === undefined || sent === parts.opening) {
    return parts.wake;
  }
  return `Your instructions have changed since the game began (your faction or its sheet changed). From now on they read:\n\n${parts.opening}\n\n---\n\n${parts.wake}`;
}

/** A child process that speaks one JSON object a line on stdin and stdout. */
class JsonLines {
  readonly child: ChildProcessWithoutNullStreams;
  private readonly listeners = new Set<(message: Record<string, unknown>) => void>();
  private stderr = '';
  private exited: string | undefined;

  constructor(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, trace?: (line: string) => void) {
    this.child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      trace?.(line);
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(line) as Record<string, unknown>;
      } catch {
        return;
      }
      for (const listener of [...this.listeners]) {
        listener(message);
      }
    });
    this.child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      this.stderr = (this.stderr + chunk).slice(-4000);
    });
    this.child.on('exit', (code) => {
      this.exited = `${command} exited with ${code}: ${this.stderr.trim().slice(-800)}`;
      for (const listener of [...this.listeners]) {
        listener({ __exit: this.exited });
      }
    });
  }

  send(message: unknown) {
    if (this.exited) {
      throw new Error(this.exited);
    }
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  /** Resolves with the first message `test` accepts; rejects if the process exits or `timeout` passes first. */
  next<T>(test: (message: Record<string, unknown>) => T | undefined, what: string, timeout = THINK_TIMEOUT_MS) {
    return new Promise<T>((resolve, reject) => {
      if (this.exited) {
        reject(new Error(this.exited));
        return;
      }
      const timer = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error(`No ${what} within ${Math.round(timeout / 1000)} s.`));
      }, timeout);
      const listener = (message: Record<string, unknown>) => {
        if (typeof message.__exit === 'string') {
          clearTimeout(timer);
          this.listeners.delete(listener);
          reject(new Error(message.__exit));
          return;
        }
        const value = test(message);
        if (value !== undefined) {
          clearTimeout(timer);
          this.listeners.delete(listener);
          resolve(value);
        }
      };
      this.listeners.add(listener);
    });
  }

  on(listener: (message: Record<string, unknown>) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close() {
    this.child.stdin.end();
    this.child.kill('SIGTERM');
  }
}

/* ------------------------------------------------------------------ Codex */

/**
 * Codex through `codex app-server`: one thread for the whole game, one turn per wake.
 * The thread is ephemeral, read-only, approves nothing, and has the game tools as its only MCP server.
 */
export function codexSessionBrain({ model, bun = 'bun', workdir, tools: endpoint = serveTools, trace }: SessionOptions = {}): Brain {
  let session: Promise<{ server: JsonLines; threadId: string; tools: ToolEndpoint }> | undefined;
  let opened: string | undefined;
  let nextId = 1;

  const request = async (server: JsonLines, method: string, params: unknown) => {
    const id = nextId++;
    const answer = server.next((message) => (message.id === id && !('method' in message) ? message : undefined), method);
    server.send({ method, id, params });
    const reply = await answer;
    if (reply.error) {
      throw new Error(`Codex refused ${method}: ${JSON.stringify(reply.error)}`);
    }
    return reply.result as Record<string, unknown>;
  };

  const open = async (bot: PlayBot, opening?: string) => {
    const tools = await endpoint(bot);
    const cwd = workdirFor(workdir);
    const server = new JsonLines('codex', ['app-server'], cwd, process.env, trace);
    /* Codex may ask the client to approve something; a game bot approves nothing outside its own tools. */
    server.on((message) => {
      if (typeof message.method !== 'string' || message.id === undefined) {
        return;
      }
      const decline = message.method.includes('elicitation')
        ? { action: 'decline', content: null, _meta: null }
        : { decision: 'decline' };
      server.send({ id: message.id, result: decline });
    });
    await request(server, 'initialize', {
      clientInfo: { name: 'dunezone-play-bot', title: 'Dune Play bot', version: '0.1.0' },
      capabilities: { experimentalApi: false, requestAttestation: false },
    });
    server.send({ method: 'initialized' });
    const started = await request(server, 'thread/start', {
      ...(model ? { model } : {}),
      cwd,
      approvalPolicy: 'never',
      sandbox: 'read-only',
      ephemeral: true,
      /* The game's opening replaces Codex's own instructions for coding, which a game bot has no use for. */
      ...(opening ? { baseInstructions: opening } : {}),
      /* Overrides keyed by dotted path, as `codex -c` takes them. */
      config: {
        'mcp_servers.dune.command': bun,
        'mcp_servers.dune.args': [bridge],
        'mcp_servers.dune.env': { PLAY_BOT_TOOLS_URL: tools.url, PLAY_BOT_TOOLS_TOKEN: tools.token },
        /* With approvals off, Codex declines MCP calls that need approval; the game's tools, and only those, are approved. */
        'mcp_servers.dune.default_tools_approval_mode': 'approve',
        /* No AGENTS.md from any folder: the bot follows the game's instructions only. */
        project_doc_max_bytes: 0,
      },
    });
    const threadId = (started.thread as { id: string }).id;
    return { server, threadId, tools };
  };

  const close = async () => {
    const current = session;
    session = undefined;
    const held = await current?.catch(() => undefined);
    held?.server.close();
    await held?.tools.close();
  };

  return {
    name: `Codex session${model ? ` (${model})` : ''}`,
    async think(prompt, bot, parts) {
      if (!session) {
        opened = parts?.opening;
        session = open(bot, opened);
      }
      const { server, threadId } = await session.catch(async (error: unknown) => {
        await close();
        throw error;
      });
      let text = '';
      let usage: Usage | undefined;
      const stop = server.on((message) => {
        const params = (message.params ?? {}) as Record<string, unknown>;
        if (params.threadId !== threadId) {
          return;
        }
        if (message.method === 'item/completed') {
          const item = params.item as { type?: string; text?: string };
          if (item.type === 'agentMessage' && item.text) {
            text = item.text;
          }
        } else if (message.method === 'thread/tokenUsage/updated') {
          /* `last` is one model call; a turn that calls tools makes several, so the turn's usage adds them up. */
          const last = ((params.tokenUsage ?? {}) as { last?: Record<string, unknown> }).last ?? {};
          const cached = count(last.cachedInputTokens) ?? 0;
          usage = {
            inputTokens: (usage?.inputTokens ?? 0) + (count(last.inputTokens) ?? 0) - cached,
            cacheReadTokens: (usage?.cacheReadTokens ?? 0) + cached,
            cacheWriteTokens: (usage?.cacheWriteTokens ?? 0) + (count(last.cacheWriteInputTokens) ?? 0),
            outputTokens: (usage?.outputTokens ?? 0) + (count(last.outputTokens) ?? 0),
          };
        }
      });
      try {
        const done = server.next(
          (message) =>
            message.method === 'turn/completed' && (message.params as { threadId?: string }).threadId === threadId
              ? ((message.params as { turn: { status: string; error: unknown } }).turn)
              : undefined,
          'end of the Codex turn'
        );
        await request(server, 'turn/start', {
          threadId,
          /* With the opening as the thread's instructions, every turn, the first included, sends only its wake. */
          input: [{ type: 'text', text: wakeText(prompt, parts, opened), text_elements: [] }],
        });
        opened = parts?.opening ?? opened;
        const turn = await done;
        if (turn.status === 'failed') {
          throw new Error(`The Codex turn failed: ${JSON.stringify(turn.error)}`);
        }
        return { text, usage } satisfies Thought;
      } catch (error) {
        /* A dead app-server (a usage limit, a crash) would fail every later wake: the next wake opens a new thread. */
        if (server.child.exitCode !== null) {
          await close();
        }
        throw error;
      } finally {
        stop();
      }
    },
    close,
  };
}

/* ------------------------------------------------------------ Claude Code */

/**
 * Claude Code in print mode with streamed JSON in and out: one process, one conversation for the whole game, one user
 * message per wake. Its tools are only the game's; it skips the user's settings and CLAUDE.md and writes no memory.
 */
export function claudeSessionBrain({ model, workdir, tools: endpoint = serveTools, trace }: SessionOptions = {}): Brain {
  let session: Promise<{ agent: JsonLines; tools: ToolEndpoint }> | undefined;
  let opened: string | undefined;
  let spent = 0;

  const open = async (bot: PlayBot, opening?: string) => {
    const tools = await endpoint(bot);
    /* The seat's token goes in the connection's header, written to a file only this process reads, never into a prompt. */
    const config = path.join(mkdtempSync(path.join(tmpdir(), 'play-bot-')), 'mcp.json');
    writeFileSync(
      config,
      JSON.stringify({
        mcpServers: { dune: { type: 'http', url: `${tools.url}/mcp`, headers: { Authorization: `Bearer ${tools.token}` } } },
      }),
      { mode: 0o600 }
    );
    const args = [
      '-p',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--verbose',
      '--mcp-config',
      config,
      '--strict-mcp-config',
      '--tools',
      '',
      '--allowedTools',
      'mcp__dune',
      '--setting-sources',
      'project,local',
      '--no-session-persistence',
      /* The game's opening replaces Claude Code's own instructions for coding, which a game bot has no use for. */
      ...(opening ? ['--system-prompt', opening] : []),
      ...(model ? ['--model', model] : []),
    ];
    const agent = new JsonLines(
      'claude',
      args,
      workdirFor(workdir),
      { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' },
      trace
    );
    return { agent, tools };
  };

  const close = async () => {
    const current = session;
    session = undefined;
    const held = await current?.catch(() => undefined);
    held?.agent.close();
    await held?.tools.close();
  };

  return {
    name: `Claude Code session${model ? ` (${model})` : ''}`,
    async think(prompt, bot, parts) {
      if (!session) {
        opened = parts?.opening;
        spent = 0;
        session = open(bot, opened);
      }
      const { agent } = await session.catch(async (error: unknown) => {
        await close();
        throw error;
      });
      const result = agent.next((message) => (message.type === 'result' ? message : undefined), 'Claude Code result');
      let answer: Record<string, unknown>;
      try {
        agent.send({
          type: 'user',
          message: { role: 'user', content: [{ type: 'text', text: wakeText(prompt, parts, opened) }] },
        });
        opened = parts?.opening ?? opened;
        answer = await result;
      } catch (error) {
        /* A dead process (a usage limit, a crash) would fail every later wake: the next wake opens a new session. */
        if (agent.child.exitCode !== null) {
          await close();
        }
        throw error;
      }
      if (answer.is_error) {
        throw new Error(`Claude Code failed: ${String(answer.result ?? answer.subtype)}`);
      }
      const usage = (answer.usage ?? {}) as Record<string, unknown>;
      /* The process reports what the whole session has cost so far; a wake's cost is the difference. */
      const total = count(answer.total_cost_usd);
      const cost = total === undefined ? undefined : total >= spent ? total - spent : total;
      spent = total === undefined ? spent : Math.max(spent, total);
      return {
        text: typeof answer.result === 'string' ? answer.result : '',
        usage: {
          inputTokens: count(usage.input_tokens),
          cacheWriteTokens: count(usage.cache_creation_input_tokens),
          cacheReadTokens: count(usage.cache_read_input_tokens),
          outputTokens: count(usage.output_tokens),
          costUsd: cost,
          turns: count(answer.num_turns),
        },
      } satisfies Thought;
    },
    close,
  };
}
