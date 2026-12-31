import { strict as assert } from 'node:assert';

import { scenario } from 'tts-simulator';
import type { Player } from 'tts-simulator';

import { observe } from './observe.ts';
import { startOpening } from './opening.ts';

function byGuid(left: string, right: string) {
  return left.localeCompare(right, 'en');
}

function privateHand(owner: Player, viewers: readonly Player[], count: number) {
  owner.expectHand(count);
  const cards = owner.hand();
  for (const card of cards) {
    card.expectFaceDown(false);
    for (const viewer of viewers) {
      card.expectVisibility(viewer, viewer === owner ? 'visible' : 'invisible');
    }
  }
  return cards;
}

export const test_private_traitor_returns = scenario((game) => {
  const { host, players, piece } = startOpening(game);
  const spectator = game.createPlayer({ name: 'Observer' }).join(game);
  const viewers = [...players, spectator];
  game.step('Red clicks their crest to deal four private traitors');
  const deck = game.piece({ notes: 'dz:traitors', type: 'Deck' });
  deck.expectQuantity(30);
  const search = host.search(deck);
  const original: string[] = search.items().map((card) => card.guid);
  search.close();
  const red = players[1];
  red.clickButton(piece('opening:seat2'), 0);
  game.settle();
  const firstHand = privateHand(red, viewers, 4).map((card) => card.guid);
  for (const player of players) {
    if (player !== red) {
      player.expectHand(0);
    }
  }

  game.step('The host deals to the five remaining players');
  host.click(piece('opening:deal'));
  game.settle();
  const hands = players.map((owner) => privateHand(owner, viewers, 4));
  const dealt: string[][] = hands.map((cards) => cards.map((card) => card.guid));
  assert.deepEqual(new Set(dealt[1]), new Set(firstHand));
  const allDealt = new Set(dealt.flat());
  assert.equal(allDealt.size, 24);
  const undealt = original.filter((id) => !allDealt.has(id)).sort(byGuid);
  assert.equal(undealt.length, 6);
  const returns = dealt.map((hand) => hand.slice(0, 3).sort(byGuid));
  const kept = dealt.map((hand) => hand[3]!);
  const expected = [undealt, ...returns];
  const returned = Object.fromEntries(returns.flatMap((ids, i) => ids.map((id) => [id, i + 1])));

  game.step('Return three cards per player by flipping and dragging');
  for (const [i, player] of players.entries()) {
    const [first, second, third] = hands[i]!;
    assert.ok(first && second && third);
    player.flip(first);
    player.drag(second, [1, 2, 1]);
    player.pickUp(third);
    third.expectFaceDown(true);
    third.expectHeldBy(player);
    for (const viewer of viewers) {
      third.expectVisibility(viewer, viewer === player ? 'hidden' : 'invisible');
    }
    player.drop([1, 2, 1]);
  }

  function checkKept() {
    for (const [i, owner] of players.entries()) {
      const [card] = privateHand(owner, viewers, 1);
      assert.equal(card?.guid, kept[i]);
    }
  }

  function reloadAndCheckPiles() {
    game.reload();
    game.settle();
    checkKept();
    game.expect('JSON.decode(onSave()).opening.returned', returned);
    game.expect(
      observe + '.traitorPiles()',
      expected.map((cards, seat) => [seat, true, cards]),
      { label: 'One face-down pile beside each crest and one supply deck' }
    );
  }

  game.step('Reload after the cards move and before the return piles form');
  game.advance(2);
  for (const owner of players) {
    owner.expectHand(1);
  }
  game.expect('JSON.decode(onSave()).opening.returned', returned);
  game.piece({ notes: 'dz:traitors', type: 'Card' }).expectCount(24);
  for (const guid of Object.keys(returned)) {
    game.piece({ guid }).expectFaceDown(true);
  }
  reloadAndCheckPiles();
  game.step('Reload with six separate face-down return piles');
  reloadAndCheckPiles();

  game.step('Advance and pack all public traitors in one deck');
  host.flip(piece('setup:coin'));
  game.expect('JSON.decode(onSave()).opening.index', 2, { frames: 180 });
  checkKept();
  const bag = game.piece({ name: 'More decks and tokens' });
  game.expect(
    `${observe}.packedTraitors('${bag.guid}')`,
    [[original.filter((id) => !kept.includes(id)).sort(byGuid), 'dz:double-back']],
    { label: 'One deck with every public traitor and a cover in the shared case' }
  );
});

export const test_redo_starting_hands = scenario((game) => {
  const { host, players, piece } = startOpening(game);
  const [, red, orange] = players;

  function redo(notes: string, count: number) {
    orange.click(piece('opening:reset'));
    game.settle();
    const restored = piece(notes);
    restored.expectCount(1);
    restored.expectQuantity(count);
    restored.expectFaceDown(true);
    const search = host.search(restored);
    const cards = new Set(search.items().map((card) => card.guid));
    search.close();
    assert.equal(cards.size, count);
    return cards;
  }

  game.step('Orange resets a partial traitor deal with two cards already returned');
  red.clickButton(piece('opening:seat2'), 0);
  game.settle();
  red.expectHand(4);
  for (const card of red.hand().slice(0, 2)) {
    red.flip(card);
  }
  game.settle();
  red.expectHand(2);
  const traitors = redo('traitors', 30);
  red.expectHand(0);
  game.expect(observe + '.traitorPiles()', [[0, true, [...traitors].sort(byGuid)]], {
    label: 'No return piles remain after Redo',
  });

  game.step('Everyone keeps one card from the new traitor deck');
  host.click(piece('opening:deal'));
  game.settle();
  for (const player of players) {
    player.expectHand(4);
    const hand = player.hand();
    for (const card of hand) {
      assert.ok(traitors.has(card.guid));
    }
    for (const card of hand.slice(0, 3)) {
      player.flip(card);
    }
  }
  game.settle();
  const kept = players.map((player) => {
    player.expectHand(1);
    return player.hand()[0]!.guid;
  });

  game.step('Deal treachery cards and reload before Orange resets them');
  host.flip(piece('setup:coin'));
  game.settle();
  host.click(piece('opening:treachery'));
  game.settle();
  game.reload();
  game.settle();
  for (const player of players) {
    player.expectHand(2);
  }
  const treachery = redo('supply:treachery', 18);
  for (const [i, player] of players.entries()) {
    player.expectHand(1);
    assert.equal(player.hand()[0]?.guid, kept[i]);
  }

  game.step('Red deals fresh treachery cards alongside the same private traitors');
  red.click(piece('opening:treachery'));
  game.settle();
  for (const [i, player] of players.entries()) {
    const cards = privateHand(player, players, 2);
    assert.ok(cards.some((card) => card.guid === kept[i]));
    assert.ok(cards.some((card) => treachery.has(card.guid)));
  }
});
