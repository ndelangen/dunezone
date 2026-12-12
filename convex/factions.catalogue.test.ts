/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import { factionMemberPublicationId } from '../src/shared/asset-publishing/componentPublication';
import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { insertFactionRow } from './factionRows.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';
import { storedCover } from './rulesets.test.fixture';

describe('faction catalogue page', () => {
  test('returns active enriched factions, all active rulesets, and distinct spotlights', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const ownerId = await ctx.db.insert('users', { name: 'Catalogue owner' });
      const advancedId = await ctx.db.insert('rulesets', {
        name: 'Advanced',
        about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
        slug: 'advanced',
        created_at: '2026-07-01T00:00:00.000Z',
        updated_at: '2026-07-01T00:00:00.000Z',
        owner_id: ownerId,
        group_id: null,
        is_deleted: false,
      });
      await ctx.db.insert('rulesets', {
        name: 'Empty',
        about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
        slug: 'empty',
        created_at: '2026-07-01T00:00:00.000Z',
        updated_at: '2026-07-01T00:00:00.000Z',
        owner_id: ownerId,
        group_id: null,
        is_deleted: false,
      });
      await ctx.db.insert('rulesets', {
        name: 'Deleted',
        about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
        slug: 'deleted',
        created_at: '2026-07-01T00:00:00.000Z',
        updated_at: '2026-07-01T00:00:00.000Z',
        owner_id: ownerId,
        group_id: null,
        is_deleted: true,
      });
      const arrivalId = await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'New arrival' },
        slug: 'new-arrival',
        created_at: '2026-07-20T00:00:00.000Z',
        updated_at: '2026-07-20T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
      const updatedId = await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Recently updated' },
        slug: 'recently-updated',
        created_at: '2026-07-10T00:00:00.000Z',
        updated_at: '2026-07-21T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
      await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Deleted faction' },
        slug: 'deleted-faction',
        created_at: '2026-07-22T00:00:00.000Z',
        updated_at: '2026-07-22T00:00:00.000Z',
        is_deleted: true,
        group_id: null,
      });
      await ctx.db.insert('ruleset_factions', {
        ruleset_id: advancedId,
        faction_id: arrivalId,
        position: 0,
      });
      await ctx.db.insert('ruleset_factions', {
        ruleset_id: advancedId,
        faction_id: updatedId,
        position: 1,
      });
    });

    const catalogue = await t.query(api.factions.catalogue, {});

    expect(catalogue.cards.map((faction) => faction.data.name).sort()).toEqual(['New arrival', 'Recently updated']);
    expect(catalogue.rulesets.map((ruleset) => ruleset.name)).toEqual(['Advanced', 'Empty']);
    expect(catalogue.cards[0]?.rulesets.map((ruleset) => ruleset.name)).toEqual(['Advanced']);
    expect(catalogue.spotlights.newArrival?.data.name).toBe('New arrival');
    expect(catalogue.spotlights.freshlyUpdated?.data.name).toBe('Recently updated');
  });

  test('cites each ruleset on a card with its cover thumb, or null where it has none', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const ownerId = await ctx.db.insert('users', { name: 'Catalogue owner' });
      const ruleset = (name: string, cover: string | null) =>
        ctx.db.insert('rulesets', {
          name,
          about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
          slug: name.toLowerCase(),
          created_at: '2026-07-01T00:00:00.000Z',
          updated_at: '2026-07-01T00:00:00.000Z',
          owner_id: ownerId,
          group_id: null,
          is_deleted: false,
          cover: cover === null ? null : storedCover(cover),
        });
      const coveredId = await ruleset('Covered', 'https://covers.example/covered.webp');
      const bareId = await ruleset('Bare', null);
      const factionId = await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Cited' },
        slug: 'cited',
        created_at: '2026-07-20T00:00:00.000Z',
        updated_at: '2026-07-20T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
      await ctx.db.insert('ruleset_factions', { ruleset_id: coveredId, faction_id: factionId, position: 0 });
      await ctx.db.insert('ruleset_factions', { ruleset_id: bareId, faction_id: factionId, position: 0 });
      /* An older faction the same search finds, in the bare ruleset alone. */
      const elsewhereId = await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Cited elsewhere' },
        slug: 'cited-elsewhere',
        created_at: '2026-07-10T00:00:00.000Z',
        updated_at: '2026-07-10T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
      await ctx.db.insert('ruleset_factions', { ruleset_id: bareId, faction_id: elsewhereId, position: 1 });
    });

    const cited = [
      { slug: 'bare', coverThumbUrl: null },
      { slug: 'covered', coverThumbUrl: 'https://covers.example/covered.webp' },
    ];
    const browsed = await t.query(api.factions.catalogue, {});
    expect(browsed.cards.find((card) => card.data.name === 'Cited')?.rulesets).toMatchObject(cited);
    expect(browsed.spotlights.newArrival?.rulesets).toMatchObject(cited);
    /* A search and a ruleset's own list read their cards the same way. */
    const searched = await t.query(api.factions.catalogue, { q: 'cited', ruleset: 'covered' });
    expect(searched.cards.map((card) => card.data.name)).toEqual(['Cited']);
    expect(searched.cards[0]?.rulesets).toMatchObject(cited);
    /* The same search over the whole catalogue finds both, so the ruleset is what left the other out. */
    const everywhere = await t.query(api.factions.catalogue, { q: 'cited' });
    expect(everywhere.cards.map((card) => card.data.name).sort()).toEqual(['Cited', 'Cited elsewhere']);
    expect(everywhere.cards.find((card) => card.data.name === 'Cited elsewhere')?.rulesets).toMatchObject([
      { slug: 'bare', coverThumbUrl: null },
    ]);
    /* The toolbar's list names and counts a ruleset; it draws no cover. */
    expect(browsed.rulesets.every((ruleset) => !('coverThumbUrl' in ruleset))).toBe(true);
  });

  test('ships what the catalogue draws and leaves the rest of the blob behind', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const ownerId = await ctx.db.insert('users', { name: 'Narrowing owner' });
      await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Full blob' },
        slug: 'full-blob',
        created_at: '2026-07-20T00:00:00.000Z',
        updated_at: '2026-07-20T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
    });

    const catalogue = await t.query(api.factions.catalogue, {});
    const row = catalogue.cards[0];

    expect(Object.keys(row ?? {}).sort()).toEqual([
      '_id',
      'created_at',
      'data',
      'images',
      'rulesets',
      'slug',
      'updated_at',
    ]);
    expect(Object.keys(row?.data ?? {}).sort()).toEqual([
      'background',
      'complexity',
      'emblem',
      'factionLeader',
      'leaders',
      'name',
    ]);
    /* The stored fixture really does carry the dropped fields, or the assertions above pass for the wrong reason. */
    expect(Object.keys(assetPublishingFaction)).toEqual(expect.arrayContaining(['rules', 'troops', 'colors']));
  });

  test('addresses each published picture by its capture, not by the faction save', async () => {
    const t = applicationTest();
    const factionId = await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const ownerId = await ctx.db.insert('users', { name: 'Image owner' });
      return await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: { ...assetPublishingFaction, name: 'Pictured' },
        slug: 'pictured',
        created_at: '2026-07-20T00:00:00.000Z',
        updated_at: '2026-07-21T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
    });
    const publishToken = (cacheToken: string) =>
      t.run(async (rawCtx) => {
        const ctx = applicationTriggers.wrapDB(rawCtx);
        const existing = await ctx.db
          .query('publication_assets')
          .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', 'faction-token').eq('asset_id', factionId))
          .unique();
        if (existing) {
          await ctx.db.patch(existing._id, { cache_token: cacheToken });
        } else {
          await ctx.db.insert('publication_assets', {
            asset_type: 'faction-token',
            asset_id: factionId,
            cache_token: cacheToken,
            published_at: 1,
          });
        }
      });
    const card = async () => (await t.query(api.factions.catalogue, {})).cards[0];
    const tokenAddress = (cacheToken: string) => `/published/faction-tokens/${factionId}/token.jpg?v=${cacheToken}`;

    await publishToken('capture-1');
    const first = await card();
    expect(first?.images.faction).toBe(tokenAddress('capture-1'));
    /* The card draws its faction leader and first three Leaders; none is captured yet, so each has its bare address. */
    const drawn = [assetPublishingFaction.factionLeader, ...assetPublishingFaction.leaders.slice(0, 3)];
    expect(Object.keys(first?.images.members ?? {}).sort()).toEqual(drawn.map((member) => member.memberId).sort());
    for (const href of Object.values(first?.images.members ?? {})) {
      expect(href).not.toContain('?v=');
    }

    /* A save that leaves the picture alone keeps its address. */
    await t.run(async (rawCtx) => {
      await applicationTriggers.wrapDB(rawCtx).db.patch(factionId, { updated_at: '2026-07-22T00:00:00.000Z' });
    });
    expect((await card())?.images.faction).toBe(tokenAddress('capture-1'));

    /* A new capture gives it a new one. */
    await publishToken('capture-2');
    expect((await card())?.images.faction).toBe(tokenAddress('capture-2'));

    /* A Leader's capture reaches its own address only. */
    const leaderId = assetPublishingFaction.factionLeader.memberId;
    await t.run(async (rawCtx) => {
      await applicationTriggers.wrapDB(rawCtx).db.insert('publication_assets', {
        asset_type: 'faction-leader',
        asset_id: factionMemberPublicationId(factionId, leaderId),
        cache_token: 'leader-capture',
        published_at: 2,
      });
    });
    const withLeader = await card();
    expect(withLeader?.images.members[leaderId]).toMatch(/\?v=leader-capture$/u);
    expect(withLeader?.images.faction).toBe(tokenAddress('capture-2'));

    /* A removed publication leaves the bare address. */
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const token = await ctx.db
        .query('publication_assets')
        .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', 'faction-token').eq('asset_id', factionId))
        .unique();
      await ctx.db.delete(token!._id);
    });
    expect((await card())?.images.faction).toBe(`/published/faction-tokens/${factionId}/token.jpg`);
  });

  test('rejects malformed faction data at the query boundary', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const ownerId = await ctx.db.insert('users', { name: 'Malformed owner' });
      await insertFactionRow(ctx, {
        owner_id: ownerId,
        data: {},
        slug: 'malformed',
        created_at: '2026-07-20T00:00:00.000Z',
        updated_at: '2026-07-20T00:00:00.000Z',
        is_deleted: false,
        group_id: null,
      });
    });

    await expect(t.query(api.factions.catalogue, {})).rejects.toThrow();
  });

  test('the catalogue spotlights the newest and the latest edited faction by their dates, not by insertion order', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const owner = await ctx.db.insert('users', { name: 'Faction maker' });
      /* The newest and the latest edited are both inserted between others, the latter ahead of a later-inserted, earlier edit, so a read in insertion order, from either end, finds neither. */
      const edits: Record<number, string> = { 2: '2026-12-01T00:00:00.000Z', 1: '2026-11-01T00:00:00.000Z' };
      for (const [index, day] of [
        [0, 1],
        [3, 9],
        [2, 3],
        [1, 2],
      ] as const) {
        const stamp = `2026-01-0${day}T00:00:00.000Z`;
        await insertFactionRow(ctx, {
          owner_id: owner,
          group_id: null,
          is_deleted: false,
          slug: `faction-${index}`,
          data: { ...assetPublishingFaction, name: `Faction ${index}` },
          created_at: stamp,
          updated_at: edits[index] ?? stamp,
        });
      }
    });

    const { spotlights } = await t.query(api.factions.catalogue, {});
    expect(spotlights.newArrival?.slug).toBe('faction-3-original');
    expect(spotlights.freshlyUpdated?.slug).toBe('faction-2-original');
  });
});
