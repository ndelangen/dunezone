/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import { publishingCustomCard } from '../src/shared/assets/fixtures/publishingCustomCard';
import { STANDARD_STORM_CARDS } from '../src/shared/assets/standardStormDeck';
import { blankBoard } from '../src/shared/boards/geometry';
import { RULESET_ASSET_SLOTS } from '../src/shared/rulesets/assetSlots';
import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import schema from './schema';
import { assetPageAs } from './viewerAccess.test.fixture';

const DESCRIPTION = 'A house ruleset used to prove asset slots fill, swap and clear under the right permissions.';

const deckData = (name: string) => ({
  name,
  about: '',
  cardback: {
    mode: 'custom' as const,
    name: 'Treachery',
    background: {
      image: '/image/texture/015.jpg',
      colors: ['#4B4C0D', '#262B04'],
      invert: true,
      definition: 0,
      influence: 0.5,
    },
    image: '/vector/icon/projectile.svg',
    imageScale: 0.55,
    imageOffset: [0, 10],
  },
});

/* A token bundle, as the Discovery token bundle and the custom token bundles hold. */
const DISCOVERY_BUNDLE = {
  name: 'Discovery tokens',
  about: '',
  band: {
    label: 'Discovery',
    background: {
      image: '/image/texture/015.jpg',
      colors: ['#4B4C0D', '#262B04'],
      invert: true,
      definition: 0,
      influence: 0.5,
    },
  },
};

async function slotFixture() {
  const t = applicationTest();

  const ownerId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Ruleset owner' }));
  const owner = t.withIdentity({ subject: ownerId });
  const ruleset = await owner.mutation(api.rulesets.create, {
    name: 'SlottedRuleset',
    about: DESCRIPTION,
    group_id: null,
  });
  const first = await owner.mutation(api.assets.create, { type: 'deck', data: deckData('House Treachery') });
  const second = await owner.mutation(api.assets.create, { type: 'deck', data: deckData('House Spice') });

  const slotted = async () => {
    const page = await t.query(api.rulesets.detailPage, { slug: ruleset.slug });
    return (page?.assetSlots ?? []).map((entry) => [entry.slot, entry.asset.name]);
  };

  return { t, owner, ruleset, first, second, slotted };
}

