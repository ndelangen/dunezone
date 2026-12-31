import assert from 'node:assert/strict';

import type { Piece, Table } from 'tts-simulator';
import { scenario } from 'tts-simulator';

import { startOpening } from './opening.ts';

function startBattle(game: Table, territory: 'Hill' | 'Valley') {
  const table = startOpening(game);
  const { host, players, piece } = table;
  game.step('Skip traitors, deal treachery cards and skip troop placement');
  const coin = piece('setup:coin');
  host.rotate(coin, 30);
  game.settle();
  host.click(piece('opening:treachery'));
  game.settle();
  host.flip(coin);
  game.settle();
  host.rotate(coin, 30);
  game.settle();
  const buttons = game.uiIds().filter((id) => /^storm_\d+_\w+_confirm$/.test(id));
  assert.equal(buttons.length, 2);
  for (const id of buttons) {
    const player = players.find((p) => p.color === id.split('_')[2]);
    assert.ok(player);
    player.clickUi(id);
    game.settle();
  }

  game.step('All six players pass in Shipment and Movement');
  for (let phase = 2; phase <= 5; phase++) {
    host.rotate(piece('phase:' + phase), 30);
    game.settle();
  }
  for (const [i, player] of players.entries()) {
    player.flip(piece('faction:' + (i + 1)));
    game.advance(36);
  }
  game.step('Mark ' + territory + ' for battle');
  const beacon = piece('beacon');
  const tile = piece(territory === 'Hill' ? 'terrain:1' : 'terrain:2');
  // The beacon tracks the pointer, which can be away from the held disc.
  beacon.expectLocked(false, 120);
  host.pickUp(beacon);
  host.hover(tile);
  game.advance(2);
  host.drop(tile);
  game.settle();
  piece('battle:right').expectDescription('Click to plan, flip to claim or drop a faction token here. ' + territory);
  return table;
}

// The draft shuffles factions. Read the name printed on the player's crest.
function faction(game: Table, crest: Piece) {
  const name = game.run(`return getObjectFromGUID('${crest.guid}').getName()`);
  assert.ok(typeof name === 'string');
  return name.split(' / ')[0]!;
}

