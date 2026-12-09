import { ConvexHttpClient } from 'convex/browser';
import { ConvexReactClient, useConvexAuth } from 'convex/react';
import type { FunctionArgs, FunctionReference, FunctionReturnType } from 'convex/server';
import { useEffect } from 'react';

import { storedAuthToken } from '@db/playTables';

import { edgeCachedFetch } from './edgeQueryCache';
import { keepWarm, LOADER_HOLD_MS, releaseAllHolds } from './warm';

/*
 * A reload that holds a stored sign-in subscribes its page queries before the auth provider hands that sign-in to Convex,
 * so the first answers can be the signed-out ones: a login offer or a "Sign in" button that flashes before the real page.
 * Until Convex confirms or refuses the stored sign-in, every watch reads as still loading and its updates wait;
 * the page itself stays on screen throughout. A browser with no stored sign-in never waits.
 */
let settling = typeof window !== 'undefined' && storedAuthToken() !== null;
const waiting = new Set<() => void>();

/* Convex reports the auth change before it applies the same transition's re-run answers, so the waiting watches read after it. */
function settle() {
  queueMicrotask(() => {
    if (!settling) {
      return;
    }
    settling = false;
    const callbacks = [...waiting];
    waiting.clear();
    for (const callback of callbacks) {
      callback();
    }
  });
}

/**
 * Releases the hold once the auth provider settles signed out.
 * A stored sign-in that is gone by the time the provider reads it (another tab signed out) resolves signed out without the provider calling `setAuth` or `clearAuth`, so the root reports that answer here.
 * While the provider is still loading, the hold stays.
 */
export function useReleaseHoldWhenSignedOut() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const signedOut = !isLoading && !isAuthenticated;
  useEffect(() => {
    if (signedOut) {
      settle();
    }
  }, [signedOut]);
}

type HeldWatch = { onUpdate: (callback: () => void) => () => void; localQueryResult: () => unknown };

/* An answer that is an error throws when read; it still counts as an answer. */
function hasAnswer(watch: HeldWatch) {
  try {
    return watch.localQueryResult() !== undefined;
  } catch {
    return true;
  }
}

function holdWhileSettling<Watch extends HeldWatch>(watch: Watch): Watch {
  return {
    ...watch,
    localQueryResult: () => (settling ? undefined : watch.localQueryResult()),
    onUpdate: (callback: () => void) => {
      if (!settling) {
        return watch.onUpdate(callback);
      }
      /*
       * Only an answer held back is replayed at settling: one that arrives while settling, or one already there when this subscribed,
       * which Convex would not announce again. A watch with no answer yet hears its first one as usual.
       */
      const replay = () => callback();
      if (hasAnswer(watch)) {
        waiting.add(replay);
      }
      const unsubscribe = watch.onUpdate(() => {
        if (settling) {
          waiting.add(replay);
        } else {
          callback();
        }
      });
      return () => {
        waiting.delete(replay);
        unsubscribe();
      };
    },
  };
}

/* Sign-in and sign-out drop every held query first, so a loader never reuses a private result held for the identity before. */
class HoldingConvexClient extends ConvexReactClient {
  constructor(...args: ConstructorParameters<typeof ConvexReactClient>) {
    super(...args);
    /* Both watches are wrapped where they exist: Storybook stands in a client double without them. Paginated lists subscribe through a watch Convex leaves out of its public types. */
    const watches = this as unknown as Record<
      'watchQuery' | 'watchPaginatedQuery',
      ((...watchArgs: unknown[]) => HeldWatch) | undefined
    >;
    for (const name of ['watchQuery', 'watchPaginatedQuery'] as const) {
      const watch = watches[name]?.bind(this);
      if (watch) {
        watches[name] = (...watchArgs: unknown[]) => holdWhileSettling(watch(...watchArgs));
      }
    }
  }

  override setAuth(...[fetchToken, onChange, ...rest]: Parameters<ConvexReactClient['setAuth']>) {
    releaseAllHolds();
    super.setAuth(
      fetchToken,
      (isAuthenticated) => {
        settle();
        onChange?.(isAuthenticated);
      },
      ...rest
    );
  }

  override clearAuth() {
    releaseAllHolds();
    settle();
    super.clearAuth();
  }
}

const convexUrl = import.meta.env.VITE_CONVEX_URL!;
export const convex: ConvexReactClient = new HoldingConvexClient(convexUrl);

/*
 * A sandbox, such as a creator tutorial's in-memory database, answers in place of the deployment while it is open,
 * so the loaders of the pages it shows read and write its rows, never the deployment's.
 */
type SandboxBackend = Pick<ConvexReactClient, 'query' | 'mutation' | 'action'>;
let sandbox: SandboxBackend | null = null;

/** Sends `db` to `backend` until the returned function is called. */
export function enterSandbox(backend: SandboxBackend): () => void {
  sandbox = backend;
  return () => {
    if (sandbox === backend) {
      sandbox = null;
    }
  };
}

/** Server reads never share the browser's authenticated client or open a WebSocket. */
function convexBackendForDb(): SandboxBackend | ConvexHttpClient {
  if (sandbox) {
    return sandbox;
  }
  if (!import.meta.env.SSR) {
    return convex;
  }
  /* Anonymous server reads share answers through the edge for a while (edgeQueryCache.ts). */
  return new ConvexHttpClient(convexUrl, {
    logger: false,
    fetch: edgeCachedFetch() as typeof fetch,
  });
}

export const db = {
  action: async <Action extends FunctionReference<'action'>>(
    fn: Action,
    args: FunctionArgs<Action>
  ): Promise<FunctionReturnType<Action>> => {
    return await convexBackendForDb().action(fn, args as never);
  },
  /** `hold: false` skips the browser-side hold, for arguments that change as someone types. */
  query: async <Query extends FunctionReference<'query'>>(
    fn: Query,
    args: FunctionArgs<Query>,
    options?: { hold?: boolean }
  ): Promise<FunctionReturnType<Query>> => {
    if (sandbox) {
      return await sandbox.query(fn, args as never);
    }
    if (import.meta.env.SSR) {
      const { getResponseHeader, setResponseHeader } = await import('@tanstack/react-start/server');
      const queries = Number(getResponseHeader('X-Public-Metadata-Queries') ?? 0);
      setResponseHeader('X-Public-Metadata-Queries', String(queries + 1));
    }
    /* The hold goes in before the read, so the read answers from it rather than opening and dropping a subscription of its own. */
    if (!import.meta.env.SSR && (options?.hold ?? true)) {
      keepWarm(convex, fn, args, LOADER_HOLD_MS);
    }
    return await convexBackendForDb().query(fn, args as never);
  },
  mutation: async <Mutation extends FunctionReference<'mutation'>>(
    fn: Mutation,
    args: FunctionArgs<Mutation>
  ): Promise<FunctionReturnType<Mutation>> => {
    const backend = convexBackendForDb();
    return await backend.mutation(fn, args as never);
  },
};
