import { describe, expect, it } from 'vite-plus/test';

import { publishingCustomDeckCardback } from '../assets/fixtures/publishingDeckCardback';
import { publishingTreacheryCard } from '../assets/fixtures/publishingTreacheryCard';
import { STANDARD_STORM_CARDS } from '../assets/standardStormDeck';
import { CatalogueCapture, playReadiness } from './catalogueCapture';
import type { CatalogueReads } from './catalogueCapture';
import { arrakisBoardCapture } from './fixtures/board';

const ORIGIN = 'https://dune.zone';

/* A catalogue that answers only what each test gives it; anything else reads as absent. */
function catalogue(answers: {
  rulesets?: Record<string, unknown>;
  factions?: Record<string, unknown>;
  assets?: Record<string, unknown>;
}) {
  const reads: CatalogueReads = {
    rulesetSupply: async (id) => answers.rulesets?.[id] ?? null,
    factionDefinition: async (id) => answers.factions?.[id] ?? null,
    assetSupply: async (selection) => answers.assets?.[selection.slug] ?? null,
  };
  return new CatalogueCapture(reads, ORIGIN);
}

const kiss = { id: 'kiss', slug: 'kiss', name: 'KISS' };

/* A Treachery card and a deck of two copies of each card, as the catalogue supplies them. */
const blankSupply = { members: [], membersTruncated: false, backToken: null, backDeck: null };
function cardSupply(id: string) {
  return {
    ...blankSupply,
    asset: { id, type: 'card-treachery', slug: id, name: id, data: publishingTreacheryCard },
    front: `/published/cards/${id}/card.jpg`,
    back: null,
    backMode: null,
  };
}
function deckSupply(id: string, cards: readonly object[]) {
  return {
    ...blankSupply,
    asset: {
      id,
      type: 'deck',
      slug: id,
      name: id,
      data: { name: id, about: '', cardback: publishingCustomDeckCardback },
    },
    members: cards.map((card) => ({ ...card, count: 2 })),
    front: null,
    back: `/published/decks/${id}/cardback.jpg`,
    backMode: 'authored-cardback',
  };
}

