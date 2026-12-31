import { afterEach, expect, test, vi } from 'vite-plus/test';

import { current, identify, prepare, ready } from './predictionState';
import type { Faction, Kit, Play } from './predictionState';
import { panel } from './predictionView';

afterEach(() => {
  vi.unstubAllGlobals();
});

const targets = ['traitors', 'forces'];
const seats = ['Red', 'White'] as const;
const faction: Kit = {
  seat: 1,
  variant: { name: ' [Béné]\t <House> ', token: 'variant' },
  definition: {
    token: 'published',
    data: {
      extraPhases: [
        { type: 'instruction', id: 'read', before: 'traitors' },
        { type: 'prediction', id: 'first', before: 'traitors' },
        { type: 'prediction', id: 'repeat', before: 'storm' },
        { type: 'prediction', id: 'second', before: 'forces' },
      ],
    },
  },
};

test('a prediction keeps the original declaration number and the whole roster', () => {
  const other: Kit = {
    seat: 2,
    variant: { name: 'Blue', variantName: 'Gold', token: 'variant' },
    definition: { data: {} },
  };
  expect(prepare([other], seats, targets)).toBeUndefined();
  const predictions = prepare([faction, other], seats, targets);
  expect(predictions?.roster).toEqual([
    { owner: 'Red', name: ' Béné House / Original', token: 'published' },
    { owner: 'White', name: 'Blue / Gold', token: 'variant' },
  ]);
  expect(predictions?.rows).toEqual([
    { owner: 'Red', seat: 1, id: 'first', order: 2, turn: 1, token: 'published' },
    { owner: 'Red', seat: 1, id: 'second', order: 4, turn: 1, token: 'published' },
  ]);
});

test('a seal counts only for the matching seat, declaration ID and order', () => {
  const predictions = prepare([faction, { ...faction, seat: 2 }], seats, targets);
  const step = { kind: 'prediction', seat: 2, id: 'first', order: 2 };
  const play: Play = {
    predictions,
    opening: { index: 1, steps: [step], count: 2, players: [], traitors: 0, treachery: 0 },
  };
  expect(ready(play)).toBe(false);
  expect(current(play)).toBe(predictions?.rows[2]);
  const row = current(play);
  expect.assert(row);
  row.sealed = true;
  expect(ready(play)).toBe(true);
  step.seat = 1;
  expect(ready(play)).toBe(false);
  step.order = 4;
  expect(current(play)).toBeUndefined();
  expect(ready(play)).toBe(true);
  step.id = 'second';
  expect(ready(play)).toBe(false);
  step.kind = 'instruction';
  expect(ready(play)).toBe(true);
});

test('prediction tags accept a decimal index and an alphabetic kind, including old dials', () => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const tag = (text: string) => identify({ getGMNotes: () => 'dz:prediction:' + text });
  expect(tag('001:seal')).toEqual([1, 'seal']);
  expect(tag('0:turn')).toEqual([0, 'turn']);
  expect(tag('2:faction')).toEqual([2, 'faction']);
  expect(tag('12:Other')).toEqual([12, 'Other']);
  for (const invalid of ['1:seal:copy', '1:seal2', '-1:seal', '1.2:seal', '1:', ':turn']) {
    expect(tag(invalid)[0]).toBeUndefined();
  }
});

test('the last faction sits alone in a centered row and a long turn fits the card', () => {
  const roster: Faction[] = Array.from({ length: 13 }, () => ({
    name: 'A & "<B>" / Variant',
    owner: 'White',
    token: 'token',
  }));
  const xml = panel(roster, { owner: 'Red', choice: 13, turn: 10_100_101 }, 'test_');
  expect(xml).toContain('id="test_pick13" onClick="choosePrediction" position="0 -17 0" width="46"');
  expect(xml).toContain('tooltip="A &amp; &quot;&lt;B&gt;&quot;"');
  expect(xml).toContain('image="mark13"');
  expect(xml.match(/image="digit\d"/g)).toHaveLength(8);
  expect(xml).toContain('image="digit1" position="-43.93 5.67 0" width="30.42"');
});
