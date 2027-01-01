import type { StoryContext } from '@storybook/tanstack-react';
import { ConvexProviderWithAuth, ConvexReactClient } from 'convex/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { mocked } from 'storybook/test';

import { db as applicationDb } from '../core';
import type { DatabaseDefinition } from './database';
import type { SeedReference, StoryQueryMode, WorkerIdentity } from './protocol';
import type { ConvexStorybookWorker } from './runtime';
import { ConvexStorybookWorkerClient } from './runtime';
import { inertSocketClass, storyToken } from './storySocket';

type StorybookDatabaseSession = {
  client: ConvexStorybookWorkerClient;
  convex: ConvexReactClient;
  reset: () => Promise<ConvexStorybookWorkerClient>;
};

const StorybookDatabaseContext = createContext<StorybookDatabaseSession | null>(null);

/*
 * Booting a worker loads every Convex module and costs most of a second, while reseeding one costs a fraction of that.
 * So a retired worker waits here for the next story, which reseeds it with its own database.
 * Each story gets a fresh session on the worker and the last story's session is revoked, so a late call from it fails instead of reaching the next story's database.
 * Stories shown together, as on a docs page, each take a worker of their own.
 */
const idleWorkers: ConvexStorybookWorker[] = [];
const IDLE_WORKER_LIMIT = 2;

async function startWorker(database: DatabaseDefinition, signal?: AbortSignal) {
  const client = new ConvexStorybookWorkerClient(idleWorkers.shift());
  const abandoned = () => client.terminate();
  signal?.addEventListener('abort', abandoned, { once: true });
  try {
    signal?.throwIfAborted();
    await client.reset(database.create(), database.elapsedMs, database.discordVoice);
    signal?.throwIfAborted();
    return client;
  } catch (error) {
    client.terminate();
    throw error;
  } finally {
    signal?.removeEventListener('abort', abandoned);
  }
}

/* Database startup and generated route addresses belong to setup, before an interaction's first assertion. */
export async function loadStorybookDatabase({
  parameters,
  args,
  abortSignal,
}: Pick<StoryContext, 'parameters' | 'args' | 'abortSignal'>) {
  const database = parameters.database as DatabaseDefinition | undefined;
  if (!database) {
    return {};
  }
  const client = await startWorker(database, abortSignal);
  const abandoned = () => client.terminate();
  abortSignal.addEventListener('abort', abandoned, { once: true });
  try {
    const path: unknown = args.path;
    if (typeof path === 'object' && path !== null && '$seedRef' in path) {
      await client.resolve(path as SeedReference);
    }
    abortSignal.throwIfAborted();
    return {
      storybookDatabase: {
        key: crypto.randomUUID(),
        database,
        client,
        claim: () => abortSignal.removeEventListener('abort', abandoned),
      },
    };
  } catch (error) {
    abortSignal.removeEventListener('abort', abandoned);
    client.terminate();
    throw error;
  }
}

/* A worker still busy after this long, such as one stuck on an action that never answers, would stall the next story's reseed, so it is stopped instead. */
const RETIRE_IDLE_MS = 2000;

function retireWorker(client: ConvexStorybookWorkerClient | null) {
  if (!client) {
    return;
  }
  const worker = client.retire();
  const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), RETIRE_IDLE_MS));
  void Promise.race([worker.request({ operation: 'ping' }).then(() => true), timeout]).then(
    (idle) => {
      if (idle && worker.healthy && idleWorkers.length < IDLE_WORKER_LIMIT) {
        idleWorkers.push(worker);
      } else {
        worker.terminate();
      }
    },
    () => worker.terminate()
  );
}

/* The story's sign-in as Convex's auth provider reports it, so `useConvexAuth` and the client's auth follow the story's identity. */
function useStoryAuth(identity: WorkerIdentity | undefined) {
  return useMemo(() => {
    const token = identity ? storyToken(identity) : null;
    const state = {
      isLoading: false,
      isAuthenticated: token !== null,
      fetchAccessToken: async () => token,
    };
    return () => state;
  }, [identity]);
}

