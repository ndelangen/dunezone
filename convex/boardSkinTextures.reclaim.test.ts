/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { UNADOPTED_TEXTURE_AGE_MS } from './boardSkinTextures';

const keyOf = (hex: string) => `${hex.repeat(64)}.jpg`;
const texture = (hex: string) => ({
  url: `https://dune.zone/user-images/${keyOf(hex)}`,
  source_url: 'https://images.example/texture.png',
  width: 512,
  height: 512,
});

async function fixture() {
  const t = applicationTest();
  const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Skin creator' }));
  const owner = t.withIdentity({ subject: userId });
  /* A staged texture's ledger row as the ingest leaves it: consumed, with its key on the tombstone. */
  const stage = async (hex: string, row: { consumed?: boolean; staged?: boolean } = {}) =>
    await t.run(async (ctx) => {
      await ctx.db.insert('user_image_ingest_tokens', {
        token_id: `token-${hex}`,
        capability: { kind: 'board_skin_texture', user_id: userId },
        source_url: 'https://images.example/texture.png',
        expires: Date.now(),
        consumed: row.consumed ?? true,
        r2_keys: [keyOf(hex)],
        ...(row.staged === false ? {} : { board_skin_texture: texture(hex) }),
      });
    });
  const reclaimable = async (now = Date.now() + UNADOPTED_TEXTURE_AGE_MS + 1) => {
    const tokens: string[] = [];
    let cursor: string | null = null;
    for (;;) {
      const page: { page: { token_id: string }[]; continueCursor: string; isDone: boolean } = await t.query(
        internal.boardSkinTextures.unadoptedTextures,
        { now, paginationOpts: { cursor, numItems: 2 } }
      );
      tokens.push(...page.page.map((row) => row.token_id));
      if (page.isDone) {
        return tokens.sort();
      }
      cursor = page.continueCursor;
    }
  };
  return { t, userId, owner, stage, reclaimable };
}

describe('unadopted board skin textures', () => {
  test('names the staged textures no skin uses once they are old enough, leaving every other ledger row alone', async () => {
    const f = await fixture();
    for (const hex of ['a', 'b', 'c', 'd']) {
      await f.stage(hex);
    }
    /* Refused at consume because the creator left: the keys are on the tombstone with nothing staged. */
    await f.stage('e', { staged: false });
    await f.stage('f', { consumed: false });
    const ruleset = await f.owner.mutation(api.rulesets.create, {
      name: 'Covered',
      about: 'A ruleset whose cover ingest leaves a tombstone the texture sweep must not name.',
      group_id: null,
    });
    await f.t.run(async (ctx) => {
      await ctx.db.insert('user_image_ingest_tokens', {
        token_id: 'token-cover',
        capability: { kind: 'ruleset_cover', ruleset_id: ruleset._id },
        source_url: 'https://images.example/cover.png',
        expires: Date.now(),
        consumed: true,
        r2_keys: [keyOf('9')],
      });
    });
    await f.owner.mutation(api.assets.create, {
      type: 'skin',
      data: { name: 'Kept', textures: { sand: texture('a'), rock: texture('a'), stronghold: texture('a') } },
    });
    /* A soft-deleted skin still holds its textures, since undeleting it brings them back. */
    const deleted = await f.owner.mutation(api.assets.create, {
      type: 'skin',
      data: { name: 'Gone', textures: { sand: texture('c'), rock: texture('c'), stronghold: texture('c') } },
    });
    await f.owner.mutation(api.assets.softDelete, { id: deleted.id });

    expect(await f.reclaimable()).toEqual(['token-b', 'token-d', 'token-e']);
    /* Inside the grace period nothing is reclaimable yet, adopted or not. */
    expect(await f.reclaimable(Date.now())).toEqual([]);
  });
});
