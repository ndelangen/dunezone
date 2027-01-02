/* Ported from test-prediction.py: private predictions and physical reveals. */
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { parseXml } from './auction';
import { finishSetup } from './battle';
import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { tableObject } from './fixtures';
import { createTestSession, responses, staticUrl } from './session';
import type { TestSession } from './session';
import { chooseSetupOption, setupPanel } from './setupOptions';

let s: TestSession;

afterEach(() => {
  s?.uninstall();
});

function predictionSeats(fixtures: Data, count: number, factionName?: string) {
  const rows = fixtures['rulesets/r'].factions as Data[];
  rows.splice(2);
  for (const letter of 'efghijklmnopqr'.slice(0, count - 2).split('')) {
    const row = { ...rows[1], id: letter.repeat(32), name: letter, slug: letter, familyId: letter };
    rows.push(row);
    fixtures['factions/' + row.id] = fixtures['factions/' + rows[1].id];
  }
  /* Rotate the predicting chair as well as changing the size of the table. */
  [rows[0], rows[rows.length - 1]] = [rows[rows.length - 1], rows[0]];
  if (factionName) {
    rows[0].name = factionName;
  }
  return rows;
}

function predictionCards(faction: Data, leaders: number) {
  faction.prediction = '/published/cards/test/prediction.jpg';
  const back = '/published/cards/test/back.jpg';
  faction.cardbacks = { prediction: back, traitor: back };
  const names = Array.from({ length: leaders }, (_, i) => String(i));
  faction.data.leaders = names.map((name) => ({ memberId: name, name }));
  for (const kind of ['leaders', 'traitors']) {
    faction[kind] = names.map((name) => ({ memberId: name, front: `/published/${kind}/test/${name}.jpg` }));
  }
  const forecast = faction.data.extraPhases[0];
  faction.data.extraPhases = [{ ...forecast, id: 'first', before: 'traitors' }, forecast];
  return forecast;
}

function deal(count: number, leaders: number, paired = false, factionName?: string) {
  const fixtures = responses();
  const rows = predictionSeats(fixtures, count, factionName);
  const faction = fixtures['factions/' + rows[rows.length - 1].id];
  const forecast = predictionCards(faction, leaders);
  if (paired) {
    faction.emblemObj = '/obj/emblem/bene-gesserit.obj';
    const other = fixtures['factions/' + rows[0].id];
    other.emblemObj = '/obj/emblem/atreides.obj';
    other.prediction = faction.prediction;
    other.cardbacks = faction.cardbacks;
    other.data.extraPhases = [
      { ...forecast, id: 'first', before: 'traitors' },
      { ...forecast, id: 'manual', type: 'instruction' },
    ];
  }
  /* Every fetch answers a fresh copy, as the JSON the Python fixture served did. */
  s = createTestSession(fixtures, {
    fetch: (key: string) => {
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return structuredClone(fixtures[key]);
    },
  });
  const picks = rows.map((row, i) => ({ id: row.id, seat: i + 1, ready: true }));
  s.load(JSON.stringify({ stage: 'swap', count, rule: 'kiss', picks }));
  s.flip(s.find('dz:swap:start'));
  return s;
}

function seatPredictor() {
  const seats = s.state().seats as PlayerSeatColor[];
  const owner = seats[seats.length - 1];
  const player = s.game.Player[owner];
  player.seated = true;
  player.steam_id = 'predictor';
  s.game.onPlayerChangeColor(owner);
  s.flush();
  return owner;
}

const stormXml = () => s.ui.xml as string | undefined;
const panel = () => parseXml(stormXml()).documentElement.firstElementChild!;

function predictionButtons() {
  const buttons: Record<string, string> = {};
  for (const button of panel().querySelectorAll('Button')) {
    const id = button.getAttribute('id')!;
    buttons[id.slice(id.lastIndexOf('_') + 1)] = id;
  }
  return buttons;
}

function choose(color: string, ...actions: string[]) {
  for (const action of actions) {
    s.game.choosePrediction(s.game.Player[color], '', predictionButtons()[action]);
  }
}

const row = () => s.state().predictions.rows[0] as Data;
const tagged = (prefix: string) => s.objects().some((o) => (o.getGMNotes() as string).startsWith(prefix));
const reopen = (saved = s.save()) => {
  s.game.onLoad(saved);
  s.flush();
};
const privateZone = (owner: string) =>
  s.objects().find((o) => o.getGMNotes() === 'dz:private' && o.data.FogColor === owner)!;
