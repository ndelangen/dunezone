import { expect, test } from 'vite-plus/test';

import { controls, instructions } from './openingGuide';
import type { Opening, Step } from './openingState';

function opening(): Opening {
  return {
    players: [
      { seat: 1, count: 0 },
      { seat: 2, count: 2 },
    ],
    count: 1,
    index: 1,
    steps: [{ kind: 'traitors' }, { kind: 'treachery' }],
    traitors: 8,
    treachery: 4,
    dealt: { traitors: {}, treachery: { 2: 2 } },
  };
}

function guide(step: Step) {
  return instructions(opening(), step, 2, ['White', 'Red'], 10);
}

test('the ninth seat moves the controls down while manual traitors leave room for skills', () => {
  const s = opening();
  s.skillBeside = true;
  const pair = controls(s, true, false, 8);
  expect(pair.crests).toBe(true);
  expect(pair.actions).toMatchObject([
    { key: 'deal', title: 'Deal 1 traitor each', x: -4.55, z: -4.8, active: true },
    { key: 'skills', x: 4.55, z: -4.8, active: true },
  ]);
  s.manualTraitors = true;
  const manual = controls(s, true, false, 9);
  expect(manual.crests).toBe(false);
  expect(manual.actions).toMatchObject([{ key: 'skills', x: 0, z: -5.95, active: true }]);
});

test('a faction with no Treachery cards still needs Fate', () => {
  const s = opening();
  s.fate = true;
  expect(controls(s, false, true, 2).actions).toMatchObject([
    { key: 'reset', title: 'Redo both decks', active: true },
    { key: 'treachery', title: 'Starting hands dealt', active: false },
    { key: 'fate', active: true },
  ]);
  s.treachery = 0;
  const panel = controls(s, false, true, 2);
  expect(panel.crests).toBe(false);
  expect(panel.actions).toMatchObject([{ title: 'Redo Fate' }, { key: 'fate', x: 0 }]);
});

test('the prediction prompt identifies the declaring seat and keeps the choice private', () => {
  expect(guide({ kind: 'prediction', seat: 2 }).text).toBe('Red chooses a faction and turn in private.');
  expect(guide({ kind: 'prediction', seat: 3 }).text).toBe(
    'The predicting player chooses a faction and turn in private.'
  );
});

test('faction text fits four rows of 48 and sends longer instructions to the phase icon', () => {
  const full = 'x'.repeat(48);
  const text = ` \t${full}\r\n\nrow two\f${full}\v${full}  `;
  const step = { kind: 'instruction', text, ready: true };
  expect(guide(step).text).toBe([full, 'row two', full, full].join('\n'));
  expect(guide(step).next).toContain('Flip your crest when ready.');
  for (const extra of [text + 'last', full + 'x']) {
    expect(guide({ ...step, text: extra }).text).toBe('Hover over the gold phase icon for instructions.');
  }
});
