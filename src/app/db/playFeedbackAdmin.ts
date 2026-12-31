import type { FunctionReturnType } from 'convex/server';

import { useLiveMutation, useLivePaginatedQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';

const PAGE_SIZE = 25;

export type PlayFeedback = FunctionReturnType<typeof api.playFeedback.list>['page'][number];

/** Everything players sent, newest first. Mount it only for an admin: the query refuses everyone else. */
export function usePlayFeedbackList() {
  const { results, status, loadMore } = useLivePaginatedQuery(
    api.playFeedback.list,
    {},
    { initialNumItems: PAGE_SIZE }
  );
  return {
    feedback: status === 'LoadingFirstPage' ? undefined : results,
    hasMore: status === 'CanLoadMore' || status === 'LoadingMore',
    loadingMore: status === 'LoadingMore',
    loadMore: () => loadMore(PAGE_SIZE),
  };
}

export function useRemovePlayFeedback() {
  return useLiveMutation<{ feedbackId: Id<'play_feedback'> }, null>(api.playFeedback.remove);
}
