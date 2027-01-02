import { useAuthActions } from '@convex-dev/auth/react';
import { BANNED_ACCOUNT_SIGN_IN, INACTIVE_ACCOUNT_SIGN_IN, RECENT_SIGN_IN_REQUIRED } from '@shared/authDestination';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ConvexError } from 'convex/values';
import { useState, useSyncExternalStore } from 'react';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import type { AuthProvider } from '../../../convex/lib/accountMethods';
import { useFallbackQuery } from './core/live';
import { startSteamSignIn } from './steamSignIn';

export const authProviderNames = { google: 'Google', discord: 'Discord', steam: 'Steam' } satisfies Record<
  AuthProvider,
  string
>;

/**
 * Starts a sign-in with a provider.
 * Google and Discord go through Convex Auth's OAuth round trip;
 * Steam's OpenID sign-in leaves for Steam directly and finishes on the Steam return page.
 */
export function useProviderSignIn() {
  const { signIn } = useAuthActions();
  return async (provider: AuthProvider, { redirectTo }: { redirectTo: string }) =>
    provider === 'steam' ? startSteamSignIn(redirectTo) : await signIn(provider, { redirectTo });
}

/** The sign-in methods on offer, read only while `needed`: a local login form replaces the provider buttons and has no use for them. */
export function useSignInProviders(needed: boolean) {
  return useFallbackQuery(api.accounts.providers, {}, needed);
}
/** The methods connected to the reader's account, `null` when signed out, or `undefined` while loading. */
export function useConnectedSignInMethods() {
  return useQuery(api.accounts.connectedMethods, {});
}

export type { AuthProvider } from '../../../convex/lib/accountMethods';
/** The admin accounts page. Choosing a profile or another page changes the arguments, so the last answer stays on screen until the next one arrives rather than the form unmounting into a loading state. */
export function useAccountManagementPage(
  cursor: string | null,
  selectedUserIds: string[],
  failedCursor: string | null = null,
  accountState: 'active' | 'banned' = 'active'
) {
  const page = useQuery(api.accounts.adminPage, {
    paginationOpts: { cursor, numItems: 40 },
    accountState,
    failedPaginationOpts: { cursor: failedCursor, numItems: 20 },
    selectedUserIds: selectedUserIds as Id<'users'>[],
  });
  const [shown, setShown] = useState(page);
  if (page !== undefined && page !== shown) {
    setShown(page);
  }
  const result = page ?? shown;
  return result ? { ...result, isRefreshing: page === undefined } : undefined;
}
export function useMergeAccounts() {
  const mutate = useMutation(api.accounts.merge);
  return (sourceUserId: string, targetUserId: string) =>
    mutate({ sourceUserId: sourceUserId as Id<'users'>, targetUserId: targetUserId as Id<'users'> });
}
export function useResumeAccountMerge() {
  return useMutation(api.accounts.resumeMerge);
}
export function useBeginAuthConnection() {
  return useMutation(api.accounts.beginConnection);
}
export function useDisconnectAuthMethod() {
  return useMutation(api.accounts.disconnect);
}
export function useSignOutEverywhere() {
  return useMutation(api.accounts.signOutEverywhere);
}

export type LinkedAccountResync = FunctionReturnType<typeof api.accountResync.resync>;
/** What one connected sign-in method offers the profile: its name, that name made to fit a display name, and its picture. */
export type LinkedAccountOption = Extract<LinkedAccountResync, { kind: 'choose' }>['options'][number];
/** What the profile took from a method, with the profile as it stands after. */
export type LinkedAccountApplied = Extract<LinkedAccountResync, { kind: 'applied' }>['applied'];

/** Pulls the name and picture from the connected sign-in methods: one method is applied at once, several are offered. */
export function useResyncLinkedAccounts() {
  return useAction(api.accountResync.resync);
}
/** Gives the profile what one chosen method offers, after a resync offered several. */
export function useApplyLinkedAccount() {
  return useMutation(api.accountResync.apply);
}

const subscribeToNothing = () => () => {};

/*
 * Pending sign-ins stay in their starting tab so another tab's callback cannot settle them.
 * Only a successful login saves the browser-wide hint. Signing out keeps that hint.
 */
const STARTED_SIGN_IN_KEY = 'dunezone-sign-in-started';
const LAST_SIGN_IN_KEY = 'dunezone-last-sign-in';

function storedProvider(key: string, pending = false): AuthProvider | null {
  try {
    const value = (pending ? sessionStorage : localStorage).getItem(key);
    return value !== null && Object.hasOwn(authProviderNames, value) ? (value as AuthProvider) : null;
  } catch {
    return null;
  }
}

/** Notes the provider a sign-in is leaving for; storage the browser refuses only loses the hint. */
export function noteSignInStarted(provider: AuthProvider) {
  try {
    sessionStorage.setItem(STARTED_SIGN_IN_KEY, provider);
  } catch {
    /* The hint is a convenience, and sign-in goes ahead without it. */
  }
}

/** Ends the noted sign-in, keeping its provider as the last one used only when it succeeded. */
export function settleStartedSignIn(succeeded: boolean) {
  const provider = storedProvider(STARTED_SIGN_IN_KEY, true);
  try {
    sessionStorage.removeItem(STARTED_SIGN_IN_KEY);
    if (succeeded && provider) {
      localStorage.setItem(LAST_SIGN_IN_KEY, provider);
    }
  } catch {
    /* Storage that cannot be written holds no hint to update. */
  }
}

const lastSignInMethod = () => storedProvider(LAST_SIGN_IN_KEY);

/** The provider this browser last signed in with, or `null` when it has none or the page renders on the server. */
export function useLastSignInMethod(): AuthProvider | null {
  return useSyncExternalStore(subscribeToNothing, lastSignInMethod, () => null);
}
/* The tab that starts a connection holds its token; an address never carries it, so a shared or leaked link cannot confirm someone else's connection. */
const HELD_CONNECTION_KEY = 'dunezone-account-connection';

/** Keeps the token `beginConnection` returned for this tab's sign-in round trip; throws when the browser refuses storage, since the connection could not finish. */
export function holdAuthConnection(token: string) {
  sessionStorage.setItem(HELD_CONNECTION_KEY, token);
}

function heldConnection(): string {
  try {
    return sessionStorage.getItem(HELD_CONNECTION_KEY) ?? '';
  } catch {
    return '';
  }
}

/** The connection this tab started, `''` when it started none, or `undefined` while the page renders on the server. */
export function useHeldAuthConnection(): string | undefined {
  return useSyncExternalStore(subscribeToNothing, heldConnection, () => undefined);
}

export function useAuthConnection(token: string) {
  return useQuery(api.accounts.connection, { token });
}
export function useConfirmAuthConnection() {
  return useMutation(api.accounts.confirmConnection);
}

export function signInFailureReason(error: unknown) {
  const reason = error instanceof ConvexError ? error.data : null;
  if (reason === BANNED_ACCOUNT_SIGN_IN) {
    return 'banned';
  }
  return reason === INACTIVE_ACCOUNT_SIGN_IN ? 'inactive' : 'failed';
}

/** Whether a sign-in method change or an account deletion was refused because this session's sign-in is too old, so signing in again is the way through. */
export function needsRecentSignIn(error: unknown): boolean {
  return error instanceof ConvexError && error.data === RECENT_SIGN_IN_REQUIRED;
}
