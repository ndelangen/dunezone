import { internal } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { gameActorIds } from './accountIdentity';
import { accountStateOf } from './accountLifecycle';
import { requireUnlockedAccount } from './accountMethods';
import { queueSessionCutoff } from './playSessionCutoffQueue';
import { nowIso } from './utils';

const BATCH = 32;
export async function profileForAccount(ctx: QueryCtx, userId: Id<'users'>) {
  return await ctx.db
    .query('profiles')
    .withIndex('by_user_id', (q) => q.eq('user_id', userId))
    .unique();
}

/** A player cannot acquire two private seats in one game through a profile merge. */
async function checkGameSeats(ctx: MutationCtx, source: Id<'users'>, target: Id<'users'>) {
  const routes = await ctx.db
    .query('play_game_accounts')
    .withIndex('by_user_id', (q) => q.eq('user_id', source))
    .take(201);
  const created = await ctx.db
    .query('play_games')
    .withIndex('by_creator_id', (q) => q.eq('creator_id', source))
    .take(201);
  if (routes.length > 200 || created.length > 200) {
    throw new Error('This account has too many games to check in one merge. Contact an administrator.');
  }
  if (created.some((game) => game.state === 'pending')) {
    throw new Error('This profile has a game being created. Wait for it to finish before merging.');
  }
  const games = new Set([...routes.map((row) => row.game_id), ...created.map((row) => row._id)]);
  for (const gameId of games) {
    const game = await ctx.db.get(gameId);
    if (!game) {
      continue;
    }
    const sourceActors = await gameActorIds(ctx, gameId, source);
    const targetActors = await gameActorIds(ctx, gameId, target);
    if (new Set([...sourceActors, ...targetActors]).size > 32) {
      throw new Error('This game has too many merged identities. Contact an administrator.');
    }
    if (game.state === 'expired' || ['finished', 'discarded'].includes(game.directory?.stage ?? '')) {
      continue;
    }
    const seats = game.directory?.seats ?? [];
    if (
      seats.some((seat) => sourceActors.includes(seat.userId as Id<'users'>)) &&
      seats.some((seat) => targetActors.includes(seat.userId as Id<'users'>))
    ) {
      throw new Error('Both profiles hold a seat in the same game. Leave one of those seats before merging.');
    }
  }
}

export async function startAccountMerge(
  ctx: MutationCtx,
  source: Id<'users'>,
  target: Id<'users'>,
  requestedBy: Id<'users'>
) {
  if (source === target) {
    throw new Error('Choose two different profiles.');
  }
  const [sourceUser, targetUser, requester, sourceProfile, targetProfile] = await Promise.all([
    ctx.db.get(source),
    ctx.db.get(target),
    ctx.db.get(requestedBy),
    profileForAccount(ctx, source),
    profileForAccount(ctx, target),
  ]);
  if (
    !sourceUser ||
    !targetUser ||
    accountStateOf(sourceUser) !== 'active' ||
    accountStateOf(targetUser) !== 'active' ||
    sourceProfile?.account_state !== 'active' ||
    targetProfile?.account_state !== 'active'
  ) {
    throw new Error('Both profiles must be active to merge.');
  }
  await requireUnlockedAccount(ctx, source);
  await requireUnlockedAccount(ctx, target);
  await checkGameSeats(ctx, source, target);
  const operationId = await ctx.db.insert('account_merge_operations', {
    source_user_id: source,
    source_profile_id: sourceProfile._id,
    target_user_id: target,
    target_profile_id: targetProfile._id,
    requested_by: requestedBy,
    source_name: sourceProfile.username ?? sourceProfile.slug,
    target_name: targetProfile.username ?? targetProfile.slug,
    target_slug: targetProfile.slug,
    state: 'running',
    phase: 0,
    error: null,
    created_at: Date.now(),
    completed_at: null,
  });
  await ctx.db.patch(source, {
    account_state: 'merge_pending',
    merged_into_user_id: target,
    account_merge_operation_id: operationId,
  });
  await ctx.db.patch(target, {
    account_merge_operation_id: operationId,
    /* Only an administrator's merge carries the source's admin rights; a self-service connection never grants them. */
    isAdmin: !!(targetUser.isAdmin || (sourceUser.isAdmin && requester?.isAdmin)),
  });
  await ctx.db.patch(sourceProfile._id, {
    account_state: 'merge_pending',
    merged_into_profile_id: targetProfile._id,
    updated_at: nowIso(),
  });
  await ctx.scheduler.runAfter(0, internal.accounts.advance, { operationId });
  return operationId;
}

