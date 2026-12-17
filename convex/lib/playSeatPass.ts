import type { Triggers } from 'convex-helpers/server/triggers';
import { compareValues } from 'convex/values';

import { PLAY_SEAT_PASS_TTL_MS, signSeatPass } from '../../src/shared/play/seatPass';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { canonicalAccount, gameActorForAccount, gameActorSelection } from './accountIdentity';
import { accountStateOf } from './accountLifecycle';
import { admitsPlayers } from './playAuthorization';
import type { currentPlaySession } from './playAuthorization';
import { discordChannel, showsDiscordVoice } from './playDiscord';
import { playerSummary } from './playerSummary';

type PlaySession = NonNullable<Awaited<ReturnType<typeof currentPlaySession>>>;
export type PlaySeatPassGame = Pick<Doc<'play_games'>, '_id' | 'state' | 'ruleset_id' | 'fixture_key' | 'secret'> &
  Pick<Doc<'play_game_entries'>, 'seated_actor_ids' | 'creator_actor_id'>;

function entryFields(game: Doc<'play_games'>) {
  return {
    game_id: game._id,
    name: game.name,
    slug: game.slug,
    ruleset_id: game.ruleset_id,
    fixture_key: game.fixture_key,
    minimum_players: game.minimum_players,
    state: game.state,
    secret: game.secret,
    provision_error: game.provision_error,
    ban_operation_id: game.ban_operation_id,
    shows_voice: showsDiscordVoice(game),
    ...gameActorSelection(game),
  };
}

export function playGameEntry(ctx: QueryCtx, gameId: Id<'play_games'>) {
  return ctx.db
    .query('play_game_entries')
    .withIndex('by_game_id', (q) => q.eq('game_id', gameId))
    .unique();
}

function readyInvite(channel: Doc<'play_game_discord_channels'> | null) {
  return channel?.state === 'ready' ? channel.invite_url : undefined;
}

export async function syncPlayGameEntry(ctx: MutationCtx, game: Doc<'play_games'>) {
  const fields = entryFields(game);
  const row = await playGameEntry(ctx, game._id);
  if (row) {
    if (
      Object.entries(fields).some(([field, value]) => compareValues(row[field as keyof typeof fields], value) !== 0)
    ) {
      await ctx.db.patch('play_game_entries', row._id, fields);
    }
  } else {
    const voiceInvite = game.discord_voice === true ? readyInvite(await discordChannel(ctx, game._id)) : undefined;
    await ctx.db.insert('play_game_entries', { ...fields, voice_invite: voiceInvite });
  }
}

export function registerPlayGameEntryTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('play_games', async (ctx, change) => {
    const { oldDoc, newDoc, id } = change;
    if (!newDoc) {
      const entry = await playGameEntry(ctx, id);
      if (entry) {
        await ctx.db.delete('play_game_entries', entry._id);
      }
    } else if (!oldDoc || JSON.stringify(entryFields(oldDoc)) !== JSON.stringify(entryFields(newDoc))) {
      await syncPlayGameEntry(ctx, newDoc);
    }
  });
  triggers.register('play_game_discord_channels', async (ctx, change) => {
    const invite = readyInvite(change.newDoc);
    const channel = change.newDoc ?? change.oldDoc;
    if (!channel || invite === readyInvite(change.oldDoc)) {
      return;
    }
    const row = await playGameEntry(ctx, channel.game_id);
    if (row && row.voice_invite !== invite) {
      await ctx.db.patch('play_game_entries', row._id, { voice_invite: invite });
    }
  });
}

/** The account's routing row at this game: it is what deletion fan-out, merges and seat counting follow, so a pass is signed only for an enrolled account. */
export function enrolment(ctx: QueryCtx, gameId: Id<'play_games'>, userId: Id<'users'>) {
  return ctx.db
    .query('play_game_accounts')
    .withIndex('by_game_id_user_id', (q) => q.eq('game_id', gameId).eq('user_id', userId))
    .unique();
}

/**
 * Signs a pass for the signed-in account at a game that admits players.
 * `issuedAt` is the caller's clock: a mutation's own, or a query's stand-in, since a query may not read the clock.
 */
export async function seatPassFor(ctx: QueryCtx, game: PlaySeatPassGame, session: PlaySession, issuedAt: number) {
  if (game.state !== 'ready' || !admitsPlayers(game)) {
    return null;
  }
  const [user, authSession] = await Promise.all([canonicalAccount(ctx, session.userId), ctx.db.get(session.sessionId)]);
  if (!user || !authSession || accountStateOf(user) !== 'active') {
    return null;
  }
  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_user_id', (q) => q.eq('user_id', user._id))
    .unique();
  return await signSeatPass(game.secret, {
    v: 1,
    gameId: game._id,
    actorId: await gameActorForAccount(ctx, game._id, user._id, game),
    principalId: user._id,
    sessionId: session.sessionId,
    sessionCreatedAt: authSession._creationTime,
    issuedAt,
    exp: Math.min(session.authExpiresAt, issuedAt + PLAY_SEAT_PASS_TTL_MS),
    ...playerSummary(profile),
  });
}

/**
 * Enrols an active account at a game, in the same transaction that checks it may still play there.
 * A deletion already under way finds the new row through its own fan-out cursor, or has closed admission first.
 */
export async function enrol(ctx: MutationCtx, gameId: Id<'play_games'>, userId: Id<'users'>) {
  const user = await canonicalAccount(ctx, userId);
  if (!user || accountStateOf(user) !== 'active') {
    return false;
  }
  if (!(await enrolment(ctx, gameId, user._id))) {
    await ctx.db.insert('play_game_accounts', {
      game_id: gameId,
      user_id: user._id,
      actor_user_ids: [user._id],
    });
  }
  return true;
}

/** Drops the creator's enrolment at a game that never opened, so deletion and merges stop routing to a room no player can reach. */
export async function unenrolCreator(ctx: MutationCtx, game: Doc<'play_games'>) {
  const routing = game.creator_id ? await enrolment(ctx, game._id, game.creator_id) : null;
  if (routing) {
    await ctx.db.delete(routing._id);
  }
}
