/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import type { z } from 'zod';

import { placeholderOwner } from '../scripts/lib/snapshot-policy';
import { publishingDeckCardback } from '../src/shared/assets/fixtures/publishingDeckCardback';
import { publishingSpiceCard } from '../src/shared/assets/fixtures/publishingSpiceCard';
import { publishingTokenFace } from '../src/shared/assets/fixtures/publishingTokenFace';
import { GF9_NEXUS_CARDS } from '../src/shared/assets/gf9Nexus';
import type { DeckAsset, TokenAsset } from '../src/shared/assets/schema';
import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { createRulebookStarterContents } from '../src/shared/rulebooks/fixtures';
import { rulebookNameKey } from '../src/shared/rulebooks/metadata';
import { api, internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { insertFactionRow } from './factionRows.test.fixture';
import { factionTest } from './factions.test.fixture';
import guards from './migration-guards.json';

/** The migrations `migration-guards.ts dev-strict` starts after every snapshot load, in the order it starts them. */
const required = guards.entries
  .filter((entry) => entry.phase === 'widen')
  .map((entry) => entry.id)
  .sort();

const STAMP = '2026-10-01T00:00:00.000Z';

/**
 * One stored value per member of a tagged union, keyed by its mode.
 * A mode added to the schema fails typecheck here until the replay has a row wearing it.
 */
type OnePerMode<T extends { mode: string }> = { [M in T['mode']]: Extract<T, { mode: M }> };

/* `authored` is the row each reference names. */
const cardbacks = (authored: string) =>
  ({
    custom: { mode: 'custom', ...publishingDeckCardback },
    preset: { mode: 'preset', key: 'spice' },
    reference: { mode: 'reference', asset_id: authored },
  }) satisfies OnePerMode<Extract<z.infer<typeof DeckAsset>['cardback'], { mode: string }>>;

const tokenBacks = (authored: string) =>
  ({
    custom: { mode: 'custom', face: publishingTokenFace },
    same: { mode: 'same' },
    reference: { mode: 'reference', asset_id: authored },
  }) satisfies OnePerMode<z.infer<typeof TokenAsset>['back']>;

/* A decal at a scale below 1, as production stores it. */
const retunedDecal = {
  id: '/vector/decal/carryalls.svg',
  muted: false,
  outline: false,
  scale: 0.5,
  offset: [0, 0],
};

afterEach(() => vi.useRealTimers());

/* `runSerially` schedules at least one step per migration, so the manifest's length outgrew convex-test's default of 100. */
const REPLAY_ITERATIONS = 1000;

describe('a snapshot load', () => {
  test('replays every required migration over rows production already migrated, changing none and rebuilding the aggregates', async () => {
    vi.useFakeTimers();
    const t = factionTest();

    /* Rows go in through the raw database, the way the import writes them: no trigger runs, so every aggregate starts empty. */
    const ids = await t.run(async (ctx) => {
      const ownerId = await ctx.db.insert('users', placeholderOwner.user());
      await ctx.db.insert('profiles', placeholderOwner.profile(ownerId));
      const owned = { owner_id: ownerId, group_id: null, is_deleted: false, created_at: STAMP, updated_at: STAMP };
      const asset = (type: string, slug: string, data: Record<string, unknown>) =>
        ctx.db.insert('assets', { ...owned, type, slug, data: { name: slug, about: '', ...data } });
      const deck = await asset('deck', 'authored-deck', { cardback: { mode: 'custom', ...publishingDeckCardback } });
      const token = await asset('token-disc', 'authored-token', {
        front: publishingTokenFace,
        back: { mode: 'custom', face: publishingTokenFace },
      });
      const modeRows = [
        ...Object.entries(cardbacks(deck)).map(([mode, cardback]) => asset('deck', `deck-${mode}`, { cardback })),
        ...Object.entries(tokenBacks(token)).map(([mode, back]) =>
          asset('token-disc', `token-${mode}`, { front: publishingTokenFace, back })
        ),
      ];
      /* A Spice card as production stores it: linked to a board, without the old highlight list. */
      const spice = await ctx.db.insert('assets', {
        ...owned,
        type: 'card-spice',
        slug: 'moved-spice',
        data: { ...publishingSpiceCard, board: { asset_id: token, tints: [], tokens: [] } },
      });
      const faction = await insertFactionRow(ctx, {
        ...owned,
        slug: 'retuned',
        data: { ...assetPublishingFaction, decals: [retunedDecal] },
      });
      const { family_id } = (await ctx.db.get(faction))!;
      /* A Nexus card as production stores it since the 15 November 2026 move (#2959): linked to the Faction. */
      const nexus = await asset('card-nexus', 'linked-nexus', {
        ...GF9_NEXUS_CARDS[0],
        factionLink: { id: family_id, slug: 'retuned' },
      });
      /* A ruleset as production stores it once `ruleset_image_cover_unset_v1` has run: a stored cover and no legacy `image_cover`. */
      const coverUrl = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;
      const ruleset = await ctx.db.insert('rulesets', {
        ...owned,
        name: 'Covered rules',
        slug: 'covered-rules',
        about: '',
        cover: { url: coverUrl, thumb_url: coverUrl, source_url: coverUrl, width: 800, height: 600 },
      });
      /* Profiles as production stores them once `profile_avatar_source_v1` has run: a stored avatar, a pending one, and none, with no legacy `avatar_url`. */
      const profileWith = async (slug: string, avatar?: Doc<'profiles'>['avatar']) =>
        ctx.db.insert('profiles', {
          user_id: await ctx.db.insert('users', { account_state: 'active' }),
          username: slug,
          account_state: 'active',
          slug,
          created_at: STAMP,
          updated_at: STAMP,
          ...(avatar === undefined ? {} : { avatar }),
        });
      const storedAvatar = await profileWith('stored-avatar', {
        url: coverUrl,
        source_url: 'https://images.example/stored.png',
        width: 320,
        height: 320,
      });
      const pendingAvatar = await profileWith('pending-avatar', { source_url: 'https://images.example/pending.png' });
      const noAvatar = await profileWith('no-avatar');
      return [
        deck,
        token,
        spice,
        ...(await Promise.all(modeRows)),
        faction,
        family_id!,
        nexus,
        ruleset,
        storedAvatar,
        pendingAvatar,
        noAvatar,
      ];
    });
    const rows = () => t.run((ctx) => Promise.all(ids.map((id) => ctx.db.get(id))));
    const loaded = await rows();

    await t.mutation(internal.migrations.runRequired, { ids: required });
    await t.finishAllScheduledFunctions(vi.runAllTimers, REPLAY_ITERATIONS);

    await expect(t.query(internal.migrations.assertReadyForNarrow, { required })).resolves.toMatchObject({ ok: true });
    expect(await rows()).toEqual(loaded);
    /* The placeholder owner and the three avatar profiles. */
    expect((await t.query(api.homepage.get, {})).community.counts).toMatchObject({ factions: 1, members: 4 });
    expect(await t.query(api.factions.catalogue, {})).toMatchObject({ catalogueTotal: 1, total: 1 });
  });

  test.each([undefined, { size: 'gf9-expansion', design: 'restrained' } as const])(
    'seeds the current Edition settings and public Contents coherently (%j)',
    async (settings) => {
      const t = factionTest();
      /* The stored cover keeps a signed source, as production's Edition does, so the draft shows the seed applies the reader's projection itself. */
      const signedSource = 'https://images.example/cover.png?signature=private-cover-secret';
      const current = createRulebookStarterContents();
      current.pagesById.CVER = {
        id: 'CVER',
        anchor: 'cover',
        title: 'Cover',
        layoutId: 'cover',
        showHeading: true,
        controlValues: {
          cover: {
            subtitle: '',
            supportingText: '',
            backgroundImageUrl: signedSource,
            backgroundImage: {
              url: `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`,
              sourceUrl: signedSource,
              width: 1100,
              height: 1600,
            },
          },
        },
        blockOrderByRegion: {},
        blocksById: {},
      };
      current.pageOrder.unshift('CVER');

      const ownerId = await t.run(async (ctx) => {
        const ownerId = await ctx.db.insert('users', placeholderOwner.user());
        await ctx.db.insert('profiles', placeholderOwner.profile(ownerId));
        const owned = { owner_id: ownerId, group_id: null, is_deleted: false, created_at: STAMP, updated_at: STAMP };
        await insertFactionRow(ctx, { ...owned, slug: 'published', data: assetPublishingFaction });
        const rulesetId = await ctx.db.insert('rulesets', {
          ...owned,
          name: 'Published rules',
          slug: 'published-rules',
          about: '',
        });
        const rulebookId = await ctx.db.insert('rulebooks', {
          ruleset_id: rulesetId,
          name: 'Manual',
          settings: { size: 'gf9-core', design: 'illustrated' },
          name_key: rulebookNameKey('Manual'),
          slug: 'manual',
          sort_order: 0,
          current_edition_number: 2,
          created_by: ownerId,
          created_at: STAMP,
          updated_at: STAMP,
          is_deleted: false,
          deleted_at: null,
        });
        for (const [index, contents] of [createRulebookStarterContents(), current].entries()) {
          const editionId = await ctx.db.insert('rulebook_editions', {
            rulebook_id: rulebookId,
            edition_number: index + 1,
            settings: index === 1 ? settings : undefined,
            created_by: ownerId,
            created_at: STAMP,
          });
          await ctx.db.insert('rulebook_edition_contents', { edition_id: editionId, contents });
        }
        return ownerId;
      });
      const seed = () =>
        t.mutation(internal.provisioning.seedSnapshotRulebookDraftsBatch, {
          paginationOpts: { numItems: 10, cursor: null },
        });

      expect(await seed()).toMatchObject({ isDone: true, seeded: 1 });
      const storedPair = () =>
        t.run(async (ctx) => ({
          rulebooks: await ctx.db.query('rulebooks').collect(),
          drafts: await ctx.db.query('rulebook_drafts').collect(),
        }));
      const seededPair = await storedPair();
      expect(await seed()).toMatchObject({ isDone: true, seeded: 0 });
      expect(await storedPair()).toEqual(seededPair);
      await expect(t.query(internal.provisioningChecks.assertRebuildContract, {})).resolves.toEqual({ ok: true });

      const locator = { ruleset_slug: 'published-rules', rulebook_slug: 'manual' };
      const reader = await t.query(api.rulebooks.readerPage, locator);
      const editor = await t.withIdentity({ subject: ownerId }).query(api.rulebooks.editorPage, locator);
      if (editor?.kind !== 'editable') {
        throw new Error('The editor did not open the seeded Rulebook');
      }
      expect(editor.currentEdition.edition_number).toBe(2);
      expect(editor.draft).toMatchObject({ revision: 1, updated_by: ownerId });
      expect(editor.draft.contents).toEqual(reader?.edition.contents);
      expect(editor.draft.settings).toEqual(settings ?? { size: 'a4', design: 'illustrated' });
      expect(editor.rulebook.settings).toEqual(editor.draft.settings);
      expect(JSON.stringify(editor.draft)).not.toContain('private-cover-secret');

      /*
       * The load then replays every widen migration, which writes the Edition hashes the snapshot leaves out.
       * The editor's answer must not move once it reads hashes instead of comparing Contents.
       * This Edition still holds the signed source, so the reader-projected draft differs from it either way.
       */
      vi.useFakeTimers();
      await t.mutation(internal.migrations.runRequired, { ids: required });
      await t.finishAllScheduledFunctions(vi.runAllTimers, REPLAY_ITERATIONS);
      const hashes = await t.run(async (ctx) => ({
        drafts: (await ctx.db.query('rulebook_drafts').collect()).map((row) => row.contents_hash),
        editions: (await ctx.db.query('rulebook_editions').collect()).map((row) => row.contents_hash),
      }));
      expect([...hashes.drafts, ...hashes.editions]).toEqual(Array(3).fill(expect.stringMatching(/^v1:/)));
      const replayed = await t.withIdentity({ subject: ownerId }).query(api.rulebooks.editorPage, locator);
      expect(replayed).toMatchObject({ kind: 'editable', hasUnpublishedChanges: editor.hasUnpublishedChanges });
      await t.run(async (ctx) => {
        const [book] = await ctx.db.query('rulebooks').collect();
        await ctx.db.patch(book._id, { settings: { size: 'square', design: 'restrained' } });
        const [draft] = await ctx.db.query('rulebook_drafts').collect();
        await ctx.db.patch(draft._id, { revision: 7 });
      });
      const editedPair = await storedPair();
      expect(await seed()).toMatchObject({ isDone: true, seeded: 0 });
      expect(await storedPair()).toEqual(editedPair);
    }
  );
});