async function moveRouting(ctx: MutationCtx, row: Doc<'play_game_accounts'>, target: Id<'users'>) {
  const game = await ctx.db.get(row.game_id);
  const targetHasActor =
    (game?.creator_actor_id ?? game?.creator_id) === target ||
    game?.directory?.seats.some((seat) => seat.userId === target);
  const existing = await ctx.db
    .query('play_game_accounts')
    .withIndex('by_game_id_user_id', (q) => q.eq('game_id', row.game_id).eq('user_id', target))
    .unique();
  const actors = [
    ...new Set([
      ...(row.actor_user_ids ?? [row.user_id]),
      ...(existing?.actor_user_ids ?? (existing || targetHasActor ? [target] : [])),
    ]),
  ];
  if (existing) {
    await ctx.db.patch(existing._id, { actor_user_ids: actors });
    await ctx.db.delete(row._id);
  } else {
    await ctx.db.patch(row._id, { user_id: target, actor_user_ids: actors });
  }
}

async function moveGroups(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('groups')
    .withIndex('by_created_by', (q) => q.eq('created_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { created_by: target });
  }
  return rows.length;
}

/*
 * A faction or asset can be close to the 1 MB document limit, and moving it rewrites it and its trigger rows.
 * These phases move one row at a time and stop while this much of each transaction limit is left, so a run of large rows still drains.
 */
const LARGE_ROW_RESERVE = {
  bytesRead: 4_000_000,
  bytesWritten: 4_000_000,
  documentsRead: 1000,
  documentsWritten: 500,
};

async function hasLargeRowHeadroom(ctx: MutationCtx) {
  const metrics = await ctx.meta.getTransactionMetrics();
  return (
    metrics.bytesRead.remaining > LARGE_ROW_RESERVE.bytesRead &&
    metrics.bytesWritten.remaining > LARGE_ROW_RESERVE.bytesWritten &&
    metrics.documentsRead.remaining > LARGE_ROW_RESERVE.documentsRead &&
    metrics.documentsWritten.remaining > LARGE_ROW_RESERVE.documentsWritten
  );
}

/** Moves up to `limit` of the source's rows one by one; each moved row leaves the range, so the next read is the next row. */
async function moveLargeRows(
  ctx: MutationCtx,
  limit: number,
  next: () => Promise<{ move: () => Promise<void> } | null>
) {
  let moved = 0;
  while (moved < limit) {
    const row = await next();
    if (!row) {
      break;
    }
    await row.move();
    moved += 1;
    if (!(await hasLargeRowHeadroom(ctx))) {
      break;
    }
  }
  return moved;
}

async function moveFactions(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  /* A faction's owner change also rewrites a catalogue entry per linked ruleset, each listing every link: one faction is a transaction. */
  return await moveLargeRows(ctx, 1, async () => {
    const row = await ctx.db
      .query('factions')
      .withIndex('by_owner_id', (q) => q.eq('owner_id', source))
      .first();
    return row && { move: () => ctx.db.patch(row._id, { owner_id: target }) };
  });
}

/** The Factions the source owns, which no longer follow their default variant's owner (#2928). */
async function moveFactionFamilies(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const rows = await ctx.db
    .query('faction_families')
    .withIndex('by_owner_deleted', (q) => q.eq('owner_id', operation.source_user_id))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { owner_id: operation.target_user_id });
  }
  return rows.length;
}

