/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { RULEBOOK_CATALOGUE_VERSION } from '../src/shared/rulebooks/contents';
import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { applicationTest } from './application.test.fixture';
import { insertFactionRow } from './factionRows.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';
import { seedRulebookStarterContents } from './rulebooks.test.fixture';
import type { MutationCtx } from './types';

const at = '2026-10-21T00:00:00.000Z';
const paginationOpts = { numItems: 2, cursor: null };

async function fixture() {
  const t = applicationTest();
  const ids = await t.run(async (raw) => {
    const ctx = applicationTriggers.wrapDB(raw);
    const user = await ctx.db.insert('users', { name: 'Asker' });
    await ctx.db.insert('profiles', {
      user_id: user,
      username: 'Asker',
      slug: 'asker',
      account_state: 'active',
      created_at: at,
      updated_at: at,
    });
    const ruleset = await ctx.db.insert('rulesets', {
      name: 'Classic',
      slug: 'classic',
      about: 'A ruleset description long enough to meet its authoring requirement.',
      owner_id: user,
      group_id: null,
      is_deleted: false,
      created_at: at,
      updated_at: at,
    });
    const otherRuleset = await ctx.db.insert('rulesets', {
      name: 'Advanced',
      slug: 'advanced',
      about: 'Another ruleset description long enough to meet its authoring requirement.',
      owner_id: user,
      group_id: null,
      is_deleted: false,
      created_at: at,
      updated_at: at,
    });
    const { faction, assets } = await seedTargets(ctx, user, otherRuleset);
    const questions = [];
    for (let day = 1; day <= 5; day++) {
      const created = `2026-10-0${day}T00:00:00.000Z`;
      questions.push(
        await ctx.db.insert('faq_items', {
          ruleset_id: day % 2 === 0 ? otherRuleset : ruleset,
          slug: String(day),
          question: `Question ${day}?`,
          asked_by: user,
          tags: ['rules'],
          created_at: created,
          updated_at: created,
          accepted_answer_id: null,
        })
      );
    }
    return { user, ruleset, otherRuleset, faction, assets, questions };
  });
  return { t, ids, viewer: t.withIdentity({ subject: ids.user }) };
}

