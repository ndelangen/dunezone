/* Ported from test-shield.py: shield menus, private readers and save restoration in a two-player game. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession } from './session';
import type { TestSession } from './session';

let s: TestSession;
let bookcase: FakeObject;
let shield: FakeObject;
let other: FakeObject;

beforeEach(() => {
  s = createTestSession();
  /* A menu entry may be added once per clear. */
  const spawn = s.game.spawnObjectData;
  s.game.spawnObjectData = (params: Data) => {
    const o = spawn(params) as FakeObject;
    o.addContextMenuItem = (name: string, callback: unknown) => {
      if (o.menu[name]) {
        throw new Error(`The menu already has ${name}.`);
      }
      o.menu[name] = callback;
    };
    return o;
  };
  const picks = ['a', 'b'].map((letter, i) => ({ id: letter.repeat(32), seat: i + 1, ready: false }));
  load({ stage: 'swap', count: 2, rule: 'kiss', picks });
  const { game } = s;
  game.Player.Red.seated = true;
  game.Player.Red.steam_id = 'guest';
  game.onPlayerChangeColor('Red');
  s.flip(s.find('dz:swap:crest:1'));
  s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
  bookcase = s.find('dz:items:1');
  shield = s.find('dz:shield:1');
  other = s.find('dz:shield:2');
});

afterEach(() => {
  s.uninstall();
});

function load(state: Data) {
  s.load(JSON.stringify(state));
}

const hidden = (o: FakeObject) => Object.values(o.hidden ?? {});
const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as Data;

test('either player can open the bidder from any current case', () => {
  const opened: [number, string][] = [];
  s.modules().Decks.openBidder = (play: Data, color: string) => {
    opened.push([play.count, color]);
    return true;
  };
  const white = bookcase.menu['Open bidder'];
  const red = s.find('dz:items:2').menu['Open bidder'];
  white('Red');
  red('White');
  expect(opened).toEqual([
    [2, 'Red'],
    [2, 'White'],
  ]);
  opened.length = 0;
  white('White');
  red('Red');
  expect(opened).toEqual([
    [2, 'White'],
    [2, 'Red'],
  ]);

  s.game.onLoad(s.save());
  s.flush();
  opened.length = 0;
  white('White');
  expect(opened).toEqual([]);
  bookcase.menu['Open bidder']('White');
  expect(opened).toEqual([[2, 'White']]);
});

test('an old shield stops casting shadows once and keeps its menu', () => {
  const mesh = shield.data.CustomMesh;
  mesh.CastShadows = true;
  shield.getCustomObject = () => ({ cast_shadows: mesh.CastShadows });
  shield.setCustomObject = (options: Data) => {
    mesh.CastShadows = options.cast_shadows;
  };
  for (let i = 0; i < 2; i += 1) {
    load(s.state());
    expect(shield.data.CustomMesh.CastShadows).toBe(false);
    expect(shield.reloads).toBe(1);
  }
  shield.menu['Hide this shield']('White');
  expect(shield.getPosition().y).toBeLessThan(0);
});

test('an old shield keeps the faction details and points to the case', () => {
  shield.setDescription(
    'Drop your faction token here for your sheet or your lamp for this step.\n' +
      'Right-click your lamp to hide or show shields.\nLeader\nStart here.'
  );
  load(s.state());
  const description = shield.data.Description as string;
  expect(description).not.toContain('lamp');
  expect(description).toContain('Worthless');
  expect(description.endsWith('Leader\nStart here.')).toBe(true);
});

test("either player can lower an occupied seat's shield", () => {
  const mesh = shield.data.CustomMesh;
  expect(mesh.CastShadows).toBe(false);
  expect(mesh.MeshURL).toBe('https://dune.zone/api/tts/v1/shield.obj');
  expect(mesh.ColliderURL).toBe((mesh.MeshURL as string).replace('/shield.obj', '/shield-foot.obj'));
  bookcase.menu['Lower this shield']('Red');
  expect(shield.getPosition().y).toBeLessThan(0);
  expect(other.getPosition().y).toBeCloseTo(0.51, 7);
  other.menu['Hide this shield']('White');
  expect(other.getPosition().y).toBeLessThan(0);
  bookcase.menu['Raise this shield']('Red');
  expect(shield.getPosition().y).toBeCloseTo(0.51, 7);
  expect(other.getPosition().y).toBeLessThan(0);
});

