/// <reference types="vite/client" />
/* @vitest-environment edge-runtime */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { blankBoard } from '../src/shared/boards/geometry';
import type { Board } from '../src/shared/boards/schema';
import { customSkinImageId, customSkinLookHash } from '../src/shared/boards/skins/customSkin';
import { CUSTOM_SKIN_BAKE_REVISION } from '../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../src/shared/boards/skins/skinOutline';
import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { applicationTest } from './application.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';

const texture = (hex: string) => ({
  url: `https://dune.zone/user-images/${hex.repeat(64)}.jpg`,
  source_url: 'https://images.example/texture.png',
  width: 512,
  height: 512,
});

const SKIN = { name: 'Dusk dunes', textures: { sand: texture('a'), rock: texture('b'), stronghold: texture('c') } };

const boardData = (board: Board = blankBoard()) => ({ name: 'Blank Board', about: '', board });

/* What the Play picker says of a ruleset whose game waits for its skins' images (playGames.creatable). */
const SKINS_PENDING = 'The board skins are still being made. Try again in a few minutes.';

async function setup(active = true) {
  const t = applicationTest();
  const subject = await t.run(async (ctx) => {
    await ctx.db.insert('admin_settings', {
      key: 'publication',
      publication_pickup_enabled: true,
      /* The built-in skins stay off, so only a custom skin can hold a game back. */
      renderer_revisions: active ? { 'board-custom-skin': CUSTOM_SKIN_BAKE_REVISION } : {},
      updated_at: 1,
    });
    /* A signed-in Play session, so the owner can read the rulesets a game may start with. */
    const userId = await ctx.db.insert('users', { account_state: 'active', name: 'Creator' });
    const sessionId = await ctx.db.insert('authSessions', { userId, expirationTime: Date.now() + 3_600_000 });
    await ctx.db.insert('authRefreshTokens', { sessionId, expirationTime: Date.now() + 600_000 });
    return `${userId}|${sessionId}`;
  });
  const owner = t.withIdentity({ subject });
  const ruleset = async (name: string) =>
    await owner.mutation(api.rulesets.create, {
      name,
      about: 'A house ruleset whose games offer custom board skins beside the built-in ones.',
      group_id: null,
    });
  const link = async (rulesetId: Id<'rulesets'>, assetId: Id<'assets'>, slot: 'board' | 'boardSkins') =>
    await owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: rulesetId, asset_id: assetId, slot });
  const board = await owner.mutation(api.assets.create, { type: 'board', data: boardData() });
  const skin = await owner.mutation(api.assets.create, { type: 'skin', data: SKIN });
  const jobs = () =>
    t.run((ctx) =>
      ctx.db
        .query('publication_jobs')
        .withIndex('by_asset_type_status_created_at', (q) => q.eq('asset_type', 'board-custom-skin'))
        .take(20)
    );
  /* Whether a game on the ruleset waits for its skins, as the Play picker reads it; such a ruleset cannot start a game. */
  const pending = async (rulesetId: Id<'rulesets'>) => {
    const choices = await owner.query(api.playGames.creatable, {});
    if (choices.access !== 'allowed') {
      throw new Error('The owner cannot read the Play picker');
    }
    const choice = choices.rulesets.find((ruleset) => ruleset.id === rulesetId);
    expect(choice?.selectable).toBe(true);
    return choice?.objection === SKINS_PENDING;
  };
  /* As the publisher's completion does: the image lands and its job goes. */
  const publish = (imageId: string) =>
    t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      await ctx.db.insert('publication_assets', {
        asset_type: 'board-custom-skin',
        asset_id: imageId,
        cache_token: 'token',
        published_at: 1,
      });
      const queued = await ctx.db
        .query('publication_jobs')
        .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', 'board-custom-skin').eq('asset_id', imageId))
        .take(4);
      for (const job of queued) {
        await ctx.db.delete(job._id);
      }
    });
  const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
  return { t, owner, ruleset, link, board, skin, jobs, pending, publish, settle };
}

const imageOf = (board: Board, textures: typeof SKIN.textures) =>
  customSkinImageId(skinFingerprint(skinOutline(board)), customSkinLookHash(textures));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const CREATOR = 'Gurney';