describe('playReadiness', () => {
  it('names both required decks of a ruleset that slots none, by their labels', async () => {
    const report = await playReadiness(
      catalogue({ rulesets: { kiss: { ruleset: kiss, board: arrakisBoardCapture, slots: [] } } }),
      kiss,
      []
    );
    expect(report).toEqual([
      {
        kind: 'ruleset',
        id: 'kiss',
        name: 'KISS',
        problems: [
          { subject: 'Treachery deck', reason: 'A ruleset needs a non-empty treachery deck.' },
          { subject: 'Spice deck', reason: 'A ruleset needs a non-empty spice deck.' },
        ],
      },
    ]);
  });

  it('names a slotted asset the catalogue cannot supply by its slot label and name', async () => {
    const slot = (name: string, type: 'deck' | 'bundle', key: string) => ({
      slot: key,
      asset: { id: name, slug: name, name, type },
    });
    const [ruleset] = await playReadiness(
      catalogue({
        rulesets: {
          gf9: {
            ruleset: { id: 'gf9', slug: 'gf9', name: 'GF9' },
            board: arrakisBoardCapture,
            slots: [slot('Homeworld Reserves', 'bundle', 'customTokens')],
          },
        },
      }),
      { id: 'gf9', name: 'GF9' },
      []
    );
    expect(ruleset?.problems).toContainEqual({
      subject: 'Custom token bundles: Homeworld Reserves',
      reason: 'This asset has no complete playable definition.',
    });
  });

  it('lists the problems in the order the ruleset editor shows the slots', async () => {
    const slot = (name: string, type: 'deck' | 'bundle', key: string) => ({
      slot: key,
      asset: { id: name, slug: name, name, type },
    });
    const [ruleset] = await playReadiness(
      catalogue({
        rulesets: {
          gf9: {
            ruleset: { id: 'gf9', slug: 'gf9', name: 'GF9' },
            board: arrakisBoardCapture,
            slots: [slot('Extra cards', 'deck', 'custom'), slot('Gears', 'bundle', 'techToken')],
          },
        },
      }),
      { id: 'gf9', name: 'GF9' },
      []
    );
    expect(ruleset?.problems.map((problem) => problem.subject)).toEqual([
      'Treachery deck',
      'Spice deck',
      'Tech token bundle: Gears',
      'Custom decks: Extra cards',
    ]);
  });

  it('keeps one copy of the Fate deck in the game box even if the same deck also appears under custom', async () => {
    const asset = { id: 'house', slug: 'house', name: 'House', type: 'deck' };
    const slots = [
      { slot: 'custom', asset },
      { slot: 'fate', asset },
    ];
    const captured = await catalogue({
      rulesets: { kiss: { ruleset: kiss, board: arrakisBoardCapture, slots } },
      assets: { house: deckSupply('house', [cardSupply('destiny')]) },
    }).captureRuleset('kiss');
    expect(captured.decks.custom.map((deck) => deck.contents?.members)).toEqual([[{ assetId: 'destiny', count: 2 }]]);
  });

  it('retains only the extra spice decks the creator ticked, while readiness judges every one (#2986)', async () => {
    const extra = (name: string) => ({ slot: 'spiceExtras', asset: { id: name, slug: name, name, type: 'deck' } });
    const reads = catalogue({
      rulesets: {
        gf9: {
          ruleset: { id: 'gf9', slug: 'gf9', name: 'GF9' },
          board: arrakisBoardCapture,
          slots: [extra('Expansion'), extra('Homebrew')],
        },
      },
    });
    const ticked = await reads.captureRuleset('gf9', { spiceExtras: ['Expansion'] });
    expect(ticked.decks.spiceExtras.map((entry) => entry.asset.name)).toEqual(['Expansion']);
    const none = await reads.captureRuleset('gf9');
    expect(none.decks.spiceExtras).toEqual([]);
    const [ruleset] = await playReadiness(reads, { id: 'gf9', name: 'GF9' }, []);
    expect(ruleset?.problems.map((problem) => problem.subject)).toEqual([
      'Treachery deck',
      'Spice deck',
      'Extra spice decks: Expansion',
      'Extra spice decks: Homebrew',
    ]);
  });

  it('judges only the ticked extra spice decks when asked, and keeps the spice deck out of its own extras (#2986)', async () => {
    const slot = (key: string, id: string) => ({ slot: key, asset: { id, slug: id, name: id, type: 'deck' } });
    const card = cardSupply('karama');
    const reads = catalogue({
      rulesets: {
        gf9: {
          ruleset: { id: 'gf9', slug: 'gf9', name: 'GF9' },
          board: arrakisBoardCapture,
          slots: [
            slot('treachery', 'treachery'),
            slot('spice', 'spice'),
            slot('spiceExtras', 'spice'),
            slot('spiceExtras', 'expansion'),
            slot('spiceExtras', 'homebrew'),
          ],
        },
      },
      assets: {
        treachery: deckSupply('treachery', [card]),
        spice: deckSupply('spice', [card]),
        expansion: deckSupply('expansion', [card]),
        homebrew: deckSupply('homebrew', [card]),
      },
    });
    const ticked = await reads.captureRuleset('gf9', { spiceExtras: ['spice', 'expansion'] });
    expect(ticked.decks.spiceExtras.map((entry) => entry.asset.name)).toEqual(['expansion']);
    expect(ticked.readiness.problems).toEqual([]);
    const [chosen] = await playReadiness(reads, { id: 'gf9', name: 'GF9' }, [], { spiceExtras: ['expansion'] });
    expect(chosen?.problems).toEqual([]);
    const gone = await reads.captureRuleset('gf9', { spiceExtras: ['unslotted'] });
    expect(gone.readiness.problems).toEqual([
      { subject: 'spiceExtras: unslotted', reason: 'The ruleset no longer offers this extra spice deck.' },
    ]);
    const [every] = await playReadiness(reads, { id: 'gf9', name: 'GF9' }, []);
    expect(every?.problems).toEqual([]);
    const all = await reads.captureRuleset('gf9', { spiceExtras: 'every' });
    expect(all.decks.spiceExtras.map((entry) => entry.asset.name)).toEqual(['expansion', 'homebrew']);
  });

  it('turns a refused ruleset or faction into its one problem, so the rest is still judged', async () => {
    const report = await playReadiness(
      catalogue({ rulesets: { kiss: { ruleset: kiss, board: null, slots: [] } } }),
      kiss,
      [{ id: 'gone', name: 'Deleted faction' }]
    );
    expect(report).toEqual([
      {
        kind: 'ruleset',
        id: 'kiss',
        name: 'KISS',
        problems: [{ subject: 'ruleset', reason: 'This ruleset has no usable board.' }],
      },
      {
        kind: 'faction',
        id: 'gone',
        name: 'Deleted faction',
        problems: [{ subject: 'faction', reason: 'This faction is not available.' }],
      },
    ]);
  });
});

