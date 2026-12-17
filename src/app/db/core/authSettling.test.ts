// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import { ConvexReactClient } from 'convex/react';
import type * as ConvexReact from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { storedAuthTokenKey } from '@db/playTables';

/* `@db/core` builds its client as it loads, from the deployment address, which a unit test has none of. */
vi.hoisted(() => vi.stubEnv('VITE_CONVEX_URL', 'https://unit-test.convex.cloud'));

/* What the auth provider reports to the root; only the release under test reads it. */
const providerAuth = vi.hoisted(() => ({ current: { isLoading: true, isAuthenticated: false } }));
vi.mock('convex/react', async (importOriginal) => ({
  ...(await importOriginal<typeof ConvexReact>()),
  useConvexAuth: () => providerAuth.current,
}));

const session = makeFunctionReference<'query', Record<string, never>>('profiles:session');

/* Loads `@db/core` afresh, so it reads the stored sign-in as a reload would, with the deployment's own watch and auth replaced. */
async function reload(storedToken: string | null) {
  vi.resetModules();
  localStorage.clear();
  if (storedToken !== null) {
    localStorage.setItem(storedAuthTokenKey(), storedToken);
  }
  let deliver = () => {};
  let answer: unknown;
  vi.spyOn(ConvexReactClient.prototype, 'watchQuery').mockImplementation(() => ({
    onUpdate: (callback: () => void) => {
      deliver = callback;
      return () => {};
    },
    localQueryResult: () => answer,
    localQueryLogs: () => undefined,
    journal: () => undefined,
  }));
  let reportAuth: (isAuthenticated: boolean) => void = () => {};
  vi.spyOn(ConvexReactClient.prototype, 'setAuth').mockImplementation((_fetchToken, onChange) => {
    reportAuth = onChange ?? (() => {});
  });
  const { convex, useReleaseHoldWhenSignedOut } = await import('./index');
  return {
    convex,
    /* Renders the root's release with the provider in the given state, then lets settling finish. */
    releaseSignedOut: async (state: { isLoading: boolean; isAuthenticated: boolean }) => {
      providerAuth.current = state;
      renderHook(() => useReleaseHoldWhenSignedOut());
      await Promise.resolve();
    },
    answerWith: (next: unknown) => {
      answer = next;
      deliver();
    },
    confirm: (isAuthenticated: boolean) => reportAuth(isAuthenticated),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('query answers while a stored sign-in reaches Convex', () => {
  test('a reload with a stored sign-in shows no answer until Convex confirms it, then the signed-in one', async () => {
    const { convex, answerWith, confirm } = await reload('stored-jwt');
    const watch = convex.watchQuery(session, {});
    const update = vi.fn();
    watch.onUpdate(update);
    answerWith({ userId: null, profile: null });
    expect(watch.localQueryResult()).toBeUndefined();
    expect(update).not.toHaveBeenCalled();
    convex.setAuth(
      async () => 'stored-jwt',
      () => {}
    );
    /* Convex reports the confirmation before it applies that transition's signed-in answer. */
    confirm(true);
    answerWith({ userId: 'user-1', profile: null });
    expect(update).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(update).toHaveBeenCalledTimes(1);
    expect(watch.localQueryResult()).toEqual({ userId: 'user-1', profile: null });
  });

  test.each([
    { when: 'its signed-out answer was held back', answeredBeforeSettling: true },
    { when: 'it has no answer yet at settling', answeredBeforeSettling: false },
  ])('a one-off read waits for the signed-in answer when $when', async ({ answeredBeforeSettling }) => {
    const { convex, answerWith, confirm } = await reload('stored-jwt');
    const read = convex.query(session, {});
    if (answeredBeforeSettling) {
      answerWith({ userId: null, profile: null });
    }
    convex.setAuth(
      async () => 'stored-jwt',
      () => {}
    );
    confirm(true);
    if (!answeredBeforeSettling) {
      await Promise.resolve();
    }
    answerWith({ userId: 'user-1', profile: null });
    await expect(read).resolves.toEqual({ userId: 'user-1', profile: null });
  });

  test('a one-off read of an answer already there waits for settling, then resolves without a further change', async () => {
    const { convex, answerWith, confirm } = await reload('stored-jwt');
    answerWith({ userId: 'user-1', profile: null });
    const read = convex.query(session, {});
    const resolved = vi.fn();
    void read.then(resolved);
    await Promise.resolve();
    expect(resolved).not.toHaveBeenCalled();
    convex.setAuth(
      async () => 'stored-jwt',
      () => {}
    );
    confirm(true);
    await expect(read).resolves.toEqual({ userId: 'user-1', profile: null });
  });

  test('a stored sign-in gone before the provider reads it releases the hold once the provider settles signed out', async () => {
    const { convex, answerWith, releaseSignedOut } = await reload('removed-jwt');
    const watch = convex.watchQuery(session, {});
    const update = vi.fn();
    watch.onUpdate(update);
    answerWith({ userId: null, profile: null });
    expect(watch.localQueryResult()).toBeUndefined();
    await releaseSignedOut({ isLoading: true, isAuthenticated: false });
    expect(watch.localQueryResult()).toBeUndefined();
    await releaseSignedOut({ isLoading: false, isAuthenticated: false });
    expect(update).toHaveBeenCalledTimes(1);
    expect(watch.localQueryResult()).toEqual({ userId: null, profile: null });
  });

  test('a refused stored sign-in lets the signed-out answer through', async () => {
    const { convex, answerWith, confirm } = await reload('expired-jwt');
    const watch = convex.watchQuery(session, {});
    watch.onUpdate(() => {});
    answerWith({ userId: null, profile: null });
    convex.setAuth(
      async () => null,
      () => {}
    );
    confirm(false);
    await Promise.resolve();
    expect(watch.localQueryResult()).toEqual({ userId: null, profile: null });
  });

  test('a browser with no stored sign-in never waits', async () => {
    const { convex, answerWith } = await reload(null);
    const watch = convex.watchQuery(session, {});
    const update = vi.fn();
    watch.onUpdate(update);
    answerWith({ userId: null, profile: null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(watch.localQueryResult()).toEqual({ userId: null, profile: null });
  });
});
