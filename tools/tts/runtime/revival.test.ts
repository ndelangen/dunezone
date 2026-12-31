import { expect, test } from 'vite-plus/test';

import type { Claim, Claims } from './revivalClaims';
import { allowance, instructions, restoreClaims } from './revivalClaims';

test('flat allowances accept published phrases with one or two digits', () => {
  for (const noun of ['force', 'forces', 'troop', 'troops']) {
    for (const ending of [
      '',
      '/round',
      ' free',
      ' free to revive',
      ' revive for free',
      ' free; normal total limit 3',
    ]) {
      expect(allowance('02 ' + noun + ending)).toBe(2);
    }
  }
  for (const phrase of ['free revival', 'free revivals', 'free revives']) {
    expect(allowance('3 ' + phrase)).toBe(3);
  }
  expect(allowance('  1 \r\n Troop\t\tFREE TO REVIVE. ')).toBe(1);
  expect(allowance('0 revivals.')).toBe(0);
  expect(allowance('00')).toBe(0);
  expect(allowance('99')).toBe(99);
});

test('unknown or conditional rules leave the count to the player', () => {
  for (const text of [
    undefined,
    '',
    '2 forces, or 1 if on a Jihad',
    '2 troops free each turn',
    '1 free',
    '3 revivals',
    '00 revivals',
    '100 troops',
    '2.5',
    '-2',
    '1 .',
    '2 troops..',
    '2 troopships',
    '1 force /round',
    '3 FREE REVIVALs if allied',
  ]) {
    expect(allowance(text)).toBeUndefined();
  }
});

test('only the live split asks the player to wait for landing', () => {
  const claim: Claim = { pending: true };
  const sending = new Set([claim]);
  const row = { seat: 1, revival: '2 forces', troops: [{}] };
  expect(instructions(row, claim, false, sending)).toBe('Wait for the troops to land.');
  expect(instructions(row, { pending: true }, false, sending)).toContain('Check your reserves.');
  expect(instructions(row, undefined, false, sending)).toBeUndefined();
  expect(instructions(row, undefined, true, sending)).toContain('up to 2 free.');
  expect(instructions(row, { passed: true }, true, sending)).toBeUndefined();
});

test('legacy saves require a manual check for each eligible earlier turn and keep recorded claims by reference', () => {
  const play: Claims = {
    order: [
      { seat: 5, name: 'Fremen' },
      { seat: 2, name: 'Emperor' },
    ],
    suddenDeath: true,
    revival: { turn: 4, claims: { '5': { count: 2 } } },
  };
  const fourth = play.revival;
  restoreClaims(play, 4);
  expect(play.revival).toBe(fourth);
  restoreClaims(play, 2);
  expect(play.revival).toEqual({ turn: 2, claims: { '5': { pending: true } } });
  expect(play.revivalHistory).toEqual({ unrecordedBefore: 4, '4': fourth });
  restoreClaims(play, 5);
  expect(play.revival).toEqual({ turn: 5, claims: {} });
  restoreClaims(play, 4);
  expect(play.revival).toBe(fourth);
  expect(play.revivalHistory).not.toHaveProperty('4');
});
