/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test, vi } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { faqQuestionPageAs } from './viewerAccess.test.fixture';

function faqTest(
  transactionLimits?:
    | true
    | {
        bytesRead: number;
        bytesWritten: number;
      }
) {
  const t = applicationTest({ transactionLimits });
  return t;
}

async function faqFixture() {
  const t = faqTest();
  const ids = await t.run(async (ctx) => ({
    ownerId: await ctx.db.insert('users', { name: 'Question owner' }),
    answererId: await ctx.db.insert('users', { name: 'Answer author' }),
    outsiderId: await ctx.db.insert('users', { name: 'Unrelated user' }),
  }));
  const owner = t.withIdentity({ subject: ids.ownerId });
  const answerer = t.withIdentity({ subject: ids.answererId });
  const outsider = t.withIdentity({ subject: ids.outsiderId });
  const ruleset = await owner.mutation(api.rulesets.create, {
    name: 'FAQBehaviorRuleset',
    about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
    group_id: null,
    image_cover: null,
  });

  return { t, ids, owner, answerer, outsider, ruleset };
}

/** A question whose 200 earliest answers fill the page's bound, with the answerer's own answer the 201st. */
async function viewerAnswerBeyondPageBound() {
  const fixture = await faqFixture();
  const { t, ids, owner, ruleset } = fixture;
  const question = await owner.mutation(api.faq.createQuestion, {
    rulesetId: ruleset._id,
    question: 'Can a bounded page still detect that I answered?',
    tags: ['rules'],
  });
  /* The page shows the newest answers, so the oldest one falls outside it. */
  await t.run(async (ctx) => {
    await ctx.db.insert('faq_answers', {
      faq_item_id: question.questionId,
      answer: 'The viewer answer beyond the page bound.',
      answered_by: ids.answererId,
      created_at: new Date(0).toISOString(),
    });
    for (let index = 1; index <= 200; index += 1) {
      await ctx.db.insert('faq_answers', {
        faq_item_id: question.questionId,
        answer: `Visible answer ${index}`,
        answered_by: ids.outsiderId,
        created_at: new Date(index).toISOString(),
      });
    }
  });
  return { ...fixture, question };
}

