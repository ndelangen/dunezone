/* Ported from test-battle-outline.py: faction highlights on the original treachery cards. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { FakeObject } from './fakeTable';
import { collision } from './fixtures';

let b: BattleStage;
let card: FakeObject;

beforeEach(() => {
  b = createBattleStage();
  card = b.s.find('dz:supply:treachery');
  card.highlightOn = (color: unknown) => {
    card.highlighted = color;
  };
  card.registerCollisions = (stay: boolean) => {
    if (stay) {
      throw new Error('The outline listens for the first contact only.');
    }
    card.registered = true;
  };
  card.unregisterCollisions = () => {
    card.registered = false;
  };
  b.prepare();
  if (card.highlighted) {
    throw new Error('The card was outlined before the reveal.');
  }
  b.s.flush();
  if (b.state().battle.stage !== 'revealed') {
    throw new Error('The battle did not reveal.');
  }
  card.zones = [];
});

afterEach(() => {
  b.s.uninstall();
});

function expectColor() {
  const color = card.highlighted as Record<string, number>;
  expect(['r', 'g', 'b'].map((channel) => Math.round(color[channel]! * 255))).toEqual([0x77, 0x55, 0x22]);
}

function reload() {
  const saved = b.state();
  card.highlightOff();
  b.s.discardCallbacks();
  b.load(saved);
}

test('hover and pickup keep the color until four seconds after the first contact', () => {
  expectColor();
  expect(card.registered).toBeFalsy();
  b.g.onObjectCollisionEnter(card, collision(b.card));
  b.s.flush(300);
  reload();
  expectColor();
  b.g.onObjectPickUp('White', card);
  expect(card.registered).toBe(true);
  b.s.flush(300);
  expectColor();
  b.g.onObjectCollisionEnter(card, collision(b.card));
  expect(card.registered).toBe(false);
  b.s.flush(120);
  b.g.onObjectCollisionEnter(card, collision(b.card));
  b.s.flush(119);
  expectColor();
  b.s.flush(1);
  expect(card.highlighted).toBeFalsy();
});

test('a resolved card keeps its color until it lands, even after a reload', () => {
  b.flip('control');
  expect(card.registered).toBe(true);
  reload();
  expectColor();
  expect(card.registered).toBe(true);
  b.g.onObjectCollisionEnter(card, collision(b.card));
  b.s.flush(120);
  expect(b.state().cardOutlines[card.getGUID()].left).toBe(2);
  reload();
  expect(card.highlighted).toBeFalsy();
});

test('a hand entry clears it immediately', () => {
  b.g.onObjectPickUp('White', card);
  expectColor();
  const hand = b.s.objects().find((o) => o.type === 'Hand' || o.type === 'HandTrigger');
  b.g.onObjectEnterZone(hand!, card);
  expect(card.highlighted).toBeFalsy();
  expect(card.registered).toBe(false);
  reload();
  expect(card.highlighted).toBeFalsy();
});

test('a fog zone clears the public highlight even without a seat', () => {
  b.g.onObjectPickUp('White', card);
  expectColor();
  const fog = b.s.spawnObjectData({ data: { Name: 'FogOfWarTrigger', Transform: {} } });
  b.g.onObjectEnterZone(fog, card);
  expect(card.highlighted).toBeFalsy();
  expect(card.registered).toBe(false);
  reload();
  expect(card.highlighted).toBeFalsy();
});

test('a deck entry during the countdown forgets the card', () => {
  b.flip('control');
  b.g.onObjectCollisionEnter(card, collision(b.card));
  const deck = b.s.spawnObjectData({ data: { Name: 'Deck', Transform: {} } });
  b.g.onObjectEnterContainer(deck, card);
  expect(card.highlighted).toBeFalsy();
  card.highlightOn({ r: 1 });
  b.s.flush(300);
  expect(card.highlighted).toBeTruthy();
});
