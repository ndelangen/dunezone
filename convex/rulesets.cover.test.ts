/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import type { convexTest } from 'convex-test';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const ABOUT = 'A test ruleset with a description long enough to satisfy the fifty character floor.';
const SOURCE_URL = 'https://images.example/cover.png';
const DELIVERY_URL = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;
const DELIVERY_THUMB_URL = `https://dune.zone/user-images/${'b'.repeat(64)}.jpg`;
const STORED_COVER = {
  url: DELIVERY_URL,
  thumb_url: DELIVERY_THUMB_URL,
  source_url: SOURCE_URL,
  width: 800,
  height: 600,
};

async function coverFixture() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => {
    const ownerId = await ctx.db.insert('users', { name: 'Cover owner' });
    const strangerId = await ctx.db.insert('users', { name: 'Cover stranger' });
    return { ownerId, strangerId };
  });
  const owner = t.withIdentity({ subject: ids.ownerId });
  const stranger = t.withIdentity({ subject: ids.strangerId });
  const ruleset = await owner.mutation(api.rulesets.create, {
    name: 'CoverRuleset',
    about: ABOUT,
  });
  return { t, owner, stranger, ruleset };
}

function stubIngestEnvironment() {
  vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
}

function ingestSuccess() {
  return vi.fn(
    async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(
        JSON.stringify({
          url: DELIVERY_URL,
          key: `${'a'.repeat(64)}.jpg`,
          thumb_url: DELIVERY_THUMB_URL,
          thumb_key: `${'b'.repeat(64)}.jpg`,
          width: 800,
          height: 600,
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
  );
}

/**
 * Plays the Worker's side of the token flow: reads the token out of the ingest request, stores the result through the public consuming mutation, and answers with the completion signal only.
 * The response body deliberately carries no image data, because the callback is the write path under test.
 */
function ingestWorkerSimulation(t: ReturnType<typeof convexTest>) {
  return vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(init?.body as string) as { source_url: string; token: string };
    const answer = await t.mutation(api.ingestTokens.consume, {
      token: body.token,
      result: { url: DELIVERY_URL, thumb_url: DELIVERY_THUMB_URL, width: 800, height: 600 },
      r2_keys: [`${'a'.repeat(64)}.jpg`, `${'b'.repeat(64)}.jpg`],
    });
    /* The real Worker relays a bounced consume as a 409 rather than answering success; a simulation that swallowed it would let a refused write pass for a stored one. */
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
});

describe('ruleset cover rehosting', () => {
  test('rehost mints a token, carries no secret, and the cover arrives through the consuming callback', async () => {
    const { t, owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    const fetchMock = ingestWorkerSimulation(t);
    vi.stubGlobal('fetch', fetchMock);

    await owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL });

    const [request, init] = fetchMock.mock.calls[0] ?? [];
    expect(request).toBe('https://worker.test/__user-images/ingest');
    expect(new Headers(init?.headers).get('Authorization')).toBeNull();
    /* The Convex side bounds its own wait, so a Worker that has stopped answering cannot hold the save open. */
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.signal?.aborted).toBe(false);
    const sent = JSON.parse(init?.body as string) as { source_url: string; token: string };
    expect(sent.source_url).toBe(SOURCE_URL);
    expect(sent.token).toMatch(/^[0-9a-f]{64}$/);

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toEqual(STORED_COVER);
    const tombstone = await t.run(
      async (ctx) =>
        await ctx.db
          .query('user_image_ingest_tokens')
          .withIndex('by_token_id', (q) => q.eq('token_id', sent.token))
          .unique()
    );
    expect(tombstone?.consumed).toBe(true);
  });

  /*
   * An author's rehost mints against a URL the document does not carry: the row still holds the previous cover, and the update that would record the new source runs after this action returns.
   * A consume that compared the stored cover to the mint's source would refuse every save of this shape.
   */
  test('an author rehost over an existing cover lands', async () => {
    const { t, owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    const previous = `https://dune.zone/user-images/${'c'.repeat(64)}.jpg`;
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: { ...STORED_COVER, url: previous, thumb_url: previous } });
    });
    vi.stubGlobal('fetch', ingestWorkerSimulation(t));

    await owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toEqual(STORED_COVER);
  });

  /* The retired pinned echo: a consumed tombstone that still holds one loses only that field, other rows stay as they are, and a replay writes nothing. */
  test('the expected echo migration strips a pinned echo and leaves other rows alone', async () => {
    const { t, ruleset } = await coverFixture();
    const r2Keys = [`${'a'.repeat(64)}.jpg`, `${'b'.repeat(64)}.jpg`];
    const ids = await t.run(async (ctx) => {
      const userId = await ctx.db.insert('users', { name: 'Texture creator' });
      const base = { source_url: SOURCE_URL, expires: 0, consumed: true, r2_keys: r2Keys };
      return {
        pinned: await ctx.db.insert('user_image_ingest_tokens', {
          ...base,
          token_id: 'pinned',
          capability: { kind: 'ruleset_cover', ruleset_id: ruleset._id, expected_echo: DELIVERY_URL },
        }),
        cover: await ctx.db.insert('user_image_ingest_tokens', {
          ...base,
          token_id: 'cover',
          capability: { kind: 'ruleset_cover', ruleset_id: ruleset._id },
        }),
        texture: await ctx.db.insert('user_image_ingest_tokens', {
          ...base,
          token_id: 'texture',
          capability: { kind: 'board_skin_texture', user_id: userId },
        }),
      };
    });
    const rows = async () =>
      await t.run(async (ctx) => await Promise.all([ids.pinned, ids.cover, ids.texture].map((id) => ctx.db.get(id))));
    const [pinnedBefore, ...othersBefore] = await rows();

    await t.mutation(internal.migrations.ingest_tokens_expected_echo_unset_v1, {});
    const [pinnedAfter, ...othersAfter] = await rows();
    expect(pinnedAfter).toEqual({ ...pinnedBefore, capability: { kind: 'ruleset_cover', ruleset_id: ruleset._id } });
    expect(othersAfter).toEqual(othersBefore);

    const migrated = await rows();
    await t.mutation(internal.migrations.ingest_tokens_expected_echo_unset_v1, { reset: true });
    expect(await rows()).toEqual(migrated);
  });

  /* The cover arm has the same window: a ruleset deleted while the Worker was fetching must not gain a stored cover afterwards. */
  test('a callback that lands after the ruleset is deleted does not store a cover', async () => {
    const { t, owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(init?.body as string) as { token: string };
        await t.run(async (ctx) => {
          await ctx.db.patch(ruleset._id, { is_deleted: true });
        });
        const answer = await t.mutation(api.ingestTokens.consume, {
          token: body.token,
          result: { url: DELIVERY_URL, thumb_url: DELIVERY_THUMB_URL, width: 800, height: 600 },
          r2_keys: [`${'a'.repeat(64)}.jpg`, `${'b'.repeat(64)}.jpg`],
        });
        expect(answer).toEqual({ ok: false, reason: 'entity_gone' });
        return new Response(JSON.stringify({ error: 'Consume refused' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );

    await expect(owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL })).rejects.toThrow();

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toBeNull();
  });

  test('the ingest response body alone writes nothing', async () => {
    const { t, owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    /* A Worker answering the retired result shape without consuming proves the response stopped being a write path. */
    vi.stubGlobal('fetch', ingestSuccess());

    await expect(owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL })).rejects.toThrow(
      'unexpected shape'
    );

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toBeNull();
  });

  test('rehost refuses a cleartext ingest endpoint outside local development', async () => {
    const { owner, ruleset } = await coverFixture();
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'http://ingest.example');
    const fetchMock = ingestSuccess();
    vi.stubGlobal('fetch', fetchMock);

    await expect(owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL })).rejects.toThrow(
      'https'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('rehost refuses a non-https source before any fetch', async () => {
    const { owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    const fetchMock = ingestSuccess();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: 'http://images.example/cover.png' })
    ).rejects.toThrow('https');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('rehost refuses a viewer without edit before any fetch or mint', async () => {
    const { t, stranger, ruleset } = await coverFixture();
    stubIngestEnvironment();
    const fetchMock = ingestSuccess();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      stranger.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL })
    ).rejects.toThrow('Not authorized');
    expect(fetchMock).not.toHaveBeenCalled();
    const tokens = await t.run(async (ctx) => await ctx.db.query('user_image_ingest_tokens').collect());
    expect(tokens).toEqual([]);
  });

  test('the author sees the ingest refusal as the error message', async () => {
    const { owner, ruleset } = await coverFixture();
    stubIngestEnvironment();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'The URL did not return an image' }), {
            status: 422,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );

    await expect(owner.action(api.rulesetCovers.rehost, { id: ruleset._id, source_url: SOURCE_URL })).rejects.toThrow(
      'The URL did not return an image'
    );
  });

  test('clearing with `cover: null` empties the stored cover', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    await owner.mutation(api.rulesets.update, { id: ruleset._id, name: ruleset.name, about: ABOUT, cover: null });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toBeNull();
  });

  test('an update without a cover argument leaves the stored cover alone', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    await owner.mutation(api.rulesets.update, { id: ruleset._id, name: ruleset.name, about: ABOUT });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toEqual(STORED_COVER);
  });
});
