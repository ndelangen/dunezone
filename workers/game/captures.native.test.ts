import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { assetPublishingFaction } from '../../src/shared/factions/fixtures/assetPublishingFaction';
import { toStoredHeroKey } from '../../src/shared/factions/schema';
import type { AssetSupply, RulesetCapture } from '../../src/shared/play/capture';
import { arrakisBoardCapture } from '../../src/shared/play/fixtures/board';
import {
  bundlePage,
  cardPage,
  deckPage,
  heldCardPage,
  presetDeckPage,
  referencingDeckPage,
  slot,
  spiceCardPage,
  tokenPage,
} from './native-catalogue.fixture.ts';
import { readSnapshot } from './native-runtime.fixture.ts';
import { required } from './native-runtime.fixture.ts';
import type { NativePeer, NativeRuntime } from './native-runtime.fixture.ts';
import { createPeer, createRuntime, provision } from './native-runtime.fixture.ts';

describe('Catalogue capture and retention through the isolated fixture', () => {
  let peer: NativePeer, runtime: NativeRuntime;
  beforeEach(async () => {
    peer = await createPeer();
    runtime = await createRuntime(peer, 'game');
    if ((await provision(runtime)).status !== 200) {
      throw new Error('The native fixture did not provision.');
    }
  });
  afterEach(async () => {
    await runtime?.close();
    await peer?.close();
  });

  function seed(...pages: AssetSupply[]) {
    for (const page of pages) {
      peer.catalogue.set(`${page.asset.type}/${page.asset.slug}`, page);
    }
  }
  const reads = (name: string) => peer.requests.filter((request) => request.function === name).length;
  const peerFunctions = (from: number) => new Set(peer.requests.slice(from).map((request) => request.function));
  async function tablePieces() {
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    return readSnapshot(rows[0].data).table.pieces.length;
  }

  it('retains a ready ruleset once, reads it back after the source is gone and refuses a second ruleset', async () => {
    const [one, two] = [cardPage('card-one'), cardPage('card-two')];
    const token = tokenPage('tech-token');
    const treachery = deckPage('treachery-deck', [one, two]);
    const spice = deckPage('spice-deck', [one], 5);
    const tech = bundlePage('tech-bundle', [token]);
    const custom = deckPage('custom-deck', [two], 1);
    seed(one, two, token, treachery, spice, tech, custom);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', spice), slot('techToken', tech), slot('custom', custom)],
    });
    const pieces = await tablePieces();
    const before = peer.requests.length;

    const first = await runtime.capture('ruleset', 'ruleset-one');
    expect(first.ok).toBe(true);
    /* Capture only reads: no publication job, no mutation, nothing but the two reads reaches the catalogue. */
    expect(peerFunctions(before)).toEqual(new Set(['playCatalogue:rulesetSupply', 'playCatalogue:assetSupply']));
    const record = first.record;
    /* The fixture's application origin serves no artwork, so the board keeps none and the page fetches it by path. */
    expect(required(record).board).toEqual({ ...arrakisBoardCapture, artwork: [] });
    expect(required(record).ruleset).toEqual({ id: 'ruleset-one', slug: 'classic', name: 'Classic' });
    expect(required(record).readiness).toEqual({ ready: true, problems: [] });
    expect(required(required(required(record).decks.treachery).contents).members).toEqual([
      { assetId: 'card-one', count: 2 },
      { assetId: 'card-two', count: 2 },
    ]);
    expect(required(required(required(record).decks.treachery).contents).pieces).toHaveLength(1);
    expect(required(required(required(record).decks.treachery).contents).pieces[0].items).toHaveLength(4);
    expect(required(required(required(record).decks.treachery).contents).pieces[0].items[0].artwork).toMatchObject({
      front: 'http://table.test/published/cards/card-one/card.jpg',
      back: 'http://table.test/published/decks/treachery-deck/cardback.jpg',
    });
    expect(required(required(required(record).decks.spice).contents).pieces[0].items).toHaveLength(5);
    expect(required(required(required(record).bundles.techToken).contents).pieces[0].items).toHaveLength(3);
    expect(required(record).decks.custom.map((entry) => entry.asset.id)).toEqual(['custom-deck']);
    expect(required(record).bundles.custom).toEqual([]);
    expect(await tablePieces()).toBe(pieces);
    expect(reads('playCatalogue:rulesetSupply')).toBe(1);

    peer.rulesets.delete('ruleset-one');
    peer.catalogue.clear();
    expect((await runtime.capture('ruleset', 'ruleset-one')).record).toEqual(record);
    expect(reads('playCatalogue:rulesetSupply')).toBe(1);
    await runtime.restart();
    expect((await runtime.captures()).ruleset).toEqual(record);
    expect(await runtime.capture('ruleset', 'ruleset-two')).toEqual({
      ok: false,
      message: 'This game already has its ruleset.',
    });
  });

  it('reads each slotted deck once, however many cards it holds', async () => {
    const cards = Array.from({ length: 12 }, (_, index) => cardPage(`card-${index}`));
    const treachery = deckPage('treachery-deck', cards);
    const spice = deckPage('spice-deck', cards.slice(0, 3));
    seed(...cards, treachery, spice);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', spice)],
    });
    const before = peer.requests.length;
    expect((await runtime.capture('ruleset', 'ruleset-one')).ok).toBe(true);
    const assetReads = peer.requests
      .slice(before)
      .filter((request) => request.function !== 'playCatalogue:rulesetSupply')
      .map((request) => request.args);
    expect(assetReads).toEqual([
      { type: 'deck' as const, slug: 'treachery-deck' },
      { type: 'deck' as const, slug: 'spice-deck' },
    ]);
  });

  it("a deck's cards carry the word printed on their back", async () => {
    const card = cardPage('card');
    const authored = deckPage('authored-deck', [card]);
    const traitor = presetDeckPage('traitor-deck', [card], 'traitor');
    const referencing = referencingDeckPage('referencing-deck', [card], authored);
    seed(card, authored, traitor, referencing);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [
        slot('treachery', authored),
        slot('spice', authored),
        slot('custom', traitor),
        slot('custom', referencing),
      ],
    });
    const { record } = await runtime.capture('ruleset', 'ruleset-one');
    /* Every card of a captured deck as the back it shows and the word printed on that back. */
    const backs = (capture: NonNullable<RulesetCapture['decks']['treachery']>) =>
      required(capture.contents).pieces[0].items.map(({ artwork }) => [
        required(artwork).back,
        required(artwork).backName,
      ]);
    const authoredBack = ['http://table.test/published/decks/authored-deck/cardback.jpg', 'Treachery'];
    const traitorBack = ['http://table.test/published/cardback-presets/traitor/cardback.jpg', 'Traitor'];

    expect(backs(required(required(record).decks.treachery))).toEqual([authoredBack, authoredBack]);
    expect(backs(required(record).decks.custom[0])).toEqual([traitorBack, traitorBack]);
    expect(backs(required(record).decks.custom[1])).toEqual([authoredBack, authoredBack]);
  });

  it('names a truncated deck, an absent required deck, an empty deck and a missing back, and retains nothing unless provisional', async () => {
    const present = cardPage('present');
    const treachery = { ...deckPage('treachery-deck', [present]), membersTruncated: true };
    const empty = deckPage('empty-deck', []);
    const backless = { ...tokenPage('backless'), back: null, backMode: 'dangling' as const };
    const bundle = bundlePage('backless-bundle', [backless]);
    seed(present, treachery, empty, backless, bundle);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('custom', empty), slot('customTokens', bundle)],
    });

    expect(await runtime.capture('ruleset', 'ruleset-one')).toEqual({
      ok: false,
      message: 'This ruleset is not ready: treachery: treachery-deck, This asset has no complete playable definition.',
    });
    expect((await runtime.captures()).ruleset).toBeNull();

    const { record } = await runtime.capture('ruleset', 'ruleset-one', { provisional: true });
    expect(required(record).readiness.ready).toBe(false);
    expect(required(record).readiness.problems).toEqual([
      { subject: 'treachery: treachery-deck', reason: 'This asset has no complete playable definition.' },
      { subject: 'spice', reason: 'A ruleset needs a non-empty spice deck.' },
      { subject: 'custom: empty-deck', reason: 'Add playable members before requesting this asset.' },
      { subject: 'customTokens: backless-bundle', reason: 'This asset has a missing back definition.' },
    ]);
    expect(required(record).decks.treachery).toMatchObject({ asset: { id: 'treachery-deck' }, contents: null });
    expect(required(record).decks.spice).toBeNull();
    expect((await runtime.captures()).ruleset).toEqual(record);
  });

  it('refuses a ruleset whose only fault is an empty required deck, naming that deck', async () => {
    const card = cardPage('card');
    const treachery = deckPage('treachery-deck', []);
    const spice = deckPage('spice-deck', [card]);
    seed(card, treachery, spice);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', spice)],
    });
    expect(await runtime.capture('ruleset', 'ruleset-one')).toEqual({
      ok: false,
      message:
        'This ruleset is not ready: treachery: treachery-deck, Add playable members before requesting this asset.',
    });
    const { record } = await runtime.capture('ruleset', 'ruleset-one', { provisional: true });
    expect(required(record).readiness.problems).toEqual([
      { subject: 'treachery: treachery-deck', reason: 'Add playable members before requesting this asset.' },
    ]);
    expect(required(required(required(record).decks.spice).contents).pieces[0].items).toHaveLength(2);
  });

  it('names a member without a published front and keeps an older publication usable', async () => {
    const unpublished = { ...cardPage('unpublished'), front: null };
    const older = cardPage('older');
    const treachery = deckPage('treachery-deck', [older]);
    const spice = deckPage('spice-deck', [unpublished]);
    seed(unpublished, older, treachery, spice);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', spice)],
    });
    const { record } = await runtime.capture('ruleset', 'ruleset-one', { provisional: true });
    expect(required(record).readiness.problems).toEqual([
      { subject: 'spice: spice-deck', reason: 'Publish every member and back before requesting this asset.' },
    ]);
    expect(
      required(required(required(required(record).decks.treachery).contents).pieces[0].items[0].artwork).front
    ).toBe('http://table.test/published/cards/older/card.jpg');
  });

  it('captures a spice deck of published spice cards with their own fronts and the deck back', async () => {
    const treacheryCard = cardPage('lasgun');
    const [arsunt, brokenLand] = [spiceCardPage('arsunt'), spiceCardPage('broken-land')];
    const treachery = deckPage('treachery-deck', [treacheryCard]);
    const spice = deckPage('spice-deck', [arsunt, brokenLand], 3);
    seed(treacheryCard, arsunt, brokenLand, treachery, spice);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', spice)],
    });

    const { ok, record } = await runtime.capture('ruleset', 'ruleset-one');
    expect(ok).toBe(true);
    expect(required(record).readiness).toEqual({ ready: true, problems: [] });
    expect(required(required(required(record).decks.spice).contents).members).toEqual([
      { assetId: 'arsunt', count: 3 },
      { assetId: 'broken-land', count: 3 },
    ]);
    const items = required(required(required(record).decks.spice).contents).pieces[0].items;
    expect(items).toHaveLength(6);
    expect(items[0].artwork).toMatchObject({
      front: 'http://table.test/published/spice-cards/arsunt/card.jpg',
      back: 'http://table.test/published/decks/spice-deck/cardback.jpg',
      name: 'arsunt',
      type: 'card-spice' as const,
    });
    expect(required(items[5].artwork).front).toBe('http://table.test/published/spice-cards/broken-land/card.jpg');
    expect(
      required(required(required(record).decks.spice).contents)
        .definitions.map(({ type }) => type)
        .sort()
    ).toEqual(['card-spice', 'card-spice', 'deck']);
  });

  it('refuses a spice deck when one member is unpublished or incomplete among published ones', async () => {
    const treacheryCard = cardPage('lasgun');
    const published = spiceCardPage('arsunt');
    const unpublished = { ...spiceCardPage('broken-land'), front: null };
    const incomplete = spiceCardPage('cielago-north');
    const data = incomplete.asset.data;
    if (!data || typeof data !== 'object') {
      throw new Error('The spice card fixture must contain an object.');
    }
    incomplete.asset.data = { ...data, amount: undefined };
    const treachery = deckPage('treachery-deck', [treacheryCard]);
    const missing = deckPage('spice-deck', [published, unpublished]);
    seed(treacheryCard, published, unpublished, treachery, missing);
    peer.rulesets.set('ruleset-one', {
      board: arrakisBoardCapture,
      ruleset: { id: 'ruleset-one', slug: 'classic', name: 'Classic' },
      slots: [slot('treachery', treachery), slot('spice', missing)],
    });
    expect(await runtime.capture('ruleset', 'ruleset-one')).toEqual({
      ok: false,
      message:
        'This ruleset is not ready: spice: spice-deck, Publish every member and back before requesting this asset.',
    });
    expect((await runtime.captures()).ruleset).toBeNull();

    const broken = deckPage('spice-deck', [published, incomplete]);
    seed(incomplete, broken);
    expect(await runtime.capture('ruleset', 'ruleset-one')).toEqual({
      ok: false,
      message: 'This ruleset is not ready: spice: spice-deck, This asset has an incomplete definition.',
    });
    expect((await runtime.captures()).ruleset).toBeNull();
  });

  it('captures a faction with its published faces and its Extras once, and keeps the first record', async () => {
    const leaders = assetPublishingFaction.leaders;
    /* Its author made the token smaller than standard, which its captured artwork keeps. */
    const token = tokenPage('extra-token', { physicalSize: 0.35 });
    const bundle = bundlePage('extra-bundle', [token]);
    /* A single card wears the back of the deck that holds it; a card in no deck has no back to wear. */
    const kwisatz = cardPage('kwisatz-haderach');
    const holder = deckPage('custom-deck', [kwisatz], 1);
    /* A holding deck with an unreadable definition refuses the card rather than the faction. */
    const broken = deckPage('broken-deck', [], 1);
    seed(
      token,
      bundle,
      heldCardPage(kwisatz, holder),
      heldCardPage(cardPage('lone-card'), null),
      heldCardPage(cardPage('broken-held'), { ...broken, asset: { ...broken.asset, data: { name: 'broken-deck' } } })
    );
    /* The faction declares its own Extras; one names an asset the catalogue does not have. */
    const extras = [
      { type: 'bundle' as const, slug: 'extra-bundle' },
      { type: 'card-treachery' as const, slug: 'kwisatz-haderach' },
      { type: 'card-treachery' as const, slug: 'lone-card' },
      { type: 'card-treachery' as const, slug: 'broken-held' },
      { type: 'token-disc' as const, slug: 'missing' },
    ];
    /* One troop shows its front on both sides; the other authors a back that has not published yet. */
    const [regularId, eliteId] = ['30000000-3000-4000-8000-300000000001', '30000000-3000-4000-8000-300000000002'];
    const regular = { ...assetPublishingFaction.troops[0], troopId: regularId };
    const elite = {
      ...regular,
      troopId: eliteId,
      name: 'Elite troop',
      count: 3,
      back: { name: 'Elite side', image: '/vector/troop/fremen.svg' as const, description: '' },
    };
    const data = { ...assetPublishingFaction, extras, troops: [regular, elite] };
    peer.factions.set('faction-one', {
      faction: { id: 'faction-one', slug: 'atreides', name: assetPublishingFaction.name },
      data,
      token: '/published/faction-tokens/faction-one/token.jpg',
      tokenBack: '/published/faction-tokens/faction-one.back/token.jpg',
      cardbacks: {
        traitor: '/published/cardback-presets/traitor/cardback.jpg?v=traitor-1',
        alliance: '/published/cardback-presets/alliance/cardback.jpg?v=alliance-1',
      },
      leaders: leaders.map((leader, index) => ({
        memberId: leader.memberId,
        front: index === 0 ? null : `/published/leaders/faction-one.${leader.memberId}/leader.jpg`,
      })),
      troops: [
        { troopId: regularId, front: `/published/faction-troops/faction-one.${regularId}/troop.jpg`, back: null },
        { troopId: eliteId, front: `/published/faction-troops/faction-one.${eliteId}/troop.jpg`, back: null },
      ],
      /* Every traitor front but the last has published, and the alliance front has too. */
      traitors: leaders.map((leader, index) => ({
        memberId: leader.memberId,
        front: index === leaders.length - 1 ? null : `/published/traitor-cards/faction-one.${leader.memberId}/card.jpg`,
      })),
      alliance: '/published/alliance-cards/faction-one/card.jpg?v=alliance-front-1',
    });
    const pieces = await tablePieces();
    const before = peer.requests.length;

    expect(await runtime.capture('faction', 'faction-one')).toEqual({
      ok: false,
      message: 'This faction Atreides is not ready: leader Dr. Yueh, This leader has no published face.',
    });
    expect((await runtime.captures()).factions).toEqual([]);

    const { record } = await runtime.capture('faction', 'faction-one', { provisional: true });
    expect(required(record).faction).toEqual({
      id: 'faction-one',
      slug: 'atreides',
      name: assetPublishingFaction.name,
    });
    /* The glossary term is "Faction leader"; the capture keeps the `hero` literal that stored games hold. */
    expect(required(record).definition).toEqual(toStoredHeroKey(data));
    expect(required(record).components.token).toEqual({
      front: 'http://table.test/published/faction-tokens/faction-one/token.jpg',
      back: 'http://table.test/published/faction-tokens/faction-one.back/token.jpg',
    });
    expect(required(record).components.leaders.map((leader) => leader.memberId)).toEqual(
      leaders.map((leader) => leader.memberId)
    );
    expect(required(record).components.leaders[0]).toMatchObject({ name: leaders[0].name, front: null });
    expect(required(record).components.leaders[1]).toMatchObject({
      front: `http://table.test/published/leaders/faction-one.${leaders[1].memberId}/leader.jpg`,
      back: 'http://table.test/published/faction-tokens/faction-one/token.jpg',
    });
    const regularFace = `http://table.test/published/faction-troops/faction-one.${regularId}/troop.jpg`;
    expect(required(record).components.troops).toEqual([
      { troopId: regularId, name: regular.name, count: regular.count, front: regularFace, back: regularFace },
      {
        troopId: eliteId,
        name: elite.name,
        count: elite.count,
        front: `http://table.test/published/faction-troops/faction-one.${eliteId}/troop.jpg`,
        back: null,
      },
    ]);
    expect(required(record).components.traitors.cards).toEqual(
      leaders.map((leader, index) => ({
        memberId: leader.memberId,
        name: leader.name,
        front:
          index === leaders.length - 1
            ? null
            : `http://table.test/published/traitor-cards/faction-one.${leader.memberId}/card.jpg`,
      }))
    );
    expect(required(record).components.alliance.front).toBe(
      'http://table.test/published/alliance-cards/faction-one/card.jpg'
    );
    /* A back is its publication address: the cache token of the publish that was current at capture is dropped. */
    expect(required(record).components.traitors.back).toBe(
      'http://table.test/published/cardback-presets/traitor/cardback.jpg'
    );
    expect(required(record).components.alliance.back).toBe(
      'http://table.test/published/cardback-presets/alliance/cardback.jpg'
    );
    expect(required(record).extras).toHaveLength(5);
    expect(required(required(record).extras[0].contents).pieces[0].items).toHaveLength(3);
    expect(required(required(required(record).extras[0].contents).pieces[0].items[0].artwork).size).toBe(0.35);
    const card = required(required(record).extras[1].contents);
    expect(card.pieces).toHaveLength(1);
    expect(card.pieces[0]).toMatchObject({ kind: 'card', label: 'Treachery card', stackKey: 'deck:custom-deck' });
    expect(card.pieces[0].items).toHaveLength(1);
    expect(card.pieces[0].items[0].artwork).toMatchObject({
      front: 'http://table.test/published/cards/kwisatz-haderach/card.jpg',
      back: 'http://table.test/published/decks/custom-deck/cardback.jpg',
      backName: 'Treachery',
    });
    expect(card.definitions.map((definition) => definition.id)).toEqual(['kwisatz-haderach', 'custom-deck']);
    expect(required(record).extras[2]).toMatchObject({ asset: { slug: 'lone-card' }, contents: null });
    expect(required(record).extras[3]).toMatchObject({ asset: { slug: 'broken-held' }, contents: null });
    expect(required(record).extras[4]).toMatchObject({ asset: { slug: 'missing' }, contents: null });
    expect(required(record).readiness.ready).toBe(false);
    expect(await tablePieces()).toBe(pieces);
    expect(peerFunctions(before)).toEqual(new Set(['playCatalogue:factionDefinition', 'playCatalogue:assetSupply']));
    expect(required(record).readiness.problems.map((problem) => problem.subject)).toEqual([
      `leader ${leaders[0].name}`,
      /* The elite troop's authored back has not published, while the regular troop's front serves both sides. */
      'troop Elite troop',
      /* The shared fixture predates battle authoring, so each of its fighting faces is named for its values. */
      'troop Regular troop',
      'troop Elite troop',
      'troop Elite side back',
      `traitor ${required(leaders.at(-1)).name}`,
      'extra: lone-card',
      'extra: broken-held',
      'extra: missing',
    ]);

    peer.factions.set('faction-one', { ...required(peer.factions.get('faction-one')), token: null });
    expect((await runtime.capture('faction', 'faction-one', { provisional: true })).record).toEqual(record);
    expect(reads('playCatalogue:factionDefinition')).toBe(2);
    await runtime.restart();
    expect((await runtime.captures()).factions).toEqual([record]);
  });

  it('names an invalid phase declaration as a readiness problem and captures only the valid ones (#1138)', async () => {
    const valid = {
      id: 'setup-note',
      type: 'instruction' as const,
      title: 'Guild negotiations',
      symbol: '/vector/icon/fate.svg' as const,
      before: 'traitors' as const,
      priority: 10,
      allPlayersMustBeReady: false,
    };
    const data = {
      ...assetPublishingFaction,
      extraPhases: [valid, { ...valid, id: 'bad', title: 'Karama', before: 'karama' as const }],
    };
    peer.factions.set('faction-one', {
      faction: { id: 'faction-one', slug: 'atreides', name: assetPublishingFaction.name },
      data,
      token: '/published/faction-tokens/faction-one/token.jpg',
      tokenBack: '/published/faction-tokens/faction-one.back/token.jpg',
      cardbacks: { traitor: null, alliance: null },
      leaders: [],
    });

    const { record } = await runtime.capture('faction', 'faction-one', { provisional: true });
    expect(required(record).definition.extraPhases).toEqual([valid]);
    expect(required(record).readiness.problems).toContainEqual({
      subject: 'phase Karama',
      reason: 'Karama is not a phase you can place before.',
    });

    /* A catalogue edit after capture reaches nothing: the retained record stays as it was. */
    peer.factions.set('faction-one', {
      ...required(peer.factions.get('faction-one')),
      data: { ...data, extraPhases: [] },
    });
    expect((await runtime.capture('faction', 'faction-one', { provisional: true })).record).toEqual(record);
  });

  it('refuses a faction the catalogue lacks or holds incompletely and retains nothing', async () => {
    /* The catalogue read answers no definition for a row that does not parse as a canonical faction. */
    peer.factions.set('faction-two', {
      faction: { id: 'faction-two', slug: 'partial', name: '' },
      data: null,
      token: null,
      tokenBack: null,
      cardbacks: { traitor: null, alliance: null },
      leaders: [],
    });
    expect(await runtime.capture('faction', 'faction-two', { provisional: true })).toEqual({
      ok: false,
      message: 'This faction has an incomplete definition.',
    });
    expect(await runtime.capture('faction', 'faction-three', { provisional: true })).toEqual({
      ok: false,
      message: 'This faction is not available.',
    });
    expect((await runtime.captures()).factions).toEqual([]);
  });
});
