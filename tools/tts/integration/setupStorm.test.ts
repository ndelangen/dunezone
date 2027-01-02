/* Ported from setup_storm.py: the weather and first storm controls, including saves from earlier releases. */
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { parseXml } from './auction';
import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { positionXyz, SETUP_COIN } from './setupFixtures';
import { createSetupTable } from './setupTable';
import type { SetupTable } from './setupTable';

const SHOW_PROMPTS = 'Show storm prompts';
const PLACE_RANDOM = 'Place storm at random';
const PLACE_STORM = 'Place the storm';
const STORM_MARKER = 'dz:storm';

let t: SetupTable;

beforeEach(() => {
  t = createSetupTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const tags = () => t.s.objects().map((o) => o.getGMNotes() as string);
const reloadWith = (saved: Data | string) => {
  t.interrupt();
  t.load(typeof saved === 'string' ? saved : JSON.stringify(saved));
  t.s.flush();
};
const phaseIndex = (saved: Data, id: string) => (saved.phases as Data[]).findIndex((phase) => phase.id === id);

test('the weather coin matches the phase disc and returns to the weather station', () => {
  t.expectDeal();
  const saved = t.s.state();
  saved.opening.index = saved.opening.steps.length + 1;
  saved.phaseStep = phaseIndex(saved, 'spice-blow');
  reloadWith(saved);
  const control = find(SETUP_COIN);
  const disc = find(`dz:phase:${saved.phaseStep + 1}`);
  expect(control.data.Name).toBe('backgammon_piece_white');
  expect(control.getScale()).toEqual(disc.getScale());
  expect(control.data.ColorDiffuse).toEqual(disc.data.ColorDiffuse);
  expect(control.getAttachments()[0].gm_notes).toBe(disc.getAttachments()[0].gm_notes);
  expect(control.getRotation().y).toBe(-45);
  const home = { ...control.getPosition() };
  t.s.turn(control, 15);
  expect(t.s.state().weather.second).toBe(true);
  expect(control.getPosition()).toEqual(home);
  expect(control.getRotation().y).toBe(-45);
  control.destruct();
  t.s.flush();
  expect(find(SETUP_COIN).getPosition()).toEqual(home);
  expect(t.s.state().weather.second).toBe(true);
  t.s.turn(disc, 15);
  expect(tags()).not.toContain(SETUP_COIN);
});

test('a reload replaces the legacy relief and captions with one medallion', () => {
  t.expectDeal();
  find(SETUP_COIN).destruct();
  const spawn = (data: Data) => t.g.spawnObjectData({ data }) as FakeObject;
  const oldCoin = spawn({ Name: 'backgammon_piece_white', GMNotes: SETUP_COIN });
  oldCoin.addAttachment(
    spawn({
      Name: 'Custom_Model',
      GMNotes: '/obj/icon/traitor.obj',
      CustomMesh: { MeshURL: 'https://dune.zone/obj/icon/traitor.obj' },
      Transform: { scaleX: 0.0117, scaleZ: 0.0117 },
    })
  );
  const legacy = spawn({ Name: 'Custom_Model', GMNotes: SETUP_COIN });
  const oldTitle = spawn({ Name: '3DText', GMNotes: 'dz:setup:title' });
  const oldHint = spawn({ Name: '3DText', GMNotes: 'dz:setup:hint' });
  let first: string | undefined;
  for (let i = 0; i < 2; i += 1) {
    reloadWith(t.s.save());
    expect(oldCoin.isDestroyed()).toBe(true);
    expect(oldTitle.isDestroyed()).toBe(true);
    expect(oldHint.isDestroyed()).toBe(true);
    const controls = t.s.objects().filter((o) => o.getGMNotes() === SETUP_COIN);
    expect(controls).toHaveLength(1);
    const control = controls[0]!;
    if (first !== undefined) {
      expect(control.getGUID()).toBe(first);
    }
    first = control.getGUID() as string;
    expect(legacy.isDestroyed()).toBe(true);
    expect(control.data.Name).toBe('backgammon_piece_white');
    expect(control.getScale()).toEqual(find('dz:phase:1').getScale());
    expect(control.getAttachments()).toHaveLength(1);
    expect(control.getAttachments()[0].gm_notes).toBe('/obj/icon/traitor.obj');
    expect(control.data.Nickname).toContain('Deal 4 traitors');
    expect(control.menu['Flip to continue']).toBeDefined();
  }
});

function saveAtStorm() {
  t.expectDeal();
  t.g.Player.Red.seated = true;
  const tile = find(SETUP_COIN);
  const steps = t.opening().steps.length as number;
  for (let i = 1; i < steps; i++) {
    t.s.turn(tile, 15);
  }
  expect(t.s.ui.xml).toContain('stormPad_Red');
  t.g.UI.getXml = () => t.s.ui.xml;
  t.g.UI.show = vi.fn();
  return t.s.save();
}

function expectActiveDials() {
  const xml = parseXml(t.s.ui.xml);
  for (const color of ['White', 'Red']) {
    const pad = xml.getElementById('stormPad_' + color)!;
    expect(pad.getAttribute('visibility')).toBe(color);
    expect(pad.getAttribute('active')).not.toBe('false');
  }
  expect(t.g.UI.show).not.toHaveBeenCalled();
}

test('a reload with both players seated restores active storm dials', () => {
  const saved = saveAtStorm();
  t.s.ui.xml = '';
  reloadWith(saved);
  t.s.runTable();
  expectActiveDials();
  answerStorm(t.s);
  expect(t.opening().spinning).toBe(true);
});

test('a reload clears saved dials until the second player returns', () => {
  const saved = saveAtStorm();
  t.g.Player.Red.seated = false;
  reloadWith(saved);
  t.s.runTable();
  expect(t.s.ui.xml).toBeFalsy();
  const writes = vi.spyOn(t.g.UI, 'setXml');
  t.g.Player.Red.seated = true;
  t.s.runTable(2);
  expect(writes).toHaveBeenCalledTimes(1);
  expectActiveDials();
});

test('missing storm controls keep the choices and finish one spin', () => {
  t.expectDeal();
  t.g.Player.Red.seated = true;
  const saved = t.s.state();
  const last = saved.opening.steps.length as number;
  saved.opening.index = last;
  reloadWith(saved);
  const confirm = (color: string) => {
    const button = new RegExp(`id="(storm_\\d+_${color}_confirm)"`).exec(t.s.ui.xml as string)![1];
    t.g.chooseStormNumber(t.g.Player[color], '', button);
  };
  confirm('White');
  const pending = t.s.ui.xml;
  find(SETUP_COIN).destruct();
  t.s.flush(5);
  expect(t.s.ui.xml).toBe(pending);
  expect(Object.keys(find(SETUP_COIN).menu)).toContain(SHOW_PROMPTS);
  find('Storm').destruct();
  confirm('Red');
  t.s.flush(30);
  expect(t.opening().spinning).toBe(true);
  expect(find('Storm').getLock()).toBe(true);
  find(SETUP_COIN).destruct();
  find(STORM_MARKER).destruct();
  find('Storm').destruct();
  t.s.flush(6);
  expect(t.opening().spinning).toBe(true);
  expect(find('Storm').getLock()).toBe(true);
  const angle = find(STORM_MARKER).getRotation().y;
  t.s.flush(1);
  expect(find(STORM_MARKER).getRotation().y).toBeLessThan(angle);
  t.s.flush(400);
  const result = t.s.state();
  expect(result.opening.index).toBe(last + 1);
  expect(result.storm).toBe((((saved.storm - 20) % 18) + 18) % 18);
  expect(find(STORM_MARKER).getRotation().y).toBe(result.storm * 20);
  expect(find('Storm').getLock()).toBeFalsy();
  expect(tags()).not.toContain(SETUP_COIN);
});

test('only the two private storm choices can finish the setup', () => {
  /* The storm prompt is a stand-in that records who asks for it and finishes when told. */
  let prompts = 0;
  let starts = 0;
  let requested: string | undefined;
  let placed = 0;
  let complete: (() => void) | undefined;
  const m = () => t.s.modules();
  const canAdvance = () => m().Opening.canAdvance(t.s.session().session.state.play!, 'White') as boolean;
  const target = () => m().Phase.setupSpot(t.s.session().session.state.play!) as number[] | undefined;
  const restore = (snapshot: Data) => {
    t.interrupt();
    t.s.start();
    const firstStorm = m().FirstStorm;
    firstStorm.start = (play: Data, medal: FakeObject, done: () => void) => {
      expect(medal.getLock()).toBeFalsy();
      expect(play.opening.steps[play.opening.index - 1].kind).toBe('storm');
      const [pos, spot] = [medal.getPosition(), m().Phase.setupSpot(playState(play)) as number[]];
      expect([pos.x, pos.z]).toEqual([spot[0], spot[2]]);
      prompts += 1;
      complete = () => {
        medal.setLock(false);
        done();
      };
    };
    firstStorm.again = (_: Data, color: string) => {
      requested = color;
    };
    firstStorm.place = () => {
      placed += 1;
      return 2;
    };
    const events = t.s.session().events as Data;
    const begin = events.beginPlay;
    events.beginPlay = (play: Data) => {
      starts += 1;
      return begin(play);
    };
    t.g.onLoad(JSON.stringify(snapshot));
    t.s.flush();
  };

  t.expectDeal();
  const saved = t.s.state();
  const opening = saved.opening;
  opening.index = opening.steps.length - 1;
  const final = opening.steps.at(-1);
  expect(final.kind).toBe('storm');
  Object.assign(final, { title: 'Random storm', text: 'Flip for a random sector. Turn to skip.' });
  saved.phaseStep = phaseIndex(saved, 'bidding');
  restore(saved);

  expect(prompts).toBe(0);
  const tile = find(SETUP_COIN);
  const skip = tile.menu['Skip this step'];
  t.s.turn(tile, 15);
  expect(prompts).toBe(1);
  expect(tile.data.Nickname).toContain(PLACE_STORM);
  expect(find('dz:phase:title').data.Text.Text).toContain(PLACE_STORM);
  expect(tile.data.Description).toContain('0 to 20');
  expect(tile.data.Description).toContain('private');
  expect(tile.data.Description).not.toContain('Turn to skip');
  expect(Object.keys(tile.menu)).toEqual([SHOW_PROMPTS, PLACE_RANDOM]);
  expect(tile.getLock()).toBeFalsy();
  expect(starts).toBe(0);
  expect(canAdvance()).toBeFalsy();
  skip('White');
  t.s.flush();
  expect(requested).toBeUndefined();
  tile.menu[SHOW_PROMPTS]('Red');
  expect(requested).toBe('Red');
  requested = undefined;
  t.s.flip(tile);
  expect(requested).toBe('White');
  expect(placed).toBe(0);
  t.s.turn(tile, 15);
  expect(placed).toBe(1);
  t.s.flush(20);
  expect(tile.getRotation().y).toBe(0);
  tile.menu[PLACE_RANDOM]('White');
  expect(placed).toBe(2);
  expect(prompts).toBe(1);
  expect(starts).toBe(0);

  const pending = t.s.state();
  expect(pending.storm).toBe(saved.storm);
  expect(pending.opening.index).toBe(opening.steps.length);
  expect(pending.opening.steps.at(-1).title).toBe(PLACE_STORM);
  restore(pending);
  expect(prompts).toBe(2);
  expect(canAdvance()).toBeFalsy();
  const coin = find(SETUP_COIN);
  coin.setPosition({ x: -9, y: 2, z: 1 });
  t.g.onObjectDrop('White', coin);
  expect(positionXyz(coin)).toEqual(Array.from(target()!));
  expect(coin.getRotation().y).toBe(0);
  const again = coin.menu[SHOW_PROMPTS];
  complete!();
  complete!();
  t.s.flush();
  expect(starts).toBe(1);
  expect(canAdvance()).toBe(true);
  requested = undefined;
  again('White');
  expect(requested).toBeUndefined();
  const active = t.s.state();
  expect(active.opening.index).toBe(opening.steps.length + 1);
  expect(target()).toBeUndefined();
  restore(active);
  expect(starts).toBe(1);
  expect(prompts).toBe(2);
  expect(t.s.state().phaseStep).toBe(active.phaseStep);
});
