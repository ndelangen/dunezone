/* Ported from rulebook_guide.py: following setup and play from the table guide, including on older saves. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import type { RulebookTable } from './rulebooks';
import { INDEX, PAIR, VOTE, WHITE_READER, createRulebookTable } from './rulebooks';
import { responses } from './session';

const PHASES = (responses().catalogue.phases as Data[]).map((phase) => phase.id as string);

let t: RulebookTable;

beforeEach(() => {
  t = createRulebookTable();
});

afterEach(() => {
  t.s.uninstall();
});

const instructions = () => t.find(WHITE_READER).data.Description as string;

function activePhase(): FakeObject {
  const coins = t.s.objects().filter((piece) => /^dz:phase:\d+$/.test(piece.getGMNotes()) && !piece.getLock());
  expect(coins).toHaveLength(1);
  return coins[0];
}

function advanceTo(target: number) {
  let state = t.state();
  while (state.phaseStep < target) {
    const step = state.phaseStep;
    const coin = activePhase();
    coin.menu['Next phase']('White');
    t.s.flush(30);
    if (t.state().phaseStep === step) {
      /* The host can confirm an outstanding vote. */
      coin.menu['Next phase']('White');
      t.s.flush(30);
    }
    state = t.state();
    expect(state.phaseStep).toBeGreaterThan(step);
  }
  expect(state.phaseStep).toBe(target);
}

test('the guide opens the current chapter without advancing', () => {
  t.play({ opening: false });
  t.requests.length = 0;
  const saved = t.state();
  t.guide();
  t.expectPages({ white: 2 });
  expect(instructions()).toContain(VOTE);
  t.guide();
  t.expectPages();
  PHASES.forEach((phase, index) => {
    const i = index + 1;
    t.load(JSON.stringify({ ...saved, phaseStep: i }));
    const before = t.state();
    t.guide();
    t.expectPages({ white: i + 4 });
    expect(instructions(), phase).not.toContain('lamp');
    const after = t.state();
    for (const key of ['phaseStep', 'opening', 'turns', 'storm']) {
      expect(after[key], `${phase} ${key}`).toEqual(before[key]);
    }
    t.guide();
    t.expectPages();
  });
  expect(t.requests).not.toContain(INDEX);
});

test('the guide includes each setup instruction, including the storm placement', () => {
  const faction = t.fixtures['factions/' + 'a'.repeat(32)];
  faction.data.rules.treacheryCount = 1;
  faction.data.leaders = [{ memberId: 'One', name: 'One' }];
  faction.cardbacks = { traitor: '/published/cards/test/back.jpg' };
  for (const kind of ['leaders', 'traitors']) {
    faction[kind] = [{ memberId: 'One', front: `/published/${kind}/a/One.jpg` }];
  }
  t.play();
  const before = t.state();
  const steps = before.opening.steps as Data[];
  expect(steps.map((step) => step.kind)).toEqual(['traitors', 'treachery', 'prediction', 'forces', 'storm']);
  expect(steps.at(-1)!.title).toBe('Place the storm');
  steps.forEach((step, index) => {
    before.opening.index = index + 1;
    t.load(JSON.stringify(before));
    t.guide();
    t.expectPages({ white: 2 });
    expect(instructions(), step.title).toContain(step.text);
    expect(t.state().opening.index).toBe(index + 1);
    t.guide();
    t.expectPages();
  });
});

test('the guide tracks homebrew phases across pages', () => {
  const extra = t.fixtures['factions/' + 'a'.repeat(32)].data.extraPhases as Data[];
  for (let i = 0; i < 3; i += 1) {
    extra.push({
      id: `council-${i}`,
      type: 'instruction',
      before: 'mentat-pause',
      priority: i,
      label: 'Council',
      symbol: '/vector/icon/balance.svg',
      instructions: `Count vote ${i}.`,
    });
  }
  t.play({ opening: false });
  advanceTo(11);
  t.guide();
  t.expectPages({ white: 2 });
  expect(instructions()).toContain('Count vote 2.');
  t.guide();
  t.find('dz:phase:1').menu['Previous phase']('White');
  t.s.flush(30);
  expect(t.state().phaseStep).toBe(10);
  expect(t.find('dz:phase:11').getLock()).toBeFalsy();
  t.guide();
  expect(instructions()).toContain('Count vote 1.');
});

