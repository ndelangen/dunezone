import { expect, test } from 'vite-plus/test';

import type { OrderPlay } from './order';
import { available, sentence } from './result';

test('the wreath appears during the standard pause or sudden death once setup ends', () => {
  const play: OrderPlay = {
    order: [{ seat: 1, name: 'First' }],
    count: 1,
    phaseStep: 0,
    phases: [{ id: 'mentat-pause', before: 'mentat-pause' }, { id: 'mentat-pause' }, { id: 'battle' }],
  };
  expect(available(play)).toBe(false);
  play.phaseStep = 4;
  expect(available(play)).toBe(true);
  play.phaseStep = 5;
  expect(available(play)).toBe(false);
  play.suddenDeath = true;
  expect(available(play)).toBe(true);
  play.opening = { index: 1, steps: [{ kind: 'forces' }] };
  expect(available(play)).toBe(false);
  play.opening.index++;
  expect(available(play)).toBe(true);
  play.order = [];
  expect(available(play)).toBe(false);
});

test('a declared alliance names the winners in nomination order', () => {
  expect(sentence([])).toBe('No winner');
  expect(sentence(['Red'])).toBe('Red won');
  expect(sentence(['Red', 'White'])).toBe('Red and White won as an alliance');
  expect(sentence(['Red', 'White', 'Orange'])).toBe('Red, White and Orange won as an alliance');
});