const visibility = (xml: string | undefined) =>
  parseXml(xml).documentElement.firstElementChild?.getAttribute('visibility');

test('a late roster after a reload opens the pending prompt just once', () => {
  deal(2, 5);
  const owner = seatPredictor();
  choose(owner, 'pick2', 'plus');
  const player = s.game.Player[owner];
  player.seated = false;
  /* The save can retain private XML even though the new script has no draft. */
  s.game.UI.getXml = () => s.ui.xml;
  s.load(s.save());
  s.runTable();
  expect(stormXml()).toBeFalsy();
  s.game.UI.show = vi.fn();
  const writes = vi.spyOn(s.game.UI, 'setXml');
  player.seated = true;
  s.runTable(2);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(visibility(stormXml())).toBe(owner);
  expect(panel().getAttribute('active')).not.toBe('false');
  expect(stormXml()).toContain('Choose a faction');
  expect(stormXml()).toContain('Turn 1');
  choose(owner, 'pick1', 'confirm');
  s.load(s.save());
  s.runTable();
  expect(stormXml()).toBeFalsy();
  expect(row().sealed).toBe(true);
});

test('a late predictor gets the prompt after the table closes Options', () => {
  deal(2, 5);
  clickControl(s, 'dz:phase:info');
  setupPanel(s);
  const owner = seatPredictor();
  s.runTable();
  setupPanel(s);
  chooseSetupOption(s, 'cancel');
  s.runTable();
  expect(visibility(stormXml())).toBe(owner);
  expect(stormXml()).toContain('Choose a faction');
});

test('only the current predictor gets the prompt when two factions share a step name', () => {
  deal(2, 5, true);
  const { opening, seats } = s.state();
  const owner = seats[opening.steps[0].seat - 1] as PlayerSeatColor;
  const later = seats[opening.steps[1].seat - 1] as PlayerSeatColor;
  s.game.Player[owner].seated = true;
  s.game.Player[later].seated = false;
  s.runTable();
  expect(visibility(stormXml())).toBe(owner);
  choose(owner, 'pick1', 'confirm');
  s.flip(s.find('dz:setup:coin'));
  s.game.onPlayerChangeColor(later);
  s.runTable();
  expect(stormXml()).toBeFalsy();
  s.game.Player[later].seated = true;
  s.runTable();
  expect(visibility(stormXml())).toBe(later);
  choose(later, 'pick2', 'confirm');
  s.runTable();
  expect(stormXml()).toBeFalsy();
  expect(s.state().predictions.rows.filter((entry: Data) => entry.sealed)).toHaveLength(2);
});

test('two anonymous players who trade seats cannot share a draft', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const player = s.game.Player[owner];
  player.steam_id = '0';
  s.game.onPlayerChangeColor(owner);
  s.flush();
  choose(owner, 'pick1');
  const old = predictionButtons();
  s.game.onPlayerChangeColor(owner);
  s.game.choosePrediction(player, '', old.confirm);
  expect(stormXml()).toBeFalsy();
  s.flush();
  expect(predictionButtons()).not.toEqual(old);
  expect(stormXml()).toContain('Choose a faction');
});

test('auto-reseating a spectator after the connect event restores the private prompt', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const player = s.game.Player[owner];
  choose(owner, 'pick2');
  const old = predictionButtons();
  s.game.onPlayerDisconnect(player);
  player.seated = false;
  const guest = {
    ...player,
    color: 'Grey' as const,
    changeColor: (color: PlayerColor) => {
      expect(color).toBe(owner);
      player.seated = true;
      return true;
    },
  };
  s.game.Player.getSpectators = () => [];
  s.game.onPlayerConnect(guest);
  s.runTable();
  expect(stormXml()).toBeFalsy();
  s.game.Player.getSpectators = () => [guest];
  s.runTable();
  expect(player.seated).toBe(true);
  expect(visibility(stormXml())).toBe(owner);
  expect(stormXml()).toContain('Choose a faction');
  choose(owner, 'pick1');
  s.game.choosePrediction(player, '', old.confirm);
  expect(row().sealed).toBeFalsy();
  choose(owner, 'confirm');
  expect(row().choice).toBe(1);
});