describe('FAQ lifecycle', () => {
  test('creates questions with and without an atomic initial answer', async () => {
    const { owner, ruleset } = await faqFixture();

    const withoutAnswer = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: '  What happens without an initial answer?  ',
      tags: ['rules'],
    });
    const withoutAnswerPage = await faqQuestionPageAs(owner, {
      rulesetSlug: ruleset.slug,
      questionSlug: withoutAnswer.questionSlug,
    });
    expect(withoutAnswerPage).toMatchObject({
      question: { text: 'What happens without an initial answer?', tags: ['rules'] },
      answers: [],
    });

    const withAnswer = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Can a question start answered?',
      initialAnswer: '  Yes, in the same mutation.  ',
      tags: ['errata'],
    });
    const withAnswerPage = await faqQuestionPageAs(owner, {
      rulesetSlug: ruleset.slug,
      questionSlug: withAnswer.questionSlug,
    });
    expect(withAnswerPage.answers).toHaveLength(1);
    expect(withAnswerPage.answers[0]).toMatchObject({
      text: 'Yes, in the same mutation.',
    });
  });

  test('a question carries an optional description that edits can set, keep or clear', async () => {
    const { t, owner, ruleset } = await faqFixture();
    const page = (questionSlug: string) => faqQuestionPageAs(owner, { rulesetSlug: ruleset.slug, questionSlug });

    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Can a fleet ship and then move?',
      description: '  Rulebook p14 says one thing.\n\nThe errata says another.  ',
      tags: ['rules'],
    });
    expect((await page(question.questionSlug)).question.description).toBe(
      'Rulebook p14 says one thing.\n\nThe errata says another.'
    );

    /* The description is searchable, and the combined search text stays within its bound. */
    const long = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Is a long description still found?',
      description: `Sardaukar ${'x'.repeat(3000)}`,
      tags: ['rules'],
    });
    const searchText = await t.run(async (ctx) => {
      const entry = await ctx.db
        .query('catalogue_entries')
        .filter((q) => q.eq(q.field('source_id'), long.questionId))
        .first();
      return entry?.search_text ?? '';
    });
    expect(searchText).toContain('Sardaukar');
    expect(searchText.length).toBeLessThanOrEqual(2000);

    const blank = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Does a blank description stay unset?',
      description: '   ',
      tags: ['rules'],
    });
    expect((await page(blank.questionSlug)).question.description).toBeUndefined();

    await owner.mutation(api.faq.editQuestion, {
      questionId: question.questionId,
      input: { question: 'Can a fleet ship and then move?', description: 'Only the errata.', tags: ['rules'] },
    });
    expect((await page(question.questionSlug)).question.description).toBe('Only the errata.');

    await owner.mutation(api.faq.editQuestion, {
      questionId: question.questionId,
      input: { question: 'Can a fleet ship and then move?', tags: ['errata'] },
    });
    expect((await page(question.questionSlug)).question.description).toBe('Only the errata.');

    await owner.mutation(api.faq.editQuestion, {
      questionId: question.questionId,
      input: { question: 'Can a fleet ship and then move?', description: '', tags: ['rules'] },
    });
    expect((await page(question.questionSlug)).question.description).toBeUndefined();
  });

  test('enforces authoritative semantic validation for questions, tags, and answers', async () => {
    const { owner, answerer, ruleset } = await faqFixture();

    await expect(
      owner.mutation(api.faq.createQuestion, {
        rulesetId: ruleset._id,
        question: '   ',
        tags: ['rules'],
      })
    ).rejects.toThrow('Question is required');
    await expect(
      owner.mutation(api.faq.createQuestion, {
        rulesetId: ruleset._id,
        question: 'Which tag applies?',
        tags: [],
      })
    ).rejects.toThrow('Select at least one tag');

    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'What makes an answer valid?',
      tags: ['rules'],
    });
    await expect(
      answerer.mutation(api.faq.createAnswer, {
        faq_item_id: question.questionId,
        answer: '   ',
      })
    ).rejects.toThrow('Answer is required');
  });

  test('allows at most one answer per user for a question', async () => {
    const { owner, answerer, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Can one person answer twice?',
      tags: ['rules'],
    });

    await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'The first answer is accepted.',
    });
    await expect(
      answerer.mutation(api.faq.createAnswer, {
        faq_item_id: question.questionId,
        answer: 'The second answer is rejected.',
      })
    ).rejects.toThrow('You already answered this question');
  });

  test('does not offer another answer when the viewer answer is outside the visible bound', async () => {
    const { answerer, ruleset, question } = await viewerAnswerBeyondPageBound();

    const page = await faqQuestionPageAs(answerer, {
      rulesetSlug: ruleset.slug,
      questionSlug: question.questionSlug,
    });

    expect(page.answers).toHaveLength(200);
    expect(page.answers.some((answer) => answer.text.includes('viewer answer'))).toBe(false);
    expect(page.viewer.answerQuestion).toBe(false);
  });

  test('viewerAnswered finds a viewer answer outside the visible bound', async () => {
    const { owner, answerer, question } = await viewerAnswerBeyondPageBound();

    await expect(answerer.query(api.faq.viewerAnswered, { questionId: question.questionId })).resolves.toBe(true);
    await expect(owner.query(api.faq.viewerAnswered, { questionId: question.questionId })).resolves.toBe(false);
  });

  test('keeps question ownership and answer moderation independent of ruleset membership', async () => {
    const t = faqTest();
    const ids = await t.run(async (ctx) => {
      const rulesetOwnerId = await ctx.db.insert('users', { name: 'Ruleset owner' });
      const groupMemberId = await ctx.db.insert('users', { name: 'Group member' });
      const questionOwnerId = await ctx.db.insert('users', { name: 'Question owner' });
      const outsiderId = await ctx.db.insert('users', { name: 'Unrelated user' });
      const groupId = await ctx.db.insert('groups', {
        name: 'FAQ maintainers',
        slug: 'faq-maintainers',
        created_at: '2026-08-05T00:00:00.000Z',
        created_by: rulesetOwnerId,
        is_deleted: false,
      });
      await ctx.db.insert('group_members', {
        group_id: groupId,
        user_id: rulesetOwnerId,
        status: 'active',
        requested_at: '2026-08-05T00:00:00.000Z',
        approved_at: '2026-08-05T00:00:00.000Z',
        approved_by: rulesetOwnerId,
      });
      await ctx.db.insert('group_members', {
        group_id: groupId,
        user_id: groupMemberId,
        status: 'active',
        requested_at: '2026-08-05T00:00:00.000Z',
        approved_at: '2026-08-05T00:00:00.000Z',
        approved_by: rulesetOwnerId,
      });
      return { rulesetOwnerId, groupMemberId, questionOwnerId, outsiderId, groupId };
    });
    const rulesetOwner = t.withIdentity({ subject: ids.rulesetOwnerId });
    const groupMember = t.withIdentity({ subject: ids.groupMemberId });
    const questionOwner = t.withIdentity({ subject: ids.questionOwnerId });
    const outsider = t.withIdentity({ subject: ids.outsiderId });
    const ruleset = await rulesetOwner.mutation(api.rulesets.create, {
      name: 'CollaborativeFAQRuleset',
      about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
      group_id: ids.groupId,
      image_cover: null,
    });
    const question = await questionOwner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Who controls this question?',
      tags: ['rules'],
    });
    const answer = await groupMember.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'The answer remains owned by its author.',
    });

    await expect(
      questionOwner.mutation(api.faq.editQuestion, {
        questionId: question.questionId,
        input: { question: 'Does its author control this question?', tags: ['rules'] },
      })
    ).resolves.toMatchObject({ question: 'Does its author control this question?' });
    await expect(
      groupMember.mutation(api.faq.editAnswer, {
        answerId: answer._id,
        input: { answer: 'Only the answer author may rewrite it.' },
      })
    ).resolves.toMatchObject({ answer: 'Only the answer author may rewrite it.' });
    await expect(
      questionOwner.mutation(api.faq.editAnswer, {
        answerId: answer._id,
        input: { answer: 'The question owner may not rewrite it.' },
      })
    ).rejects.toThrow('Not authorized');
    await expect(
      outsider.mutation(api.faq.editQuestion, {
        questionId: question.questionId,
        input: { question: 'An unrelated user cannot rewrite it.', tags: ['rules'] },
      })
    ).rejects.toThrow('Not authorized');
    await expect(outsider.mutation(api.faq.deleteQuestion, { questionId: question.questionId })).rejects.toThrow(
      'Not authorized'
    );
    await expect(outsider.mutation(api.faq.deleteAnswer, { id: answer._id })).rejects.toThrow('Not authorized');
    await expect(questionOwner.mutation(api.faq.deleteAnswer, { id: answer._id })).resolves.toMatchObject({
      id: answer._id,
    });
    await expect(
      questionOwner.mutation(api.faq.deleteQuestion, { questionId: question.questionId })
    ).resolves.toMatchObject({
      id: question.questionId,
    });
  });

  test('accepts only an answer from the same question and supports unaccepting it', async () => {
    const { owner, answerer, outsider, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Which answer is accepted?',
      tags: ['rules'],
    });
    const otherQuestion = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Which answer belongs elsewhere?',
      tags: ['rules'],
    });
    const answer = await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'This answer belongs to the first question.',
    });
    const otherAnswer = await outsider.mutation(api.faq.createAnswer, {
      faq_item_id: otherQuestion.questionId,
      answer: 'This answer belongs to the second question.',
    });

    await expect(
      answerer.mutation(api.faq.setAcceptedAnswer, {
        faq_item_id: question.questionId,
        accepted_answer_id: answer._id,
      })
    ).rejects.toThrow('Not authorized');
    await expect(
      owner.mutation(api.faq.setAcceptedAnswer, {
        faq_item_id: question.questionId,
        accepted_answer_id: otherAnswer._id,
      })
    ).rejects.toThrow('Accepted answer must belong to this question');

    await owner.mutation(api.faq.setAcceptedAnswer, {
      faq_item_id: question.questionId,
      accepted_answer_id: answer._id,
    });
    expect(
      await faqQuestionPageAs(owner, {
        rulesetSlug: ruleset.slug,
        questionSlug: question.questionSlug,
      })
    ).toMatchObject({ answers: [{ id: answer._id, accepted: true }] });

    await owner.mutation(api.faq.setAcceptedAnswer, {
      faq_item_id: question.questionId,
      accepted_answer_id: null,
    });
    expect(
      await faqQuestionPageAs(owner, {
        rulesetSlug: ruleset.slug,
        questionSlug: question.questionSlug,
      })
    ).toMatchObject({ answers: [{ id: answer._id, accepted: false }] });
  });

  test('an answer on a deleted ruleset cannot be edited', async () => {
    const { t, owner, answerer, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Does a deleted ruleset keep its answers?',
      tags: ['rules'],
    });
    const answer = await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'They stay as they were until the ruleset is restored.',
    });
    await t.run(async (ctx) => await ctx.db.patch(ruleset._id, { is_deleted: true }));
    await expect(
      answerer.mutation(api.faq.editAnswer, {
        answerId: answer._id,
        input: { answer: 'Changed while it was deleted.' },
      })
    ).rejects.toThrow('Ruleset not found');
  });

  test('acceptance has its own stable timestamp, cleared on unaccept and renewed on acceptance', async () => {
    const { t, owner, answerer, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'When was this answer accepted?',
      tags: ['rules'],
    });
    const answer = await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'Acceptance has its own timestamp.',
    });
    const locator = { rulesetSlug: ruleset.slug, questionSlug: question.questionSlug };
    const first = '2030-01-01T12:00:00.000Z';
    const later = '2030-01-02T12:00:00.000Z';
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(first));
      await owner.mutation(api.faq.setAcceptedAnswer, {
        faq_item_id: question.questionId,
        accepted_answer_id: answer._id,
      });
      expect((await t.query(api.faq.question, locator)).answers[0]!.acceptedAt).toBe(first);
      vi.setSystemTime(new Date(later));
      await owner.mutation(api.faq.editQuestion, {
        questionId: question.questionId,
        input: { question: 'When was this edited question answered?', tags: ['rules'] },
      });
      await answerer.mutation(api.faq.editAnswer, {
        answerId: answer._id,
        input: { answer: 'This edited answer keeps its acceptance timestamp.' },
      });
      await owner.mutation(api.faq.setAcceptedAnswer, {
        faq_item_id: question.questionId,
        accepted_answer_id: answer._id,
      });
      expect((await t.query(api.faq.question, locator)).answers[0]!.acceptedAt).toBe(first);
      await owner.mutation(api.faq.setAcceptedAnswer, { faq_item_id: question.questionId, accepted_answer_id: null });
      expect((await t.query(api.faq.question, locator)).answers[0]).toMatchObject({
        accepted: false,
        acceptedAt: null,
      });
      /* A transaction never runs at or before the last commit's time, so the renewal gets a time of its own. */
      const renewed = '2030-01-03T12:00:00.000Z';
      vi.setSystemTime(new Date(renewed));
      await owner.mutation(api.faq.setAcceptedAnswer, {
        faq_item_id: question.questionId,
        accepted_answer_id: answer._id,
      });
      expect((await t.query(api.faq.question, locator)).answers[0]!.acceptedAt).toBe(renewed);
      await answerer.mutation(api.faq.deleteAnswer, { id: answer._id });
      expect(await t.run((ctx) => ctx.db.get('faq_items', question.questionId))).toMatchObject({
        accepted_answer_id: null,
        accepted_at: null,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test('legacy accepted answers retain an unknown acceptance date after edits or repeated acceptance', async () => {
    const { t, owner, answerer, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'When was a legacy answer accepted?',
      tags: ['rules'],
    });
    const answer = await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'Its date was never recorded.',
    });
    await t.run((ctx) => ctx.db.patch('faq_items', question.questionId, { accepted_answer_id: answer._id }));
    await owner.mutation(api.faq.editQuestion, {
      questionId: question.questionId,
      input: { question: 'This legacy question has now been edited.', tags: ['rules'] },
    });
    await owner.mutation(api.faq.setAcceptedAnswer, {
      faq_item_id: question.questionId,
      accepted_answer_id: answer._id,
    });
    const page = await t.query(api.faq.question, { rulesetSlug: ruleset.slug, questionSlug: question.questionSlug });
    expect(page.answers[0]).toMatchObject({ accepted: true, acceptedAt: null });
  });

  test('clears acceptance when the accepted answer is deleted', async () => {
    const { t, owner, answerer, ruleset } = await faqFixture();
    const question = await owner.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'What happens when the accepted answer is removed?',
      tags: ['rules'],
    });
    const answer = await answerer.mutation(api.faq.createAnswer, {
      faq_item_id: question.questionId,
      answer: 'The accepted-answer reference is cleared.',
    });
    await owner.mutation(api.faq.setAcceptedAnswer, {
      faq_item_id: question.questionId,
      accepted_answer_id: answer._id,
    });
    const acceptedAnswerId = async () =>
      await t.run(async (ctx) => (await ctx.db.get('faq_items', question.questionId))?.accepted_answer_id);
    expect(await acceptedAnswerId()).toBe(answer._id);

    await answerer.mutation(api.faq.deleteAnswer, { id: answer._id });

    const page = await faqQuestionPageAs(owner, {
      rulesetSlug: ruleset.slug,
      questionSlug: question.questionSlug,
    });
    expect(page.answers).toEqual([]);
    /* The page cannot tell a dangling reference from a cleared one, so the stored question is read directly. */
    expect(await acceptedAnswerId()).toBeNull();
  });

  test('deletes large answer sets in bounded aggregate-safe batches', async () => {
    const t = faqTest(true);
    const userId = await t.run((ctx) => ctx.db.insert('users', { name: 'FAQ owner' }));
    const asUser = t.withIdentity({ subject: userId });
    const ruleset = await asUser.mutation(api.rulesets.create, {
      name: 'LargeFAQRuleset',
      about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
      group_id: null,
      image_cover: null,
    });
    const question = await asUser.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'How are large discussions deleted safely?',
      tags: ['rules'],
    });
    await t.run(async (ctx) => {
      for (let index = 0; index < 501; index += 1) {
        await ctx.db.insert('faq_answers', {
          faq_item_id: question.questionId,
          answer: `Answer ${index}`,
          answered_by: userId,
          created_at: new Date(index).toISOString(),
        });
      }
    });

    vi.useFakeTimers();
    try {
      await asUser.mutation(api.faq.deleteQuestion, { questionId: question.questionId });
      const afterFirstBatch = await t.run(async (ctx) => ({
        question: await ctx.db.get(question.questionId),
        answers: await ctx.db
          .query('faq_answers')
          .withIndex('by_faq_item_created', (q) => q.eq('faq_item_id', question.questionId))
          .take(600),
      }));
      expect(afterFirstBatch.question).not.toBeNull();
      expect(afterFirstBatch.answers).toHaveLength(401);

      await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    } finally {
      vi.useRealTimers();
    }

    const afterCleanup = await t.run(async (ctx) => ({
      question: await ctx.db.get(question.questionId),
      answers: await ctx.db
        .query('faq_answers')
        .withIndex('by_faq_item_created', (q) => q.eq('faq_item_id', question.questionId))
        .take(1),
    }));
    expect(afterCleanup.question).toBeNull();
    expect(afterCleanup.answers).toEqual([]);
  });

  test('reserves transaction headroom while deleting large answer documents', async () => {
    const t = faqTest({
      bytesRead: 3 * 1024 * 1024,
      bytesWritten: 3 * 1024 * 1024,
    });
    const userId = await t.run((ctx) => ctx.db.insert('users', { name: 'Large answer owner' }));
    const asUser = t.withIdentity({ subject: userId });
    const ruleset = await asUser.mutation(api.rulesets.create, {
      name: 'LargeAnswerRuleset',
      about: 'A test ruleset with an About long enough to satisfy the fifty character floor.',
      group_id: null,
      image_cover: null,
    });
    const question = await asUser.mutation(api.faq.createQuestion, {
      rulesetId: ruleset._id,
      question: 'Can large answers be deleted without exhausting a transaction?',
      tags: ['rules'],
    });
    const largeAnswer = 'a'.repeat(400 * 1024);
    for (let index = 0; index < 6; index += 1) {
      await t.run((ctx) =>
        ctx.db.insert('faq_answers', {
          faq_item_id: question.questionId,
          answer: largeAnswer,
          answered_by: userId,
          created_at: new Date(index).toISOString(),
        })
      );
    }

    vi.useFakeTimers();
    try {
      await asUser.mutation(api.faq.deleteQuestion, { questionId: question.questionId });
      const remainingAfterFirstBatch = await t.run((ctx) =>
        ctx.db
          .query('faq_answers')
          .withIndex('by_faq_item_created', (q) => q.eq('faq_item_id', question.questionId))
          .take(10)
      );
      expect(remainingAfterFirstBatch.length).toBeGreaterThan(0);
      expect(remainingAfterFirstBatch.length).toBeLessThan(6);

      await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    } finally {
      vi.useRealTimers();
    }

    const afterCleanup = await t.run(async (ctx) => ({
      question: await ctx.db.get(question.questionId),
      answers: await ctx.db
        .query('faq_answers')
        .withIndex('by_faq_item_created', (q) => q.eq('faq_item_id', question.questionId))
        .take(1),
    }));
    expect(afterCleanup.question).toBeNull();
    expect(afterCleanup.answers).toEqual([]);
  });
});
