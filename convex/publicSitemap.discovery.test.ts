/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { ASSET_TYPE_KEYS } from '../src/shared/assets/types';
import { SITEMAP_RECORD_COLLECTIONS } from '../src/shared/publicDiscovery';
import { RULEBOOK_CATALOGUE_VERSION } from '../src/shared/rulebooks/contents';
import type { RulebookContentsDraftV1 } from '../src/shared/rulebooks/contents';
import { createRulebookEditorialStarterContents } from '../src/shared/rulebooks/fixtures';
import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { insertFactionRow } from './factionRows.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';
import { rulebookFixture } from './rulebooks.test.fixture';

test('discovery crosses page bounds, omits deleted records and keeps type-scoped slugs', async () => {
  const t = applicationTest();
  const renamed = await t.run(async (ctx) => {
    const owner_id = await ctx.db.insert('users', { name: 'Owner' });
    const row = {
      owner_id,
      group_id: null,
      is_deleted: false,
      data: {},
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-02-02T00:00:00.000Z',
    };
    for (let i = 0; i < 205; i += 1) {
      await insertFactionRow(ctx, { ...row, slug: `faction-${i}` });
    }
    await insertFactionRow(ctx, { ...row, slug: 'deleted', is_deleted: true });
    const renamed = await insertFactionRow(ctx, { ...row, slug: 'old-name' });
    await ctx.db.insert('assets', { ...row, slug: 'same-name', type: 'token-disc' });
    await ctx.db.insert('assets', { ...row, slug: 'same-name', type: 'card-treachery', updated_at: 'unknown' });
    await ctx.db.insert('assets', { ...row, slug: 'deleted', type: 'token-disc', is_deleted: true });
    return renamed;
  });
  await t.run(async (ctx) => await ctx.db.patch(renamed, { slug: 'new-name' }));
  const first = await t.query(api.publicSitemap.page, { collection: 'factions', cursor: null });
  expect(first.entries).toHaveLength(200);
  expect(first.cursor).not.toBeNull();
  const second = await t.query(api.publicSitemap.page, { collection: 'factions', cursor: first.cursor });
  expect(second.cursor).toBeNull();
  const paths = [...first.entries, ...second.entries].map((entry) => entry.pathname);
  expect(paths).toHaveLength(206);
  expect(new Set(paths).size).toBe(206);
  expect(paths).toContain('/factions/new-name');
  expect(paths).not.toContain('/factions/old-name');
  expect(paths).not.toContain('/factions/deleted');
  await expect(t.query(api.publicSitemap.page, { collection: 'token-disc', cursor: null })).resolves.toMatchObject({
    entries: [
      {
        pathname: '/assets/token-disc/same-name',
        lastmod: '2026-02-02T00:00:00.000Z',
        image: expect.stringMatching(/^\/published\/round-tokens\/[^/]+\/token\.jpg\?v=2026-02-02/),
      },
    ],
    cursor: null,
  });
  await expect(t.query(api.publicSitemap.page, { collection: 'card-treachery', cursor: null })).resolves.toMatchObject({
    entries: [{ pathname: '/assets/card-treachery/same-name', lastmod: null }],
    cursor: null,
  });
  await expect(t.query(api.publicSitemap.page, { collection: 'board', cursor: null })).resolves.toEqual({
    entries: [],
    cursor: null,
  });
});

