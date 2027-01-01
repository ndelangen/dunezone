import type { FunctionArgs, FunctionReference, FunctionReturnType } from 'convex/server';
import { ref, useStoryConvex } from 'storybook-addon-convex';
import type {
  ConvexStoryDatabase,
  ConvexStoryOptions,
  SeedDocument as AddonSeedDocument,
  StoryBackend,
  StoryIdentity,
} from 'storybook-addon-convex';
import { mocked } from 'storybook/test';

import { db as applicationDb } from '../core';
import type { DatabaseDefinition } from './database';
import { STORYBOOK_NOW } from './protocol';
import type { SeedDocument, SeedReference, StoryQueryMode, WorkerIdentity } from './protocol';

/*
 * Page stories run on storybook-addon-convex: its worker runs the real Convex functions over the story's rows.
 * This file turns Dune Zone's story parameters (`database`, `identity`, `convexQueries`) into the addon's options,
 * and gives stories the same database client they had before the addon.
 */

/** The voice feature's inert credentials, for a story whose database enables it; the worker still refuses every network call. */
const DISCORD_VOICE_ENV = {
  DISCORD_BOT_TOKEN: 'storybook-only',
  DISCORD_GUILD_ID: '100',
  DISCORD_GAMES_CATEGORY_IDS: '200',
};

/** The rows as the addon takes them. Patches run once every row exists, as Dune Zone's seeds expect. */
function addonDatabase(documents: SeedDocument[]): ConvexStoryDatabase {
  return {
    documents: documents.map((document): AddonSeedDocument =>
      document.operation === 'patch'
        ? { table: document.table, key: document.key, patch: document.value as Record<string, unknown> }
        : { table: document.table, key: document.key, value: document.value as Record<string, unknown> }
    ),
  };
}

/** A story's viewer: their user row, and, for a story about sessions, their session row (Convex Auth's `user|session` subject). */
function addonIdentity(identity: WorkerIdentity): StoryIdentity {
  return {
    ...(identity.name === undefined ? {} : { name: identity.name }),
    subject: identity.sessionKey ? [ref(identity.subjectKey), '|', ref(identity.sessionKey)] : ref(identity.subjectKey),
  };
}

const QUERY_MODES: readonly StoryQueryMode[] = ['live', 'neverAnswers', 'seatFactionsResolve'];

/* A misspelt mode fails the story rather than quietly answering every query. */
function storyQueryMode(value: unknown): StoryQueryMode {
  if (value === undefined || QUERY_MODES.includes(value as StoryQueryMode)) {
    return (value as StoryQueryMode | undefined) ?? 'live';
  }
  throw new Error(`Unknown convexQueries mode: ${JSON.stringify(value)}`);
}

/** The storybook viewer, unless a story names another (`identity`) or none (`identity: null`). */
export function storyViewer(parameters: Record<string, unknown>, fallback: WorkerIdentity): WorkerIdentity | null {
  return parameters.identity === undefined ? fallback : (parameters.identity as WorkerIdentity | null);
}

/**
 * The addon's `convex` parameter, worked out from a story's own parameters.
 * A story with no `database` gets a client that is signed in and hears no answer, as Storybook's Convex stand-ins always behaved.
 */
export function storybookConvexOptions(
  parameters: Record<string, unknown>,
  fallback: WorkerIdentity
): ConvexStoryOptions {
  const database = parameters.database as DatabaseDefinition | undefined;
  const queryMode = storyQueryMode(parameters.convexQueries);
  if (!database) {
    return { inert: true };
  }
  const identity = storyViewer(parameters, fallback);
  return {
    database: addonDatabase(database.create()),
    identity: identity ? addonIdentity(identity) : null,
    now: STORYBOOK_NOW,
    elapsed: database.elapsedMs ?? 0,
    env: database.discordVoice ? DISCORD_VOICE_ENV : {},
    ...(queryMode === 'live' ? {} : { queryMode }),
  };
}

type Call<Kind extends 'query' | 'mutation' | 'action'> = FunctionReference<Kind>;

/** A story's database, as stories and the app's `db` stand-in call it: as a given viewer, or anonymously when none is given. */
export class StorybookDatabaseClient {
  private readonly resolved = new Map<string, Promise<string>>();

  constructor(readonly backend: StoryBackend) {}

  query = async <Query extends Call<'query'>>(fn: Query, args: FunctionArgs<Query>, identity?: WorkerIdentity) =>
    (await this.backend.query(fn, args, {
      identity: identity ? addonIdentity(identity) : null,
    })) as FunctionReturnType<Query>;

  mutation = async <Mutation extends Call<'mutation'>>(
    fn: Mutation,
    args: FunctionArgs<Mutation>,
    identity?: WorkerIdentity
  ) =>
    (await this.backend.mutation(fn, args, {
      identity: identity ? addonIdentity(identity) : null,
    })) as FunctionReturnType<Mutation>;

  action = async <Action extends Call<'action'>>(fn: Action, args: FunctionArgs<Action>, identity?: WorkerIdentity) =>
    (await this.backend.action(fn, args, {
      identity: identity ? addonIdentity(identity) : null,
    })) as FunctionReturnType<Action>;

  /** Seeds the database afresh with `seed`; the page stays open and its queries answer from the new rows. */
  reset = async (seed?: SeedDocument[]) => {
    this.resolved.clear();
    await this.backend.reset(seed ? addonDatabase(seed) : undefined);
  };

  /** A seed reference resolved to its id or text. The promise is kept per reference so `use()` reads one thenable. */
  resolve = (reference: SeedReference): Promise<string> => {
    const key = `${reference.$seedRef}\n${reference.$seedText ?? ''}`;
    let pending = this.resolved.get(key);
    if (!pending) {
      pending = Promise.resolve(this.backend.resolveArgs(reference) as unknown as string);
      this.resolved.set(key, pending);
    }
    return pending;
  };
}

const clients = new WeakMap<StoryBackend, StorybookDatabaseClient>();

function storybookDatabaseClient(backend: StoryBackend): StorybookDatabaseClient {
  let client = clients.get(backend);
  if (!client) {
    client = new StorybookDatabaseClient(backend);
    clients.set(backend, client);
  }
  return client;
}

/* Route loaders read through the application's `db`, which answers from the story's database as the story's viewer. */
export function answerApplicationDb(backend: StoryBackend, identity: WorkerIdentity | null) {
  const client = storybookDatabaseClient(backend);
  const viewer = identity ?? undefined;
  mocked(applicationDb.action).mockImplementation(((fn, args) =>
    client.action(fn, args, viewer)) as typeof applicationDb.action);
  mocked(applicationDb.query).mockImplementation(((fn, args) =>
    client.query(fn, args, viewer)) as typeof applicationDb.query);
  mocked(applicationDb.mutation).mockImplementation(((fn, args) =>
    client.mutation(fn, args, viewer)) as typeof applicationDb.mutation);
}

export function useStorybookDatabaseClient() {
  return storybookDatabaseClient(useStoryConvex());
}

/** The story's ConvexReactClient, which Convex's own hooks call: a story watches the page's mutations here. */
export function useStorybookConvexClient() {
  return useStoryConvex().client;
}

/** Seeds the story's database afresh; the page stays open. */
export function useStorybookDatabaseReset() {
  const backend = useStoryConvex();
  return async () => {
    const client = storybookDatabaseClient(backend);
    await client.reset();
    return client;
  };
}