export function StorybookDatabaseProvider({
  children,
  identity,
  queries = 'live',
  prepared,
}: Readonly<{
  children: ReactNode;
  identity?: WorkerIdentity;
  /** How the story's Convex client hears its queries (the story's `convexQueries` parameter). */
  queries?: StoryQueryMode;
  prepared: NonNullable<Awaited<ReturnType<typeof loadStorybookDatabase>>['storybookDatabase']>;
}>) {
  const { database } = prepared;
  /* Bumped by every start and every unmount, so a startup that a newer one overtook retires its worker instead of replacing the newer database. */
  const generation = useRef(0);
  const [client, setClient] = useState(prepared.client);
  const convex = useMemo(() => client.connect(identity, queries), [client, identity, queries]);
  const useAuth = useStoryAuth(identity);

  const reset = useCallback(async () => {
    generation.current += 1;
    const started = generation.current;
    const nextClient = await startWorker(database);
    if (started !== generation.current) {
      retireWorker(nextClient);
      throw new Error('The story stopped or restarted before this database started.');
    }
    setClient(nextClient);
    return nextClient;
  }, [database]);

  useEffect(() => {
    prepared.claim();
    return () => {
      generation.current += 1;
    };
  }, [prepared]);

  /* A client the story has moved off (another identity or query mode) closes, as the session's last ones do when it retires. */
  useEffect(() => () => client.release(convex), [client, convex]);

  /* The previous client is retired only once the tree has moved off it, so no rendered query is left asking a worker that another story may already be reseeding. */
  useEffect(() => {
    return () => retireWorker(client);
  }, [client]);

  /* Route loaders read through the application's `db`, which answers from the same database as the story's identity. */
  mocked(applicationDb.action).mockImplementation(((fn, args) =>
    client.action(fn, args, identity)) as typeof applicationDb.action);
  mocked(applicationDb.query).mockImplementation(((fn, args) =>
    client.query(fn, args, identity)) as typeof applicationDb.query);
  mocked(applicationDb.mutation).mockImplementation(((fn, args) =>
    client.mutation(fn, args, identity)) as typeof applicationDb.mutation);

  return (
    <StorybookDatabaseContext.Provider value={{ client, convex, reset }}>
      <ConvexProviderWithAuth client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithAuth>
    </StorybookDatabaseContext.Provider>
  );
}

/*
 * A story with no database still renders Convex's hooks: its client signs in as a viewer, hears no answer to any query,
 * and has every mutation and action refused.
 */
const inertAuth = { isLoading: false, isAuthenticated: true, fetchAccessToken: async () => 'storybook' };
const useInertAuth = () => inertAuth;
const pendingClose = new WeakMap<ConvexReactClient, ReturnType<typeof setTimeout>>();

export function InertConvexProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [client] = useState(
    () =>
      new ConvexReactClient('https://storybook.invalid', {
        webSocketConstructor: inertSocketClass(),
        skipConvexDeploymentUrlCheck: true,
        unsavedChangesWarning: false,
      })
  );
  /* Closed once the story has really gone: a remount straight after an unmount (React's strict mode) keeps it. */
  useEffect(() => {
    clearTimeout(pendingClose.get(client));
    return () => {
      pendingClose.set(
        client,
        setTimeout(() => void client.close(), 0)
      );
    };
  }, [client]);
  return (
    <ConvexProviderWithAuth client={client} useAuth={useInertAuth}>
      {children}
    </ConvexProviderWithAuth>
  );
}

export function useStorybookDatabaseReset() {
  const session = useContext(StorybookDatabaseContext);
  if (!session) {
    throw new Error('The story has no browser-local Convex database.');
  }
  return session.reset;
}

export function useStorybookDatabaseClient() {
  const session = useContext(StorybookDatabaseContext);
  if (!session) {
    throw new Error('The story has no browser-local Convex database.');
  }
  return session.client;
}

/** The story's ConvexReactClient, which Convex's own hooks call: a story watches the page's mutations here. */
export function useStorybookConvexClient() {
  const session = useContext(StorybookDatabaseContext);
  if (!session) {
    throw new Error('The story has no browser-local Convex database.');
  }
  return session.convex;
}
