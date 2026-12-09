// @vitest-environment jsdom

import { ConvexReactClient } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { storedAuthTokenKey } from '@db/playTables';

/* `@db/core` builds its client as it loads, from the deployment address, which a unit test has none of. */
vi.hoisted(() => vi.stubEnv('VITE_CONVEX_URL', 'https://unit-test.convex.cloud'));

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
  const { convex } = await import('./index');
  return {
    convex,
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

  test('a one-off read waits for the stored sign-in rather than resolve empty', async () => {
    const { convex, answerWith, confirm } = await reload('stored-jwt');
    const read = convex.query(session, {});
    answerWith({ userId: null, profile: null });
    convex.setAuth(
      async () => 'stored-jwt',
      () => {}
    );
    confirm(true);
    answerWith({ userId: 'user-1', profile: null });
    await expect(read).resolves.toEqual({ userId: 'user-1', profile: null });
  });

  test('a one-off read with no answer yet at settling waits for its answer', async () => {
    const { convex, answerWith, confirm } = await reload('stored-jwt');
    const read = convex.query(session, {});
    convex.setAuth(
      async () => 'stored-jwt',
      () => {}
    );
    confirm(true);
    await Promise.resolve();
    answerWith({ userId: 'user-1', profile: null });
    await expect(read).resolves.toEqual({ userId: 'user-1', profile: null });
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