test('a late seat swap replaces the old draft even if the colour event came first', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const player = s.game.Player[owner];
  choose(owner, 'pick2', 'plus');
  const old = predictionButtons();
  s.game.onPlayerChangeColor(owner);
  s.game.choosePrediction(player, '', old.confirm);
  expect(row().sealed).toBeFalsy();
  expect(stormXml()).toBeFalsy();
  s.runTable();
  expect(stormXml()).toContain('Choose a faction');
  choose(owner, 'pick2', 'plus');
  const interim = predictionButtons();
  player.steam_id = 'replacement';
  s.runTable();
  expect(visibility(stormXml())).toBe(owner);
  expect(stormXml()).toContain('Choose a faction');
  expect(stormXml()).toContain('Turn 1');
  choose(owner, 'pick1');
  s.game.choosePrediction(player, '', interim.confirm);
  expect(row().sealed).toBeFalsy();
  player.seated = false;
  s.runTable();
  expect(stormXml()).toBeFalsy();
});

test.each(['Grey', 'Blue'] as const)('a move to %s retires queued clicks before the roster catches up', (color) => {
  deal(2, 5);
  const owner = seatPredictor();
  const player = s.game.Player[owner];
  choose(owner, 'pick1', 'plus');
  const previous = predictionButtons();
  s.game.onPlayerChangeColor(color);
  s.game.choosePrediction(player, '', previous.confirm);
  expect(row().sealed).toBeFalsy();
  s.runTable();
  expect(predictionButtons().confirm).not.toBe(previous.confirm);
  expect(stormXml()).toContain('Turn 2');
  player.seated = false;
  s.runTable();
  expect(stormXml()).toBeFalsy();
});

test('only the predictor can lock a choice', () => {
  deal(2, 5);
  expect(stormXml()).toBeFalsy();
  const owner = seatPredictor();
  expect(panel().getAttribute('visibility')).toBe(owner);
  expect(Object.keys(predictionButtons())).toEqual(
    expect.arrayContaining(['pick1', 'pick2', 'minus', 'plus', 'confirm'])
  );
  expect(Object.keys(predictionButtons())).toHaveLength(5);
  for (const button of panel().querySelectorAll('Button')) {
    expect(button.getAttribute('onClick')).toBe('choosePrediction');
  }
  expect(panel().querySelector("Button[interactable='false']")?.textContent).toBe('Lock prediction');
  /* A player watching asset requests sees the same choices for every answer. */
  const assets = structuredClone(s.ui.assets) as { name: string; url: string }[];
  const urls = Object.fromEntries(Object.values(assets).map((asset) => [asset.name, asset.url]));
  expect(urls.predictionBase.endsWith('/prediction.png?shape=plan')).toBe(true);
  for (const name of ['token1', 'token2', 'mark1', 'mark2']) {
    expect(urls[name].endsWith('/token.png?shape=plan')).toBe(true);
  }
  for (let i = 0; i < 10; i += 1) {
    expect(urls[`digit${i}`]).toBe(staticUrl(`/obj/prediction/digit-${i}.png`));
  }
  choose('White', 'pick1', 'plus', 'confirm');
  choose(owner, 'minus', 'confirm');
  expect(stormXml()).toContain('Choose a faction');
  expect(stormXml()).toContain('Turn 1');
  choose(owner, 'pick2', 'plus', 'plus', 'minus');
  expect(stormXml()).toContain('image="mark2"');
  expect(stormXml()).toContain('image="digit2"');
  expect(s.ui.assets).toEqual(assets);
  choose('White', 'confirm');
  s.flip(s.find('dz:setup:coin'));
  expect(row()).not.toHaveProperty('choice');
  expect(row().sealed).toBeFalsy();
  expect(tagged('dz:prediction:')).toBe(false);
  choose(owner, 'confirm');
  expect(stormXml()).toBeFalsy();
  expect([row().choice, row().turn, row().sealed]).toEqual([2, 2, true]);
  const card = s.find('dz:prediction:1:seal');
  expect(card.is_face_down).toBe(true);
  expect(card.type).toBe('Card');
  expect(card.data.Hands).toBeFalsy();
  expect(card.data.Nickname).toBe(`${owner} prediction`);
  expect(card.xml).toBeFalsy();
});