describe('captureTreacheryDeck', () => {
  const ref = { id: 'treachery-deck', slug: 'treachery-deck', name: 'Cards' };

  it('captures any deck by itself, with no Ruleset around it', async () => {
    const deck = deckSupply('treachery-deck', [cardSupply('card-one'), cardSupply('card-two')]);
    const captured = await catalogue({ assets: { 'treachery-deck': deck } }).captureTreacheryDeck(ref);
    expect(captured.asset).toMatchObject({ id: 'treachery-deck', type: 'deck' });
    expect(captured.contents?.members).toEqual([
      { assetId: 'card-one', count: 2 },
      { assetId: 'card-two', count: 2 },
    ]);
  });

  it('says why a deck cannot be used', async () => {
    await expect(catalogue({}).captureTreacheryDeck(ref)).rejects.toThrow(
      'Cards cannot be used. This asset has no complete playable definition.'
    );
  });
});

describe('storm deck (#3048)', () => {
  const gf9 = { id: 'gf9', slug: 'gf9', name: 'GF9' };
  const slot = (key: string, id: string) => ({ slot: key, asset: { id, slug: id, name: id, type: 'deck' } });
  const stock = slot('storm', 'stock').asset;
  function stormCardSupply(id: string) {
    return { ...cardSupply(id), asset: { id, type: 'card-storm', slug: id, name: id, data: STANDARD_STORM_CARDS[0] } };
  }
  const stormDeck = (id: string) => deckSupply(id, [stormCardSupply('one-sector'), stormCardSupply('two-sectors')]);
  const capture = (slots: ReturnType<typeof slot>[], defaultStorm?: typeof stock | null) =>
    catalogue({
      rulesets: { gf9: { ruleset: gf9, board: arrakisBoardCapture, slots, defaultStorm } },
      assets: {
        storm: stormDeck('storm'),
        'custom-storm': stormDeck('custom-storm'),
        stock: stormDeck('stock'),
        extra: deckSupply('extra', [cardSupply('karama')]),
        mixed: deckSupply('mixed', [stormCardSupply('one-sector'), cardSupply('karama')]),
      },
    }).captureRuleset('gf9');

  it('captures the slotted storm deck and leaves the custom decks alone', async () => {
    const captured = await capture([slot('storm', 'storm'), slot('custom', 'custom-storm')], stock);
    expect(captured.decks.storm?.asset.id).toBe('storm');
    expect(captured.decks.custom.map((entry) => entry.asset.id)).toEqual(['custom-storm']);
  });

  it('lays out a deck slotted both as the storm deck and as a custom deck once', async () => {
    const captured = await capture([slot('storm', 'storm'), slot('custom', 'storm'), slot('custom', 'extra')], stock);
    expect(captured.decks.storm?.asset.id).toBe('storm');
    expect(captured.decks.custom.map((entry) => entry.asset.id)).toEqual(['extra']);
  });

  it('takes a custom deck of storm cards as the storm deck, so it is laid out once', async () => {
    const captured = await capture([slot('custom', 'extra'), slot('custom', 'custom-storm')], stock);
    expect(captured.decks.storm?.asset.id).toBe('custom-storm');
    expect(captured.decks.custom.map((entry) => entry.asset.id)).toEqual(['extra']);
  });

  it('falls back to the stock Storm Deck, and goes quietly without one the catalogue cannot supply', async () => {
    const stocked = await capture([slot('custom', 'extra')], stock);
    expect(stocked.decks.storm?.asset.id).toBe('stock');
    expect(stocked.decks.custom.map((entry) => entry.asset.id)).toEqual(['extra']);
    const missing = await capture([], slot('storm', 'gone').asset);
    expect(missing.decks.storm).toBeNull();
    expect(missing.readiness.problems.map((problem) => problem.subject)).toEqual(['treachery', 'spice']);
    expect((await capture([])).decks.storm).toBeNull();
  });

  it('never lays out a slotted deck holding other cards as the storm deck: it names it and takes the next choice', async () => {
    const custom = await capture([slot('storm', 'mixed'), slot('custom', 'custom-storm')], stock);
    expect(custom.decks.storm?.asset.id).toBe('custom-storm');
    expect(custom.decks.custom).toEqual([]);
    expect(custom.readiness.problems).toContainEqual({
      subject: 'storm: mixed',
      reason: 'This deck holds cards that are not storm cards.',
    });
    const stocked = await capture([slot('storm', 'mixed')], stock);
    expect(stocked.decks.storm?.asset.id).toBe('stock');
    expect(stocked.readiness.ready).toBe(false);
  });

  it('names a slotted storm deck it cannot supply after the spice deck', async () => {
    const [ruleset] = await playReadiness(
      catalogue({ rulesets: { gf9: { ruleset: gf9, board: arrakisBoardCapture, slots: [slot('storm', 'Gone')] } } }),
      gf9,
      []
    );
    expect(ruleset?.problems.map((problem) => problem.subject)).toEqual([
      'Treachery deck',
      'Spice deck',
      'Storm deck: Gone',
    ]);
  });
});

