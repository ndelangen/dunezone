/* Ported from test-phase-history.py: homebrew phases revisited after the storm and the crests move. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { playState } from './fixtures';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable;

function setRing(first: number, second: number) {
  t.play.ring = [first, second];
  t.modules().Ring.start(playState(t.play));
}

beforeEach(() => {
  t = createRevivalTable().start();
  const { play } = t;
  play.phases = [1, 2, 1].map((seat, i) => ({
    id: 'council',
    label: 'Council',
    priority: 1,
    before: 'spice-collection',
    seat,
    order: i + 1,
    instructions: `Council ${i + 1}`,
    symbol: '/vector/icon/balance.svg',
  }));
  play.phases[3] = { id: 'spice-collection', label: 'Collection', symbol: '/vector/icon/collection_standalone.svg' };
  play.storm = 5;
  setRing(4, 13);
  t.modules().Phase.order(play.phases, play.storm, play.count);
  t.step(3);
});

afterEach(() => {
  t.s.uninstall();
});

function turn(degrees: number, expectedStep: number) {
  const current = (t.play.phaseStep % 4) + 1;
  t.s.turn(t.s.find(`dz:phase:${current}`), degrees, 'White');
  expect(t.play.phaseStep).toBe(expectedStep);
}

function expectCouncils(expected: number[]) {
  expected.forEach((council, i) => {
    expect(t.play.phases[i].order).toBe(council);
    expect(t.s.find(`dz:phase:${i + 1}`).data.Description).toContain(`Council ${council}`);
  });
}

test('turn keys restore the order played before a crest swap', () => {
  expectCouncils([1, 3, 2]);
  t.play.storm = 14;
  turn(15, 4);
  expectCouncils([2, 1, 3]);
  setRing(13, 4);
  t.play.storm = 6;
  t.reload();
  setRing(t.play.ring[0], t.play.ring[1]);
  turn(-15, 3);
  expectCouncils([1, 3, 2]);
  turn(15, 4);
  expectCouncils([2, 1, 3]);
});