test('a hotseat redraw preserves the owner draft', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const { Player } = s.game;
  choose(owner, 'pick1', 'plus');
  for (const [active, previous] of [
    [Player.White, Player[owner]],
    [Player[owner], Player.White],
  ]) {
    s.ui.xml = '';
    s.game.onPlayerTurn(active, previous);
    s.flush(2);
    expect(panel().getAttribute('visibility')).toBe(owner);
    expect(stormXml()).toContain('image="mark1"');
    expect(stormXml()).toContain('Turn 2');
  }
  choose(owner, 'confirm');
  s.game.onPlayerTurn(Player.White, Player[owner]);
  s.flush();
  expect(stormXml()).toBeFalsy();
});

test('a homebrew name shows in both the tooltip and the selection', () => {
  const name = 'House "Blue" & Co.';
  const escaped = 'House &quot;Blue&quot; &amp; Co.';
  deal(2, 5, false, name);
  const owner = seatPredictor();
  /* The attribute is escaped once, so TTS shows the name as the faction wrote it. */
  expect(stormXml()).toMatch(new RegExp(`id="${predictionButtons().pick1}"[^>]*tooltip="${escaped}"`));
  choose(owner, 'pick1');
  expect([...panel().querySelectorAll('Text')].map((node) => node.textContent)).toContain(name);
});

test('a replacement cannot inherit or confirm the previous draft', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const player = s.game.Player[owner];
  choose(owner, 'pick2', 'plus');
  const old = predictionButtons();
  player.steam_id = 'new-player';
  s.game.onPlayerChangeColor(owner);
  /* An in-flight click can land before the delayed redraw. */
  s.game.choosePrediction(player, '', old.confirm);
  s.flush(2);
  expect(stormXml()).toContain('Choose a faction');
  expect(stormXml()).toContain('Turn 1');
  expect(predictionButtons()).not.toEqual(old);
  choose(owner, 'pick1');
  s.game.choosePrediction(player, '', old.confirm);
  expect(stormXml()).toBeTruthy();
  player.seated = false;
  s.game.onPlayerDisconnect(player);
  s.flush();
  expect(stormXml()).toBeFalsy();
  player.seated = true;
  s.game.onPlayerConnect(player);
  s.flush();
  expect(stormXml()).toContain('Choose a faction');
});

test('a disconnect clears an anonymous draft before the roster changes', () => {
  deal(2, 5);
  const seats = s.state().seats as PlayerSeatColor[];
  const owner = seats[seats.length - 1];
  const player = s.game.Player[owner];
  player.seated = true;
  player.steam_id = '0';
  s.game.onPlayerChangeColor(owner);
  s.flush();
  choose(owner, 'pick2', 'plus');
  const previous = predictionButtons();
  s.game.onPlayerDisconnect(player);
  s.game.choosePrediction(player, '', previous.confirm);
  expect(stormXml()).toBeFalsy();
  expect(row().sealed).toBeFalsy();

  /* A new guest can occupy the same color before TTS refreshes the roster. */
  s.game.onPlayerChangeColor(owner);
  s.flush(2);
  expect(stormXml()).toContain('Choose a faction');
  expect(stormXml()).toContain('Turn 1');
  expect(predictionButtons()).not.toEqual(previous);
  choose(owner, 'pick1', 'confirm');
  s.game.onPlayerDisconnect(player);
  s.flush(2);
  expect([row().choice, row().turn, row().sealed]).toEqual([1, 1, true]);
});