test('rulesets, rulebooks, FAQ questions, profiles and Groups list only what their public pages serve', async () => {
  const t = applicationTest();
  await t.run(async (ctx) => {
    const owner = await ctx.db.insert('users', { name: 'Owner' });
    const stamp = { created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-03-03T00:00:00.000Z' };
    const ruleset = { ...stamp, about: '', owner_id: owner, group_id: null };
    const live = await ctx.db.insert('rulesets', { ...ruleset, name: 'Dream', slug: 'dream', is_deleted: false });
    const gone = await ctx.db.insert('rulesets', { ...ruleset, name: 'Gone', slug: 'gone', is_deleted: true });
    await ctx.db.insert('rulesets', { ...ruleset, name: 'Test', slug: 'test', is_deleted: false });
    const rulebook = { ...stamp, sort_order: 0, current_edition_number: 1, created_by: owner, deleted_at: null };
    const rulebooks = [
      [live, 'core', false],
      [live, 'old', true],
      [live, 'create', false],
      [gone, 'orphan', false],
    ] as const;
    for (const [ruleset_id, slug, is_deleted] of rulebooks) {
      const id = await ctx.db.insert('rulebooks', {
        ...rulebook,
        ruleset_id,
        name: slug,
        name_key: slug,
        slug,
        is_deleted,
      });
      /* Older Editions without a contents hash still list. The scan only needs metadata. */
      await ctx.db.insert('rulebook_editions', {
        rulebook_id: id,
        edition_number: 1,
        created_at: stamp.created_at,
        created_by: owner,
      });
    }
    const faq = { ...stamp, question: 'Q?', asked_by: owner, accepted_answer_id: null };
    await applicationTriggers.wrapDB(ctx).db.insert('faq_items', { ...faq, ruleset_id: live, slug: 'storm-order' });
    await ctx.db.insert('faq_items', { ...faq, ruleset_id: gone, slug: 'hidden' });
    const profile = { ...stamp, user_id: owner };
    const states = [
      ['ana', 'active'],
      ['bo', 'deleted'],
      ['dee', 'merge_pending'],
    ] as const;
    for (const [slug, account_state] of states) {
      await ctx.db.insert('profiles', { ...profile, username: slug, slug, account_state });
    }
    const merged = await ctx.db.insert('profiles', { ...profile, username: 'cy', slug: 'cy', account_state: 'active' });
    await ctx.db.patch(merged, { merged_into_profile_id: merged });
    const group = { created_at: stamp.created_at, created_by: owner };
    await ctx.db.insert('groups', { ...group, name: 'Spice', slug: 'spice', is_deleted: false });
    await ctx.db.insert('groups', { ...group, name: 'Old', slug: 'old-group', is_deleted: true });
  });
  const paths = async (collection: string) =>
    (await t.query(api.publicSitemap.page, { collection, cursor: null })).entries.map((entry) => entry.pathname);

  expect(await paths('rulesets')).toEqual(['/rulesets/dream', '/rulesets/test']);
  expect(await paths('rulebooks')).toEqual(['/rulesets/dream/rulebooks/core']);
  expect(await paths('faq')).toEqual(['/rulesets/dream/faq/storm-order']);
  expect(await paths('ruleset-faq')).toEqual(['/rulesets/dream/faq']);
  expect(await paths('profiles')).toEqual(['/profiles/ana']);
  expect(await paths('groups')).toEqual(['/groups/spice']);
  await expect(t.query(api.publicSitemap.page, { collection: 'rulesets', cursor: null })).resolves.toMatchObject({
    entries: [{ lastmod: '2026-03-03T00:00:00.000Z' }, { lastmod: '2026-03-03T00:00:00.000Z' }],
  });
  await expect(t.query(api.publicSitemap.page, { collection: 'groups', cursor: null })).resolves.toMatchObject({
    entries: [{ lastmod: null }],
  });
});

test('empty profiles remain public and activity controls both search signals across page boundaries', async () => {
  const t = applicationTest({ transactionLimits: true });
  const membership = await t.run(async (raw) => {
    const now = '2026-10-13T00:00:00.000Z';
    const ctx = applicationTriggers.wrapDB(raw);
    for (let i = 0; i < 100; i += 1) {
      const user = await raw.db.insert('users', {});
      await raw.db.insert('profiles', {
        user_id: user,
        username: `A${i}`,
        slug: `a-${i}`,
        account_state: 'active',
        created_at: now,
        updated_at: now,
      });
    }
    const user = await ctx.db.insert('users', {});
    await ctx.db.insert('profiles', {
      user_id: user,
      username: 'Zed',
      slug: 'zed',
      account_state: 'active',
      created_at: now,
      updated_at: now,
    });
    const group = await ctx.db.insert('groups', {
      name: 'Spice',
      slug: 'spice',
      created_by: user,
      created_at: now,
      is_deleted: false,
    });
    return await ctx.db.insert('group_members', {
      user_id: user,
      group_id: group,
      status: 'pending',
      requested_at: now,
      approved_at: null,
      approved_by: null,
    });
  });
  const profiles = (cursor: string | null) => t.query(api.publicSitemap.page, { collection: 'profiles', cursor });
  const zed = () => t.query(api.profiles.pageBySlug, { slug: 'zed' });
  const first = await profiles(null);
  expect(first.entries).toEqual([]);
  expect(first.cursor).not.toBeNull();
  expect((await profiles(first.cursor)).entries).toEqual([]);
  expect(await zed()).toMatchObject({ noindex: true, profile: { username: 'Zed' } });
  await t.run(async (ctx) => applicationTriggers.wrapDB(ctx).db.patch(membership, { status: 'active' }));
  expect(await profiles(first.cursor)).toMatchObject({ entries: [{ pathname: '/profiles/zed' }], cursor: null });
  expect((await zed()).noindex).toBeUndefined();
  await t.run(async (ctx) => applicationTriggers.wrapDB(ctx).db.patch(membership, { status: 'removed' }));
  expect((await profiles(first.cursor)).entries).toEqual([]);
  expect((await zed()).noindex).toBe(true);
  await t.run(async (ctx) => {
    const member = await ctx.db.get('group_members', membership);
    await applicationTriggers.wrapDB(ctx).db.patch(membership, { status: 'active' });
    await ctx.db.patch('groups', member!.group_id, { is_deleted: true });
  });
  expect((await profiles(first.cursor)).entries).toEqual([]);
  expect(await zed()).toMatchObject({ noindex: true, groupSummaries: [] });
});

test('only FAQ activity under a live ruleset qualifies an otherwise empty profile', async () => {
  const t = applicationTest({ transactionLimits: true });
  const live = await t.run(async (raw) => {
    const ctx = applicationTriggers.wrapDB(raw);
    const stamp = { created_at: '2026-03-03T00:00:00.000Z', updated_at: '2026-03-03T00:00:00.000Z' };
    const member = async (slug: string) => {
      const user_id = await raw.db.insert('users', {});
      await raw.db.insert('profiles', { ...stamp, user_id, username: slug, slug, account_state: 'active' });
      return user_id;
    };
    const asked_by = await member('ana');
    const answered_by = await member('bo');
    const ruleset = { ...stamp, about: '', owner_id: asked_by, group_id: null };
    const live = await raw.db.insert('rulesets', { ...ruleset, name: 'Live', slug: 'live', is_deleted: false });
    const gone = await raw.db.insert('rulesets', { ...ruleset, name: 'Gone', slug: 'gone', is_deleted: true });
    for (const ruleset_id of [live, gone]) {
      const faq_item_id = await ctx.db.insert('faq_items', {
        ...stamp,
        ruleset_id,
        slug: 'storm',
        question: 'When does the storm move?',
        asked_by,
        accepted_answer_id: null,
      });
      await ctx.db.insert('faq_answers', {
        faq_item_id,
        answered_by,
        answer: 'At the start of the storm phase.',
        created_at: stamp.created_at,
      });
    }
    return live;
  });
  const profiles = () => t.query(api.publicSitemap.page, { collection: 'profiles', cursor: null });
  const profile = (slug: string) => t.query(api.profiles.pageBySlug, { slug });
  expect((await profiles()).entries.map((row) => row.pathname)).toEqual(['/profiles/ana', '/profiles/bo']);
  expect((await profile('ana')).noindex).toBeUndefined();
  expect((await profile('bo')).noindex).toBeUndefined();
  await t.run(async (ctx) => ctx.db.patch('rulesets', live, { is_deleted: true }));
  expect((await profiles()).entries).toEqual([]);
  expect((await profile('ana')).noindex).toBe(true);
  expect((await profile('bo')).noindex).toBe(true);
});

test('an untouched book enters search only when its author publishes new Contents', async () => {
  const { t, owner, ids } = await rulebookFixture();
  const { rulebook } = await owner.mutation(api.rulebooks.create, {
    catalogue_version: RULEBOOK_CATALOGUE_VERSION,
    ruleset_id: ids.rulesetId,
    name: 'First game',
    source: { kind: 'starter' },
  });
  const locator = { ruleset_slug: 'rulebook-test-rules', rulebook_slug: rulebook.slug };
  const books = () => t.query(api.publicSitemap.page, { collection: 'rulebooks', cursor: null });
  const contents: RulebookContentsDraftV1 = createRulebookEditorialStarterContents();
  const text = contents.pagesById.RULE!.blocksById.TEXT!;
  if (text.kind !== 'text') {
    throw new Error('Expected the introductory text block.');
  }
  text.text = 'Choose a faction before dealing starting cards.';
  await owner.mutation(api.rulebooks.save, {
    rulebook_id: rulebook._id,
    expected_revision: 1,
    contents,
  });
  expect((await books()).entries).toEqual([]);
  expect(await t.query(api.rulebooks.readerDelivery, locator)).toMatchObject({ noindex: true });
  await owner.mutation(api.rulebooks.publish, { rulebook_id: rulebook._id, expected_revision: 2, confirmed: true });
  expect((await books()).entries).toMatchObject([
    { pathname: `/rulesets/rulebook-test-rules/rulebooks/${rulebook.slug}` },
  ]);
  expect((await t.query(api.rulebooks.readerDelivery, locator))?.noindex).toBeUndefined();
  expect(await t.query(api.rulebooks.readerDelivery, { ...locator, edition_number: 1 })).toMatchObject({
    noindex: true,
  });

  /* The latest download can still be the starter while the new Edition renders. */
  const readyHtml = () =>
    t.query(internal.rulebookEditionArtifactWork.resolve, {
      rulebookId: rulebook._id,
      artifactKind: 'html',
      includeIndexing: true,
    });
  const files = await t.run(async (ctx) => ctx.db.query('rulebook_edition_artifacts').collect());
  for (const editionNumber of [1, 2]) {
    const file = files.find((row) => row.kind === 'html' && row.edition_number === editionNumber);
    await t.mutation(internal.rulebookEditionArtifactWork.complete, { artifactKind: 'html', artifactId: file!._id });
    const resolved = await readyHtml();
    expect(resolved?.editionNumber).toBe(editionNumber);
    expect(resolved?.noindex).toBe(editionNumber === 1 ? true : undefined);
  }
});

test('record sitemap names stay clear of Asset type names', () => {
  expect(SITEMAP_RECORD_COLLECTIONS.filter((name) => (ASSET_TYPE_KEYS as string[]).includes(name))).toEqual([]);
});

test('an asset entry names the face its own listing draws, and nothing when that face is not its own', async () => {
  const t = applicationTest();
  await t.run(async (ctx) => {
    const owner_id = await ctx.db.insert('users', { name: 'Owner' });
    const row = { owner_id, group_id: null, is_deleted: false, created_at: 'x', updated_at: 'x' };
    await ctx.db.insert('assets', { ...row, type: 'token-plate', slug: 'plate', data: { back: { mode: 'custom' } } });
    await ctx.db.insert('assets', { ...row, type: 'deck', slug: 'authored', data: { cardback: { mode: 'custom' } } });
    await ctx.db.insert('assets', { ...row, type: 'deck', slug: 'preset', data: { cardback: { mode: 'preset' } } });
    await ctx.db.insert('assets', { ...row, type: 'bundle', slug: 'pile', data: {} });
  });
  const listing = await t.query(api.assets.listByTypes, { types: ['token-plate', 'deck', 'bundle'] });
  const drawn = (slug: string) => listing.find((asset) => asset.slug === slug)?.previewHref;
  const images = async (collection: string) =>
    (await t.query(api.publicSitemap.page, { collection, cursor: null })).entries.map((entry) => entry.image);
  expect(await images('token-plate')).toEqual([drawn('plate')]);
  expect(drawn('plate')).toMatch(/^\/published\/square-tokens\//);
  expect(await images('deck')).toEqual([drawn('authored'), undefined]);
  expect(await images('bundle')).toEqual([undefined]);
});

test('a video enters the sitemap once reviewed and leaves while a flag on it waits', async () => {
  const t = applicationTest();
  await t.run(async (ctx) => {
    const posted_by = await ctx.db.insert('users', {});
    const video = {
      source: 'youtube' as const,
      title: 'Learn Dune',
      channel: 'A channel',
      category: 'teaching' as const,
      language: 'English',
      rulesets: [],
      factions: [],
      posted_by,
      created_at: 1,
      open_flags: 0,
    };
    await ctx.db.insert('videos', { ...video, source_id: 'reviewed-_1', reviewed_at: 2 });
    await ctx.db.insert('videos', { ...video, source_id: 'flagged-__1', reviewed_at: 2, open_flags: 1 });
    await ctx.db.insert('videos', { ...video, source_id: 'just-posted' });
  });
  await expect(t.query(api.publicSitemap.page, { collection: 'videos', cursor: null })).resolves.toEqual({
    entries: [{ pathname: '/videos/watch?v=reviewed-_1', lastmod: null }],
    cursor: null,
  });
});
