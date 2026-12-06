/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { insertFactionRow } from './factionRows.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';
import { ensureProfileForUser } from './lib/profileBootstrap';
import { storedProfileAvatar } from './profiles.test.fixture';

describe('homepage page data', () => {
  test('serves exact Statistics totals without migration readiness', async () => {
    const t = applicationTest();
    const userId = await t.run((ctx) => ctx.db.insert('users', { name: 'Homepage maker' }));
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const profile = await ensureProfileForUser(ctx, userId, {
        displayName: 'Homepage maker',
        imageUrl: null,
      });
      await ctx.db.patch(profile._id, storedProfileAvatar);
    });
    const asUser = t.withIdentity({ subject: userId });
    const faction = await asUser.mutation(api.factions.create, {
      data: { ...assetPublishingFaction, name: 'Homepage faction' },
      group_id: null,
    });
    const ruleset = await asUser.mutation(api.rulesets.create, {
      name: 'HomepageRuleset',
      about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
      group_id: null,
    });
    const question = await asUser.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'How does the homepage stay accurate?',
      tags: ['rules'],
    });
    const answer = await asUser.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'Every source mutation updates the same aggregate transaction.',
    });

    const [homepage, statistics, migrationRuns] = await Promise.all([
      t.query(api.homepage.get, {}),
      t.query(api.statistics.getGlobalTotals, {}),
      t.run((ctx) => ctx.db.query('migration_runs').take(1)),
    ]);
    expect(migrationRuns).toEqual([]);
    expect(homepage.community.counts).toEqual({
      factions: 1,
      rulesets: 1,
      members: 1,
      questions: 1,
      answers: 1,
    });
    expect(homepage.community.counts).toEqual({
      factions: statistics.factions,
      rulesets: statistics.rulesets,
      members: statistics.users,
      questions: statistics.questions,
      answers: statistics.answers,
    });
    expect(homepage.community.newestMembers).toHaveLength(1);

    await asUser.mutation(api.factions.softDelete, { id: faction._id });
    await asUser.mutation(api.rulesets.softDelete, { id: ruleset._id });
    await expect(asUser.mutation(api.faq.deleteAnswer, { id: answer._id })).resolves.toMatchObject({
      id: answer._id,
    });

    expect((await t.query(api.homepage.get, {})).community.counts).toEqual({
      factions: 0,
      rulesets: 0,
      members: 1,
      questions: 1,
      answers: 0,
    });
  });

  test('reuses discoverable profiles in the homepage with exact eligibility and ordering', async () => {
    const t = applicationTest();
    await t.run(async (ctx) => {
      const users = await Promise.all(
        Array.from({ length: 6 }, (_, index) => ctx.db.insert('users', { name: `Homepage member ${index}` }))
      );
      const rows = [
        ['first', '2026-07-01T00:00:00.000Z', 'https://example.com/first.png'],
        ['second', '2026-07-02T00:00:00.000Z', 'https://example.com/second.png'],
        ['user', '2026-07-06T00:00:00.000Z', 'https://example.com/placeholder.png'],
        ['invalid-date', 'not-a-date', 'https://example.com/invalid.png'],
        ['no-avatar', '2026-07-05T00:00:00.000Z', null],
        ['third', '2026-07-03T00:00:00.000Z', 'https://example.com/third.png'],
      ] as const;
      for (const [index, [slug, createdAt, avatarUrl]] of rows.entries()) {
        const id = await ctx.db.insert('profiles', {
          user_id: users[index],
          username: `Member ${index}`,
          avatar: avatarUrl === null ? null : { source_url: avatarUrl },
          account_state: 'active',
          slug,
          created_at: createdAt,
          updated_at: createdAt,
        });
        const profile = await ctx.db.get(id);
        if (!profile) {
          throw new Error('Failed to create homepage test profile');
        }
      }
    });

    await t.mutation(internal.migrations.profile_discovery_profiles_v1, {});

    const discovered = await t.query(api.profiles.newestDiscoverable, { limit: 4 });
    const members = (await t.query(api.homepage.get, {})).community.newestMembers;
    expect(members).toEqual(discovered);
    expect(members.map((member) => member.slug)).toEqual(['third', 'second', 'first']);
    expect(members.map((member) => member.createdAt)).toEqual([
      '2026-07-03T00:00:00.000Z',
      '2026-07-02T00:00:00.000Z',
      '2026-07-01T00:00:00.000Z',
    ]);
  });

  test('spotlights the newest and the latest edited faction by their dates, not by insertion order', async () => {
    const t = applicationTest();
    await t.run(async (rawCtx) => {
      const ctx = applicationTriggers.wrapDB(rawCtx);
      const owner = await ctx.db.insert('users', { name: 'Faction maker' });
      /* The newest is inserted first and the latest edited in the middle, behind a later-inserted, earlier edit, so a read in insertion order finds neither. */
      const edits: Record<number, string> = { 2: '2026-12-01T00:00:00.000Z', 1: '2026-11-01T00:00:00.000Z' };
      for (const [index, day] of [
        [3, 9],
        [0, 1],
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

    const { spotlights } = await t.query(api.homepage.get, {});
    expect(spotlights.newArrival?.slug).toBe('faction-3-original');
    expect(spotlights.freshlyUpdated?.slug).toBe('faction-2-original');
  });
});