describe('FAQ reference public pages', () => {
  test('links a discussion to its own published books in ruleset order while Play retains starter books', async () => {
    const { t, ids, viewer } = await fixture();
    const create = (name: string, ruleset_id = ids.ruleset) =>
      viewer.mutation(api.rulebooks.create, {
        catalogue_version: RULEBOOK_CATALOGUE_VERSION,
        ruleset_id,
        name,
        source: { kind: 'starter' },
      });
    const first = await create('Storm');
    await create('Unwritten');
    await seedRulebookStarterContents(t, first);
    await seedRulebookStarterContents(t, await create('Battle'));
    await seedRulebookStarterContents(t, await create('Unrelated', ids.otherRuleset));
    const args = { rulesetSlug: 'classic', questionSlug: '1', paginationOpts };
    const books = async () => (await t.query(api.faq.questionPage, args)).page[0]!.detail!.rulebooks;
    expect(await books()).toEqual([
      { name: 'Storm', slug: 'storm' },
      { name: 'Battle', slug: 'battle' },
    ]);
    expect(
      (await t.query(api.rulesets.playReference, { slug: 'classic' }))?.rulebooks.map((book) => book.name)
    ).toEqual(['Storm', 'Unwritten', 'Battle']);
    await t.run(async (ctx) => {
      await ctx.db.patch('rulebooks', first.rulebook._id, { is_deleted: true, deleted_at: at });
    });
    expect(await books()).toEqual([{ name: 'Battle', slug: 'battle' }]);
  });

  test('FAQ pages return catalogue previews across rulesets and asset types, retaining cursors through deleted targets', async () => {
    const { t, ids, viewer } = await fixture();
    for (const id of ids.assets) {
      await viewer.mutation(api.faqReferences.add, { questionId: ids.questions[0]!, target: { kind: 'asset', id } });
    }
    await viewer.mutation(api.faqReferences.add, {
      questionId: ids.questions[0]!,
      target: { kind: 'faction', id: ids.faction },
    });
    const locator = { rulesetSlug: 'classic', questionSlug: '1' };
    const first = await t.query(api.faq.questionPage, { ...locator, paginationOpts });
    expect(first.page[0]!.detail).toMatchObject({
      question: { id: ids.questions[0] },
      referenceRuleset: { owner_id: ids.user },
    });
    const firstIds = first.page[0]!.items.map((item) => item.id);
    await t.run(async (ctx) => {
      for (const id of firstIds) {
        const asset = ctx.db.normalizeId('assets', id);
        if (asset) {
          await ctx.db.patch('assets', asset, { is_deleted: true });
        } else {
          await ctx.db.patch('factions', ctx.db.normalizeId('factions', id)!, { is_deleted: true });
        }
      }
    });
    const hidden = await t.query(api.faq.questionPage, { ...locator, paginationOpts });
    expect(hidden.page[0]!.items).toEqual([]);
    expect(hidden.isDone).toBe(false);
    const seen = [];
    let page = hidden;
    while (!page.isDone) {
      page = await t.query(api.faq.questionPage, {
        ...locator,
        paginationOpts: { numItems: 2, cursor: page.continueCursor },
      });
      expect(page.page[0]!.detail).toBeNull();
      seen.push(...page.page[0]!.items);
    }
    expect(seen).toHaveLength(3);
    expect(new Set(seen.map((item) => item.id)).size).toBe(3);
  });

  test('asset and faction feeds share one newest-question-first list with ruleset labels, regardless of link order', async () => {
    const { t, ids, viewer } = await fixture();
    for (const questionId of ids.questions.toReversed()) {
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'asset', id: ids.assets[0]! } });
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'faction', id: ids.faction } });
    }
    const assetArgs = { type: 'card-treachery', slug: 'card-treachery' };
    const first = await t.query(api.assets.detailPage, { ...assetArgs, paginationOpts });
    expect(first.page[0]!.detail).toEqual(await t.query(api.assets.page, assetArgs));
    expect(first.page[0]!.items.map((item) => [item.question, item.ruleset.slug])).toEqual([
      ['Question 5?', 'classic'],
      ['Question 4?', 'advanced'],
    ]);
    const items = [...first.page[0]!.items];
    let page = first;
    while (!page.isDone) {
      page = await t.query(api.assets.detailPage, {
        ...assetArgs,
        paginationOpts: { numItems: 2, cursor: page.continueCursor },
      });
      expect(page.page[0]!.detail).toBeNull();
      items.push(...page.page[0]!.items);
    }
    expect(items.map((item) => item._id)).toEqual(ids.questions.toReversed());
    const faction = await t.query(api.factions.detailPage, {
      slug: 'atreides',
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(faction.page[0]!.detail).toEqual(await t.query(api.factions.pageBySlug, { slug: 'atreides' }));
    expect(faction.page[0]!.items.map((item) => item._id)).toEqual(ids.questions.toReversed());
    await t.run((ctx) => ctx.db.patch('rulesets', ids.otherRuleset, { is_deleted: true }));
    const filtered = await t.query(api.assets.detailPage, {
      ...assetArgs,
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(filtered.page[0]!.items.map((item) => item.question)).toEqual(['Question 5?', 'Question 3?', 'Question 1?']);
  });

  test('detail queries keep the FAQ read budget when questions share large targets', async () => {
    const { t, ids, viewer } = await fixture();
    const assetId = ids.assets[0]!;
    await t.run(async (ctx) => {
      const about = 'Large authored material '.repeat(3000);
      await ctx.db.patch('assets', assetId, { data: { name: 'Large card', about } });
      await ctx.db.patch('factions', ids.faction, {
        data: { ...assetPublishingFaction, rules: { ...assetPublishingFaction.rules, startText: about } },
      });
    });
    for (const questionId of ids.questions) {
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'asset', id: assetId } });
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'faction', id: ids.faction } });
    }
    const limits = { transactionLimits: { bytesRead: 192 * 1024 } };
    const asset = { type: 'card-treachery', slug: 'card-treachery', paginationOpts: { cursor: null, numItems: 3 } };
    const faction = { slug: 'atreides', paginationOpts: asset.paginationOpts };
    const firstAsset = await t.run((ctx) => ctx.runQuery(api.assets.detailPage, asset, limits));
    const firstFaction = await t.run((ctx) => ctx.runQuery(api.factions.detailPage, faction, limits));
    expect(firstAsset.page[0]!.detail?.asset.id).toBe(assetId);
    expect(firstFaction.page[0]!.detail?.faction._id).toBe(ids.faction);
    const remaining = await t.run((ctx) =>
      ctx.runQuery(
        api.assets.detailPage,
        {
          ...asset,
          paginationOpts: { ...asset.paginationOpts, cursor: firstAsset.continueCursor },
        },
        limits
      )
    );
    expect(remaining.page[0]!.detail).toBeNull();
    expect([...firstAsset.page[0]!.items, ...remaining.page[0]!.items].map((item) => item._id)).toEqual(
      ids.questions.toReversed()
    );
  });

  test('an empty reverse range retains its native cursor when its questions are missing', async () => {
    const { t, ids, viewer } = await fixture();
    for (const questionId of ids.questions) {
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'asset', id: ids.assets[0]! } });
    }
    await t.run(async (ctx) => {
      await ctx.db.delete('faq_items', ids.questions[4]!);
      await ctx.db.delete('faq_items', ids.questions[3]!);
    });
    const args = { type: 'card-treachery', slug: 'card-treachery' };
    const empty = await t.query(api.assets.detailPage, { ...args, paginationOpts });
    expect(empty.page[0]!.detail?.asset.id).toBe(ids.assets[0]);
    expect(empty.page[0]!.items).toEqual([]);
    expect(empty.isDone).toBe(false);
    const next = await t.query(api.assets.detailPage, {
      ...args,
      paginationOpts: { numItems: 2, cursor: empty.continueCursor },
    });
    expect(next.page[0]!.items.map((item) => item.question)).toEqual(['Question 3?', 'Question 2?']);
  });

  test('picker choices use the complete catalogue with all asset types and exclude deleted targets', async () => {
    const { t, ids } = await fixture();
    const assets = await t.query(api.faqReferences.options, {
      kind: 'asset',
      q: '',
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(assets.page.map((item) => (item.kind === 'asset' ? item.asset.type : ''))).toEqual(
      expect.arrayContaining(['card-treachery', 'token-disc', 'board', 'bundle'])
    );
    const faction = await t.query(api.faqReferences.options, { kind: 'faction', q: 'Atreides', paginationOpts });
    expect(faction.page[0]).toMatchObject({
      kind: 'faction',
      id: ids.faction,
      faction: { rulesets: [{ slug: 'advanced', coverThumbUrl: null }] },
    });
    await t.run((ctx) => ctx.db.patch('assets', ids.assets[0]!, { is_deleted: true }));
    const deleted = await t.query(api.faqReferences.options, { kind: 'asset', q: 'card-treachery', paginationOpts });
    expect(deleted.page).toEqual([]);
  });
  test('related questions rank exact shared targets ahead of newer partial matches, across rulesets', async () => {
    const { t, ids, viewer } = await fixture();
    const faction = { kind: 'faction' as const, id: ids.faction };
    const asset = { kind: 'asset' as const, id: ids.assets[0]! };
    for (const index of [0, 1, 2, 4]) {
      await viewer.mutation(api.faqReferences.add, { questionId: ids.questions[index]!, target: faction });
    }
    for (const index of [3, 2, 1, 0]) {
      await viewer.mutation(api.faqReferences.add, { questionId: ids.questions[index]!, target: asset });
    }
    const result = await t.query(api.faq.questionPage, { rulesetSlug: 'classic', questionSlug: '1', paginationOpts });
    const related = result.page[0]!.detail!.relatedQuestions;
    expect(related.map((item) => item._id)).toEqual([
      ids.questions[2],
      ids.questions[1],
      ids.questions[4],
      ids.questions[3],
    ]);
    expect(related[1]!.ruleset.slug).toBe('advanced');
    expect(related[0]!.list_details.references).toHaveLength(2);
    await t.run((ctx) => ctx.db.patch('assets', ids.assets[0]!, { is_deleted: true }));
    const withoutAsset = await t.query(api.faq.questionPage, {
      rulesetSlug: 'classic',
      questionSlug: '1',
      paginationOpts,
    });
    expect(withoutAsset.page[0]!.detail!.relatedQuestions.map((item) => item._id)).toEqual([
      ids.questions[4],
      ids.questions[2],
      ids.questions[1],
    ]);
    await t.run(async (ctx) => {
      await ctx.db.patch('rulesets', ids.otherRuleset, { is_deleted: true });
      await ctx.db.delete('faq_items', ids.questions[2]!);
    });
    const remaining = await t.query(api.faq.questionPage, {
      rulesetSlug: 'classic',
      questionSlug: '1',
      paginationOpts,
    });
    expect(remaining.page[0]!.detail!.relatedQuestions.map((item) => item._id)).toEqual([ids.questions[4]]);
    await t.run((ctx) => ctx.db.patch('factions', ids.faction, { is_deleted: true }));
    const noLiveTargets = await t.query(api.faq.questionPage, {
      rulesetSlug: 'classic',
      questionSlug: '1',
      paginationOpts,
    });
    expect(noLiveTargets.page[0]!.detail!.relatedQuestions).toEqual([]);
  });

  test('rechecks overlap outside a reverse range and returns at most five unique questions', async () => {
    const { t, ids, viewer } = await fixture();
    for (const questionId of [ids.questions[0]!, ids.questions[1]!]) {
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'faction', id: ids.faction } });
      await viewer.mutation(api.faqReferences.add, { questionId, target: { kind: 'asset', id: ids.assets[0]! } });
    }
    const newer = await t.run(async (raw) => {
      const ctx = applicationTriggers.wrapDB(raw);
      const questions = [];
      for (let index = 0; index < 36; index++) {
        const created = new Date(Date.UTC(2026, 10, index + 1)).toISOString();
        const questionId = await ctx.db.insert('faq_items', {
          ruleset_id: ids.ruleset,
          slug: `newer-${index}`,
          question: `Newer related question ${index}`,
          asked_by: ids.user,
          created_at: created,
          updated_at: created,
          accepted_answer_id: null,
        });
        await ctx.db.insert('faq_references', {
          faq_item_id: questionId,
          kind: 'asset',
          target_id: ids.assets[0]!,
          question_created_at: created,
        });
        questions.push(questionId);
      }
      return questions;
    });
    const result = await t.query(api.faq.questionPage, { rulesetSlug: 'classic', questionSlug: '1', paginationOpts });
    expect(result.page[0]!.detail!.relatedQuestions.map((item) => item._id)).toEqual([
      ids.questions[1],
      ...newer.slice(-4).reverse(),
    ]);
  });

  test('heavily referenced questions still return five related questions', async () => {
    const { t, ids } = await fixture();
    await t.run(async (ctx) => {
      const asset = (await ctx.db.get('assets', ids.assets[0]!))!;
      const { _id, _creationTime, ...input } = asset;
      const targets = [asset._id];
      for (let index = 1; index < 24; index++) {
        targets.push(await ctx.db.insert('assets', { ...input, slug: `budget-${index}` }));
      }
      const questions = [...ids.questions];
      for (let index = 0; index < 60; index++) {
        questions.push(
          await ctx.db.insert('faq_items', {
            ruleset_id: ids.ruleset,
            slug: `budget-${index}`,
            question: `Budget question ${index}?`,
            asked_by: ids.user,
            created_at: at,
            updated_at: at,
            accepted_answer_id: null,
          })
        );
      }
      for (const questionId of questions) {
        for (const targetId of targets) {
          await ctx.db.insert('faq_references', {
            faq_item_id: questionId,
            kind: 'asset',
            target_id: targetId,
            question_created_at: at,
          });
        }
      }
    });
    const result = await t.query(api.faq.questionPage, { rulesetSlug: 'classic', questionSlug: '1', paginationOpts });
    const related = result.page[0]!.detail!.relatedQuestions;
    expect(related).toHaveLength(5);
    expect(related.some((question) => question._id === ids.questions[0])).toBe(false);
  });

  test('a question with no references has no recommendations', async () => {
    const { t } = await fixture();
    const result = await t.query(api.faq.questionPage, { rulesetSlug: 'classic', questionSlug: '1', paginationOpts });
    expect(result.page[0]!.detail!.relatedQuestions).toEqual([]);
  });
});

async function seedTargets(ctx: MutationCtx, user: Id<'users'>, otherRuleset: Id<'rulesets'>) {
  const faction = await insertFactionRow(ctx, {
    owner_id: user,
    group_id: null,
    slug: 'atreides',
    data: assetPublishingFaction,
    is_deleted: false,
    created_at: at,
    updated_at: at,
  });
  await ctx.db.insert('ruleset_factions', { ruleset_id: otherRuleset, faction_id: faction, position: 0 });
  const assets = [];
  for (const type of ['card-treachery', 'token-disc', 'board', 'bundle']) {
    assets.push(
      await ctx.db.insert('assets', {
        owner_id: user,
        group_id: null,
        slug: type,
        type,
        data: { name: type },
        is_deleted: false,
        created_at: at,
        updated_at: at,
      })
    );
  }

  return { faction, assets };
}
