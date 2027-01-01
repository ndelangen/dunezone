/*
 * Named battles on the battle table, ported from BattleActions and BattleStage in
 * test-battle-stage.py: the physical marker, the side crests and the private wheels.
 */
import { expect } from 'vite-plus/test';

import { createBattleTable } from './battle';
import type { BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';

export type BattleStage = ReturnType<typeof createBattleStage>;

export function createBattleStage(table: BattleTable = createBattleTable()) {
  const { s, g, state } = table;
  g.Player.White.steam_id = 'private-white-identity';
  const step = state().phaseStep as number;
  const white = table.wheel;
  const red = s.find('dz:wheel:Red:' + table.mode);
  table.atStations();
  let card: FakeObject | undefined;
  let cardGuid = '';
  let originalScale: { x: number; y: number; z: number } | undefined;

  const pieces = (tag: string) => s.objects().filter((o) => o.getGMNotes() === tag);
  const sides = () => state().battle.sides as Data;

  function expectPrivateCard() {
    const entries = (state().plans.White as Data[]).map((entry) => [entry.guid, entry.kind]);
    expect(entries).toEqual([[cardGuid, 'card']]);
    expect(card!.isDestroyed()).toBe(false);
    expect(card!.getGUID()).toBe(cardGuid);
    const hidden = Object.values(card!.hiders!['dz:battle-plan'] as Record<string, string>);
    expect(hidden).toContain('Red');
    expect(hidden).not.toContain('White');
    expect(card!.getScale().x).toBeLessThan(originalScale!.x);
    expect(Math.abs(card!.getPosition().z - white.getPosition().z)).toBeLessThan(4);
  }

  const stage = {
    ...table,
    table,
    step,
    phase: s.find(`dz:phase:${step + 1}`),
    white,
    red,
    get card() {
      return card!;
    },
    get cardGuid() {
      return cardGuid;
    },
    get originalScale() {
      return originalScale!;
    },
    pieces,
    sides,
    /** White commits the top treachery card to its private wheel. */
    addCard() {
      card = s.find('dz:supply:treachery');
      cardGuid = card.getGUID();
      originalScale = { ...card.getScale() };
      card.zones = white.zones;
      s.dropOn(card, white, 'White');
      expectPrivateCard();
      return card;
    },
    expectPrivateCard,
    expectPublicCard() {
      expect(state().plans?.White).toBeFalsy();
      expect(card!.isDestroyed()).toBe(false);
      expect(card!.getGUID()).toBe(cardGuid);
      expect(card!.hiders?.['dz:battle-plan']).toBeUndefined();
      expect(card!.interactable).toBe(true);
      expect(card!.getLock()).toBe(false);
      const display = s.find('dz:reveal:White:advanced');
      expect(Math.abs(card!.getPosition().z - display.getPosition().z)).toBeLessThan(4);
      expect(pieces('dz:supply:treachery').map((o) => o.getGUID())).toEqual([cardGuid]);
    },
    /** Drops the beacon at a point on the map. */
    mark(x = 0, z = 0, color: PlayerColor = 'White') {
      const beacons = pieces('dz:beacon');
      expect(beacons).toHaveLength(1);
      const beacon = beacons[0]!;
      g.onObjectPickUp(color, beacon);
      beacon.setPosition([x, 1, z]);
      g.onObjectDrop(color, beacon);
      s.flush();
    },
    flip(side: string, color: PlayerColor = 'White', duration?: number) {
      s.rotate(s.find('dz:battle:' + side), 0, true, color, duration);
    },
    turn(side: string, degrees: number, color: PlayerColor = 'White') {
      s.turn(s.find('dz:battle:' + side), degrees, color);
    },
    /** White takes the left side and Red the right, at the default target. */
    claim() {
      stage.mark();
      stage.flip('left');
      s.dropOn(s.find('dz:faction:2'), s.find('dz:battle:right'), 'Red');
      expect(sides().left.seat).toBe(1);
      expect(sides().right.seat).toBe(2);
    },
    /** Both sides plan and ready; the reveal counts down. */
    prepare() {
      stage.claim();
      table.plan(2);
      g.onObjectNumberTyped(red, 'Red', 4);
      stage.addCard();
      stage.flip('left');
      expect(white.getLock()).toBe(true);
      expect(card!.getLock()).toBe(true);
      expect(card!.interactable).toBe(false);
      stage.flip('right', 'Red', 60);
      expect(state().battle.stage).toBe('countdown');
    },
    reveal() {
      stage.prepare();
      s.flush();
      expect(state().battle.stage).toBe('revealed');
    },
    expectResult(outcome: string) {
      const play = state();
      expect(play.battle).toBeUndefined();
      expect(play.battleResults).toHaveLength(1);
      const result = play.battleResults[0];
      expect([result.name, result.left, result.right]).toEqual(['Hill', 1, 2]);
      expect(result.outcome).toBe(outcome);
      expect(pieces('dz:beacon')).toHaveLength(1);
    },
  };
  return stage;
}