async function moveAssets(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  return await moveLargeRows(ctx, BATCH, async () => {
    const row = await ctx.db
      .query('assets')
      .withIndex('by_owner_deleted', (q) => q.eq('owner_id', source))
      .first();
    return row && { move: () => ctx.db.patch(row._id, { owner_id: target }) };
  });
}

async function moveRulesets(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('rulesets')
    .withIndex('by_owner_deleted', (q) => q.eq('owner_id', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { owner_id: target });
  }
  return rows.length;
}

/* A request and an invitation are each one side's consent, so neither outranks the other. */
const MEMBERSHIP_RANK = { removed: 0, pending: 1, invited: 1, active: 2 };

/**
 * What the kept account's row of a Group becomes when the merged account held one too, or null to leave it as it is.
 * One account asked and the other was invited: both halves of the agreement exist, so the merged person is a member, approved by whoever invited them.
 * Otherwise the higher standing wins.
 */
function mergedMembershipPatch(
  moving: Doc<'group_members'>,
  kept: Doc<'group_members'>
): Partial<Pick<Doc<'group_members'>, 'status' | 'approved_at' | 'approved_by' | 'requested_at'>> | null {
  const statuses = [moving.status, kept.status];
  if (statuses.includes('pending') && statuses.includes('invited')) {
    const invited = moving.status === 'invited' ? moving : kept;
    return { status: 'active', approved_at: nowIso(), approved_by: invited.approved_by };
  }
  if (MEMBERSHIP_RANK[moving.status] > MEMBERSHIP_RANK[kept.status]) {
    /* The moving row's own date too: an invitation that replaces a removed row was sent when the moving row says. */
    return {
      status: moving.status,
      approved_at: moving.approved_at,
      approved_by: moving.approved_by,
      requested_at: moving.requested_at,
    };
  }
  return null;
}

async function moveMemberships(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('group_members')
    .withIndex('by_user', (q) => q.eq('user_id', source))
    .take(BATCH);
  for (const row of rows) {
    const existing = await ctx.db
      .query('group_members')
      .withIndex('by_group_user', (q) => q.eq('group_id', row.group_id).eq('user_id', target))
      .unique();
    if (existing) {
      const patch = mergedMembershipPatch(row, existing);
      if (patch) {
        await ctx.db.patch(existing._id, patch);
      }
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, { user_id: target });
    }
  }
  return rows.length;
}

