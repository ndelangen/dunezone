/* Ported from test-revival-history.py: Revival across turn boundaries, and reloads of the saved claims. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable;

beforeEach(() => {
  t = createRevivalTable().start();
});

afterEach(() => {
  t.s.uninstall();
});

const coin = () => t.s.find('dz:revival:coin');

test('returning to either turn preserves paid claims and passes', () => {
  t.s.find('dz:order:1').menu.Pass('White');
  t.take('Red');
  t.step(4);
  t.take('White');
  t.s.find('dz:order:2').menu['Mark as revived']('Red');
  t.step(1);
  t.expectStatus('Passed', 1);
  t.expectStatus('Taken', 2);
  t.take('Red');
  expect(t.quantity(2)).toBe(4);
  coin().menu['Undo pass (White)']('White');
  t.step(2);
  t.reload();
  t.step(4);
  t.take('White');
  expect(t.quantity()).toBe(4);
  expect(t.play.revival.claims['2'].manual).toBeTruthy();
  t.step(1);
  t.expectStatus('Pending', 1);
  t.expectStatus('Taken', 2);
});

test('returning to an interrupted revival requires the reserve check', () => {
  t.step(4);
  coin().click('White');
  t.expectStatus('Moving');
  t.reload();
  t.step(1);
  t.expectStatus('Pending');
  t.step(4);
  t.expectStatus('Check');
  t.take();
  expect(t.quantity()).toBe(2);
});

test('an older save keeps its last revival and checks unknown turns by hand', () => {
  t.step(4);
  t.take();
  delete t.play.revivalHistory;
  t.reload();
  t.step(1);
  t.expectStatus('Check');
  t.take();
  expect(t.quantity()).toBe(4);
  t.s.find('dz:order:1').menu['Mark as revived']('White');
  t.step(4);
  expect(t.play.revival.claims['1'].count).toBe(2);
  t.expectStatus('Pending', 2);
  t.step(7);
  t.take();
  expect(t.quantity()).toBe(6);
});
