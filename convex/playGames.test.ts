/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';
import type { z } from 'zod';

import { publishingCustomDeckCardback } from '../src/shared/assets/fixtures/publishingDeckCardback';
import {
  PLAY_DISPLAY_NAME_MAX_LENGTH,
  PLAY_FIXTURE_KEY,
  PLAY_PROFILE_SLUG_MAX_LENGTH,
} from '../src/shared/play/admission';
import type { playStageSchema } from '../src/shared/play/admission';
import { arrakisBoardCapture } from '../src/shared/play/fixtures/board';
import { PLAY_SEAT_LIMIT } from '../src/shared/play/seatLimit';
import { peekSeatPass } from '../src/shared/play/seatPass';
import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { applicationTest } from './application.test.fixture';
import { insertFactionRow } from './factionRows.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';
import { CONTAINER_MEMBER_LIMIT } from './lib/assetReads';
import { syncBoardReadiness } from './lib/boardReadiness';
import { reconcileCatalogueEntry } from './lib/catalogueEntries';
import { insertPendingGame } from './lib/playProvisioningSchedule';
import { playRateLimiter } from './lib/playRateLimits';

function setup() {
  const t = applicationTest();
  return t;
}

async function person(ctx: MutationCtx, name: string, isAdmin: boolean) {
  const userId = await ctx.db.insert('users', { account_state: 'active', name, isAdmin });
  const sessionId = await ctx.db.insert('authSessions', { userId, expirationTime: Date.now() + 3_600_000 });
  await ctx.db.insert('authRefreshTokens', { sessionId, expirationTime: Date.now() + 600_000 });
  return { userId, subject: `${userId}|${sessionId}` };
}

/** A ruleset with both required decks, one of them linked to a card, plus an empty-deck ruleset and a deleted one. */
async function catalogue(ctx: MutationCtx, owner: Id<'users'>) {
  const stamp = new Date().toISOString();
  const ruleset = {
    name: 'Classic',
    about: 'The classic table, as printed.'.padEnd(60, '.'),
    created_at: stamp,
    updated_at: stamp,
    owner_id: owner,
    group_id: null,
    is_deleted: false,
  };
  const asset = (type: 'deck' | 'card-treachery', slug: string) =>
    ctx.db.insert('assets', {
      owner_id: owner,
      type,
      data: type === 'deck' ? { name: slug, about: '', cardback: publishingCustomDeckCardback } : { name: slug },
      slug,
      created_at: stamp,
      updated_at: stamp,
      is_deleted: false,
      group_id: null,
    });
  const link = async (rulesetId: Id<'rulesets'>, slot: 'treachery' | 'spice', assetId: Id<'assets'>) =>
    await ctx.db.insert('ruleset_asset_slots', { ruleset_id: rulesetId, asset_id: assetId, slot });
  const card = await asset('card-treachery', 'lasgun');
  const filled = async (slug: string) => {
    const deckId = await asset('deck', slug);
    await ctx.db.insert('asset_relations', { from_asset_id: deckId, to_asset_id: card, kind: 'deck-card', count: 2 });
    return deckId;
  };
  const ready = await ctx.db.insert('rulesets', { ...ruleset, slug: 'classic' });
  await link(ready, 'treachery', await filled('treachery'));
  await link(ready, 'spice', await filled('spice'));
  const emptySpice = await ctx.db.insert('rulesets', { ...ruleset, name: 'Sparse', slug: 'sparse' });
  await link(emptySpice, 'treachery', await filled('treachery-2'));
  await link(emptySpice, 'spice', await asset('deck', 'spice-empty'));
  const unlinked = await ctx.db.insert('rulesets', { ...ruleset, name: 'Bare', slug: 'bare' });
  const deleted = await ctx.db.insert('rulesets', { ...ruleset, name: 'Retired', slug: 'retired', is_deleted: true });
  const boardId = await ctx.db.insert('assets', {
    owner_id: owner,
    type: 'board',
    data: { name: 'Arrakis', about: '', board: arrakisBoardCapture.definition },
    slug: 'arrakis',
    created_at: stamp,
    updated_at: stamp,
    is_deleted: false,
    group_id: null,
  });
  await syncBoardReadiness(ctx, boardId, await ctx.db.get('assets', boardId));
  for (const rulesetId of [ready, emptySpice, unlinked]) {
    await ctx.db.insert('ruleset_asset_slots', { ruleset_id: rulesetId, asset_id: boardId, slot: 'board' });
  }
  return { ready, emptySpice, unlinked, deleted };
}