test('a private peek and a public reveal survive a reload', () => {
  deal(2, 5);
  const owner = seatPredictor();
  choose(owner, 'pick1', 'plus');
  /* The seated client may miss the host's UI.show call while loading. */
  s.game.UI.show = vi.fn();
  reopen();
  expect(visibility(stormXml())).toBe(owner);
  expect(panel().getAttribute('active')).not.toBe('false');
  expect(stormXml()).toContain('Choose a faction');
  const before = s.messages.public.length;
  choose(owner, 'pick1', ...Array<string>(11).fill('plus'), 'confirm');
  const broadcasts = () => s.messages.public.slice(before);
  expect(broadcasts()).toEqual([`${owner} sealed a prediction.`]);
  const card = s.find('dz:prediction:1:seal');
  const guid = card.getGUID();
  reopen();
  expect(stormXml()).toBeFalsy();
  expect(s.find('dz:prediction:1:seal').getGUID()).toBe(guid);
  s.turn(card, 15, 'White');
  expect(card.xml).toBeFalsy();
  s.rotate(card, 15, false, owner, 1);
  expect(visibility(card.xml)).toBe(owner);
  for (const image of ['mark1', 'digit1', 'digit2']) {
    expect(card.xml).toContain(`image="${image}"`);
  }
  s.flush();
  expect(card.xml).toBeFalsy();
  card.zones[0] = privateZone(owner);
  s.rotate(card, 0, true, owner);
  s.flip(card);
  expect(card.is_face_down).toBe(true);
  expect(card.xml).toBeFalsy();
  /*
   * Anyone can flip the card in public. The prediction still belongs to its author, and a previous
   * peek timer cannot clear the face.
   */
  card.zones.splice(0);
  s.rotate(card, 15, false, owner, 1);
  s.flip(card);
  expect(card.is_face_down).toBe(false);
  const nickname = card.data.Nickname as string;
  expect(nickname.startsWith(`${owner} predicted `)).toBe(true);
  expect(nickname).toContain('Blue / Gold');
  expect(nickname.endsWith('turn 12')).toBe(true);
  expect(broadcasts().at(-1)).toContain(nickname);
  const shown = card.xml as string;
  expect(shown).not.toContain('visibility');
  for (const image of ['mark1', 'digit1', 'digit2']) {
    expect(shown).toContain(`image="${image}"`);
  }
  card.UI.setXml('');
  reopen();
  expect(s.find('dz:prediction:1:seal').xml).toBe(shown);
});

test('old dials resume in the picker', () => {
  deal(2, 5);
  const owner = seatPredictor();
  const saved = s.state();
  Object.assign(saved.predictions.rows[0], { choice: 1, turn: 8 });
  for (const kind of ['faction', 'turn']) {
    s.spawnObjectData({ data: { Name: 'backgammon_piece_white', GMNotes: `dz:prediction:1:${kind}` } });
  }
  reopen(JSON.stringify(saved));
  expect(tagged('dz:prediction:')).toBe(false);
  expect(stormXml()).toContain('image="mark1"');
  expect(stormXml()).toContain('Turn 8');
  choose(owner, 'confirm');
  expect(s.find('dz:prediction:1:seal').is_face_down).toBe(true);
});

test('the prediction medallions follow the declaring seat after a reload', () => {
  deal(2, 5, true);
  const emblems: Record<number, string> = { 1: '/obj/emblem/atreides.obj', 2: '/obj/emblem/bene-gesserit.obj' };
  const saved = s.state();
  const steps = saved.opening.steps as Data[];
  expect(steps.slice(0, 2).map((step) => step.id)).toEqual(['first', 'first']);
  const face = (tag: string) => {
    const attachments = Object.values(s.find(tag).getAttachments()) as Data[];
    expect(attachments).toHaveLength(1);
    return attachments[0].gm_notes as string;
  };
  steps.forEach((step, i) => {
    if (step.kind === 'prediction') {
      expect(face(`dz:phase:${i + 1}`)).toBe(emblems[step.seat]);
      step.symbol = '/vector/icon/mentat.svg';
    }
    if (step.kind === 'instruction') {
      expect(face(`dz:phase:${i + 1}`)).toBe('/obj/icon/mentat.obj');
    }
  });
  expect(face('dz:setup:coin')).toBe(emblems[steps[0].seat]);
  saved.inlays.reverse();
  reopen(JSON.stringify(saved));
  seatPredictor();
  steps.slice(0, 2).forEach((step, i) => {
    expect(face('dz:setup:coin')).toBe(emblems[step.seat]);
    expect(face(`dz:phase:${i + 1}`)).toBe(emblems[step.seat]);
    const owner = saved.seats[step.seat - 1] as string;
    expect(panel().getAttribute('visibility')).toBe(owner);
    choose(owner, 'pick1', 'confirm');
    s.flip(s.find('dz:setup:coin'));
  });
});

test('a slow mesh cannot cover the next predictor', () => {
  s = createTestSession(undefined, { host: false });
  s.start();
  const coin = s.spawnObjectData({
    data: { Name: 'backgammon_piece_white', Transform: { posX: 0, posY: 1, posZ: 1 } },
  }) as FakeObject;
  const { Phase } = s.modules();
  Phase.style(tableObject(coin), { symbol: '/obj/emblem/atreides.obj', before: 'traitors' });
  Phase.style(tableObject(coin), { symbol: '/obj/emblem/bene-gesserit.obj', before: 'traitors' });
  s.flush();
  const faces = Object.values(coin.getAttachments()) as Data[];
  expect(faces.map((f) => f.gm_notes)).toEqual(['/obj/emblem/bene-gesserit.obj']);
});

