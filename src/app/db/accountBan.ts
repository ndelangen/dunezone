import { useConvexAuth } from 'convex/react';
import { useSyncExternalStore } from 'react';

import { storedAuthToken } from '@db/playTables';
import { useLiveQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';

/*
 * Its own module because the root route reads it on every page: `@db/profiles` also brings the faction schemas and
 * the asset id lists, which only profile pages need.
 */

const noHydrationEvents = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Whether the account's access state is still settling, and whether it is banned.
 * The root swaps the page only for a ban;
 * pages that must not act before access is known (a reloaded Play table) wait on `pending` themselves.
 * Convex Auth reports loading on every first client render, even for a browser that holds no token, so only a stored token makes that wait count.
 */
export function useAccountBanState() {
  const hydrated = useSyncExternalStore(noHydrationEvents, hydratedSnapshot, serverSnapshot);
  const auth = useConvexAuth();
  const session = useLiveQuery(api.profiles.session, {});
  return {
    pending:
      hydrated && ((auth.isLoading && storedAuthToken() !== null) || (auth.isAuthenticated && session === undefined)),
    banned: session?.isBanned ?? false,
  };
}