describe('board skins', () => {
  const texture = (name: string) => ({ url: `https://dune.zone/user-images/${name}.jpg` });
  const skin = {
    id: 'skin-dusk',
    name: 'Dusk dunes',
    creator: 'Gurney',
    textures: { sand: texture('sand'), rock: texture('rock'), stronghold: texture('stronghold') },
  };
  const captured = async (board: unknown, boardArtwork?: () => Promise<null>) =>
    await new CatalogueCapture(
      {
        rulesetSupply: async () => ({ ruleset: kiss, board, slots: [] }),
        factionDefinition: async () => null,
        assetSupply: async () => null,
        boardArtwork,
      },
      ORIGIN
    ).captureRuleset('kiss');

  it('keeps the custom skins the ruleset offers with the board, beside its artwork', async () => {
    const anonymous = {
      ...skin,
      id: 'skin-frost',
      creator: null,
      textures: { ...skin.textures, polar: texture('ice') },
    };
    const supplied = { ...arrakisBoardCapture, skins: [skin, anonymous] };
    expect((await captured(supplied)).board.skins).toEqual([skin, anonymous]);
    const withArtwork = await captured(supplied, async () => null);
    expect(withArtwork.board.skins).toEqual([skin, anonymous]);
    expect(withArtwork.board.artwork).toEqual([]);
  });

  it('keeps of a skin only what the table reads, and no skins where the ruleset offers none', async () => {
    const wordy = {
      ...skin,
      slug: 'dusk-dunes',
      textures: { ...skin.textures, sand: { ...texture('sand'), width: 512 } },
    };
    expect((await captured({ ...arrakisBoardCapture, skins: [wordy] })).board.skins).toEqual([skin]);
    expect((await captured(arrakisBoardCapture)).board).not.toHaveProperty('skins');
  });
});

describe('board artwork', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
  const supply = { ruleset: kiss, board: arrakisBoardCapture, slots: [] };

  it('keeps every decal artwork the board references, read once at creation', async () => {
    const asked: string[] = [];
    const capture = new CatalogueCapture(
      {
        rulesetSupply: async () => supply,
        factionDefinition: async () => null,
        assetSupply: async () => null,
        boardArtwork: async (path) => {
          asked.push(path);
          return path.endsWith('city.svg') ? svg : null;
        },
      },
      ORIGIN
    );
    const { board } = await capture.captureRuleset('kiss');
    const referenced = [
      ...new Set(
        Object.values(arrakisBoardCapture.definition.properties).flatMap((p) => p.decals.map((d) => d.artwork))
      ),
    ];
    expect(asked.toSorted()).toEqual(referenced.toSorted());
    /* An artwork it cannot read is left out, and the page fetches it as before. */
    expect(board.artwork).toEqual(
      referenced.filter((path) => path.endsWith('city.svg')).map((path) => ({ path, svg }))
    );
  });

  it('keeps no artwork where nothing reads it, such as the ruleset page', async () => {
    const { board } = await catalogue({ rulesets: { kiss: supply } }).captureRuleset('kiss');
    expect(board.artwork).toBeUndefined();
  });
});