function expectSealClearance(owner: string, count: number, [first, second]: FakeObject[]) {
  const zone = privateZone(owner);
  const hand = (s.game.Hands.getHands() as FakeObject[]).find((o) => o.data.FogColor === owner)!;
  const angle = (zone.getRotation().y * Math.PI) / 180;
  const localOffset = (card: FakeObject, piece: FakeObject): [number, number] => {
    const p = card.getPosition();
    const origin = piece.getPosition();
    const [dx, dz] = [p.x - origin.x, p.z - origin.z];
    return [dx * Math.cos(angle) - dz * Math.sin(angle), dx * Math.sin(angle) + dz * Math.cos(angle)];
  };
  const offset = (card: FakeObject, piece: FakeObject) => localOffset(card, piece).map(Math.abs);
  const where = `${count} seats`;

  /* The native card measures 2.5 by 3.5 inches at full scale. */
  expect(offset(first, second)[1], where).toBeGreaterThan(3.5 * first.getScale().z);
  const scale = s.modules().Tabletop.scale(count) as number;
  for (const card of [first, second]) {
    const [w, h] = [1.25 * card.getScale().x, 1.75 * card.getScale().z];
    const [x, z] = offset(card, zone);
    expect(x + w, where).toBeLessThan(zone.getScale().x / 2);
    expect(z + h, where).toBeLessThan(zone.getScale().z / 2);
    expect(offset(card, hand)[1], where).toBeGreaterThan(h + hand.getScale().z / 2);
    /* A returned card and the traitor deck both use full-size cards. */
    for (const [center, halfWidth] of [
      [-3.48, 1.17],
      [-5.04, 1.25],
    ]) {
      expect(x - w, where).toBeGreaterThan((Math.abs(center) + halfWidth) * scale);
    }
    /* The items case and spice reserve share the leader rail. */
    const [localX, rawZ] = localOffset(card, zone);
    const localZ = rawZ - (zone.getScale().z / 2 - 5.7 * scale);
    expect(localX, where).toBeLessThan(0);
    expect(3.48 * scale - localZ - h, where).toBeGreaterThan(0.9 * scale);
    const wheel = s.find(`dz:wheel:${owner}:advanced`);
    const [wheelX, wheelZ] = offset(card, wheel);
    expect(Math.hypot(Math.max(0, wheelX - w), Math.max(0, wheelZ - h)), where).toBeGreaterThan(
      2.25 * wheel.getScale().x
    );
    for (const piece of [s.find(`dz:dial:${owner}:0`), s.find(`dz:dial:${owner}:1`)]) {
      const [px, pz] = offset(card, piece);
      const clearance = Math.hypot(Math.max(0, px - w), Math.max(0, pz - h));
      expect(clearance, piece.getGMNotes() as string).toBeGreaterThan(piece.getScale().x);
    }
  }
}

describe('two seals clear each other and fit behind the shield', () => {
  test.each([
    [2, 5],
    [6, 6],
    [16, 8],
  ])('%i seats, %i leaders', (count, leaders) => {
    deal(count, leaders);
    const owner = seatPredictor();
    const coin = s.find('dz:setup:coin');
    const buttons = predictionButtons();
    expect(buttons).toHaveProperty(`pick${count}`);
    choose(owner, 'pick1', 'confirm');
    const first = s.find('dz:prediction:1:seal');
    s.flip(coin);
    s.flip(coin);
    const contained = Object.values(s.find('More decks and tokens').data.ContainedObjects) as Data[];
    expect(contained.some((deck) => deck.GMNotes === 'dz:traitors')).toBe(true);
    expect(s.objects().some((piece) => piece.getGMNotes() === 'dz:traitors')).toBe(false);
    choose(owner, `pick${count}`, ...Array<string>(8).fill('plus'));
    s.game.choosePrediction(s.game.Player[owner], '', buttons.confirm);
    expect(stormXml()).toBeTruthy();
    choose(owner, 'confirm');
    expect(first.isDestroyed()).toBe(false);
    const second = s.find('dz:prediction:2:seal');
    finishSetup(s, owner);
    const rows = s.state().predictions.rows as Data[];
    expect(rows.filter((r) => r.sealed).map((r) => [r.turn, r.choice])).toEqual([
      [1, 1],
      [9, count],
    ]);
    expectSealClearance(owner, count, [first, second]);
  });
});