test('the guide follows the active step and stays private', () => {
  const { s } = t;
  t.play();
  t.guide();
  t.expectPages({ white: 2 });
  const { opening } = t.state();
  const step = opening.steps[opening.index - 1];
  expect(instructions()).toContain(step.text);
  t.guide(2, 'Red');
  t.expectPages({ white: 2, red: 2 });
  t.guide();
  t.expectPages({ red: 2 });
  /* The opening storm replaces Turn 1's standard Storm. The earlier homebrew pledge stays. */
  for (let i = 0; i < opening.steps.length - 1; i += 1) {
    s.turn(t.find('dz:setup:coin'), 15);
  }
  answerStorm(s);
  s.flush();
  expect(t.find('dz:phase:2').getLock()).toBeTruthy();
  t.guide();
  t.expectPages({ white: 2, red: 2 });
  expect(instructions()).toContain(VOTE);
  expect(t.state().phaseStep).toBe(0);
  t.guide();
  const pledge = activePhase();
  s.rotate(pledge, 30, false, 'White', 30);
  expect(t.state().phaseStep).toBe(0);
  s.rotate(pledge, 30, false, 'White', 30);
  expect(t.state().phaseStep).toBe(2);
  t.guide();
  t.expectPages({ white: 6, red: 2 });
  t.guide();
  s.rotate(activePhase(), -30, false, 'White', 30);
  expect(t.state().phaseStep).toBe(0);
  t.guide();
  t.expectPages({ white: 2, red: 2 });
  expect(instructions()).toContain(VOTE);
});

test('a legacy play save can use the guide without an inferred ruleset', () => {
  t.play();
  t.requests.length = 0;
  const saved = t.state();
  delete saved.library;
  delete saved.opening;
  t.load(JSON.stringify(saved));
  t.guide();
  t.expectPages({ white: 2 });
  t.guide();
  t.books(2, 'Red');
  t.expectPages({ red: 2 });
  expect(t.requests).not.toContain(INDEX);
  t.load(t.s.save());
  t.expectPages({ red: 2 });
});

test('a legacy play save without a phase track keeps the setup help', () => {
  t.play();
  t.requests.length = 0;
  const saved = t.state();
  for (const key of ['library', 'opening', 'phases', 'phaseStep', 'turns']) {
    delete saved[key];
  }
  t.load(JSON.stringify(saved));
  t.books();
  t.expectPages({ white: 2 });
  t.guide();
  t.expectPages();
  t.guide();
  t.expectPages({ white: 2 });
  expect(t.requests).not.toContain(INDEX);
});

test('the opening storm still works on tables with no phase track', () => {
  t.play();
  const saved = t.state();
  for (const key of ['library', 'phases', 'phaseStep', 'turns', 'predictions']) {
    delete saved[key];
  }
  saved.opening.index = saved.opening.steps.length;
  Object.assign(saved.opening.steps.at(-1), {
    title: 'Random storm',
    text: 'Flip to choose a random starting sector.',
  });
  t.load(JSON.stringify(saved));
  t.guide();
  t.expectPages({ white: 2 });
  expect(instructions()).toContain('0 to 20');
  expect(instructions().toLowerCase()).not.toContain('random starting sector');
  t.guide();
  answerStorm(t.s);
  t.s.flush();
  expect(t.state().opening.index).toBeGreaterThan(saved.opening.steps.length);
  expect(t.tags()).not.toContain('dz:setup:coin');
  t.guide();
  t.expectPages({ white: 2 });
});

test('the guide survives a reload and can be reopened after deletion', () => {
  t.play({ opening: false });
  t.guide();
  t.expectPages({ white: 2 });
  const page = t.find(WHITE_READER);
  page.data.CustomPDF.PDFPage = 9;
  page.hidden = undefined;
  t.load(t.s.save());
  t.expectPages({ white: 9 });
  t.find(WHITE_READER).destruct();
  t.s.flush();
  t.expectPages();
  t.guide();
  t.expectPages({ white: 2 });
  t.guide();
  t.expectPages();
});

test('a late web response cannot displace the selected chapter', () => {
  const pending = t.holdIndex();
  t.play();
  t.books();
  t.guide();
  t.expectPages({ white: 2 });
  t.respond(pending);
  t.expectPages({ white: 2 });
  t.books();
  t.expectPages({ white: PAIR });
  t.guide();
  t.expectPages({ white: 2 });
});
