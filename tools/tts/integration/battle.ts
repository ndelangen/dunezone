/*
 * A two-player table in the battle phase, ported from BattlePaymentTest in test-battle-payment.py.
 * The opening is played from the welcome stage, so the planners, crests, purses and bank are the
 * ones a real session builds.
 */
import { expect } from 'vite-plus/test';

import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

/** Advances the setup tracker until the pieces a player places are on the table. */
export function reachPlacement(s: TestSession) {
  for (let i = 0; i < 10; i += 1) {
    const { opening } = s.state();
    const step = opening.steps[opening.index - 1];
    if (step.kind === 'forces' && !step.before) {
      return;
    }
    s.turn(s.find('dz:setup:coin'), 15);
  }
  throw new Error('Setup did not reach placement.');
}

/** Both players dial the storm down one and confirm, a full circuit that leaves it at sector index 5. */
export function answerStorm(s: TestSession, second = s.game.Player.Red) {
  for (const player of [s.game.Player.White, second]) {
    const xml = s.ui.xml as string;
    const id = new RegExp(`id="(storm_\\d+_${player.color}_confirm)"`).exec(xml)?.[1];
    const minus = new RegExp(`id="(storm_\\d+_${player.color}_minus)"`).exec(xml)?.[1];
    if (!id || !minus) {
      throw new Error(`No storm dial for ${player.color}.`);
    }
    s.game.chooseStormNumber(player, '', minus);
    s.game.chooseStormNumber(player, '', id);
  }
}

/** Settles the initial storm so the private planners land at their stations. */
export function finishSetup(s: TestSession, other = 'Red') {
  reachPlacement(s);
  const player = s.game.Player[other];
  const seated = player.seated;
  player.seated = true;
  s.turn(s.find('dz:setup:coin'), 15);
  answerStorm(s, player);
  s.flush();
  player.seated = seated;
}

export type BattleMode = 'advanced' | 'basic' | 'gf92' | 'kiss';

export type BattleTable = ReturnType<typeof createBattleTable>;

export function createBattleTable(mode: BattleMode = 'advanced', free = false, fixtures: Data = responses()) {
  fixtures['rulesets/r'].battleDialing = mode;
  const data = fixtures['factions/' + 'a'.repeat(32)].data;
  data.rules.spiceCount = 10;
  if (free) {
    data.troops[0].faces[0].supportCost = 0;
  }
  const s = createTestSession(fixtures);
  const g = s.game;
  const load = (state: Data) => s.load(JSON.stringify(state));
  const picks = ['a', 'b'].map((letter, i) => ({ id: letter.repeat(32), seat: i + 1, ready: false }));
  load({ stage: 'swap', count: 2, rule: 'kiss', picks });
  g.Player.Red.seated = true;
  g.Player.Red.steam_id = 'guest';
  g.onPlayerChangeColor('Red');
  s.flip(s.find('dz:swap:crest:1'));
  s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
  finishSetup(s);
  const play = s.state();
  delete play.opening;
  play.phaseStep = (play.phases as { id: string }[]).findIndex((phase) => phase.id === 'battle');
  load(play);
  const wheel = s.find('dz:wheel:White:' + mode);
  const station = wheel.getPosition();
  const crest = s.find('dz:faction:1');
  const purse = s.find('dz:purse:1');
  const table = {
    s,
    g,
    mode,
    wheel,
    station,
    crest,
    purse,
    bank: s.find('dz:bank'),
    private: s.objects().find((o) => o.getGMNotes() === 'dz:private' && o.data.FogColor === 'White')!,
    load,
    state: s.state,
    /** Puts every planner at its station, inside its owner's private zone. */
    atStations() {
      wheel.setPosition([station.x, station.y, station.z]);
      for (const zone of s.objects()) {
        if (zone.getGMNotes() === 'dz:private') {
          const kind = wheel.getGMNotes().split(':').at(-1);
          s.find(`dz:wheel:${zone.data.FogColor}:${kind}`).zones = [zone];
        }
      }
    },
    /** White plans strength 3 and, unless spend is zero, pays spend. */
    plan(spend = 2) {
      expect(g.onObjectNumberTyped(s.find('dz:dial:White:1'), 'White', 3)).toBe(true);
      if (spend) {
        expect(g.onObjectNumberTyped(s.find('dz:dial:White:0'), 'White', spend)).toBe(true);
      }
    },
    expectBalances(paid = 0, loose = 0) {
      expect(purse.getQuantity()).toBe(10 - paid - loose);
      expect(table.bank.deposits).toBe(paid);
      expect(table.bank.data.ContainedObjects).toHaveLength(1);
      expect(s.find('dz:purse:2').getQuantity()).toBe(3);
    },
    expectReveal(paid = false) {
      expect(wheel.xml).not.toContain('visibility=');
      expect(wheel.xml).toContain('>6<');
      expect(wheel.xml).toContain('>+3½<');
      expect(wheel.xml).toContain(paid ? '>Paid 2<' : '>2<');
      expect(wheel.data.Description).toContain(paid ? 'Paid 2 spice' : '2 spice');
    },
    expectManualSettlement() {
      expect(wheel.xml).not.toContain('Paid');
      expect(wheel.data.Description).toContain('the bank');
      expect(wheel.data.Description).toContain('by hand');
    },
  };
  wheel.setPosition([0, 0.9, 0]);
  wheel.setRotation([0, 0, 0]);
  return table;
}