test('the case restores the shield after a reload', () => {
  const original = copy(shield.getPosition());
  shield.menu['Hide this shield']('White');
  const state = s.state();
  expect(state.hiddenShields['1']).toBeTruthy();
  expect(shield.getLock()).toBeTruthy();
  expect(shield.interactable).toBeFalsy();
  expect(hidden(shield)).toHaveLength(18);
  bookcase.clearContextMenu();
  shield.setPosition([original.x, 0.51, original.z]);
  load(state);
  expect(shield.getPosition().y).toBeLessThan(0);
  bookcase.menu['Raise this shield']('White');
  expect(copy(shield.getPosition())).toEqual(original);
  expect(shield.getLock()).toBeTruthy();
  expect(shield.interactable).toBeTruthy();
  expect(hidden(shield)).toHaveLength(0);
});

test('the private view respects lowered shields', () => {
  bookcase.menu['Toggle shields for me']('White');
  expect(hidden(shield)).toEqual(['White']);
  expect(hidden(other)).toEqual(['White']);
  other.menu['Hide this shield']('Red');
  load(s.state());
  expect(hidden(shield)).toEqual(['White']);
  bookcase.menu['Toggle shields for me']('White');
  expect(hidden(shield)).toHaveLength(0);
  expect(other.getPosition().y).toBeLessThan(0);
  expect(hidden(other)).toHaveLength(18);
});

test('territory names follow the player who clicked the case', () => {
  const toggle = 'Toggle territory names for me';
  bookcase.menu[toggle]('Red');
  expect(s.state().hiddenNameViews).toEqual({ Red: true });
  s.find('dz:items:2').menu[toggle]('Red');
  expect(Object.keys(s.state().hiddenNameViews ?? {})).toHaveLength(0);
});

test("any case toggles only the clicker's view and keeps the book menu", () => {
  const toggle = 'Toggle shields for me';
  bookcase.menu[toggle]('Red');
  for (const screen of [shield, other]) {
    expect(hidden(screen)).toEqual(['Red']);
    expect(screen.getPosition().y).toBeGreaterThan(0);
  }
  const actions = ['Open bidder', 'Toggle rulebooks', 'Toggle table guide', 'Lower this shield', toggle];
  expect(Object.keys(bookcase.menu)).toEqual(expect.arrayContaining(actions));
  bookcase.clearContextMenu();
  load(s.state());
  expect(hidden(other)).toEqual(['Red']);
  expect(Object.keys(bookcase.menu)).toEqual(expect.arrayContaining(actions));
  s.find('dz:items:2').menu[toggle]('Red');
  for (const screen of [shield, other]) {
    expect(hidden(screen)).toHaveLength(0);
  }
});

test('lowering keeps the readers and private zones', () => {
  const zones = () =>
    Object.fromEntries(
      s
        .objects()
        .filter((o) => o.getGMNotes() === 'dz:private')
        .map((o) => [o.getGUID(), copy(o.data.Transform)])
    );
  const before = zones();
  expect(Object.keys(before)).toHaveLength(2);
  const at = shield.getPosition();
  bookcase.menu['Lower this shield']('White');
  const token = s.find('dz:faction:1');
  token.setPosition([at.x, 1, at.z]);
  s.game.onObjectDrop('White', token);
  bookcase.menu['Toggle table guide']('White');
  s.flush();
  const [sheet, guide] = [s.find('dz:sheet:shield:1'), s.find('dz:reader:1')];
  bookcase.menu['Raise this shield']('White');
  expect(zones()).toEqual(before);
  for (const page of [sheet, guide]) {
    expect(page.isDestroyed()).toBe(false);
    expect(hidden(page)).toContain('Red');
    expect(hidden(page)).not.toContain('White');
  }
});
