/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { publishedHref } from '../src/shared/asset-publishing/publicationTargets';
import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { api } from './_generated/api';
import { variantsFixture } from './factionVariants.test.fixture';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const firstPage = { numItems: 8, cursor: null };

/** House Atreides with a second variant, and a stranger's one-variant Faction made after it. */
async function twoFactions() {
  const fixture = await variantsFixture();
  const { stranger, addVariant, settle } = fixture;
  const variant = await addVariant('Kwisatz Haderach');
  const other = await stranger.mutation(api.factions.create, {
    data: { ...assetPublishingFaction, name: 'Spacing Guild' },
    group_id: null,
  });
  await settle();
  return { ...fixture, variant, other };
}

describe('the Factions a Nexus card may link (#2921)', () => {
  test('one row per Faction, newest first, with its maintainers and its variant count', async () => {
    const { t, familyId, factionGroupMember } = await twoFactions();
    await factionGroupMember();

    const { page, isDone } = await t.query(api.factionFamilies.nexusChoices, { q: '', paginationOpts: firstPage });

    expect(isDone).toBe(true);
    expect(page).toEqual([
      expect.objectContaining({ name: 'Spacing Guild', owner: 'Stranger', group: null, variantCount: 1 }),
      expect.objectContaining({
        id: familyId,
        slug: 'atreides',
        name: assetPublishingFaction.name,
        emblem: assetPublishingFaction.emblem,
        background: assetPublishingFaction.background,
        owner: 'Faction author',
        group: 'Faction keepers',
        variantCount: 2,
      }),
    ]);
  });

  test('a search finds a Faction by a variant’s name, and the list pages', async () => {
    const { t, familyId } = await twoFactions();

    const searched = await t.query(api.factionFamilies.nexusChoices, { q: 'Kwisatz', paginationOpts: firstPage });
    expect(searched.page.map((row) => row.id)).toEqual([familyId]);

    const first = await t.query(api.factionFamilies.nexusChoices, {
      q: '',
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(first.page.map((row) => row.name)).toEqual(['Spacing Guild']);
    const rest = await t.query(api.factionFamilies.nexusChoices, {
      q: '',
      paginationOpts: { numItems: 1, cursor: first.continueCursor },
    });
    expect(rest.page.map((row) => row.id)).toEqual([familyId]);
  });

  test('a Faction deleted with its last variant is not offered', async () => {
    const { t, owner, root, variant, settle } = await twoFactions();
    await owner.mutation(api.factions.softDelete, { id: root._id });
    await owner.mutation(api.factions.softDelete, { id: variant.id });
    await settle();

    const { page } = await t.query(api.factionFamilies.nexusChoices, { q: '', paginationOpts: firstPage });
    expect(page.map((row) => row.name)).toEqual(['Spacing Guild']);
  });
});

describe('the Faction a Nexus card’s link leads to (#2921)', () => {
  test('a Faction’s id answers with the Faction, and so does a live variant’s, on a card still linking one', async () => {
    const { t, familyId, root, variant } = await twoFactions();

    const linked = expect.objectContaining({ id: familyId, slug: 'atreides', variantCount: 2 });
    expect(await t.query(api.factionFamilies.nexusLink, { id: familyId })).toEqual(linked);
    expect(await t.query(api.factionFamilies.nexusLink, { id: variant.id })).toEqual(linked);
    /* The token is a variant's own publication: the default variant's for a Faction, the named one's for an older link. */
    const tokenOf = async (id: string) => (await t.query(api.factionFamilies.nexusLink, { id }))?.token;
    expect(await tokenOf(familyId)).toBe(publishedHref('faction-token', root._id));
    expect(await tokenOf(variant.id)).toBe(publishedHref('faction-token', variant.id));
    /* Once captured, the address carries that capture's cache token, so a newer capture is never hidden behind an old one. */
    await t.run(async (ctx) => {
      const card = await ctx.db
        .query('faction_cards')
        .withIndex('by_faction', (q) => q.eq('faction_id', root._id))
        .unique();
      await ctx.db.patch(card!._id, { picture_tokens: { faction: 'capture-1', members: {} } });
    });
    expect(await tokenOf(familyId)).toBe(publishedHref('faction-token', root._id, 'capture-1'));
  });

  test('a deleted variant, a Faction with no live variant and an unknown id lead nowhere', async () => {
    const { t, owner, root, variant, familyId } = await twoFactions();
    await owner.mutation(api.factions.softDelete, { id: variant.id });
    expect(await t.query(api.factionFamilies.nexusLink, { id: variant.id })).toBeNull();

    await owner.mutation(api.factions.softDelete, { id: root._id });
    expect(await t.query(api.factionFamilies.nexusLink, { id: familyId })).toBeNull();
    expect(await t.query(api.factionFamilies.nexusLink, { id: 'atreides' })).toBeNull();
  });
});

describe('the Factions a video may be tagged with', () => {
  test('the base six come first and once, until something is searched', async () => {
    const { t, stranger, settle } = await twoFactions();
    for (const name of ['House Atreides', 'Ixians', 'Tleilaxu']) {
      await stranger.mutation(api.factions.create, { data: { ...assetPublishingFaction, name }, group_id: null });
    }
    await settle();
    const choices = async (q: string, cursor: string | null = null) =>
      await t.query(api.factionFamilies.videoChoices, { q, paginationOpts: { numItems: 3, cursor } });
    const first = await choices('');
    expect(first.page.map(({ name }) => name)).toEqual(['House Atreides', 'Spacing Guild', 'Tleilaxu', 'Ixians']);
    const rest = await choices('', first.continueCursor);
    expect(rest.page.map(({ slug }) => slug)).toEqual(['atreides']);
    expect((await choices('Ixians')).page.map(({ name }) => name)).toEqual(['Ixians']);
  });

  test('a tag follows its Faction, whether it holds the id or the name the first posts used', async () => {
    const { t, owner, stranger } = await twoFactions();
    const sourceId = 'teFtMnO17_s';
    await owner.mutation(api.videos.post, {
      link: `https://www.youtube.com/watch?v=${sourceId}`,
      title: 'Dune',
      channel: 'A channel',
      category: 'play',
      language: 'English',
      recordedOn: null,
      minutes: null,
      rulesets: [],
      factions: ['Spacing Guild', 'Fremen'],
      summary: '',
    });
    const page = await t.query(api.videos.watch, { sourceId });
    const guild = page!.video.factionTags[0];
    expect(guild).toMatchObject({ name: 'Spacing Guild', token: { emblem: assetPublishingFaction.emblem } });
    expect(page!.video.factionTags[1]).toEqual({ id: 'Fremen', name: 'Fremen', token: null });
    /* The id and the name are one faction, so neither is suggested again. */
    const suggestion = { videoId: page!.video.id, kind: 'faction' as const, value: [guild.id, 'Spacing Guild'] };
    await stranger.mutation(api.videos.suggest, suggestion);
    expect((await t.query(api.videos.watch, { sourceId }))?.suggested).toEqual([]);
  });
});