describe('custom board skin images', () => {
  test('the image id names the board outline, the look and the bake, and nothing else', () => {
    const board = blankBoard();
    const id = imageOf(board, SKIN.textures);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(
      imageOf(board, { ...SKIN.textures, sand: { ...SKIN.textures.sand, source_url: 'https://x.example/a.png' } })
    ).toBe(id);
    expect(imageOf(board, { ...SKIN.textures, rock: texture('d') })).not.toBe(id);
    const moved = blankBoard();
    moved.nodes.e = [moved.nodes.e[0] - 10, moved.nodes.e[1]];
    expect(imageOf(moved, SKIN.textures)).not.toBe(id);
    expect(customSkinImageId('fingerprint', 'look')).not.toBe(customSkinImageId('look', 'fingerprint'));
  });

  test('linking a skin queues its image for the ruleset board, and games wait until it is published', async () => {
    const { ruleset, link, board, skin, jobs, pending, publish } = await setup();
    const rules = await ruleset('Skinned');
    await link(rules._id, board.id, 'board');
    expect(await jobs()).toHaveLength(0);
    expect(await pending(rules._id)).toBe(false);

    await link(rules._id, skin.id, 'boardSkins');
    const id = imageOf(blankBoard(), SKIN.textures);
    const queued = await jobs();
    expect(queued.map((job) => job.asset_id)).toEqual([id]);
    expect(queued[0].asset_data).toEqual({ outline: skinOutline(blankBoard()), textures: SKIN.textures });
    expect(await pending(rules._id)).toBe(true);

    await publish(id);
    expect(await pending(rules._id)).toBe(false);
  });

  test('a skin linked before the board is queued when the board is linked', async () => {
    const { ruleset, link, board, skin, jobs } = await setup();
    const rules = await ruleset('Skins first');
    await link(rules._id, skin.id, 'boardSkins');
    expect(await jobs()).toHaveLength(0);
    await link(rules._id, board.id, 'board');
    expect((await jobs()).map((job) => job.asset_id)).toEqual([imageOf(blankBoard(), SKIN.textures)]);
  });

  test('rulesets pairing the same board and skin share one image', async () => {
    const { ruleset, link, board, skin, jobs, publish } = await setup();
    for (const name of ['First', 'Second']) {
      const rules = await ruleset(name);
      await link(rules._id, board.id, 'board');
      await link(rules._id, skin.id, 'boardSkins');
    }
    expect(await jobs()).toHaveLength(1);

    await publish(imageOf(blankBoard(), SKIN.textures));
    const third = await ruleset('Third');
    await link(third._id, board.id, 'board');
    await link(third._id, skin.id, 'boardSkins');
    expect(await jobs()).toHaveLength(0);
  });

  test('changing a skin image or the board outline queues the new pair; a rename queues nothing', async () => {
    const { owner, ruleset, link, board, skin, jobs, publish, settle } = await setup();
    const rules = await ruleset('Changing');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    await publish(imageOf(blankBoard(), SKIN.textures));
    await settle();
    const before = (await jobs()).length;

    await owner.mutation(api.assets.update, { id: skin.id, data: { ...SKIN, name: 'Dusk dunes again' } });
    await settle();
    expect(await jobs()).toHaveLength(before);

    const retextured = { ...SKIN.textures, rock: texture('d') };
    await owner.mutation(api.assets.update, { id: skin.id, data: { ...SKIN, textures: retextured } });
    await settle();
    expect((await jobs()).map((job) => job.asset_id)).toContain(imageOf(blankBoard(), retextured));

    const moved = blankBoard();
    moved.nodes.e = [moved.nodes.e[0] - 10, moved.nodes.e[1]];
    await owner.mutation(api.assets.update, { id: board.id, data: boardData(moved) });
    await settle();
    expect((await jobs()).map((job) => job.asset_id)).toContain(imageOf(moved, retextured));
  });

  test('a skin no ruleset links queues nothing, and an unlinked skin no longer holds games back', async () => {
    const { owner, ruleset, link, board, skin, jobs, pending, settle } = await setup();
    await owner.mutation(api.assets.update, {
      id: skin.id,
      data: { ...SKIN, textures: { ...SKIN.textures, polar: texture('e') } },
    });
    await settle();
    expect(await jobs()).toHaveLength(0);

    const rules = await ruleset('Unlinking');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    expect(await pending(rules._id)).toBe(true);
    await owner.mutation(api.rulesets.clearAssetSlot, { ruleset_id: rules._id, asset_id: skin.id, slot: 'boardSkins' });
    expect(await pending(rules._id)).toBe(false);
  });

  test('a pair whose every job failed does not hold games back', async () => {
    const { t, ruleset, link, board, skin, jobs, pending } = await setup();
    const rules = await ruleset('Failed');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    const [job] = await jobs();
    await t.run((ctx) =>
      applicationTriggers.wrapDB(ctx).db.patch(job._id, { status: 'error', error: 'Capture failed' })
    );
    expect(await pending(rules._id)).toBe(false);
  });

  test('a pair with neither an image nor a capture does not hold games back', async () => {
    const { t, ruleset, link, board, skin, jobs, pending } = await setup();
    const rules = await ruleset('Dropped');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    const [job] = await jobs();
    await t.run((ctx) => applicationTriggers.wrapDB(ctx).db.delete(job._id));
    expect(await pending(rules._id)).toBe(false);
  });

  test('before the publisher paints custom skins, nothing is queued and nothing waits', async () => {
    const { ruleset, link, board, skin, jobs, pending } = await setup(false);
    const rules = await ruleset('Inactive');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    expect(await jobs()).toHaveLength(0);
    expect(await pending(rules._id)).toBe(false);
  });

  test('the regeneration scan queues every live ruleset pair', async () => {
    const { t, ruleset, link, board, skin, jobs, settle } = await setup();
    const rules = await ruleset('Scanned');
    await link(rules._id, board.id, 'board');
    await link(rules._id, skin.id, 'boardSkins');
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      for (const job of await ctx.db.query('publication_jobs').take(20)) {
        await ctx.db.delete(job._id);
      }
    });
    await t.mutation(internal.publicationRegeneration.scan, {
      assetType: 'board-custom-skin',
      cursor: null,
      scanned: 0,
      enqueued: 0,
    });
    await settle();
    expect((await jobs()).map((job) => job.asset_id)).toEqual([imageOf(blankBoard(), SKIN.textures)]);
  });

  test('a game captures the skins its ruleset offers with the board: name, creator and image addresses only', async () => {
    const { t, owner, ruleset, link, board, skin } = await setup(false);
    const rules = await ruleset('Offered');
    await link(rules._id, board.id, 'board');
    const supplied = () => t.query(api.playCatalogue.rulesetSupply, { rulesetId: rules._id });
    /* A ruleset offering none keeps the board capture it always had. */
    expect((await supplied())?.board).not.toHaveProperty('skins');
    await link(rules._id, skin.id, 'boardSkins');
    const polar = await owner.mutation(api.assets.create, {
      type: 'skin',
      data: { name: 'Frost', textures: { ...SKIN.textures, polar: texture('d') } },
    });
    await link(rules._id, polar.id, 'boardSkins');
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const user = await ctx.db.query('users').first();
      await ctx.db.insert('profiles', {
        user_id: user!._id,
        username: CREATOR,
        account_state: 'active',
        slug: 'gurney',
        created_at: '2026-12-25T00:00:00.000Z',
        updated_at: '2026-12-25T00:00:00.000Z',
      });
    });
    const url = ({ url }: { url: string }) => ({ url });
    const { sand, rock, stronghold } = SKIN.textures;
    const textures = { sand: url(sand), rock: url(rock), stronghold: url(stronghold) };
    expect((await supplied())?.board?.skins).toEqual([
      { id: skin.id, name: 'Dusk dunes', creator: CREATOR, textures },
      { id: polar.id, name: 'Frost', creator: CREATOR, textures: { ...textures, polar: url(texture('d')) } },
    ]);
    /* A deleted skin is no longer offered to new games. */
    await owner.mutation(api.assets.softDelete, { id: skin.id });
    expect((await supplied())?.board?.skins?.map((offered) => offered.id)).toEqual([polar.id]);
  });
});
