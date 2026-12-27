/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

test('the leader skill stock record migration deletes every record and leaves the assets it named', async () => {
  const t = applicationTest();
  const assetsBefore = await t.run(async (ctx) => {
    const ownerId = await ctx.db.insert('users', { name: 'Stock owner' });
    const deckId = await ctx.db.insert('assets', {
      owner_id: ownerId,
      group_id: null,
      is_deleted: false,
      type: 'deck',
      slug: 'leader-skills',
      data: { name: 'Leader Skills' },
      created_at: '2026-08-12T00:00:00.000Z',
      updated_at: '2026-08-12T00:00:00.000Z',
    });
    const cardId = await ctx.db.insert('assets', {
      owner_id: ownerId,
      group_id: null,
      is_deleted: false,
      type: 'card-treachery',
      slug: 'leader-skill',
      data: { name: 'Leader Skill' },
      created_at: '2026-08-12T00:00:00.000Z',
      updated_at: '2026-08-12T00:00:00.000Z',
    });
    await ctx.db.insert('leader_skill_stock_sets', {
      key: 'gf9-leader-skills',
      owner_id: ownerId,
      deck_id: deckId,
      card_ids: [cardId],
    });
    return await ctx.db.query('assets').collect();
  });

  await t.mutation(internal.migrations.leader_skill_stock_sets_delete_v1, {});
  /* A real replay, as every snapshot load runs it, over the emptied table. */
  await t.mutation(internal.migrations.leader_skill_stock_sets_delete_v1, { reset: true });

  await t.run(async (ctx) => {
    expect(await ctx.db.query('leader_skill_stock_sets').collect()).toEqual([]);
    expect(await ctx.db.query('assets').collect()).toEqual(assetsBefore);
  });
});
