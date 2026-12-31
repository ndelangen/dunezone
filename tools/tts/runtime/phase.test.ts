import { expect, test } from 'vite-plus/test';

import { DEFAULT_LAST_TURN } from '../../../src/shared/play/lastTurn';
import { TABLE_PHASES } from '../../../src/shared/play/phases';
import type { Opening } from './openingState';
import { createTrack, setupLabel, shortTitle, skipStorm, view } from './phaseTrack';
import type { PhaseEntry, PhasePlay } from './phaseTrack';
import { createTurnOrder } from './turnOrder';

function play(phases: PhaseEntry[]): PhasePlay {
  return {
    phases,
    phaseStep: 0,
    storm: 0,
    count: 2,
    order: [
      { seat: 1, name: 'First' },
      { seat: 2, name: 'Second' },
    ],
  };
}

function opening(): Opening {
  return { index: 1, players: [], steps: [], count: 1, traitors: 0, treachery: 0 };
}

const order = createTurnOrder({ sectors: () => [1, 2], initial: (seat) => seat });
const track = createTrack(DEFAULT_LAST_TURN, order.phases);

test('the setup index and phase step select the same physical coin on the second page', () => {
  const table = play([...TABLE_PHASES, ...TABLE_PHASES]);
  table.opening = { ...opening(), index: 12, steps: table.phases.map((p) => ({ kind: p.id })) };
  expect(view(table)).toEqual({ first: 11, count: 7, current: 1 });
  table.opening.index = 19;
  track.select(table, 11);
  expect(view(table)).toEqual({ first: 11, count: 7, current: 1 });
  expect(track.select(table, 10)).toBe(true);
  expect(view(table)).toEqual({ first: 0, count: 11, current: 11 });
  expect(track.select(table, 9)).toBe(false);
});

test('setup skips only the first standard Storm, preserving a declaration with the same ID', () => {
  const extra = { ...TABLE_PHASES[0], before: 'storm', seat: 1, priority: 1, order: 1 };
  const table = play([extra, ...TABLE_PHASES]);
  table.opening = opening();
  track.prepareFirstTurn(table);
  expect(table.phaseStep).toBe(0);
  expect(skipStorm(table, 1, 1)).toBe(2);
  expect(skipStorm(table, 1, -1)).toBe(0);
  expect(skipStorm(table, table.phases.length + 1, 1)).toBe(table.phases.length + 1);
  table.phaseStep = 1;
  track.resume(table);
  expect(table.phaseStep).toBe(2);
});

test('revisiting turns restores declaration IDs even when the storm has moved', () => {
  const a = { ...TABLE_PHASES[0], before: 'storm', seat: 1, priority: 1, order: 7 };
  const b = { ...a, seat: 2, order: 3 };
  const table = play([a, b, ...TABLE_PHASES]);
  table.storm = 1;
  track.select(table, table.phases.length);
  expect(table.phases[0]).toBe(b);
  expect(table.phaseHistory).toEqual({ '0': [7, 3] });
  table.storm = 2;
  track.select(table, table.phases.length - 1);
  expect(table.phases[0]).toBe(a);
  track.select(table, table.phases.length);
  expect(table.phases[0]).toBe(b);
});

test('sudden death uses the Fremen troop and restores the original final turn on Q', () => {
  const phases = [...TABLE_PHASES];
  const table = play(phases);
  const last = phases.length * DEFAULT_LAST_TURN - 1;
  table.phaseStep = last;
  table.order[1].fremenTroop = '/obj/troop/blade-dancer.obj';
  expect(track.controls(table).forward).toBe('Start sudden death');
  expect(track.select(table, last + 1)).toBe(true);
  expect(table.phaseStep).toBe(30);
  expect(table.phases.map((entry) => entry.id)).toEqual(['revival', 'shipment-and-movement', 'battle']);
  expect(table.phases[0].symbol).toBe(table.order[1].fremenTroop);
  expect(track.controls(table).back).toBe('Back to turn 10');
  expect(track.select(table, 29)).toBe(true);
  expect(table.phases).toBe(phases);
  expect(table.phaseStep).toBe(last);
  expect(table.regularPhases).toBeUndefined();
  expect(table.suddenDeath).toBeUndefined();
});

test('a short custom track without battle keeps cycling past the final turn', () => {
  const table = play([TABLE_PHASES[0]]);
  expect(track.select(table, DEFAULT_LAST_TURN)).toBe(true);
  expect(table.phaseStep).toBe(10);
  expect(table.suddenDeath).toBeUndefined();
  expect(track.controls(table).forward).toBe('Start turn 12');
});

test('manual traitor labels keep one outer space and long headings fit the track', () => {
  const step = { kind: 'traitors', title: '  [Deal] \t<cards>  ' };
  expect(setupLabel({ count: 1 }, step)).toBe('Deal 1 traitor');
  expect(setupLabel({ count: 4 }, step)).toBe('Deal 4 traitors');
  expect(setupLabel({ count: 4, manualTraitors: true }, step)).toBe(' Deal cards ');
  expect(shortTitle('a'.repeat(32))).toBe('a'.repeat(32));
  expect(shortTitle('a'.repeat(33))).toBe('a'.repeat(31) + '…');
});