export const test_private_battle_plans = scenario((game) => {
  const { players, piece } = startBattle(game, 'Hill');
  const [white, red] = players;
  const left = piece('battle:left');
  const right = piece('battle:right');
  const aggressor = faction(game, piece('faction:1'));
  const defender = faction(game, piece('faction:2'));
  game.step('Claim the two sides');
  white.click(left);
  red.click(right);
  game.settle();

  game.step('White supports one of three Guards. Red adds half a point.');
  const whiteWheel = piece('wheel:White:advanced');
  const redWheel = piece('wheel:Red:advanced');
  const purse = piece('purse:1');
  purse.expectQuantity(3);
  white.number(piece('dial:White:1'), 3);
  white.click(piece('dial:White:0'));
  red.number(redWheel, 3);
  red.rightClick(redWheel, 'Add 0.5 strength');
  game.settle();
  purse.expectQuantity(2);

  game.step('Put a leader and two treachery cards behind the shields');
  const [whiteCard] = white.hand();
  const [redCard] = red.hand();
  assert.ok(whiteCard && redCard);
  const portrait = game.piece({ notes: 'dz:leader:1', name: aggressor + '0' });
  const leader = game.piece({ guid: portrait.guid });
  white.drag(leader, whiteWheel);
  white.drag(whiteCard, whiteWheel);
  red.drag(redCard, redWheel);
  game.settle();
  const spectator = game.createPlayer({ name: 'Observer' }).join(game);
  const viewers = [...players, spectator];
  const whiteReveal = piece('reveal:White:advanced');
  const redReveal = piece('reveal:Red:advanced');
  const plan = [
    [leader, white],
    [whiteCard, white],
    [redCard, red],
  ] as const;
  function expectPrivate(locked: boolean) {
    for (const [item, owner] of plan) {
      item.expectLocked(locked);
      for (const viewer of viewers) {
        item.expectVisibility(viewer, viewer === owner ? 'visible' : 'invisible');
      }
    }
    whiteWheel.expectVisibility(red, 'invisible');
    redWheel.expectVisibility(white, 'invisible');
    whiteWheel.expectVisibility(spectator, 'invisible');
    redWheel.expectVisibility(spectator, 'invisible');
    whiteReveal.expectAbsent();
    redReveal.expectAbsent();
  }
  expectPrivate(false);

  game.step('Take a card back with 1 and play the same card again');
  white.number(whiteCard, 1);
  game.settle();
  white.expectHand(1);
  whiteCard.expectVisibility(red, 'invisible');
  assert.equal(white.hand()[0]?.guid, whiteCard.guid);
  white.drag(whiteCard, whiteWheel);
  game.settle();
  white.expectHand(0);
  red.expectHand(0);
  expectPrivate(false);

  game.step('Each player locks their own plan');
  const readyWhite = white.control({ label: 'Ready battleplan' }, whiteWheel);
  const readyRed = red.control({ label: 'Ready battleplan' }, redWheel);
  assert.deepEqual(red.controls(whiteWheel), []);
  readyWhite.click();
  game.settle();
  left.expectName(aggressor + '   /   Ready');
  right.expectName(defender + '   /   Preparing');
  whiteCard.expectLocked(true);
  redCard.expectLocked(false);
  readyRed.click();
  game.advance(60);
  piece('battle:count').expectPresent();
  expectPrivate(true);

  game.step('Reload during the countdown. Both players must confirm again.');
  game.reload();
  game.settle();
  piece('battle:count').expectAbsent();
  left.expectName(aggressor + '   /   Preparing');
  right.expectName(defender + '   /   Preparing');
  expectPrivate(false);
  purse.expectQuantity(2);
  assert.deepEqual(white.controls(whiteWheel), []);
  assert.deepEqual(red.controls(redWheel), []);
  white.click(left);
  red.click(right);
  game.settle();
  readyWhite.click();
  readyRed.click();
  // Check the last second of the five-second countdown.
  game.advance(240);
  expectPrivate(true);

  game.step('Reveal both strengths together and pay one spice');
  whiteReveal.expectName('White battle wheel / Strength 2', 240);
  redReveal.expectName('Red battle wheel / Strength 3½');
  game.settle();
  whiteReveal.expectVisibility(spectator, 'visible');
  redReveal.expectVisibility(spectator, 'visible');
  whiteReveal.expectDescription(
    'Advanced   /   Strength 2   /   3 Guard (1 supported)   /   1 spice\n' +
      'Paid 1 spice to the bank.\nResolve the battle to reset both private wheels.'
  );
  for (const [item] of plan) {
    item.expectLocked(false);
    item.expectFaceDown(false);
    for (const viewer of viewers) {
      item.expectVisibility(viewer, 'visible');
    }
  }

  game.step('Both players agree that the defender won');
  right.expectName('Right won');
  white.click(right);
  game.settle();
  piece('battle:waiting').expectPresent();
  red.click(right);
  piece('beacon').expectLocked(false, 120);
  piece('battle:tray').expectAbsent();
  whiteReveal.expectAbsent();
  redReveal.expectAbsent();
  whiteWheel.expectName('White battle wheel');
  redWheel.expectName('Red battle wheel');
  purse.expectQuantity(2);
  assert.equal(spectator.chatHistory().at(-1), 'Hill   ·   ' + defender + ' wins');
});

export const test_cancel_battle_refunds_spice = scenario((game) => {
  const { players, piece } = startBattle(game, 'Valley');
  const [white, red] = players;
  game.step('Drop a faction crest on the right side');
  const right = piece('battle:right');
  red.drag(piece('faction:2'), right);
  game.settle();

  game.step('Commit two spice and a private card');
  const wheel = piece('wheel:Red:advanced');
  const purse = piece('purse:2');
  const [card] = red.hand();
  assert.ok(card);
  purse.expectQuantity(3);
  red.number(piece('dial:Red:1'), 2);
  red.number(piece('dial:Red:0'), 2);
  red.drag(card, wheel);
  game.settle();
  red.flip(right);
  game.settle();
  purse.expectQuantity(1);
  card.expectLocked(true);
  card.expectVisibility(white, 'invisible');

  game.step('Cancel before the other side is ready and take the card back');
  white.click(piece('battle:control'));
  piece('beacon').expectLocked(false, 120);
  piece('reveal:Red:advanced').expectAbsent();
  purse.expectQuantity(3);
  card.expectLocked(false);
  card.expectVisibility(white, 'invisible');
  red.number(card, 1);
  red.expectHand(1, 120);
  card.expectVisibility(white, 'invisible');
  assert.equal(red.hand()[0]?.guid, card.guid);
});
