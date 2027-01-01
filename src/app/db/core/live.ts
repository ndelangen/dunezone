import { useConvex, useMutation as useConvexMutation, usePaginatedQuery, useQueries, useQuery } from 'convex/react';
import type {
  OptionalRestArgsOrSkip,
  PaginatedQueryArgs,
  PaginatedQueryReference,
  UsePaginatedQueryReturnType,
} from 'convex/react';
import { getFunctionName, makeFunctionReference } from 'convex/server';
import type { FunctionArgs, FunctionReference, FunctionReturnType } from 'convex/server';
import { convexToJson, jsonToConvex } from 'convex/values';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { keepWarm, PAGE_HOLD_MS } from './warm';

type MutationOptions<TResult, TVariables> = {
  onSuccess?: (data: TResult, variables: TVariables) => void;
  onError?: (error: Error, variables: TVariables) => void;
  onSettled?: (data: TResult | undefined, error: Error | null, variables: TVariables) => void;
};

export type LiveQueryResult<TData> = {
  data: TData | undefined;
  isPending: boolean;
  isLoading: boolean;
};

export type LiveMutationResult<TVariables, TResult> = {
  mutate: (variables: TVariables, options?: MutationOptions<TResult, TVariables>) => void;
  mutateAsync: (variables: TVariables) => Promise<TResult>;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  data: TResult | undefined;
  reset: () => void;
};

/**
 * A Convex subscription's value in the shape the pages read.
 *
 * Waiting is the only state it reports, because it is the only one it can: a live query that fails throws to the route's catch boundary rather than returning, which is why `isError` and `error` were struck from the result type (#732).
 * `isPending` and `isLoading` are the same answer under two names, kept because callers read both.
 *
 * There is no `enabled` argument and there was never a caller for one: every one of the twenty-two call sites passed the literal `true`, so the flag only ever ANDed with a constant.
 * A subscription that should not run is not disabled here, it is not mounted, which is the contract Pickers already follow.
 * The one exception is `useFallbackQuery` below, for a subscription that only opens when a cheaper source has missed.
 */
export function toLiveQueryResult<TData>(
  liveData: TData | undefined,
  initialData?: () => TData | undefined
): LiveQueryResult<TData> {
  /* Strictly undefined, never `??`: a query that answers null has settled, and collapsing that null
     would report "settled with no data", which is the state every session gate reads as signed-in.
     Only the not-yet-answered subscription may fall back to the loader's seed. */
  const data = liveData === undefined ? initialData?.() : liveData;
  return {
    data,
    isPending: liveData === undefined,
    isLoading: liveData === undefined,
  };
}

/**
 * A page query's live subscription that stays warm for a while after the page lets go of it, so going back to the page, or a loader for it, answers from the browser instead of the server.
 * Use plain `useQuery`, or `hold: false`, for arguments that change as someone types;
 * each value would otherwise stay subscribed.
 */
export function useLiveQuery<Query extends FunctionReference<'query'>>(
  query: Query,
  args: FunctionArgs<Query>,
  options?: { hold?: boolean }
): FunctionReturnType<Query> | undefined {
  useWarmHold(query, args, options?.hold ?? true);
  return useQuery(query, args);
}

/**
 * A page query, held warm like `useLiveQuery`, whose answer stays in place through a failed re-run.
 *
 * A failure before the first answer still throws to the route's catch boundary.
 * Once the page has an answer for these arguments, a re-run that fails (a function timeout on a busy deployment) keeps that answer until the next re-run, so what the page mounted on it, such as a live game table and its socket, is not torn down by one failed execution.
 * The server's next answer, success or refusal, replaces it.
 */
export function useHeldLiveQuery<Query extends FunctionReference<'query'>>(
  query: Query,
  args: FunctionArgs<Query>
): FunctionReturnType<Query> | undefined {
  const { key, subscription } = useWarmHold(query, args);
  const [held, setHeld] = useState<{ key: string; data: FunctionReturnType<Query> } | null>(null);
  /* Convex tracks the request object's identity in its subscription state. A fresh map schedules
     another render before commit, even when the answer is still pending. */
  const queries = useMemo(() => ({ held: subscription }), [subscription]);
  const result = useQueries(queries).held as FunctionReturnType<Query> | Error | undefined;
  if (result instanceof Error) {
    if (held?.key === key) {
      return held.data;
    }
    throw result;
  }
  if (result !== undefined && (held?.key !== key || held.data !== result)) {
    setHeld({ key, data: result });
  }
  return result;
}