/* The three filled decks share one card. Keep its links, then put a live card behind the deleted ones. */
async function replaceDeletedCards(ctx: MutationCtx, deleted: number) {
  const links = await ctx.db.query('asset_relations').take(3);
  const first = links[0]!.to_asset_id;
  const { _id, _creationTime, ...card } = (await ctx.db.get('assets', first))!;
  await ctx.db.patch(first, { is_deleted: true });
  let last = first;
  for (let index = 1; index <= deleted; index++) {
    last = await ctx.db.insert('assets', { ...card, slug: `replacement-${index}`, is_deleted: index < deleted });
    for (const { from_asset_id, kind, count } of links) {
      await ctx.db.insert('asset_relations', { from_asset_id, kind, count, to_asset_id: last });
    }
  }
  return last;
}

async function world() {
  const t = setup();
  const seeded = await t.run(async (ctx) => {
    const admin = await person(ctx, 'Administrator', true);
    const member = await person(ctx, 'Member', false);
    return { admin, member, rulesets: await catalogue(ctx, admin.userId) };
  });
  return {
    t,
    rulesets: seeded.rulesets,
    adminId: seeded.admin.userId,
    memberId: seeded.member.userId,
    admin: t.withIdentity({ subject: seeded.admin.subject }),
    member: t.withIdentity({ subject: seeded.member.subject }),
  };
}

function summary(stage: z.infer<typeof playStageSchema>, players: Id<'users'>[]) {
  return {
    stage,
    seatCount: 6 as const,
    seats: players.map((userId, index) => ({ seat: `seat-${index + 1}`, userId, faction: null })),
    phase: null,
    lastActivityAt: Date.now(),
    result: null,
  };
}

/**
 * A real game the player entered, with the summary its Worker published: the player seated beside the creator.
 * `summary: false` leaves it unpublished, and a `spectator` entered it without a seat.
 */
async function seatedGame(
  ctx: MutationCtx,
  options: {
    player: Id<'users'>;
    creator: Id<'users'>;
    stage?: z.infer<typeof playStageSchema>;
    state?: 'ready' | 'expired';
    summary?: boolean;
    spectator?: Id<'users'>;
  }
) {
  const { player, creator, stage = 'play', state = 'ready' } = options;
  const ruleset = await ctx.db.query('rulesets').first();
  const players = player === creator ? [creator] : [creator, player];
  const gameId = await ctx.db.insert('play_games', {
    name: 'Test game',
    slug: `test-game-${crypto.randomUUID()}`,
    ruleset_id: ruleset!._id,
    minimum_players: 6,
    creator_id: creator,
    state,
    secret: 'a'.repeat(64),
    attempt_id: 'b'.repeat(64),
    provision_expires_at: 0,
    created_at: Date.now(),
    ...(options.summary === false ? {} : { directory: summary(stage, players), directory_stage: stage }),
  });
  for (const userId of options.spectator ? [...players, options.spectator] : players) {
    await ctx.db.insert('play_game_accounts', { game_id: gameId, user_id: userId });
  }
  return gameId;
}

async function ready(t: ReturnType<typeof setup>, gameId: Id<'play_games'>) {
  await t.run((ctx) => applicationTriggers.wrapDB(ctx).db.patch(gameId, { state: 'ready', confirmed_at: Date.now() }));
}

