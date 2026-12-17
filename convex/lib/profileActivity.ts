import { DirectAggregate } from '@convex-dev/aggregate';
import type { Triggers } from 'convex-helpers/server/triggers';

import { components } from '../_generated/api';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { liveGroupOrNull } from './collaborativeAccess';
import { memoised } from './memoised';

export const PROFILE_ACTIVITY_METRICS = ['groups', 'factions', 'questions', 'answers'] as const;

export type ProfileActivityMetric = (typeof PROFILE_ACTIVITY_METRICS)[number];

type ActivityItem = {
  namespace: ProfileActivityMetric;
  key: [string];
  id: string;
};

const profileActivity = new DirectAggregate<{
  Namespace: ProfileActivityMetric;
  Key: [string];
  Id: string;
}>(components.profileActivity);

function membershipItem(membership: Doc<'group_members'>): ActivityItem | null {
  return membership.status === 'active' ? { namespace: 'groups', key: [membership.user_id], id: membership._id } : null;
}

function factionItem(faction: Doc<'factions'>): ActivityItem | null {
  return faction.is_deleted ? null : { namespace: 'factions', key: [faction.owner_id], id: faction._id };
}

function questionItem(question: Doc<'faq_items'>): ActivityItem {
  return { namespace: 'questions', key: [question.asked_by], id: question._id };
}

function answerItem(answer: Doc<'faq_answers'>): ActivityItem {
  return { namespace: 'answers', key: [answer.answered_by], id: answer._id };
}

function sameItem(left: ActivityItem | null, right: ActivityItem | null): boolean {
  return left?.namespace === right?.namespace && left?.key[0] === right?.key[0] && left?.id === right?.id;
}

async function applyTransition(ctx: MutationCtx, oldItem: ActivityItem | null, newItem: ActivityItem | null) {
  if (sameItem(oldItem, newItem)) {
    if (newItem) {
      await profileActivity.insertIfDoesNotExist(ctx, newItem);
    }
    return;
  }
  if (oldItem && newItem) {
    await profileActivity.replaceOrInsert(ctx, oldItem, newItem);
    return;
  }
  if (oldItem) {
    await profileActivity.deleteIfExists(ctx, oldItem);
    return;
  }
  if (newItem) {
    await profileActivity.insertIfDoesNotExist(ctx, newItem);
  }
}

export function registerProfileActivityTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('group_members', async (ctx, change) => {
    await applyTransition(
      ctx,
      change.oldDoc ? membershipItem(change.oldDoc) : null,
      change.newDoc ? membershipItem(change.newDoc) : null
    );
  });

  triggers.register('factions', async (ctx, change) => {
    await applyTransition(
      ctx,
      change.oldDoc ? factionItem(change.oldDoc) : null,
      change.newDoc ? factionItem(change.newDoc) : null
    );
  });

  triggers.register('faq_items', async (ctx, change) => {
    await applyTransition(
      ctx,
      change.oldDoc ? questionItem(change.oldDoc) : null,
      change.newDoc ? questionItem(change.newDoc) : null
    );
  });

  triggers.register('faq_answers', async (ctx, change) => {
    await applyTransition(
      ctx,
      change.oldDoc ? answerItem(change.oldDoc) : null,
      change.newDoc ? answerItem(change.newDoc) : null
    );
  });
}

export type ProfileActivityCounts = {
  groupCount: number;
  factionCount: number;
  questionCount: number;
  answerCount: number;
};

/** Per-user activity counts in one batched aggregate read. */
export async function loadProfileActivityCounts(
  ctx: QueryCtx,
  userIds: Id<'users'>[]
): Promise<ProfileActivityCounts[]> {
  const counts = await profileActivity.countBatch(
    ctx,
    userIds.flatMap((userId) =>
      PROFILE_ACTIVITY_METRICS.map((namespace) => ({
        namespace,
        bounds: { prefix: [userId] as [string] },
      }))
    )
  );
  return userIds.map((_, index) => ({
    groupCount: counts[index * 4] ?? 0,
    factionCount: counts[index * 4 + 1] ?? 0,
    questionCount: counts[index * 4 + 2] ?? 0,
    answerCount: counts[index * 4 + 3] ?? 0,
  }));
}

