/* Ported from test-payments.py: loose spice dropped on the faction crests and plates. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleTable } from './battle';
import type { BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';

let t: BattleTable;
let amber: FakeObject;
let blue: FakeObject;
let spiceCase: FakeObject;
let announced: string[];
let whispers: [string, string][];

beforeEach(() => {
  t = createBattleTable();
  amber = t.crest;
  blue = t.s.find('dz:faction:2');
  spiceCase = t.s.find('dz:purse:2');
  t.g.Player.White.steam_id = 'sender';
  announced = [];
  whispers = [];
  t.g.printToAll = (text: string) => announced.push(text);
  t.g.printToColor = (text: string, color: string) => whispers.push([color, text]);
  t.g.Player.White.showOptionsDialog = () => {
    throw new Error('Unexpected payment dialog');
  };
});

afterEach(() => {
  t.s.uninstall();
});

function spice(n = 1) {
  const coin = t.bank.takeObject();
  for (let i = 1; i < n; i += 1) {
    coin.putObject(t.bank.takeObject());
  }
  return coin as FakeObject;
}

const stacks = () => t.s.objects().filter((o) => ((o.memo as string | undefined) ?? '').startsWith('dz:payment:'));
const plates = () => t.s.objects().filter((o) => o.getGMNotes().startsWith('dz:spicePlate:2:'));
const onlyPoint = (piece: FakeObject) => {
  const points = Object.values(piece.getSnapPoints() as Data) as Data[];
  expect(points).toHaveLength(1);
  return points[0]!;
};
const yaw = (rotation: Data) => (Array.isArray(rotation) ? rotation[1] : rotation.y) as number;
const AMBER_TO_BLUE = 'Spice from Amber\nTurn 1 · Battle';

function phase(id: string) {
  const state = t.state();
  state.phaseStep = (state.phases as { id: string }[]).findIndex((row) => row.id === id);
  t.load(state);
}

function placePlates() {
  const state = t.state();
  for (const data of (state.later ?? []) as Data[]) {
    t.s.spawnObjectData({ data });
  }
  delete state.later;
  t.load(state);
}

function nextPlayer() {
  const turns = t.g.Turns;
  const previous = turns.turn_color === 'Red' ? 'Red' : 'White';
  const current = previous === 'Red' ? 'White' : 'Red';
  turns.enable = true;
  turns.turn_color = current;
  t.g.onPlayerTurn(t.g.Player[current], t.g.Player[previous]);
}

test('a guest can flip another crest without cancelling a pending payment', () => {
  phase('spice-collection');
  t.g.Player.Brown.seated = true;
  t.g.onObjectNumberTyped(amber, 'White', 2);
  whispers.length = 0;
  t.s.rotate(amber, 0, true, 'Brown');
  expect(amber.is_face_down).toBe(true);
  expect(whispers).toHaveLength(0);
  expect(amber.xml).toContain('Pay 2');
  expect(amber.xml).toContain('rotation="0 180 180"');
  expect(amber.xml).toContain('visibility="White"');
  t.s.flip(amber);
  expect(amber.is_face_down).toBe(true);
  expect(amber.xml).toBeFalsy();
  t.s.flip(amber);
  expect(amber.is_face_down).toBe(false);
  expect(t.purse.getQuantity()).toBe(10);
});

test('a helper pays from the crest and keeps the amount private until the drop', () => {
  expect(t.g.onObjectNumberTyped(amber, 'Red', 4)).toBe(true);
  expect(amber.xml).toContain('visibility="Red"');
  t.s.dropOn(amber, blue, 'Red');
  expect(announced).toEqual(['Amber paid Blue 4 spice.']);
  expect(t.purse.getQuantity()).toBe(6);
  expect(spiceCase.getQuantity()).toBe(3);
  expect(stacks()).toHaveLength(1);
  const coins = stacks()[0]!;
  expect(coins.getName()).toBe(AMBER_TO_BLUE);
  expect(coins.getQuantity()).toBe(4);
  t.s.dropOn(coins, blue, 'White');
  expect(spiceCase.getQuantity()).toBe(7);
  expect(stacks()).toHaveLength(0);
  expect(announced).toEqual(['Amber paid Blue 4 spice.']);
});

test('a helper can cancel or pay the bank using the same crest', () => {
  t.g.onObjectNumberTyped(blue, 'White', 2);
  t.s.flip(blue);
  expect(blue.is_face_down).toBeFalsy();
  expect(blue.xml).toBeFalsy();
  expect(spiceCase.getQuantity()).toBe(3);
  t.g.onObjectNumberTyped(blue, 'White', 2);
  t.s.dropOn(blue, t.bank, 'White');
  expect(spiceCase.getQuantity()).toBe(1);
  expect(t.purse.getQuantity()).toBe(10);
  expect(announced).toEqual(['Blue paid the bank 2 spice.']);
});

test("another player's drop does not send a private payment prompt", () => {
  t.g.onObjectNumberTyped(amber, 'Red', 3);
  t.s.dropOn(amber, t.bank, 'White');
  expect(amber.xml).toContain('Pay 3');
  expect(t.purse.getQuantity()).toBe(10);
  expect(announced).toHaveLength(0);
  t.s.dropOn(amber, t.bank, 'Red');
  expect(t.purse.getQuantity()).toBe(7);
  expect(announced).toEqual(['Amber paid the bank 3 spice.']);
});

test('helpers can type, cancel and send independently on one crest', () => {
  const prompts = () =>
    Object.fromEntries(
      [...parseXml(amber.xml).documentElement.children].map((line) => [
        line.getAttribute('visibility'),
        line.textContent,
      ])
    );
  t.g.Player.Orange.seated = true;
  t.g.onObjectNumberTyped(amber, 'Red', 2);
  t.g.onObjectNumberTyped(amber, 'Orange', 3);
  expect(prompts()).toEqual({ Red: 'Pay 2', Orange: 'Pay 3' });
  expect(announced).toHaveLength(0);
  whispers.length = 0;
  t.s.rotate(amber, 0, true, 'Red');
  expect(amber.is_face_down).toBeFalsy();
  expect(prompts()).toEqual({ Orange: 'Pay 3' });
  expect(whispers.map(([color]) => color)).toEqual(['Red']);
  t.g.onObjectNumberTyped(amber, 'Red', 4);
  t.s.dropOn(amber, t.bank, 'Orange');
  expect(prompts()).toEqual({ Red: 'Pay 4' });
  expect(t.purse.getQuantity()).toBe(7);
  t.s.dropOn(amber, t.bank, 'Red');
  expect(amber.xml).toBeFalsy();
  expect(t.purse.getQuantity()).toBe(3);
  expect(announced).toEqual(['Amber paid the bank 3 spice.', 'Amber paid the bank 4 spice.']);
});

test("loose spice on another faction's plate keeps the actual sender", () => {
  placePlates();
  t.s.dropOn(spice(), t.s.find('dz:bribes:2'));
  expect(stacks()).toHaveLength(1);
  expect(stacks()[0]!.getName()).toBe(AMBER_TO_BLUE);
  expect(announced).toEqual(['Amber paid Blue 1 spice.']);
  expect(spiceCase.getQuantity()).toBe(3);
});

test('a CHOAM flip and a typed claim both credit the crest', () => {
  phase('choam-charity');
  t.s.rotate(amber, 0, true, 'Red');
  expect(amber.is_face_down).toBeFalsy();
  expect(t.purse.getQuantity()).toBe(11);
  t.g.onObjectNumberTyped(amber, 'Red', 2);
  t.s.flush();
  expect(t.purse.getQuantity()).toBe(13);
  expect(spiceCase.getQuantity()).toBe(3);
  expect(stacks()).toHaveLength(0);
});

test('collecting from the map credits the crest', () => {
  phase('spice-collection');
  const pile = spice(2);
  pile.setPosition([4, 1, 4]);
  t.s.dropOn(amber, pile, 'Red');
  expect(t.purse.getQuantity()).toBe(12);
  expect(spiceCase.getQuantity()).toBe(3);
});

test('no dialog or mode switch, and a helper collects for the recipient after a reload', () => {
  const coins = spice(5);
  t.s.turn(blue, 15, 'Red');
  t.s.dropOn(coins, blue);
  expect(spiceCase.getQuantity()).toBe(3);
  expect(coins.getQuantity()).toBe(5);
  expect(coins.getName()).toBe(AMBER_TO_BLUE);
  expect(coins.getLock()).toBe(false);
  expect(announced).toEqual(['Amber paid Blue 5 spice.']);
  expect(t.purse.getQuantity()).toBe(10);
  const state = t.state();
  state.phaseStep += 1;
  coins.clearContextMenu();
  t.load(state);
  expect(coins.getName()).toBe(AMBER_TO_BLUE);
  const collect = coins.menu['Collect spice'];
  collect('White');
  t.s.flush();
  expect(spiceCase.getQuantity()).toBe(8);
  expect(t.purse.getQuantity()).toBe(10);
  collect('Red');
  t.s.flush();
  expect(spiceCase.getQuantity()).toBe(8);
  expect(coins.isDestroyed()).toBe(true);
  expect(stacks()).toHaveLength(0);
  expect(announced).toEqual(['Amber paid Blue 5 spice.']);
  for (const coin of spiceCase.getData().ContainedObjects as Data[]) {
    expect(coin.Nickname).toBe('Spice');
  }
});

test('concurrent draws and a drop share one pile but keep their receipts', () => {
  for (const amount of [2, 4]) {
    t.g.onObjectNumberTyped(amber, 'White', amount);
    t.s.dropOn(amber, blue, 'White', 0);
  }
  for (const tile of stacks()) {
    t.g.onObjectLeaveContainer(t.purse, tile);
  }
  expect(stacks()).toHaveLength(6);
  expect(stacks().some((o) => o.interactable)).toBe(false);
  t.s.dropOn(spice(3), blue);
  expect(stacks()).toHaveLength(1);
  const pile = stacks()[0]!;
  expect(pile.getQuantity()).toBe(9);
  expect(pile.interactable).toBe(true);
  expect(plates()).toHaveLength(0);
  expect(announced).toEqual([2, 4, 3].map((n) => `Amber paid Blue ${n} spice.`));
  expect(t.purse.getQuantity()).toBe(4);
  expect(spiceCase.getQuantity()).toBe(3);
  t.s.dropOn(pile, blue, 'Red');
  expect(spiceCase.getQuantity()).toBe(12);
});

test('single coins merge across a reload and collecting closes the payment', () => {
  for (let i = 0; i < 3; i += 1) {
    t.s.dropOn(spice(), blue);
  }
  expect(stacks()).toHaveLength(1);
  let stack = stacks()[0]!;
  const memo = stack.memo as string;
  expect(stack.getQuantity()).toBe(3);
  stack.removeTag(memo);
  t.load(t.state());
  expect(stack.hasTag(memo)).toBe(true);
  t.s.dropOn(spice(), blue);
  expect(stacks()).toHaveLength(1);
  stack = stacks()[0]!;
  expect(stack.getQuantity()).toBe(4);
  expect(stack.memo).toBe(memo);
  stack.menu['Collect spice']('Red');
  t.s.flush();
  expect(spiceCase.getQuantity()).toBe(7);
  expect((spiceCase.getData().ContainedObjects as Data[]).some((coin) => coin.Tags?.length)).toBe(false);
  t.s.dropOn(spice(), blue);
  expect(stacks()).toHaveLength(1);
  const single = stacks()[0]!;
  expect(single.memo).not.toBe(memo);
  expect(single.getQuantity()).toBeLessThanOrEqual(1);
  expect(plates()).toHaveLength(0);
});

test('singletons from different turns resist stacking, then fill the first gap', () => {
  placePlates();
  const first = spice();
  const second = spice();
  t.s.dropOn(first, blue);
  nextPlayer();
  t.s.dropOn(second, blue);
  expect(first.getName()).toBe(second.getName());
  expect(first.memo).not.toBe(second.memo);
  expect(first.putObject(second)).toBeUndefined();
  expect(plates()).toHaveLength(1);
  const plate = plates()[0]!;
  expect(plate.interactable).toBe(false);
  expect(plate.getLock()).toBe(true);
  let point = onlyPoint(plate);
  expect(point.rotation_snap).toBe(true);
  expect(yaw(point.rotation)).toBe(180);
  expect(second.hasTag(point.tags[0])).toBe(true);
  expect(first.hasTag(point.tags[0])).toBe(false);
  expect(plate.getPosition().x).toBeCloseTo(second.getPosition().x, 7);
  expect(plate.getPosition().z).toBeCloseTo(second.getPosition().z, 7);
  t.load(t.state());
  expect(plates()).toHaveLength(1);
  first.menu['Collect spice']('Red');
  t.s.flush();
  expect(plate.isDestroyed()).toBe(true);
  const well = t.s.find('dz:bribes:2');
  point = onlyPoint(well);
  expect(second.hasTag(point.tags[0])).toBe(true);
  expect(second.getPosition().x).toBeCloseTo(well.getPosition().x, 7);
  expect(second.getPosition().z).toBeCloseTo(well.getPosition().z, 7);
  second.menu['Collect spice']('Red');
  t.s.flush();
  expect(plates()).toHaveLength(0);
  expect(well.isDestroyed()).toBe(false);
  expect(spiceCase.getQuantity()).toBe(5);
});

test('a displaced payment is pickable even if the landing cannot be confirmed', () => {
  const coin = spice();
  t.s.dropOn(coin, blue, 'White', 0);
  coin.setPosition([7, 1, 7]);
  t.s.flush();
  expect(coin.interactable).toBe(true);
  expect(announced.at(-1)).toContain('Check the transfer');
  coin.menu['Collect spice']('Red');
  t.s.flush();
  expect(spiceCase.getQuantity()).toBe(4);
});

test('a failed merge leaves every coin collectible and warns the players', () => {
  t.g.onObjectNumberTyped(amber, 'White', 2);
  t.s.dropOn(amber, blue, 'White', 0);
  for (const coin of stacks()) {
    coin.putObject = () => undefined;
  }
  t.s.flush();
  expect(announced.at(-1)).toContain('Check the transfer');
  expect(stacks()).toHaveLength(2);
  for (const coin of stacks()) {
    expect(coin.interactable).toBe(true);
    coin.menu['Collect spice']('Red');
  }
  t.s.flush();
  expect(spiceCase.getQuantity()).toBe(5);
  expect(t.purse.getQuantity()).toBe(8);
});

test('collecting or removing a stack frees only its spot', () => {
  const coins = Array.from({ length: 7 }, () => spice());
  for (const coin of coins) {
    nextPlayer();
    t.s.dropOn(coin, blue);
  }
  expect(stacks()).toHaveLength(7);
  expect(plates()).toHaveLength(6);
  t.s.dropOn(spice(), blue);
  expect(stacks()).toHaveLength(7);
  expect(stacks().reduce((sum, o) => sum + Math.max(1, o.getQuantity()), 0)).toBe(8);
  nextPlayer();
  t.g.onObjectNumberTyped(amber, 'White', 3);
  t.s.dropOn(amber, blue);
  expect(t.purse.getQuantity()).toBe(10);
  expect(whispers.at(-1)![1]).toContain('Clear a space');
  const old = coins[2]!.getPosition();
  coins[2]!.setPosition([7, 1, 7]);
  t.g.onObjectNumberTyped(amber, 'White', 3);
  t.s.dropOn(amber, blue);
  expect(stacks()).toHaveLength(8);
  const landed = stacks().find((o) => o.getQuantity() === 3)!;
  expect(landed.memo).not.toBe(coins[2]!.memo);
  expect(landed.getPosition().x).toBeCloseTo(old.x, 7);
  expect(landed.getPosition().z).toBeCloseTo(old.z, 7);
});

test('a direct case drop clears the receipt', () => {
  const coin = spice();
  t.s.dropOn(coin, blue);
  const tag = coin.memo as string;
  coin.addTag('personal');
  expect(t.g.tryObjectEnterContainer(spiceCase, coin)).toBe(true);
  expect(coin.hasTag(tag)).toBe(false);
  expect(coin.hasTag('personal')).toBe(false);
  expect(coin.getName()).toBe('Spice');
  expect(coin.memo).toBeFalsy();
  expect(coin.menu['Collect spice']).toBeUndefined();
});

test('named and tagged spice resets for the bank and the case', () => {
  for (const bag of [t.bank, spiceCase]) {
    for (const count of [1, 3]) {
      const coin = spice(count);
      coin.setName('Side deal');
      coin.setDescription('Agreed last round');
      coin.addTag('personal');
      coin.addTag('old');
      coin.memo = 'note';
      expect(t.g.tryObjectEnterContainer(bag, coin)).toBe(true);
      expect(coin.memo).toBeFalsy();
      expect(Object.keys(coin.getTags())).toHaveLength(0);
      expect(coin.getName()).toBe('Spice');
      expect(coin.data.Description).toBe('');
    }
  }
});

test('the own plate holds spice and the own crest banks it', () => {
  placePlates();
  const plate = t.s.find('dz:bribes:1');
  for (let i = 0; i < 2; i += 1) {
    const coin = spice();
    t.g.onObjectSpawn(coin);
    t.s.dropOn(coin, plate);
  }
  expect(stacks()).toHaveLength(1);
  const pile = stacks()[0]!;
  expect(pile.getQuantity()).toBe(2);
  expect(t.purse.getQuantity()).toBe(10);
  expect(announced).toHaveLength(0);
  expect(pile.use_snap_points).toBe(true);
  let point = onlyPoint(plate);
  expect(point.rotation_snap).toBe(true);
  expect(yaw(point.rotation)).toBe(180);
  expect(pile.hasTag(point.tags[0])).toBe(true);
  t.s.dropOn(pile, amber);
  expect(t.purse.getQuantity()).toBe(12);
  expect(stacks()).toHaveLength(0);
  point = onlyPoint(plate);
  expect(point.tags[0]).toBe('dz:snap:spice');
  const single = spice();
  single.setName('Tip');
  single.addTag('foreign');
  t.s.dropOn(single, amber);
  expect(t.purse.getQuantity()).toBe(13);
  expect(single.getName()).toBe('Spice');
  expect(Object.keys(single.getTags())).toHaveLength(0);
});

test('split tiles keep the menu for the recipient', () => {
  const stack = spice(3);
  t.s.dropOn(stack, blue);
  const tile = stack.takeObject();
  /* TTS copies the source tile's memo onto the newly spawned tile. */
  tile.memo = stack.memo;
  t.g.onObjectSpawn(tile);
  tile.menu['Collect spice']('Red');
  t.s.flush();
  expect(stack.getQuantity()).toBe(2);
  expect(stack.getName()).toBe(AMBER_TO_BLUE);
  expect(spiceCase.getQuantity()).toBe(4);
});

test('a moved hidden zone is skipped', () => {
  const first = spice();
  t.s.dropOn(first, blue);
  const p = first.getPosition();
  first.setPosition([7, 1, 7]);
  t.private.setPosition([p.x + 0.6, 1, p.z]);
  t.private.setScale([1, 3, 1]);
  const second = spice();
  t.s.dropOn(second, blue);
  expect(second.getPosition().x).not.toBe(p.x);
});

test('no transfer from a bystander, or to a private or held crest', () => {
  t.g.Player.Orange.seated = true;
  const coin = spice();
  t.s.dropOn(coin, blue, 'Orange');
  blue.held_by_color = 'Red';
  t.s.dropOn(coin, blue);
  blue.held_by_color = '';
  blue.zones = [t.private];
  t.s.dropOn(coin, blue);
  expect(stacks()).toHaveLength(0);
  expect(coin.isDestroyed()).toBe(false);
  expect(announced).toHaveLength(0);
});
