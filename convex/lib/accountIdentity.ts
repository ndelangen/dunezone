import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

/** Merge aliases are flattened by the transfer job; the bounded walk also covers an in-progress chained merge. */
export async function canonicalAccount(ctx: QueryCtx, id: Id<'users'>) {
  let user = await ctx.db.get(id);
  for (let depth = 0; user?.merged_into_user_id && depth < 16; depth += 1) {
    user = await ctx.db.get(user.merged_into_user_id);
  }
  return user?.merged_into_user_id ? null : user;
}

export async function gameActorIds(ctx: QueryCtx, gameId: Id<'play_games'>, userId: Id<'users'>) {
  const routing = await ctx.db
    .query('play_game_accounts')
    .withIndex('by_game_id_user_id', (q) => q.eq('game_id', gameId).eq('user_id', userId))
    .unique();
  return routing?.actor_user_ids ?? [userId];
}

export function gameActorSelection(game: Pick<Doc<'play_games'>, 'directory' | 'creator_id' | 'creator_actor_id'>) {
  return {
    seated_actor_ids: game.directory?.seats.map((seat) => seat.userId) ?? [],
    creator_actor_id: game.creator_actor_id ?? game.creator_id,
  };
}

export async function gameActorForAccount(
  ctx: QueryCtx,
  gameId: Id<'play_games'>,
  userId: Id<'users'>,
  selection: { seated_actor_ids: string[]; creator_actor_id?: Id<'users'> }
) {
  const actors = await gameActorIds(ctx, gameId, userId);
  for (const seat of selection.seated_actor_ids) {
    const actor = actors.find((actorId) => actorId === seat);
    if (actor) {
      return actor;
    }
  }
  const creator = selection.creator_actor_id;
  if (creator && actors.includes(creator)) {
    return creator;
  }
  if (actors.includes(userId)) {
    return userId;
  }
  return actors[0] ?? userId;
}