export const PROFILE_MEMBERSHIP_LIMIT = 500;
export const PROFILE_FAQ_LIMIT = 200;

export function profileMemberships(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('group_members')
    .withIndex('by_user_status', (q) => q.eq('user_id', userId).eq('status', 'active'));
}

export function profileQuestions(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('faq_items')
    .withIndex('by_asked_by_created', (q) => q.eq('asked_by', userId))
    .order('desc');
}

export function profileAnswers(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('faq_answers')
    .withIndex('by_answered_by_created', (q) => q.eq('answered_by', userId))
    .order('desc');
}

async function hasVisibleRow<T>(rows: AsyncIterable<T>, limit: number, visible: (row: T) => Promise<boolean>) {
  let examined = 0;
  for await (const row of rows) {
    if (await visible(row)) {
      return true;
    }
    if (++examined === limit) {
      break;
    }
  }
  return false;
}

/**
 * The directory counts memberships and FAQ activity even after a parent was deleted.
 * The sitemap checks the same windows as the profile and stops at the first visible row.
 * Empty profiles and live faction owners need no further reads.
 */
export async function profilesWithActivity(ctx: QueryCtx, userIds: Id<'users'>[]): Promise<Set<Id<'users'>>> {
  const counts = await loadProfileActivityCounts(ctx, userIds);
  const group = memoised(async (id: Id<'groups'>) => Boolean(liveGroupOrNull(await ctx.db.get('groups', id))));
  const ruleset = memoised(async (id: Id<'rulesets'>) => (await ctx.db.get('rulesets', id))?.is_deleted === false);
  const question = memoised(async (id: Id<'faq_items'>) => {
    const item = await ctx.db.get('faq_items', id);
    return item !== null && (await ruleset(item.ruleset_id));
  });
  const active = new Set<Id<'users'>>();
  for (const [index, userId] of userIds.entries()) {
    const { groupCount, factionCount, questionCount, answerCount } = counts[index]!;
    if (
      factionCount > 0 ||
      (groupCount > 0 &&
        (await hasVisibleRow(profileMemberships(ctx, userId), PROFILE_MEMBERSHIP_LIMIT, (row) =>
          group(row.group_id)
        ))) ||
      (questionCount > 0 &&
        (await hasVisibleRow(profileQuestions(ctx, userId), PROFILE_FAQ_LIMIT, (row) => ruleset(row.ruleset_id)))) ||
      (answerCount > 0 &&
        (await hasVisibleRow(profileAnswers(ctx, userId), PROFILE_FAQ_LIMIT, (row) => question(row.faq_item_id))))
    ) {
      active.add(userId);
    }
  }
  return active;
}

export async function clearProfileActivity(ctx: MutationCtx) {
  await profileActivity.clearAll(ctx);
}

export async function reconcileMembershipActivity(ctx: MutationCtx, membership: Doc<'group_members'>) {
  const item = { namespace: 'groups' as const, key: [membership.user_id] as [string] };
  if (membership.status === 'active') {
    await profileActivity.insertIfDoesNotExist(ctx, { ...item, id: membership._id });
  } else {
    await profileActivity.deleteIfExists(ctx, { ...item, id: membership._id });
  }
}

export async function reconcileFactionActivity(ctx: MutationCtx, faction: Doc<'factions'>) {
  const item = { namespace: 'factions' as const, key: [faction.owner_id] as [string] };
  if (faction.is_deleted) {
    await profileActivity.deleteIfExists(ctx, { ...item, id: faction._id });
  } else {
    await profileActivity.insertIfDoesNotExist(ctx, { ...item, id: faction._id });
  }
}

export async function reconcileQuestionActivity(ctx: MutationCtx, question: Doc<'faq_items'>) {
  await profileActivity.insertIfDoesNotExist(ctx, questionItem(question));
}

export async function reconcileAnswerActivity(ctx: MutationCtx, answer: Doc<'faq_answers'>) {
  await profileActivity.insertIfDoesNotExist(ctx, answerItem(answer));
}
