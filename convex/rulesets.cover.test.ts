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
    /* The legacy channel is retired: a stored cover no longer dual-writes it. */
    expect(row).not.toHaveProperty('image_cover');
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
   * The other half of the expected-echo guard, and the reason it is optional rather than always on.
   * An author's rehost mints against a URL the document does not carry: the row still holds the previous cover, and the update that would record the new source runs after this action returns.
   * A guard that compared the stored cover to the mint's source unconditionally would refuse every save of this shape.
   */
  test('an author rehost over an existing cover lands, because the author path pins no echo', async () => {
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

  /*
   * A mint that pins an expected echo defends it against the stored cover's delivery URL, the field that replaced `image_cover`.
   * A result landing after the cover moved on bounces as superseded and leaves the newer cover alone; one whose echo still holds lands.
   */
  test('a pinned echo bounces a result that lands after the cover changed, and lets an unchanged one land', async () => {
    const { t, ruleset } = await coverFixture();
    const newer = `https://dune.zone/user-images/${'d'.repeat(64)}.jpg`;
    const newerCover = {
      ...STORED_COVER,
      url: newer,
      thumb_url: newer,
      source_url: 'https://images.example/newer.png',
    };
    const previous = `https://dune.zone/user-images/${'c'.repeat(64)}.jpg`;
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: { ...STORED_COVER, url: previous, thumb_url: previous } });
    });
    const consume = (token: string) =>
      t.mutation(api.ingestTokens.consume, {
        token,
        result: { url: DELIVERY_URL, thumb_url: DELIVERY_THUMB_URL, width: 800, height: 600 },
        r2_keys: [`${'a'.repeat(64)}.jpg`, `${'b'.repeat(64)}.jpg`],
      });
    const mint = () =>
      t.mutation(internal.ingestTokens.mint, {
        capability: { kind: 'ruleset_cover', ruleset_id: ruleset._id, expected_echo: previous },
        source_url: SOURCE_URL,
      });

    const stale = await mint();
    /* The author saves another cover while the pinned fetch is still running. */
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: newerCover });
    });
    expect(await consume(stale.token)).toEqual({ ok: false, reason: 'superseded' });
    expect((await t.run(async (ctx) => await ctx.db.get(ruleset._id)))?.cover).toEqual(newerCover);

    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: { ...STORED_COVER, url: previous, thumb_url: previous } });
    });
    const current = await mint();
    expect(await consume(current.token)).toEqual({ ok: true });
    expect((await t.run(async (ctx) => await ctx.db.get(ruleset._id)))?.cover).toEqual(STORED_COVER);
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

  test('a cover address from elsewhere is refused through the deprecated argument', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    /* A cover only enters through the rehost, so readers never contact a host the author chose. */
    await expect(
      owner.mutation(api.rulesets.update, {
        id: ruleset._id,
        name: ruleset.name,
        about: ABOUT,
        image_cover: 'https://elsewhere.example/other.jpg',
      })
    ).rejects.toThrow('cover picker');
    await expect(
      owner.mutation(api.rulesets.create, {
        name: 'ElsewhereCover',
        about: ABOUT,
        image_cover: 'https://elsewhere.example/other.jpg',
      })
    ).rejects.toThrow('cover picker');
    const afterRefusal = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(afterRefusal?.cover).toEqual(STORED_COVER);
  });

  test('clearing with `cover: null` empties the stored cover and writes no legacy field', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    await owner.mutation(api.rulesets.update, { id: ruleset._id, name: ruleset.name, about: ABOUT, cover: null });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toBeNull();
    expect(row).not.toHaveProperty('image_cover');
  });

  /* A tab opened before the retirement clears through `image_cover: null`; for one release that still means the same thing. */
  test('an already-open tab still clears the cover through the deprecated argument', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    await owner.mutation(api.rulesets.update, {
      id: ruleset._id,
      name: ruleset.name,
      about: ABOUT,
      image_cover: null,
    });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toBeNull();
    expect(row).not.toHaveProperty('image_cover');
  });

  test('an already-open tab still creates a ruleset, starting without a cover', async () => {
    const { t, owner } = await coverFixture();

    const created = await owner.mutation(api.rulesets.create, { name: 'OldTabCover', about: ABOUT, image_cover: null });

    const row = await t.run(async (ctx) => await ctx.db.get(created._id));
    expect(row?.cover).toBeNull();
    expect(row).not.toHaveProperty('image_cover');
  });

  test('a legacy echo of the delivery URL leaves the stored cover and its provenance alone', async () => {
    const { t, owner, ruleset } = await coverFixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(ruleset._id, { cover: STORED_COVER });
    });

    await owner.mutation(api.rulesets.update, {
      id: ruleset._id,
      name: ruleset.name,
      about: ABOUT,
      image_cover: DELIVERY_URL,
    });

    const row = await t.run(async (ctx) => await ctx.db.get(ruleset._id));
    expect(row?.cover).toEqual(STORED_COVER);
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
