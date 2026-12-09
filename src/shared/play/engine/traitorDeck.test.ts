import { expect, test } from 'vite-plus/test';

import { assetPublishingFaction } from '../../factions/fixtures/assetPublishingFaction';
import { toStoredHeroKey } from '../../factions/schema';
import type { StoredPiece } from '../model';
import { rosterFactionIds } from '../protocol';
import { factionSupply } from '../setupSupply';
import { SHARED_ITEM_PLACEMENT_ANCHORS } from '../tableFurnitureLayout';
import { deckCommand } from './decks';
import { hostedFixturePlan } from './fixture';
import type { StoredSnapshot } from './state';
import { collectTraitors, dealTraitors, TRAITORS_PER_PLAYER } from './traitorDeck';

let next = 0;

/* One faction's Traitor deck as setup places it, one card per leader. */
function traitorDeck(factionId: string, angle: number) {
  return factionSupply(
    {
      faction: { id: factionId, slug: factionId, name: factionId },
      capturedAt: 0,
      definition: toStoredHeroKey(assetPublishingFaction),
      components: {
        token: { front: null, back: null },
        leaders: [],
        troops: [],
        alliance: { front: null, back: null },
        traitors: {
          back: 'https://table.test/published/cardback-presets/traitor/cardback.jpg',
          cards: assetPublishingFaction.leaders.map((leader) => ({
            memberId: leader.memberId,
            name: leader.name,
            front: null,
          })),
        },
      },
      extras: [],
      readiness: { ready: true, problems: [] },
    },
    angle,
    { id: () => `supply-${next++}`, shuffle: (items) => items }
  ).traitors[0]!;
}

function tableOf(pieces: StoredPiece[]): StoredSnapshot {
  const fixture = hostedFixturePlan.snapshot(hostedFixturePlan.roster);
  return { ...fixture, table: { ...fixture.table, pieces } };
}

const traitorIds = (pieces: StoredPiece[]) => pieces.flatMap((piece) => piece.items.map((item) => item.id)).sort();

test('force collect takes every traitor card, hands and side-tables included, into one face-down deck below the Tanks', () => {
  const atreides = traitorDeck('atreides', 0);
  const harkonnen = traitorDeck('harkonnen', Math.PI);
  const everyCard = traitorIds([atreides, harkonnen]);
  /* Harkonnen draws two into its hand and puts one of them on its private side-table. */
  const drawn = deckCommand(tableOf([atreides, harkonnen]), 'harkonnen', {
    kind: 'deck-draw',
    pieceId: harkonnen.id,
    recipient: 'harkonnen',
    count: 1,
  });
  const twice = deckCommand(drawn, 'harkonnen', { kind: 'deck-draw', pieceId: harkonnen.id, recipient: 'harkonnen' });
  const [inHand, onSideTable] = twice.factionInventories.harkonnen!;
  const keep = { ...inHand!, id: 'kept-leader', stackKey: 'cards:treachery' };
  const before: StoredSnapshot = {
    ...twice,
    factionInventories: { harkonnen: [inHand!, { ...onSideTable!, zoneId: 'hidden' }, keep] },
    handOrders: { harkonnen: [inHand!.id, onSideTable!.id, keep.id] },
  };

  const after = collectTraitors(before, new Set());

  expect(after.factionInventories.harkonnen).toEqual([keep]);
  expect(after.handOrders.harkonnen).toEqual([keep.id]);
  const decks = after.table.pieces.filter((piece) => piece.stackKey === 'cards:traitor');
  expect(decks).toHaveLength(1);
  const [deck] = decks;
  expect(traitorIds(decks)).toEqual(everyCard);
  expect(deck!.items.every((item) => !item.faceUp)).toBe(true);
  expect([deck!.position[0], deck!.position[2]]).toEqual([
    SHARED_ITEM_PLACEMENT_ANCHORS[0]!.position[0],
    SHARED_ITEM_PLACEMENT_ANCHORS[0]!.position[2],
  ]);
  expect(after.table.events[0]).toMatchObject({
    command: 'traitors-collect',
    message: expect.stringContaining("2 of them from players' hands"),
  });
});

test('force collect waits for a traitor card someone is carrying, and has nothing to do with none in the game', () => {
  const atreides = traitorDeck('atreides', 0);
  expect(() => collectTraitors(tableOf([atreides]), new Set([atreides.id]))).toThrow(/being carried/);
  expect(() => collectTraitors(tableOf([]), new Set())).toThrow(/no traitor cards/);
});

test('a normal deal shuffles the one traitor deck and deals four face down to every seated faction', () => {
  const collected = collectTraitors(
    tableOf([traitorDeck('atreides', 0), traitorDeck('harkonnen', Math.PI)]),
    new Set()
  );
  const [deck] = collected.table.pieces;
  const factions = rosterFactionIds(collected.roster);

  const after = dealTraitors(collected, new Set());

  for (const faction of factions) {
    const hand = after.factionInventories[faction]!;
    expect(hand).toHaveLength(TRAITORS_PER_PLAYER);
    expect(hand.every((card) => card.owner === faction && !card.items[0]!.faceUp)).toBe(true);
  }
  const left = after.table.pieces.filter((piece) => piece.stackKey === 'cards:traitor');
  expect(left.reduce((count, piece) => count + piece.items.length, 0)).toBe(
    deck!.items.length - factions.length * TRAITORS_PER_PLAYER
  );
  expect(traitorIds([...left, ...Object.values(after.factionInventories).flat()])).toEqual(traitorIds([deck!]));
  expect(after.table.events[0]?.command).toBe('traitors-deal');
});

test('a deal needs the traitor cards in one unlocked, uncarried deck with four for each player', () => {
  const atreides = traitorDeck('atreides', 0);
  expect(() => dealTraitors(tableOf([atreides, traitorDeck('harkonnen', Math.PI)]), new Set())).toThrow(
    /into one deck first/
  );
  expect(() => dealTraitors(tableOf([]), new Set())).toThrow(/no traitor deck/);
  const short = { ...atreides, items: atreides.items.slice(0, TRAITORS_PER_PLAYER) };
  expect(() => dealTraitors(tableOf([short]), new Set())).toThrow(/needs 8 traitor cards; the deck has 4/);
  expect(() => dealTraitors(tableOf([{ ...atreides, locked: true }]), new Set())).toThrow(/Unlock the traitor deck/);
  const collected = collectTraitors(tableOf([atreides, traitorDeck('harkonnen', Math.PI)]), new Set());
  expect(() => dealTraitors(collected, new Set([collected.table.pieces[0]!.id]))).toThrow(/being carried/);
});
