/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { DECK_CARD } from './lib/assetReads';

const at = '2026-10-21T00:00:00.000Z';
const paginationOpts = { numItems: 12, cursor: null };

async function lasgunFixture() {
  const t = applicationTest({ transactionLimits: { bytesRead: 128 * 1024 } });
  const type = 'card-treachery';
  const slug = 'lasgun-2';
  await t.run(async (ctx) => {
    const owner_id = await ctx.db.insert('users', { name: 'Owner' });
    const row = { owner_id, group_id: null, is_deleted: false, created_at: at, updated_at: at };
    const current = await ctx.db.insert('assets', {
      ...row,
      type,
      slug,
      data: { name: 'Lasgun', text: 'Use a weapon slot.' },
    });
    const other = await ctx.db.insert('assets', {
      ...row,
      type,
      slug: 'lasgun',
      data: { name: 'Lasgun', text: 'Play a weapon.' },
    });
    await ctx.db.insert('assets', { ...row, type, slug: 'lasgun-1', data: { name: 'Lasgun' }, is_deleted: true });
    await ctx.db.insert('assets', { ...row, type, slug: 'lasgun-3', data: { name: 'Lasgun 3' } });
    await ctx.db.insert('assets', {
      ...row,
      type: 'card-custom',
      slug: 'lasgun-4',
      data: { name: 'Lasgun', about: 'X'.repeat(150_000) },
    });
    await ctx.db.insert('assets', {
      ...row,
      type,
      slug: 'lasguns',
      data: { name: 'Lasguns', about: 'X'.repeat(150_000) },
    });

    const active = await ctx.db.insert('rulesets', { ...row, slug: 'classic', name: 'Classic', about: '' });
    const deleted = await ctx.db.insert('rulesets', {
      ...row,
      slug: 'retired',
      name: 'Retired',
      about: '',
      is_deleted: true,
    });
    for (const [member, name, removed] of [
      [current, 'Second', false],
      [current, 'Another', false],
      [other, 'Removed', true],
      [other, 'First', false],
    ] as const) {
      const deck = await ctx.db.insert('assets', {
        ...row,
        type: 'deck',
        slug: name.toLowerCase(),
        data: { name },
        is_deleted: removed,
      });
      await ctx.db.insert('asset_relations', { from_asset_id: deck, to_asset_id: member, count: 1, kind: DECK_CARD });
      for (const ruleset_id of [active, deleted]) {
        await ctx.db.insert('ruleset_asset_slots', { ruleset_id, asset_id: deck, slot: 'custom' });
      }
    }
  });

  return { t, type, slug } as const;
}

test('only live cards of the same name and type appear, with their own decks and linked rulesets', async () => {
  const { t, type, slug } = await lasgunFixture();
  const result = await t.query(api.assets.detailPage, { type, slug, paginationOpts });
  expect(result.page[0]?.context).toEqual({
    variants: [
      { slug, deck: 'Second', text: 'Use a weapon slot.' },
      { slug: 'lasgun', deck: 'First', text: 'Play a weapon.' },
    ],
    rulesets: [{ slug: 'classic', name: 'Classic' }],
  });
  const deleted = await t.query(api.assets.detailPage, { type, slug: 'lasgun-1', paginationOpts });
  expect(deleted.page[0]?.context).toBeNull();
});

test('same-deck custom cards use visible layers and never quote half of a long rule', async () => {
  const t = applicationTest();
  const type = 'card-custom';
  await t.run(async (ctx) => {
    const owner_id = await ctx.db.insert('users', { name: 'Owner' });
    for (const [slug, content] of [
      ['nexus', '1'],
      ['nexus-1', 'No nexus'],
      ['nexus-2', 'X'.repeat(501)],
    ] as const) {
      await ctx.db.insert('assets', {
        owner_id,
        group_id: null,
        is_deleted: false,
        created_at: at,
        updated_at: at,
        type,
        slug,
        data: {
          name: 'Nexus',
          layers: [
            { kind: 'text', content },
            { kind: 'text', content: 'Hidden', opacity: 0 },
          ],
        },
      });
    }
  });
  const result = await t.query(api.assets.detailPage, { type, slug: 'nexus', paginationOpts });
  expect(result.page[0]?.context?.variants.map((v) => v.text)).toEqual(['1', 'No nexus', '']);
});