/**
 * A paginated page query whose first page is one cached answer for every visitor.
 *
 * `usePaginatedQuery` adds a per-tab counter to `paginationOpts` on purpose, as a cache-buster, so its answers never match the route loader's read of the same first page and rarely match another visitor's.
 * Here the first page is a plain held subscription with exactly the loader's arguments (`numItems`, `cursor: null`), which the server render, the hydrated page and every other visitor share until something it read changes.
 * Pagination starts only when someone loads more: `usePaginatedQuery` then reads the first page once more and the asked-for page after it, and the shared first page stays on screen until they arrive.
 */
export function useLivePaginatedQuery<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query>,
  options: { initialNumItems: number }
): UsePaginatedQueryReturnType<Query> {
  type Result = FunctionReturnType<Query>;
  const { initialNumItems } = options;
  const firstArgs = { ...args, paginationOpts: { numItems: initialNumItems, cursor: null } } as FunctionArgs<Query>;
  const { key, subscription } = useWarmHold(query, firstArgs);
  /*
   * The arguments that handed over to pagination, and how many more items the "load more" that did it asked for.
   * Another address, or coming back to this one, starts on the shared first page again.
   */
  const [expansion, setExpansion] = useState<{ key: string; more: number | null } | null>(null);
  if (expansion !== null && expansion.key !== key) {
    setExpansion(null);
  }
  const expanded = expansion?.key === key;
  const paginated = usePaginatedQuery(query, expanded ? args : 'skip', { initialNumItems });
  const paginating = expanded && paginated.status !== 'LoadingFirstPage';
  /*
   * The page the "load more" asked for follows once pagination has its own first page, and only once per handover.
   * A first range that pagination had to split arrives as two ranges, so the request keys on the handover, not on a range count.
   */
  const handover = expanded && expansion?.more != null ? expansion : null;
  const status = paginated.status;
  const loadPaginated = paginated.loadMore;
  const requested = useRef<unknown>(null);
  useEffect(() => {
    if (handover?.more != null && status === 'CanLoadMore' && requested.current !== handover) {
      requested.current = handover;
      loadPaginated(handover.more);
    }
  }, [handover, status, loadPaginated]);
  /* Until that request lands, the lone first range reads as still loading more. */
  const awaitingMore = handover !== null && status === 'CanLoadMore' && paginated.results.length === 1;
  const first = useQuery(subscription.query, paginating ? 'skip' : subscription.args) as Result | undefined;
  /*
   * Defensive: a first page that grew past what one read may scan could come back cut short and ask to be split.
   * Only `usePaginatedQuery` can split it, so the hook would hand over to it and keep the last whole answer on screen meanwhile.
   * A re-run reads up to the page's journalled end, so the backend is not expected to send this for a plain subscription.
   */
  const [whole, setWhole] = useState<{ key: string; data: Result } | null>(null);
  const splitRequired = first?.pageStatus === 'SplitRequired';
  if (first !== undefined && !splitRequired && (whole?.key !== key || whole.data !== first)) {
    setWhole({ key, data: first });
  }
  if (splitRequired && !expanded) {
    setExpansion({ key, more: null });
  }
  if (paginating) {
    /* Pagination splitting its own first range has nothing to show yet, so the last whole answer stays. */
    if (status === 'LoadingMore' && paginated.results.length === 0 && whole?.key === key) {
      const results = whole.data.page as UsePaginatedQueryReturnType<Query>['results'];
      return { results, loadMore: paginated.loadMore, status: 'LoadingMore', isLoading: true };
    }
    return awaitingMore ? { ...paginated, status: 'LoadingMore', isLoading: true } : paginated;
  }
  const shown = splitRequired ? (whole?.key === key ? whole.data : undefined) : first;
  const results = (shown?.page ?? []) as UsePaginatedQueryReturnType<Query>['results'];
  const loadMore = (numItems: number) => {
    if (first !== undefined && !first.isDone && !expanded) {
      setExpansion({ key, more: numItems });
    }
  };
  if (expanded || splitRequired) {
    return shown === undefined
      ? { results, loadMore, status: 'LoadingFirstPage', isLoading: true }
      : { results, loadMore, status: 'LoadingMore', isLoading: true };
  }
  if (first === undefined) {
    return { results, loadMore, status: 'LoadingFirstPage', isLoading: true };
  }
  return first.isDone
    ? { results, loadMore, status: 'Exhausted', isLoading: false }
    : { results, loadMore, status: 'CanLoadMore', isLoading: false };
}