describe('real games are created and entered by any signed-in player, Administrator or not', () => {
  test('any signed-in player reads the catalogue refusal for an unprepared game', async () => {
    const { t, admin, member, rulesets } = await world();
    const created = await admin.mutation(api.playGames.createGame, { rulesetId: rulesets.ready, minimumPlayers: 4 });
    if (!created.ok) {
      throw new Error('The fixture could not create its game.');
    }
    const gameId = created.gameId as Id<'play_games'>;
    const game = await t.run(async (ctx) => await ctx.db.get(gameId));
    if (!game) {
      throw new Error('The fixture game is missing.');
    }
    const reason = 'This ruleset is not ready: spice, Publish every member and back before requesting this asset.';
    await t.mutation(api.playProvisioning.failProvisioning, {
      gameId,
      secret: game.secret,
      attemptId: game.attempt_id,
      reason,
    });
    const address = { address: game.slug };
    expect(await admin.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({
      status: 'unavailable',
      reason,
    });
    expect(await member.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({
      status: 'unavailable',
      reason,
    });
    expect(await t.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({
      status: 'unavailable',
      reason,
    });
  });

  test('creatable rulesets read for any signed-in player with each deck objection, and nothing signed out', async () => {
    const { t, admin, member, rulesets } = await world();
    expect(await t.query(api.playGames.creatable, {})).toEqual({ access: 'unauthenticated' });
    expect(await member.query(api.playGames.creatable, {})).toEqual(await admin.query(api.playGames.creatable, {}));
    const listing = await member.query(api.playGames.creatable, {});
    expect(listing.access).toBe('allowed');
    if (listing.access !== 'allowed') {
      throw new Error('unreachable');
    }
    expect(listing.rulesets.map(({ id, objection }) => [id, objection])).toEqual([
      [rulesets.unlinked, 'No treachery deck is linked.'],
      [rulesets.ready, null],
      [rulesets.emptySpice, 'The spice deck is empty.'],
    ]);
  });

  test('the public setup catalogue uses the same board, skin and deck checks as Create game', async () => {
    const { t, member, rulesets } = await world();
    const board = await t.run(async (raw) => {
      const ctx = applicationTriggers.wrapDB(raw);
      for (const id of Object.values(rulesets)) {
        await reconcileCatalogueEntry(ctx, 'ruleset', id);
      }
      return (await ctx.db.query('board_readiness').first())!._id;
    });
    const ordinary = await t.query(api.rulesets.catalogue, {});
    expect(ordinary.entries.every((entry) => !('ready' in entry))).toBe(true);
    async function check(ready: boolean) {
      const listing = await member.query(api.playGames.creatable, {});
      if (listing.access !== 'allowed') {
        throw new Error('Expected the signed-in listing');
      }
      const page = await t.query(api.rulesets.playCatalogue, {});
      expect(page.entries.map(({ id, ready }) => [id, ready])).toEqual(
        listing.rulesets.map(({ id, selectable, objection }) => [id, selectable && objection === null])
      );
      expect(page.entries.filter((entry) => entry.ready).map(({ id }) => id)).toEqual(ready ? [rulesets.ready] : []);
    }
    await check(true);
    await t.run((ctx) => ctx.db.patch(board, { skins_pending: true }));
    await check(false);
    await t.run((ctx) => ctx.db.patch(board, { skins_pending: undefined, usable: false }));
    await check(false);
  });

  test('both listings and game creation skip deleted cards even when their deck links survive', async () => {
    const { t, member, rulesets } = await world();
    const rulesetId = rulesets.ready;
    const last = await t.run(async (ctx) => {
      await reconcileCatalogueEntry(applicationTriggers.wrapDB(ctx), 'ruleset', rulesetId);
      return await replaceDeletedCards(ctx, 1);
    });
    const check = async (ready: boolean) => {
      const page = await t.query(api.rulesets.playCatalogue, {});
      expect(page.entries).toMatchObject([{ id: rulesetId, ready }]);
      const listing = await member.query(api.playGames.creatable, {});
      expect(listing).toMatchObject({
        rulesets: expect.arrayContaining([
          expect.objectContaining({ id: rulesetId, objection: ready ? null : 'The treachery deck is empty.' }),
        ]),
      });
    };
    await check(true);
    await t.run((ctx) => ctx.db.patch(last, { is_deleted: true }));
    await check(false);
    expect(await member.mutation(api.playGames.createGame, { rulesetId, minimumPlayers: 4 })).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
    await t.run((ctx) => ctx.db.patch(last, { is_deleted: false }));
    await check(true);
  });

  test('earlier decks with hundreds of deleted cards cannot hide a later playable ruleset', async () => {
    const t = applicationTest({ transactionLimits: true });
    const { subject, ready, later, live } = await t.run(async (ctx) => {
      const owner = await person(ctx, 'Owner', false);
      const { ready, emptySpice } = await catalogue(ctx, owner.userId);
      const live = await replaceDeletedCards(ctx, CONTAINER_MEMBER_LIMIT - 1);
      const gone = (await ctx.db.query('asset_relations').first())!.to_asset_id;
      const { _id, _creationTime, ...copy } = (await ctx.db.get(ready))!;
      const later = await ctx.db.insert('rulesets', { ...copy, slug: 'variant', name: 'Variant' });
      const last = await ctx.db.insert('rulesets', { ...copy, slug: 'zzz', name: 'Zzz' });
      const board = (await ctx.db.query('board_readiness').first())!.asset_id;
      await ctx.db.insert('ruleset_asset_slots', { ruleset_id: later, slot: 'board', asset_id: board });
      for (const slot of ['spice', 'treachery'] as const) {
        const deck = await ctx.db.insert('assets', {
          owner_id: owner.userId,
          group_id: null,
          is_deleted: false,
          created_at: copy.created_at,
          updated_at: copy.updated_at,
          type: 'deck',
          slug: `variant-${slot}`,
          data: { name: slot, about: '', cardback: publishingCustomDeckCardback },
        });
        await ctx.db.insert('ruleset_asset_slots', { ruleset_id: later, slot, asset_id: deck });
        for (const card of [gone, live]) {
          await ctx.db.insert('asset_relations', {
            from_asset_id: deck,
            to_asset_id: card,
            kind: 'deck-card',
            count: 1,
          });
        }
      }
      const indexed = applicationTriggers.wrapDB(ctx);
      for (const id of [ready, emptySpice, later, last]) {
        await reconcileCatalogueEntry(indexed, 'ruleset', id);
      }
      return { subject: owner.subject, ready, later, live };
    });
    const page = await t.query(api.rulesets.playCatalogue, {});
    expect(page.pageCount).toBe(2);
    expect(page.entries.filter((entry) => entry.ready).map(({ id }) => id)).toEqual([ready, later]);
    expect((await t.query(api.rulesets.playCatalogue, { page: 2 })).entries.map(({ slug }) => slug)).toEqual(['zzz']);
    const member = t.withIdentity({ subject });
    const listing = await member.query(api.playGames.creatable, {});
    expect(
      listing.access === 'allowed' && listing.rulesets.filter(({ objection }) => !objection).map(({ id }) => id)
    ).toEqual([ready, later]);
    expect(await member.mutation(api.playGames.createGame, { rulesetId: later, minimumPlayers: 4 })).toMatchObject({
      ok: true,
    });
    await t.run((ctx) => ctx.db.patch(live, { is_deleted: true }));
    expect((await t.query(api.rulesets.playCatalogue, {})).entries.some((entry) => entry.ready)).toBe(false);
  });

  test('a full web listing leaves uncertain decks selectable for capture within query limits', async () => {
    const t = applicationTest({ transactionLimits: true });
    const subject = await t.run(async (ctx) => {
      const owner = await person(ctx, 'Owner', false);
      const { ready } = await catalogue(ctx, owner.userId);
      const { _id, _creationTime, ...ruleset } = (await ctx.db.get(ready))!;
      const slots = await ctx.db
        .query('ruleset_asset_slots')
        .withIndex('by_ruleset', (q) => q.eq('ruleset_id', ready))
        .collect();
      await replaceDeletedCards(ctx, 8);
      /* The fixture already lists three live rulesets. */
      for (let index = 3; index < 200; index++) {
        const id = await ctx.db.insert('rulesets', { ...ruleset, slug: `classic-${index}`, name: `Classic ${index}` });
        for (const { slot, asset_id } of slots) {
          await ctx.db.insert('ruleset_asset_slots', { ruleset_id: id, asset_id, slot });
        }
      }
      return owner.subject;
    });
    const result = await t.withIdentity({ subject }).query(api.playGames.creatable, {});
    expect(result.access === 'allowed' && result.rulesets.filter(({ objection }) => !objection)).toHaveLength(198);
  });

  test('a chosen ruleset reads back its manifest: decks with their counts, then its own factions before shared ones', async () => {
    const { t, member, rulesets } = await world();
    await t.run(async (ctx) => {
      const owner = (await ctx.db.query('users').first())!._id;
      const stamp = new Date().toISOString();
      const faction = (slug: string, name: string) =>
        insertFactionRow(ctx, {
          owner_id: owner,
          data: { name },
          slug,
          created_at: stamp,
          updated_at: stamp,
          is_deleted: false,
          group_id: null,
        });
      const shared = await faction('atreides', 'House Atreides');
      const own = await faction('ixians', 'Ixians');
      await ctx.db.insert('ruleset_factions', { ruleset_id: rulesets.ready, faction_id: shared, position: 0 });
      await ctx.db.insert('ruleset_factions', { ruleset_id: rulesets.ready, faction_id: own, position: 1 });
      await ctx.db.insert('ruleset_factions', { ruleset_id: rulesets.emptySpice, faction_id: shared, position: 0 });
      /* A deleted ruleset's leftover link does not make a faction shared. */
      await ctx.db.insert('ruleset_factions', { ruleset_id: rulesets.deleted, faction_id: own, position: 0 });
    });
    const listing = await member.query(api.playGames.creatable, { rulesetId: rulesets.ready });
    if (listing.access !== 'allowed') {
      throw new Error('unreachable');
    }
    expect(listing.preview?.rulesetId).toBe(rulesets.ready);
    expect(listing.preview?.packed.map(({ slot, name, count }) => [slot, name, count])).toEqual([
      ['board', 'Arrakis', 1],
      ['treachery', 'treachery', 2],
      ['spice', 'spice', 2],
    ]);
    expect(listing.preview?.factions.map(({ name, own }) => [name, own])).toEqual([
      ['Ixians', true],
      ['House Atreides', false],
    ]);
    const unchosen = await member.query(api.playGames.creatable, {});
    expect(unchosen.access === 'allowed' ? unchosen.preview : 'unreachable').toBeNull();
  });

  test('the manifest reads the required decks first, however many custom decks were linked before them', async () => {
    const { t, member, rulesets } = await world();
    const crowded = await t.run(async (ctx) => {
      const ready = (await ctx.db.get(rulesets.ready))!;
      const [deck] = await ctx.db
        .query('ruleset_asset_slots')
        .withIndex('by_ruleset', (q) => q.eq('ruleset_id', rulesets.ready))
        .collect();
      const { _id, _creationTime, ...copy } = ready;
      const id = await ctx.db.insert('rulesets', { ...copy, slug: 'crowded' });
      for (let index = 0; index < 10; index += 1) {
        await ctx.db.insert('ruleset_asset_slots', { ruleset_id: id, asset_id: deck!.asset_id, slot: 'custom' });
      }
      for (const slot of ['treachery', 'spice'] as const) {
        await ctx.db.insert('ruleset_asset_slots', { ruleset_id: id, asset_id: deck!.asset_id, slot });
      }
      return id;
    });
    const listing = await member.query(api.playGames.creatable, { rulesetId: crowded });
    const slots = listing.access === 'allowed' ? listing.preview?.packed.map(({ slot }) => slot) : [];
    expect(slots?.slice(0, 2)).toEqual(['treachery', 'spice']);
    expect(slots).toHaveLength(8);
  });

  test('a ticked extra spice deck is recorded only when the ruleset offers it (#2986)', async () => {
    const { t, member, memberId, rulesets } = await world();
    const { offered, other } = await t.run(async (ctx) => {
      const deck = (slug: string) =>
        ctx.db.insert('assets', {
          owner_id: memberId,
          type: 'deck',
          data: { name: slug, about: '', cardback: publishingCustomDeckCardback },
          slug,
          created_at: '',
          updated_at: '',
          is_deleted: false,
          group_id: null,
        });
      const offered = await deck('expansion');
      await ctx.db.insert('ruleset_asset_slots', {
        ruleset_id: rulesets.ready,
        asset_id: offered,
        slot: 'spiceExtras',
      });
      return { offered, other: await deck('elsewhere') };
    });
    const request = { rulesetId: rulesets.ready, minimumPlayers: 4 as const };
    expect(await member.mutation(api.playGames.createGame, { ...request, spiceExtras: [other] })).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const listing = await member.query(api.playGames.creatable, { rulesetId: rulesets.ready });
    expect(listing.access === 'allowed' && listing.preview?.spiceExtras.map(({ id }) => id)).toEqual([offered]);
    expect(await member.mutation(api.playGames.createGame, { ...request, spiceExtras: [offered] })).toMatchObject({
      ok: true,
    });
    const [game] = await t.run(async (ctx) => await ctx.db.query('play_games').collect());
    expect(game?.spice_extras).toEqual([offered]);
  });

  test('a last turn outside the whole-number range is refused before a game is made', async () => {
    const { t, member, rulesets } = await world();
    for (const lastTurn of [0, 1.5, 21]) {
      await expect(
        member.mutation(api.playGames.createGame, { rulesetId: rulesets.ready, minimumPlayers: 4, lastTurn })
      ).rejects.toThrow();
    }
    expect(await t.run(async (ctx) => await ctx.db.query('play_games').collect())).toHaveLength(0);
  });

  test('creation records the ruleset, minimum and creator on a pending game any signed-in player can watch', async () => {
    const { t, admin, member, memberId, rulesets } = await world();
    const request = { rulesetId: rulesets.ready, minimumPlayers: 4 as const };
    expect(await t.mutation(api.playGames.createGame, request)).toEqual({ ok: false, reason: 'not_authorized' });
    for (const rulesetId of [rulesets.emptySpice, rulesets.unlinked, rulesets.deleted]) {
      expect(await member.mutation(api.playGames.createGame, { ...request, rulesetId })).toEqual({
        ok: false,
        reason: 'unavailable',
      });
    }
    const created = await member.mutation(api.playGames.createGame, request);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      throw new Error('unreachable');
    }
    const game = await t.run(async (ctx) => await ctx.db.get(created.gameId));
    expect(game).toMatchObject({
      state: 'pending',
      ruleset_id: rulesets.ready,
      minimum_players: 4,
      creator_id: memberId,
    });
    expect(game?.fixture_key).toBeUndefined();
    /* The Worker learns the game's shape when it validates the provisioning attempt; the secret never leaves Convex. */
    const validation = await t.mutation(api.playProvisioning.validateProvisioning, {
      gameId: created.gameId,
      secret: game!.secret,
      attemptId: game!.attempt_id,
    });
    expect(validation).toMatchObject({
      ok: true,
      game: { rulesetId: rulesets.ready, minimumPlayers: 4, creator: { userId: memberId } },
    });
    expect(validation).not.toHaveProperty('fixtureKey');
    expect(validation).not.toHaveProperty('provisional');
    /* A row that is neither the fixture nor a whole real game is refused, never provisioned as a fixture. */
    await t.run(async (ctx) => await ctx.db.patch(created.gameId, { creator_id: undefined }));
    expect(
      await t.mutation(api.playProvisioning.validateProvisioning, {
        gameId: created.gameId,
        secret: game!.secret,
        attemptId: game!.attempt_id,
      })
    ).toEqual({ ok: false });
    await t.run(async (ctx) => await ctx.db.patch(created.gameId, { creator_id: memberId }));

    const address = { address: game!.slug };
    /* A signed-out visitor may watch it too, so they learn it is preparing; they enrol in nothing. */
    expect(await t.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({ status: 'preparing' });
    expect(await member.query(api.playGameDirectory.getGameByAddress, { address: 'not-a-game' })).toEqual({
      status: 'not_found',
    });
    expect(await member.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({ status: 'preparing' });
    expect(await admin.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({ status: 'preparing' });
    await ready(t, created.gameId);
    expect(await admin.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({
      status: 'ready',
      gameId: created.gameId,
      ruleset: { slug: 'classic', name: 'Classic' },
      minimumPlayers: 4,
    });
    await t.run((ctx) => applicationTriggers.wrapDB(ctx).db.patch(created.gameId, { state: 'expired' }));
    expect(await admin.query(api.playGameDirectory.getGameByAddress, address)).not.toHaveProperty('reason');
    expect(await admin.query(api.playGameDirectory.getGameByAddress, address)).toMatchObject({ status: 'unavailable' });
  });

  test('creation is budgeted per account', async () => {
    const { admin, member, rulesets } = await world();
    const request = { rulesetId: rulesets.ready, minimumPlayers: 4 as const };
    for (let index = 0; index < 3; index++) {
      expect(await member.mutation(api.playGames.createGame, request)).toMatchObject({ ok: true });
    }
    expect(await member.mutation(api.playGames.createGame, request)).toEqual({ ok: false, reason: 'rate_limited' });
    expect(await admin.mutation(api.playGames.createGame, request)).toMatchObject({ ok: true });
  });

  test('a player seated in the most games one player may hold is refused a new one without spending the hourly budget', async () => {
    const { t, member, memberId, adminId, rulesets } = await world();
    const request = { rulesetId: rulesets.ready, minimumPlayers: 4 as const };
    await t.run(async (ctx) => {
      for (let index = 0; index < PLAY_SEAT_LIMIT - 1; index++) {
        await seatedGame(ctx, { player: memberId, creator: adminId });
      }
    });
    expect(await member.mutation(api.playGames.createGame, request)).toMatchObject({ ok: true });
    /* The game just created has no summary yet, and its creator's seat counts from creation. */
    expect(await member.mutation(api.playGames.createGame, request)).toEqual({ ok: false, reason: 'seat_limit' });
    const budget = await t.run(
      async (ctx) => await playRateLimiter.check(ctx, 'playCreatePerAccount', { key: memberId, count: 2 })
    );
    expect(budget.ok).toBe(true);
  });

  test('finished, discarded and expired games hold no seat, and the game being entered is not counted', async () => {
    const { t, admin, member, memberId, adminId, rulesets } = await world();
    const request = { rulesetId: rulesets.ready, minimumPlayers: 4 as const };
    await t.run(async (ctx) => {
      for (let index = 0; index < PLAY_SEAT_LIMIT - 2; index++) {
        await seatedGame(ctx, { player: memberId, creator: adminId });
      }
      await seatedGame(ctx, { player: memberId, creator: adminId, stage: 'finished' });
      await seatedGame(ctx, { player: memberId, creator: adminId, stage: 'discarded' });
      await seatedGame(ctx, { player: memberId, creator: adminId, state: 'expired' });
      await seatedGame(ctx, { player: memberId, creator: memberId, state: 'expired', summary: false });
      /* A game the player only watched holds no seat either. */
      await seatedGame(ctx, { player: adminId, creator: adminId, spectator: memberId });
    });
    const created = await admin.mutation(api.playGames.createGame, request);
    if (!created.ok) {
      throw new Error('The fixture could not create its game.');
    }
    await ready(t, created.gameId);
    const game = (await t.run(async (ctx) => await ctx.db.get(created.gameId)))!;
    expect(await member.mutation(api.playAdmission.enrolPlayer, { gameId: created.gameId })).toMatchObject({
      ok: true,
    });
    const reached = async () =>
      await t.query(api.playAdmission.seatLimitReached, {
        gameId: created.gameId,
        secret: game.secret,
        userId: memberId,
      });
    expect(await reached()).toEqual({ ok: true, reached: false });

    /* With a 29th seat elsewhere and one in this game, creation is refused, but entering this game is not: its own seat is not counted, so leaving it there lets the player ask again. */
    await t.run(async (ctx) => {
      await seatedGame(ctx, { player: memberId, creator: adminId });
      await ctx.db.patch(created.gameId, { directory: summary('play', [adminId, memberId]), directory_stage: 'play' });
    });
    expect(await member.mutation(api.playGames.createGame, request)).toEqual({ ok: false, reason: 'seat_limit' });
    expect(await reached()).toEqual({ ok: true, reached: false });
    await t.run(async (ctx) => await seatedGame(ctx, { player: memberId, creator: adminId }));
    expect(await reached()).toEqual({ ok: true, reached: true });
  });

  test('admission to a real game ignores the Administrator flag at every step', async () => {
    const { t, admin, member, adminId, rulesets } = await world();
    const created = await admin.mutation(api.playGames.createGame, { rulesetId: rulesets.ready, minimumPlayers: 6 });
    if (!created.ok) {
      throw new Error('unreachable');
    }
    await ready(t, created.gameId);
    const request = { gameId: created.gameId };
    expect(await member.mutation(api.playAdmission.enrolPlayer, request)).toMatchObject({ ok: true });
    expect(await admin.mutation(api.playAdmission.enrolPlayer, request)).toMatchObject({ ok: true });
    /* Losing or gaining Administrator status while playing changes nothing. */
    await t.run(async (ctx) => await ctx.db.patch(adminId, { isAdmin: false }));
    expect(await admin.mutation(api.playAdmission.renewSeatPass, request)).toMatchObject({ ok: true });
    await t.run(async (ctx) => await ctx.db.patch(adminId, { isAdmin: true }));
    expect(await admin.mutation(api.playAdmission.renewSeatPass, request)).toMatchObject({ ok: true });
  });

  test('provisioning and admission name a player from their profile within the display-name cap', async () => {
    const { t, admin, adminId, rulesets } = await world();
    const created = await admin.mutation(api.playGames.createGame, { rulesetId: rulesets.ready, minimumPlayers: 4 });
    if (!created.ok) {
      throw new Error('unreachable');
    }
    const game = (await t.run(async (ctx) => await ctx.db.get(created.gameId)))!;
    const credentials = { gameId: created.gameId, secret: game.secret };
    const creator = async () => {
      const validation = await t.mutation(api.playProvisioning.validateProvisioning, {
        ...credentials,
        attemptId: game.attempt_id,
      });
      return 'game' in validation ? validation.game.creator : null;
    };
    const admitted = async () => {
      const result = await admin.mutation(api.playAdmission.enrolPlayer, { gameId: created.gameId });
      return result.ok ? { ok: true, ...peekSeatPass(result.pass) } : result;
    };
    const avatarUrl = 'https://dune.zone/avatar/administrator.webp';
    const capped = 'n'.repeat(PLAY_DISPLAY_NAME_MAX_LENGTH);

    expect(await creator()).toMatchObject({ displayName: 'Player', avatarUrl: null, profileSlug: null });
    const profileId = await t.run(
      async (ctx) =>
        await ctx.db.insert('profiles', {
          user_id: adminId,
          username: `${capped}overflow`,
          avatar: { url: avatarUrl, source_url: 'https://example.invalid/external.png', width: 256, height: 256 },
          account_state: 'active',
          slug: 'administrator',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
    );
    expect(await creator()).toMatchObject({ displayName: capped, avatarUrl, profileSlug: 'administrator' });
    await ready(t, created.gameId);
    expect(await admitted()).toMatchObject({ ok: true, displayName: capped, avatarUrl, profileSlug: 'administrator' });
    /* A slug too long to carry leaves the player unlinked rather than refusing their admission. */
    await t.run(async (ctx) => await ctx.db.patch(profileId, { slug: 's'.repeat(PLAY_PROFILE_SLUG_MAX_LENGTH + 1) }));
    expect(await admitted()).toMatchObject({ ok: true, displayName: capped, profileSlug: null });
    await t.run(async (ctx) => await ctx.db.delete(profileId));
    expect(await admitted()).toMatchObject({ ok: true, displayName: 'Player', avatarUrl: null, profileSlug: null });
  });

  test('the ready hosted fixture reads as not found and issues no pass, Administrator or not', async () => {
    const { t, admin, member } = await world();
    /* The hosted fixture's stored row: its key and no ruleset. */
    const fixture = await t.run(async (ctx) => await insertPendingGame(ctx, { fixture_key: PLAY_FIXTURE_KEY }));
    await ready(t, fixture.gameId);
    for (const player of [admin, member]) {
      expect(
        await player.query(api.playGameDirectory.getGameByAddress, {
          address: (await t.run(async (ctx) => await ctx.db.get(fixture.gameId)))!.slug,
        })
      ).toEqual({
        status: 'not_found',
      });
      expect(await player.mutation(api.playAdmission.enrolPlayer, { gameId: fixture.gameId })).toEqual({
        ok: false,
        reason: 'unavailable',
      });
    }
  });
});
