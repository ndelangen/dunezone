/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import type { convexTest } from 'convex-test';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const SOURCE_URL = 'https://images.example/avatar.png';
const AVATAR_KEY = `${'a'.repeat(64)}.jpg`;
const DELIVERY_URL = `https://dune.zone/user-images/${AVATAR_KEY}`;
const STORED_AVATAR = {
  url: DELIVERY_URL,
  source_url: SOURCE_URL,
  width: 320,
  height: 320,
};

function avatarFixture() {
  const t = applicationTest();
  return t;
}

function stubIngestEnvironment() {
  vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
}

/**
 * Plays the Worker's side of the token flow for avatars: reads the token out of the ingest request, stores the result through the public consuming mutation, and answers like the real Worker would.
 * A bounced consume answers 409 with the refusal message.
 */
function avatarWorkerSimulation(t: ReturnType<typeof convexTest>) {
  return vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(init?.body as string) as { source_url: string; token: string };
    const answer = await t.mutation(api.ingestTokens.consume, {
      token: body.token,
      result: { url: DELIVERY_URL, width: 320, height: 320 },
      r2_keys: [AVATAR_KEY],
    });
    if (!answer.ok) {
      return new Response(JSON.stringify({ error: `Consume refused: ${answer.reason}` }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('profile avatar rehosting', () => {
  /*
   * A rehost begins on an active account and finishes whenever the Worker finishes, so deletion can start in between.
   * Without the active-account rule on the write path, a callback landing after the request would store a fresh
   * avatar object against an account on its way out.
   */
  test('a callback that lands after deletion starts does not store an avatar', async () => {
    vi.useFakeTimers();
    const t = avatarFixture();
    stubIngestEnvironment();
    const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Leaving author' }));
    const owner = t.withIdentity({ subject: userId });
    await owner.mutation(api.profiles.bootstrapCurrent, {});

    const saved = await owner.mutation(api.profiles.updateCurrent, {
      username: 'LeavingAuthor',
      avatar_url: SOURCE_URL,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(init?.body as string) as { token: string };
        /* The account starts deleting while the Worker is fetching. */
        await t.run(async (ctx) => {
          await ctx.db.patch(saved.profile._id, { account_state: 'deletion_pending' });
        });
        const answer = await t.mutation(api.ingestTokens.consume, {
          token: body.token,
          result: { url: DELIVERY_URL, width: 320, height: 320 },
          r2_keys: [AVATAR_KEY],
        });
        expect(answer).toEqual({ ok: false, reason: 'entity_gone' });
        return new Response(JSON.stringify({ error: 'Consume refused' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );

    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const row = await t.run(async (ctx) => await ctx.db.get(saved.profile._id));
    expect(row?.avatar).toEqual({ source_url: SOURCE_URL });
    /* The tombstone still records what the ingest produced, so the objects stay collectable. */
    const tombstone = await t.run(async (ctx) => await ctx.db.query('user_image_ingest_tokens').collect());
    expect(tombstone.every((token) => token.consumed)).toBe(true);
    expect(tombstone.flatMap((token) => token.r2_keys ?? [])).toContain(AVATAR_KEY);
  });

  test('a save with a new external URL renders it at once, and the scheduled callback flips it to the stored avatar', async () => {
    vi.useFakeTimers();
    const t = avatarFixture();
    stubIngestEnvironment();
    const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Avatar author' }));
    const owner = t.withIdentity({ subject: userId });
    await owner.mutation(api.profiles.bootstrapCurrent, {});

    const fetchMock = avatarWorkerSimulation(t);
    vi.stubGlobal('fetch', fetchMock);
    const saved = await owner.mutation(api.profiles.updateCurrent, {
      username: 'AvatarAuthor',
      avatar_url: SOURCE_URL,
    });

    /* The mutation itself writes the external URL as a pending avatar; the mint and fetch happen after commit. */
    expect(saved.profile.avatar).toEqual({ source_url: SOURCE_URL });
    /* For one release the returned row also carries the rendered URL under the old name, so an old tab's form prefills it. */
    expect(saved.profile.avatar_url).toBe(SOURCE_URL);
    expect(fetchMock).not.toHaveBeenCalled();

    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const [request, init] = fetchMock.mock.calls[0] ?? [];
    expect(request).toBe('https://worker.test/__user-images/ingest');
    expect(new Headers(init?.headers).get('Authorization')).toBeNull();
    const sent = JSON.parse(init?.body as string) as { source_url: string; token: string };
    expect(sent.source_url).toBe(SOURCE_URL);
    expect(sent.token).toMatch(/^[0-9a-f]{64}$/);
    const row = await t.run(async (ctx) => await ctx.db.get(saved.profile._id));
    expect(row?.avatar).toEqual(STORED_AVATAR);
    expect(row).not.toHaveProperty('avatar_url');
  });

  test('the echo guard: the delivery URL round-tripping through the edit form neither mints nor disturbs the stored avatar', async () => {
    vi.useFakeTimers();
    const t = avatarFixture();
    stubIngestEnvironment();
    const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Echo author' }));
    const owner = t.withIdentity({ subject: userId });
    const bootstrapped = await owner.mutation(api.profiles.bootstrapCurrent, {});
    await t.run(async (ctx) => {
      await ctx.db.patch(bootstrapped._id, { avatar: STORED_AVATAR });
    });
    const fetchMock = avatarWorkerSimulation(t);
    vi.stubGlobal('fetch', fetchMock);

    await owner.mutation(api.profiles.updateCurrent, { username: 'EchoAuthor', avatar_url: DELIVERY_URL });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).not.toHaveBeenCalled();
    const tokens = await t.run(async (ctx) => await ctx.db.query('user_image_ingest_tokens').collect());
    expect(tokens).toEqual([]);
    const row = await t.run(async (ctx) => await ctx.db.get(bootstrapped._id));
    expect(row?.avatar).toEqual(STORED_AVATAR);
  });

  test('the echo guard: a pending source round-tripping through the edit form is not a new source', async () => {
    vi.useFakeTimers();
    const t = avatarFixture();
    const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Pending author' }));
    const owner = t.withIdentity({ subject: userId });
    const bootstrapped = await owner.mutation(api.profiles.bootstrapCurrent, {});
    await t.run(async (ctx) => {
      await ctx.db.patch(bootstrapped._id, { avatar: { source_url: SOURCE_URL } });
    });

    await owner.mutation(api.profiles.updateCurrent, { username: 'PendingAuthor', avatar_url: SOURCE_URL });

    const row = await t.run(async (ctx) => await ctx.db.get(bootstrapped._id));
    expect(row?.avatar).toEqual({ source_url: SOURCE_URL });
    /* One rehost, from the profile funnel that retries a pending avatar on every bootstrap; the save itself adds none. */
    const rehosts = await t.run(async (ctx) =>
      (await ctx.db.system.query('_scheduled_functions').collect()).filter((job) => job.name.includes('profileAvatars'))
    );
    expect(rehosts).toHaveLength(1);
  });

  test('the creation seed from the auth provider schedules the rehost and the avatar lands without a save', async () => {
    vi.useFakeTimers();
    const t = avatarFixture();
    stubIngestEnvironment();
    const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Seeded author' }));
    const seeded = t.withIdentity({ subject: userId, name: 'SeededAuthor', pictureUrl: SOURCE_URL });
    const fetchMock = avatarWorkerSimulation(t);
    vi.stubGlobal('fetch', fetchMock);

    const profile = await seeded.mutation(api.profiles.bootstrapCurrent, {});
    expect(profile.avatar).toEqual({ source_url: SOURCE_URL });

    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const row = await t.run(async (ctx) => await ctx.db.get(profile._id));
    expect(row?.avatar).toEqual(STORED_AVATAR);
  });

  test('a sign-in fills a profile that never had an avatar, but keeps one the person cleared', async () => {
    /* The fill schedules a rehost; fake timers keep it from running, since this test is about the row. */
    vi.useFakeTimers();
    const t = avatarFixture();
    const now = new Date().toISOString();
    const ids = await t.run(async (ctx) => {
      const mk = async (name: string, avatar?: null) => {
        const uid = await ctx.db.insert('users', { name, image: SOURCE_URL });
        await ctx.db.insert('profiles', {
          user_id: uid,
          username: name,
          ...(avatar === undefined ? {} : { avatar }),
          account_state: 'active',
          slug: name.toLowerCase(),
          created_at: now,
          updated_at: now,
        });
        return uid;
      };
      return { never: await mk('NeverHadOne'), cleared: await mk('ClearedIt', null) };
    });

    const never = await t.withIdentity({ subject: ids.never }).mutation(api.profiles.bootstrapCurrent, {});
    const cleared = await t.withIdentity({ subject: ids.cleared }).mutation(api.profiles.bootstrapCurrent, {});

    expect(never.avatar).toEqual({ source_url: SOURCE_URL });
    expect(cleared.avatar).toBeNull();
  });
});