/** Holds a page query warm after its page lets go of it, and returns its stable subscription and key. */
function useWarmHold<Query extends FunctionReference<'query'>>(query: Query, args: FunctionArgs<Query>, hold = true) {
  const client = useConvex();
  const name = getFunctionName(query);
  const serializedArgs = JSON.stringify(convexToJson(args));
  const subscription = useMemo(
    () => ({
      query: makeFunctionReference<'query'>(name),
      args: jsonToConvex(JSON.parse(serializedArgs)) as FunctionArgs<Query>,
    }),
    [name, serializedArgs]
  );
  const key = JSON.stringify([name, convexToJson(args)]);
  /* Take the hold before the subscription lets go, so the query never drops between pages. */
  useEffect(() => {
    if (!hold) {
      return undefined;
    }
    keepWarm(client, subscription.query, subscription.args, PAGE_HOLD_MS);
    return () => keepWarm(client, subscription.query, subscription.args, PAGE_HOLD_MS);
  }, [client, subscription, hold]);
  return { key, subscription };
}

export function useLiveMutation<TVariables, TResult>(
  mutationRef: FunctionReference<'mutation'>
): LiveMutationResult<TVariables, TResult> {
  const mutateRef = useConvexMutation(mutationRef);
  const operation = useCallback(
    async (variables: TVariables) => (await mutateRef(variables as never)) as TResult,
    [mutateRef]
  );
  return useLiveOperation(operation);
}

/** Keeps one pending and result state across a doorway operation that may prepare data before its mutation. */
export function useLiveOperation<TVariables, TResult>(
  operation: (variables: TVariables) => Promise<TResult>
): LiveMutationResult<TVariables, TResult> {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<TResult | undefined>(undefined);

  const mutateAsync = useCallback(
    async (variables: TVariables): Promise<TResult> => {
      setIsPending(true);
      setError(null);
      try {
        const result = await operation(variables);
        setData(result);
        setIsPending(false);
        return result;
      } catch (err) {
        const normalized = err instanceof Error ? err : new Error(String(err));
        setError(normalized);
        setIsPending(false);
        throw normalized;
      }
    },
    [operation]
  );

  const mutate = useCallback(
    (variables: TVariables, options?: MutationOptions<TResult, TVariables>) => {
      void mutateAsync(variables)
        .then((result) => {
          options?.onSuccess?.(result, variables);
          options?.onSettled?.(result, null, variables);
        })
        .catch((err: Error) => {
          options?.onError?.(err, variables);
          options?.onSettled?.(undefined, err, variables);
        });
    },
    [mutateAsync]
  );

  const reset = useCallback(() => {
    setIsPending(false);
    setError(null);
    setData(undefined);
  }, []);

  return {
    mutate,
    mutateAsync,
    isPending,
    isError: error != null,
    error,
    data,
    reset,
  };
}

/** Adapts one live mutation at the data doorway while preserving its loading, error, callback, and reset behavior. */
export function useMappedLiveMutation<TVariables, TRawVariables, TRawResult, TResult>(
  mutationRef: FunctionReference<'mutation'>,
  toRawVariables: (variables: TVariables) => TRawVariables,
  fromRawResult: (result: TRawResult) => TResult
): LiveMutationResult<TVariables, TResult> {
  const raw = useLiveMutation<TRawVariables, TRawResult>(mutationRef);
  const { mutate: rawMutate, mutateAsync: rawMutateAsync } = raw;
  const mutateAsync = useCallback(
    async (variables: TVariables) => fromRawResult(await rawMutateAsync(toRawVariables(variables))),
    [fromRawResult, rawMutateAsync, toRawVariables]
  );
  const mutate = useCallback(
    (variables: TVariables, options?: MutationOptions<TResult, TVariables>) => {
      rawMutate(toRawVariables(variables), {
        onSuccess: (result) => options?.onSuccess?.(fromRawResult(result), variables),
        onError: (error) => options?.onError?.(error, variables),
        onSettled: (result, error) =>
          options?.onSettled?.(result === undefined ? undefined : fromRawResult(result), error, variables),
      });
    },
    [fromRawResult, rawMutate, toRawVariables]
  );

  return {
    ...raw,
    data: raw.data === undefined ? undefined : fromRawResult(raw.data),
    mutate,
    mutateAsync,
  };
}

/**
 * A subscription that opens only while `needed` holds, for a hook that answers from somewhere cheaper first (the edge's copy of a revision) and needs Convex only when that has nothing.
 * Domain modules may not pass `'skip'` themselves, and a hook cannot mount a child component, so the fallback comes through here.
 */
export function useFallbackQuery<Query extends FunctionReference<'query'>>(
  query: Query,
  args: FunctionArgs<Query>,
  needed: boolean
): FunctionReturnType<Query> | undefined {
  return useQuery(query, ...((needed ? [args] : ['skip']) as OptionalRestArgsOrSkip<Query>));
}
