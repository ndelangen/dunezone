import { DOMParser } from 'linkedom';
import { expect, test, vi } from 'vite-plus/test';

import type { BidJournal } from './bidJournal';
import type { ModeratorPlay } from './bidModerator';
import { createBidModerator } from './bidModerator';
import { modal } from './modal';

function menu(play: ModeratorPlay) {
  const options = vi.fn<BidJournal['options']>();
  const viewer = vi.fn<BidJournal['viewer']>(() => 'owner');
  const moderator = createBidModerator({ journal: { viewer, options }, duration: 37 });
  moderator.open(play, 'Red');
  const view = options.mock.calls[0][1];
  return { ...view, viewer, commands: Object.values(view.actions) };
}

test('a manual deal selects zero cards while the standalone dial leaves deal controls out', () => {
  const { xml, commands } = menu({ auction: { count: 0 } });
  expect(commands).toEqual(['timed', 'untimed', 'auto', 'fewer', 'manual', 'dismiss']);
  expect(xml).toContain('37 seconds');
  expect(xml).toContain('Move cards by hand.');
  const view = new DOMParser().parseFromString(xml, 'text/xml');
  const manual = view.querySelector('#bidOption1_manual')!;
  const auto = view.querySelector('#bidOption1_auto')!;
  expect(manual.getAttribute('colors')).toBe(modal.selected.colors);
  expect(manual.getAttribute('textColor')).toBe(modal.background);
  expect(auto.getAttribute('colors')).toBe(modal.neutral.colors);
  expect(auto.getAttribute('textColor')).toBe(modal.ink);
  expect(view.querySelector('#bidOption1_dismiss')!.getAttribute('colors')).toBe(modal.accent.colors);
  const standalone = menu({ auction: { standalone: { step: 0 } } });
  expect(standalone.commands).toEqual(['timed', 'untimed', 'dismiss']);
  expect(standalone.xml).not.toContain('Move cards by hand.');
});

test('the current manual receipt takes priority over an older physical sale', () => {
  const receipt = { step: 0, lot: 'A' };
  const play: ModeratorPlay = {
    phaseStep: 0,
    auction: { current: 'A', payment: receipt },
    bidder: { lot: 'A', high: 1, opener: 1, payment: { step: 0, lot: 'B' } },
  };
  const before = menu(play);
  expect(before.commands).toContain('restart');
  expect(before.commands).not.toContain('confirm');
  expect(before.valid(play)).toBe(true);
  play.bidder!.payment = receipt;
  expect(before.valid(play)).toBe(false);
  expect(menu(play).commands).not.toContain('restart');
});

test('a prepared lot at step zero has no correction controls', () => {
  const play = { phaseStep: 0, auction: { current: 'A', prepared: 0 }, bidder: { lot: 'A', turn: 1 } };
  expect(menu(play).commands).toEqual(['timed', 'untimed', 'auto', 'fewer', 'manual', 'dismiss']);
});

test('a draft can be accepted while paused but a replacement player or a changed bid expires the controls', () => {
  const bid = { lot: 'A', amount: 3, high: 2, turn: 2, paused: true, start: { amount: 2, passed: {} } };
  const play = { auction: { current: 'A' }, bidder: bid };
  const { commands, valid, xml, viewer } = menu(play);
  expect(commands).toEqual([
    'timed',
    'untimed',
    'auto',
    'fewer',
    'manual',
    'resume',
    'back',
    'skip',
    'confirm',
    'dismiss',
  ]);
  expect(xml).toContain('Accept this bid');
  expect(valid(play)).toBe(true);
  viewer.mockReturnValueOnce('replacement');
  expect(valid(play)).toBe(false);
  bid.amount++;
  expect(valid(play)).toBe(false);
});