describe('ruleset asset slots', () => {
  test('a single-asset slot swaps rather than accumulates, and clearing empties it', async () => {
    const { owner, ruleset, first, second, slotted } = await slotFixture();

    await owner.mutation(api.rulesets.setAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: first.id,
      slot: 'treachery',
    });
    await expect(slotted()).resolves.toEqual([['treachery', 'House Treachery']]);

    /* `by_ruleset_slot` is a plain index, so at-most-one is the mutation clearing before it inserts rather than the table refusing. */
    await owner.mutation(api.rulesets.setAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: second.id,
      slot: 'treachery',
    });
    await expect(slotted()).resolves.toEqual([['treachery', 'House Spice']]);

    await owner.mutation(api.rulesets.clearAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: second.id,
      slot: 'treachery',
    });
    await expect(slotted()).resolves.toEqual([]);
  });

  test('a many-asset slot keeps both, and a slot refuses the kind it does not hold', async () => {
    const { owner, ruleset, first, second, slotted } = await slotFixture();

    for (const deck of [first, second]) {
      await owner.mutation(api.rulesets.setAssetSlot, {
        ruleset_id: ruleset._id,
        asset_id: deck.id,
        slot: 'custom',
      });
    }
    await expect(slotted()).resolves.toHaveLength(2);

    /* Which kind a slot accepts is a mutation rule, never a column, so this is where it is refused. */
    await expect(
      owner.mutation(api.rulesets.setAssetSlot, {
        ruleset_id: ruleset._id,
        asset_id: first.id,
        slot: 'techToken',
      })
    ).rejects.toThrow('holds a token bundle');
  });

  test('the optional Fate deck can change without packing a second copy as a custom deck', async () => {
    const { owner, ruleset, first, second } = await slotFixture();
    const slot = (asset_id: typeof first.id, slot: 'fate' | 'custom') =>
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id, slot });
    const supply = async () => (await owner.query(api.playCatalogue.rulesetSupply, { rulesetId: ruleset._id }))?.slots;

    await expect(supply()).resolves.toEqual([]);
    await slot(first.id, 'fate');
    await expect(slot(first.id, 'custom')).rejects.toThrow("already in the ruleset's Fate deck slot");
    await slot(second.id, 'fate');
    await slot(first.id, 'custom');
    await expect(slot(first.id, 'fate')).rejects.toThrow("already in the ruleset's Custom decks slot");
    await expect(supply()).resolves.toMatchObject([
      { slot: 'fate', asset: { id: second.id } },
      { slot: 'custom', asset: { id: first.id } },
    ]);
  });

  test('one deck cannot be both the spice deck and an extra spice deck, in either order (#2986)', async () => {
    const { owner, ruleset, first, second } = await slotFixture();
    const slot = (asset_id: typeof first.id, slot: 'spice' | 'spiceExtras') =>
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id, slot });

    await slot(first.id, 'spice');
    await expect(slot(first.id, 'spiceExtras')).rejects.toThrow("already in the ruleset's Spice deck slot");
    await slot(second.id, 'spiceExtras');
    await expect(slot(second.id, 'spice')).rejects.toThrow("already in the ruleset's Extra spice decks slot");
  });

  test('one bundle sits in at most one token bundle slot: tech, Discovery or custom', async () => {
    const { owner, ruleset } = await slotFixture();
    const bundle = async () => (await owner.mutation(api.assets.create, { type: 'bundle', data: DISCOVERY_BUNDLE })).id;
    const [first, second] = [await bundle(), await bundle()];
    const slot = (asset_id: typeof first, slot: 'discovery' | 'customTokens' | 'techToken') =>
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id, slot });

    await slot(first, 'discovery');
    await expect(slot(first, 'customTokens')).rejects.toThrow("already in the ruleset's Discovery token bundle slot");
    await slot(second, 'customTokens');
    await expect(slot(second, 'discovery')).rejects.toThrow("already in the ruleset's Custom token bundles slot");
    await expect(slot(first, 'techToken')).rejects.toThrow("already in the ruleset's Discovery token bundle slot");
    const third = await bundle();
    await slot(third, 'techToken');
    await expect(slot(third, 'discovery')).rejects.toThrow("already in the ruleset's Tech token bundle slot");
  });

  test('the storm deck slot takes a deck of storm cards and refuses one holding anything else (#3048)', async () => {
    const { t, owner, ruleset, first, second, slotted } = await slotFixture();
    const card = async (type: 'card-storm' | 'card-custom', data: unknown) =>
      (await owner.mutation(api.assets.create, { type, data })).id;
    const storm = await card('card-storm', STANDARD_STORM_CARDS[0]);
    const other = await card('card-custom', publishingCustomCard);
    await t.run(async (ctx) => {
      await ctx.db.insert('asset_relations', {
        from_asset_id: first.id,
        to_asset_id: storm,
        kind: 'deck-card',
        count: 1,
      });
      await ctx.db.insert('asset_relations', {
        from_asset_id: second.id,
        to_asset_id: storm,
        kind: 'deck-card',
        count: 1,
      });
      await ctx.db.insert('asset_relations', {
        from_asset_id: second.id,
        to_asset_id: other,
        kind: 'deck-card',
        count: 1,
      });
    });
    const slot = (asset_id: typeof first.id) =>
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id, slot: 'storm' });

    await expect(slot(second.id)).rejects.toThrow('The Storm deck slot holds a deck of storm cards only');
    await slot(first.id);
    await expect(slotted()).resolves.toEqual([['storm', 'House Treachery']]);
  });

  test('the detail page carries the slotted board with its face, and null once the slot is empty', async () => {
    const { t, owner, ruleset } = await slotFixture();
    const board = await owner.mutation(api.assets.create, {
      type: 'board',
      data: { name: 'Blank Board', about: '', board: blankBoard() },
    });
    const boardOf = async () => (await t.query(api.rulesets.detailPage, { slug: ruleset.slug }))?.board;

    await expect(boardOf()).resolves.toBeNull();
    await owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id: board.id, slot: 'board' });
    await expect(boardOf()).resolves.toMatchObject({
      id: board.id,
      type: 'board',
      slug: board.slug,
      name: 'Blank Board',
      previewHref: expect.stringMatching(new RegExp(`^/published/boards/${board.id}/board\\.jpg\\?v=`)),
    });
    await owner.mutation(api.assets.softDelete, { id: board.id });
    await expect(boardOf()).resolves.toBeNull();
  });

  test('a soft-deleted asset presents its slot as empty without its row being touched', async () => {
    const { t, owner, ruleset, first, slotted } = await slotFixture();

    await owner.mutation(api.rulesets.setAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: first.id,
      slot: 'spice',
    });
    await owner.mutation(api.assets.softDelete, { id: first.id });

    await expect(slotted()).resolves.toEqual([]);
    const rows = await t.run(async (ctx) => await ctx.db.query('ruleset_asset_slots').collect());
    expect(rows).toHaveLength(1);
  });

  test('a slotted deck names the rulesets shipping it, and a soft-deleted ruleset drops out of that list', async () => {
    const { t, owner, ruleset, first } = await slotFixture();

    await owner.mutation(api.rulesets.setAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: first.id,
      slot: 'treachery',
    });

    const linked = await assetPageAs(t, { type: 'deck', slug: 'house-treachery' });
    expect(linked?.linkingRulesets).toEqual([
      { id: ruleset._id, slug: ruleset.slug, name: 'SlottedRuleset', slot: 'treachery' },
    ]);

    await owner.mutation(api.rulesets.softDelete, { id: ruleset._id });

    /* The slot row survives a deleted ruleset; the reverse view filters it, the same way the forward view filters a deleted asset. */
    const orphaned = await assetPageAs(t, { type: 'deck', slug: 'house-treachery' });
    expect(orphaned?.linkingRulesets).toEqual([]);
    const rows = await t.run(async (ctx) => await ctx.db.query('ruleset_asset_slots').collect());
    expect(rows).toHaveLength(1);
  });

  test('a ruleset with both many-asset slots full still presents a single slot set last', async () => {
    const { t, owner, ruleset, first, second, slotted } = await slotFixture();
    await t.run(async (ctx) => {
      for (const slot of ['custom', 'customTokens'] as const) {
        for (let index = 0; index < 100; index += 1) {
          await ctx.db.insert('ruleset_asset_slots', { ruleset_id: ruleset._id, asset_id: first.id, slot });
        }
      }
    });
    await owner.mutation(api.rulesets.setAssetSlot, {
      ruleset_id: ruleset._id,
      asset_id: second.id,
      slot: 'treachery',
    });
    expect(await slotted()).toContainEqual(['treachery', 'House Spice']);
  });

  test('the board skins slot takes skins only, at most eight', async () => {
    const { owner, ruleset, first, slotted } = await slotFixture();
    const skin = (index: number) => ({
      name: `Skin ${index}`,
      textures: Object.fromEntries(
        ['sand', 'rock', 'stronghold'].map((terrain, slot) => [
          terrain,
          {
            url: `https://dune.zone/user-images/${(index * 3 + slot).toString(16).padStart(64, '0')}.jpg`,
            source_url: 'https://images.example/texture.png',
            width: 512,
            height: 512,
          },
        ])
      ),
    });
    const skins = [];
    for (let index = 0; index < 9; index += 1) {
      skins.push(await owner.mutation(api.assets.create, { type: 'skin', data: skin(index) }));
    }
    for (const created of skins.slice(0, 8)) {
      await owner.mutation(api.rulesets.setAssetSlot, {
        ruleset_id: ruleset._id,
        asset_id: created.id,
        slot: 'boardSkins',
      });
    }
    expect((await slotted()).filter(([slot]) => slot === 'boardSkins')).toHaveLength(8);
    await expect(
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id: skins[8].id, slot: 'boardSkins' })
    ).rejects.toThrow('The Board skins slot is full');
    await expect(
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id: first.id, slot: 'boardSkins' })
    ).rejects.toThrow('holds board skins, not deck');
    await expect(
      owner.mutation(api.rulesets.setAssetSlot, { ruleset_id: ruleset._id, asset_id: skins[0].id, slot: 'custom' })
    ).rejects.toThrow('holds decks, not skin');
  });

  test('the schema lists exactly the slots the shared table defines', () => {
    /* The schema cannot import the shared table and stay a schema, so this is what keeps the two from drifting. */
    const validator = schema.tables.ruleset_asset_slots.validator;
    const slot = validator.kind === 'object' ? validator.fields.slot : undefined;
    const literals = slot && slot.kind === 'union' ? slot.members.map((member) => member.value) : [];
    expect([...literals].sort()).toEqual(Object.keys(RULESET_ASSET_SLOTS).sort());
  });
});