async function moveMembershipApprovals(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('group_members')
    .withIndex('by_approved_by', (q) => q.eq('approved_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { approved_by: target });
  }
  return rows.length;
}

async function moveQuestions(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('faq_items')
    .withIndex('by_asked_by_created', (q) => q.eq('asked_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { asked_by: target });
  }
  return rows.length;
}

async function moveAnswers(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('faq_answers')
    .withIndex('by_answered_by_created', (q) => q.eq('answered_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { answered_by: target });
  }
  return rows.length;
}

async function moveVideos(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const rows = await ctx.db
    .query('videos')
    .withIndex('by_posted_by_created', (q) => q.eq('posted_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { posted_by: operation.target_user_id });
  }
  return rows.length;
}

/*
 * Folds the source's flag into the target's own flag on the same video.
 * Only a flag from the video's current round counts toward `open_flags`; an older one was answered and only waits to be cleared.
 * So an answered flag makes way for a live one without touching the count, and two live ones become one.
 */
async function foldVideoFlag(ctx: MutationCtx, row: Doc<'video_flags'>, twin: Doc<'video_flags'>, target: Id<'users'>) {
  const video = await ctx.db.get('videos', row.video_id);
  const round = video?.flag_round ?? 0;
  const live = (flag: Doc<'video_flags'>) => flag.round >= round;
  if (!live(row)) {
    await ctx.db.delete(row._id);
    return;
  }
  if (!live(twin)) {
    await ctx.db.delete(twin._id);
    await ctx.db.patch(row._id, { flagged_by: target });
    return;
  }
  await ctx.db.delete(row._id);
  if (video) {
    await ctx.db.patch(video._id, {
      open_flags: Math.max(0, video.open_flags - 1),
      flag_version: (video.flag_version ?? 0) + 1,
    });
  }
}

/* A flag is one per person per video: where the target already flagged the video, the two are folded into one. */
async function moveVideoFlags(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('video_flags')
    .withIndex('by_flagged_by', (q) => q.eq('flagged_by', source))
    .take(BATCH);
  for (const row of rows) {
    const twin = await ctx.db
      .query('video_flags')
      .withIndex('by_video_flagged_by', (q) => q.eq('video_id', row.video_id).eq('flagged_by', target))
      .first();
    if (!twin) {
      await ctx.db.patch(row._id, { flagged_by: target });
      continue;
    }
    await foldVideoFlag(ctx, row, twin, target);
  }
  return rows.length;
}

async function moveVideoSuggestions(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const rows = await ctx.db
    .query('video_suggestions')
    .withIndex('by_suggested_by', (q) => q.eq('suggested_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { suggested_by: operation.target_user_id });
  }
  return rows.length;
}

/* A person is named once per video: where the kept account is named too, the other row goes. */
async function moveVideoPlayers(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const rows = await ctx.db
    .query('video_players')
    .withIndex('by_user_created', (q) => q.eq('user_id', operation.source_user_id))
    .take(BATCH);
  for (const row of rows) {
    const named = await ctx.db
      .query('video_players')
      .withIndex('by_video_user', (q) => q.eq('video_id', row.video_id).eq('user_id', operation.target_user_id))
      .first();
    await (named ? ctx.db.delete(row._id) : ctx.db.patch(row._id, { user_id: operation.target_user_id }));
  }
  return rows.length;
}

/* A channel keeps both who added it and whose it is. */
async function moveAddedChannels(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const rows = await ctx.db
    .query('video_channels')
    .withIndex('by_added_by', (q) => q.eq('added_by', operation.source_user_id))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { added_by: operation.target_user_id });
  }
  return rows.length;
}

async function moveOwnChannels(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const rows = await ctx.db
    .query('video_channels')
    .withIndex('by_user', (q) => q.eq('user_id', operation.source_user_id))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { user_id: operation.target_user_id });
  }
  return rows.length;
}

async function movePlayFeedback(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const rows = await ctx.db
    .query('play_feedback')
    .withIndex('by_sent_by', (q) => q.eq('sent_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { sent_by: operation.target_user_id });
  }
  return rows.length;
}

async function moveRulebooks(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('rulebooks')
    .withIndex('by_created_by', (q) => q.eq('created_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { created_by: target });
  }
  return rows.length;
}

async function moveRulebookDrafts(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('rulebook_drafts')
    .withIndex('by_updated_by', (q) => q.eq('updated_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { updated_by: target });
  }
  return rows.length;
}

async function moveRulebookEditions(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('rulebook_editions')
    .withIndex('by_created_by', (q) => q.eq('created_by', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { created_by: target });
  }
  return rows.length;
}

async function moveGameOwnership(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('play_games')
    .withIndex('by_creator_id', (q) => q.eq('creator_id', source))
    .take(BATCH);
  for (const row of rows) {
    const routing = await ctx.db
      .query('play_game_accounts')
      .withIndex('by_game_id_user_id', (q) => q.eq('game_id', row._id).eq('user_id', source))
      .unique();
    if (!routing) {
      await ctx.db.insert('play_game_accounts', { game_id: row._id, user_id: source });
    }
    await ctx.db.patch(row._id, { creator_id: target, creator_actor_id: row.creator_actor_id ?? source });
  }
  return rows.length;
}

async function moveGameRouting(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('play_game_accounts')
    .withIndex('by_user_id', (q) => q.eq('user_id', source))
    .take(BATCH);
  for (const row of rows) {
    /* Queued while the row still names the source, so its seat passes in that room end with its sessions. */
    await queueSessionCutoff(ctx, row.game_id, source, Date.now());
    await moveRouting(ctx, row, target);
  }
  return rows.length;
}

async function flattenUserAliases(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('users')
    .withIndex('by_merged_into_user_id', (q) => q.eq('merged_into_user_id', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { merged_into_user_id: target });
  }
  return rows.length;
}

async function flattenProfileAliases(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const rows = await ctx.db
    .query('profiles')
    .withIndex('by_merged_into_profile_id', (q) => q.eq('merged_into_profile_id', operation.source_profile_id))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { merged_into_profile_id: operation.target_profile_id });
  }
  return rows.length;
}

async function moveAuthAccounts(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('authAccounts')
    .withIndex('userIdAndProvider', (q) => q.eq('userId', source))
    .take(BATCH);
  for (const row of rows) {
    await ctx.db.patch(row._id, { userId: target });
  }
  return rows.length;
}

/** A sign-in method's last report follows the method: the kept account can resync from it without another sign-in. A report the kept account already holds for that provider wins. */
async function moveLinkedAccountProfiles(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const rows = await ctx.db
    .query('linked_account_profiles')
    .withIndex('by_user_id_and_provider', (q) => q.eq('user_id', source))
    .take(BATCH);
  for (const row of rows) {
    const kept = await ctx.db
      .query('linked_account_profiles')
      .withIndex('by_user_id_and_provider', (q) => q.eq('user_id', target).eq('provider', row.provider))
      .unique();
    await (kept ? ctx.db.delete(row._id) : ctx.db.patch(row._id, { user_id: target }));
  }
  return rows.length;
}

async function revokeSourceSessions(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const session = await ctx.db
    .query('authSessions')
    .withIndex('userId', (q) => q.eq('userId', source))
    .first();
  if (session) {
    const tokens = await ctx.db
      .query('authRefreshTokens')
      .withIndex('sessionId', (q) => q.eq('sessionId', session._id))
      .take(BATCH);
    for (const token of tokens) {
      await ctx.db.delete(token._id);
    }
    if (tokens.length === 0) {
      await ctx.db.delete(session._id);
    }
    return 1;
  }
  return 0;
}

async function completeAccountMerge(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const source = operation.source_user_id;
  const target = operation.target_user_id;
  const now = nowIso();
  await ctx.db.patch(source, { account_state: 'deleted', deleted_at: now, account_merge_operation_id: undefined });
  await ctx.db.patch(operation.source_profile_id, { account_state: 'deleted', deleted_at: now, updated_at: now });
  await ctx.db.patch(target, { account_merge_operation_id: undefined });
  await ctx.db.patch(operation._id, { state: 'completed', completed_at: Date.now(), error: null });
}

/* Phase numbers are persisted in merge jobs; keep this order when editing the batches. */
const MERGE_BATCHES = [
  moveGroups,
  moveFactions,
  moveAssets,
  moveRulesets,
  moveMemberships,
  moveMembershipApprovals,
  moveQuestions,
  moveAnswers,
  moveRulebooks,
  moveRulebookDrafts,
  moveRulebookEditions,
  moveGameOwnership,
  moveGameRouting,
  flattenUserAliases,
  flattenProfileAliases,
  moveAuthAccounts,
  revokeSourceSessions,
  moveLinkedAccountProfiles,
  moveFactionFamilies,
  moveVideos,
  moveVideoFlags,
  moveVideoSuggestions,
  movePlayFeedback,
  moveVideoPlayers,
  moveAddedChannels,
  moveOwnChannels,
] as const;

/** Every phase drains an indexed source range, so retries need no cursor and never repeat user-visible writes. */
export async function advanceAccountMerge(ctx: MutationCtx, operation: Doc<'account_merge_operations'>) {
  const batch = MERGE_BATCHES[operation.phase];
  if (!batch) {
    await completeAccountMerge(ctx, operation);
    return;
  }
  const count = await batch(ctx, operation);
  if (count === 0) {
    await ctx.db.patch(operation._id, { phase: operation.phase + 1 });
  }
  await ctx.scheduler.runAfter(0, internal.accounts.advance, { operationId: operation._id });
}
