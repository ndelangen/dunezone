// @vitest-environment edge-runtime

import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import type { BoardSkinTexture } from '../src/shared/boards/skinTexture';
import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const SOURCE_URL = 'https://images.example/sand.png';
const KEY = `${'a'.repeat(64)}.jpg`;
const TEXTURE: BoardSkinTexture = {
  url: `https://dune.zone/user-images/${KEY}`,
  source_url: SOURCE_URL,
  width: 2048,
  height: 1365,
};
const RESULT = { url: TEXTURE.url, width: TEXTURE.width, height: TEXTURE.height };

async function fixture() {
  const t = applicationTest();
  const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Skin creator' }));
  return { t, userId, creator: t.withIdentity({ subject: userId }) };
}

async function mint(f: Awaited<ReturnType<typeof fixture>>) {
  return await f.t.mutation(internal.ingestTokens.mint, {
    capability: { kind: 'board_skin_texture', user_id: f.userId },
    source_url: SOURCE_URL,
  });
}

async function tokenRow(f: Awaited<ReturnType<typeof fixture>>, token: string) {
  return await f.t.run(
    async (ctx) =>
      await ctx.db
        .query('user_image_ingest_tokens')
        .withIndex('by_token_id', (q) => q.eq('token_id', token))
        .unique()
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Board skin texture staging', () => {
  test('rehosts a texture through the ledger for the signed-in creator and hands back the staged image', async () => {
    const f = await fixture();
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
    let token = '';
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(init?.body as string) as { token: string; source_url: string };
      token = body.token;
      expect(body.source_url).toBe(SOURCE_URL);
      expect(await f.t.query(api.ingestTokens.check, { token, now: Date.now() })).toEqual({
        valid: true,
        kind: 'board_skin_texture',
      });
      expect(await f.t.mutation(api.ingestTokens.consume, { token, result: RESULT, r2_keys: [KEY] })).toEqual({
        ok: true,
      });
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await f.creator.action(api.boardSkinTextures.rehost, { sourceUrl: ` ${SOURCE_URL} ` })).toEqual(TEXTURE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await tokenRow(f, token)).toMatchObject({
      capability: { kind: 'board_skin_texture', user_id: f.userId },
      consumed: true,
      r2_keys: [KEY],
      board_skin_texture: TEXTURE,
    });
    expect(await f.t.mutation(api.ingestTokens.consume, { token, result: RESULT, r2_keys: [KEY] })).toEqual({
      ok: false,
      reason: 'consumed',
    });
  });

  test('anonymous callers and unsafe sources are refused before minting or fetching', async () => {
    const f = await fixture();
    /* A configured Worker means each refusal below comes from the guard it names, not from a missing ingest setting. */
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(f.t.action(api.boardSkinTextures.rehost, { sourceUrl: SOURCE_URL })).rejects.toThrow(
      'Not authenticated'
    );
    for (const [sourceUrl, message] of [
      ['http://images.example/a.png', 'Texture image must use a full https:// URL'],
      ['https://user:secret@images.example/a.png', 'Texture image URL must not carry credentials'],
      ['bad', 'Texture image must be a full https:// URL'],
    ]) {
      await expect(f.creator.action(api.boardSkinTextures.rehost, { sourceUrl })).rejects.toThrow(message);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await f.t.run(async (ctx) => await ctx.db.query('user_image_ingest_tokens').take(1))).toEqual([]);
  });

  test('a creator past the rehost budget is refused before minting or fetching', async () => {
    const f = await fixture();
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
    let calls = 0;
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const { token } = JSON.parse(init?.body as string) as { token: string };
      const key = `${calls.toString(16).padStart(64, '0')}.jpg`;
      calls += 1;
      const result = { ...RESULT, url: `https://dune.zone/user-images/${key}` };
      await f.t.mutation(api.ingestTokens.consume, { token, result, r2_keys: [key] });
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    for (let i = 0; i < 12; i += 1) {
      await f.creator.action(api.boardSkinTextures.rehost, { sourceUrl: SOURCE_URL });
    }
    const minted = await f.t.run(async (ctx) => (await ctx.db.query('user_image_ingest_tokens').collect()).length);
    await expect(f.creator.action(api.boardSkinTextures.rehost, { sourceUrl: SOURCE_URL })).rejects.toThrow(
      'Too many texture images'
    );
    expect(fetchMock).toHaveBeenCalledTimes(12);
    expect(await f.t.run(async (ctx) => (await ctx.db.query('user_image_ingest_tokens').collect()).length)).toBe(
      minted
    );
  });

  test('a mismatched key, foreign origin, oversized rendition, or wrong recipe cannot consume the capability', async () => {
    const f = await fixture();
    const { token } = await mint(f);
    for (const result of [
      { ...RESULT, url: `https://dune.zone/user-images/${'b'.repeat(64)}.jpg` },
      { ...RESULT, url: `https://images.example/user-images/${KEY}` },
      { ...RESULT, url: 'https://dune.zone/not-user-images/x.jpg' },
      { ...RESULT, thumb_url: TEXTURE.url },
      { ...RESULT, width: 2049 },
      { ...RESULT, height: 0 },
    ]) {
      expect(await f.t.mutation(api.ingestTokens.consume, { token, result, r2_keys: [KEY] })).toEqual({
        ok: false,
        reason: 'invalid_payload',
      });
    }
    expect(
      await f.t.mutation(api.ingestTokens.consume, { token, result: RESULT, r2_keys: [KEY, `${'c'.repeat(64)}.jpg`] })
    ).toEqual({ ok: false, reason: 'invalid_payload' });
    expect(await f.t.mutation(api.ingestTokens.consume, { token, result: RESULT, r2_keys: [KEY] })).toEqual({
      ok: true,
    });
    expect(await f.t.query(internal.boardSkinTextures.stagedTexture, { token })).toEqual(TEXTURE);
  });

  test('a creator who stopped being active stages nothing but the produced keys are retained', async () => {
    const f = await fixture();
    const { token } = await mint(f);
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.userId, { account_state: 'deletion_pending' });
    });
    expect(await f.t.mutation(api.ingestTokens.consume, { token, result: RESULT, r2_keys: [KEY] })).toEqual({
      ok: false,
      reason: 'entity_gone',
    });
    const row = await tokenRow(f, token);
    expect(row).toMatchObject({ consumed: true, r2_keys: [KEY] });
    expect(row?.board_skin_texture).toBeUndefined();
    expect(await f.t.query(internal.boardSkinTextures.stagedTexture, { token })).toBeNull();
  });

  test('a successful HTTP response without a consumed texture does not claim success', async () => {
    const f = await fixture();
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ ok: true }))
    );
    await expect(f.creator.action(api.boardSkinTextures.rehost, { sourceUrl: SOURCE_URL })).rejects.toThrow(
      'could not be stored'
    );
  });
});
