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
