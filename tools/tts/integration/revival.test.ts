/* Ported from test-revival.py: the revival checklist with real tank splits. */
import { afterEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';
import { staticUrl } from './session';

let r: RevivalTable | undefined;

afterEach(() => {
  r?.s.uninstall();
  r = undefined;
});

function start(rule: string | null = '2 forces', multiple = false, count = 2) {
  r?.s.uninstall();
  r = createRevivalTable();
  return r.start(rule, multiple, count);
}

const troopPile = (t: RevivalTable, tag: string) =>
  t.s.objects().find((o) => o.getGMNotes() === tag && o.getQuantity() === 6)!;
const hiddenFrom = (piece: FakeObject) => Object.values((piece.hidden ?? {}) as Data) as string[];

test('the tanks wait for slow art, then finish after the revival tile', () => {
  r = createRevivalTable((s) => {
    const g = s.game;
    g.Time = {
      get time() {
        return s.now() / 60;
      },
    };
    const spawn = g.spawnObjectData;
    g.spawnObjectData = (params: Data) => {
      const pos = params.data.Transform;
      if (!(pos.posX > 40 && pos.posY < -3 && pos.posZ > 40 && params.data.Locked)) {
        throw new Error('Tank art must spawn locked and out of sight.');
      }
      return spawn(params);
    };
    g.Wait.condition = (action: () => void, ready: () => boolean) => {
      const check = () => (ready() ? action() : s.wait(check, 1));
      check();
    };
  });
  const { s } = r;
  s.session().session.seats = ['White', 'Red'];
  r.play = {
    count: 2,
    tanks: [{ seat: 1 }, { seat: 2 }],
    inlays: [{ seat: 1, color: '#AA1200', emblemObj: '/obj/emblem/atreides.obj' }],
  };
  let completed = 0;
  const raiseTanks = () => r!.modules().Tanks.reveal(playState(r!.play), () => (completed += 1));
  r.modules().Tanks.start(playState(r.play), true);
  r.modules().Revival.phase(playState(r.play));
  const tags = ['dz:tanks:rim', 'dz:tanks:1', 'dz:tanks:2', 'dz:revival:coin'];
  const ids = Object.fromEntries(tags.map((tag) => [tag, s.find(tag).getGUID()]));
  const plate = s.find('dz:revival:coin');
  plate.loading_custom = true;
  raiseTanks();
  s.flush(120);
  expect(completed).toBe(0);
  for (const tag of tags) {
    const piece = s.find(tag);
    expect(piece.getPosition().y, tag).toBeLessThan(-3);
    for (const color of ['White', 'Red', 'Grey', 'Black']) {
      expect(hiddenFrom(piece), tag).toContain(color);
    }
    expect(piece.getLock() && !piece.interactable, tag).toBe(true);
  }
  plate.loading_custom = false;
  s.flush(10);
  expect(hiddenFrom(s.find('dz:tanks:rim'))).toHaveLength(0);
  expect(hiddenFrom(plate)).toContain('Grey');
  s.flush(52);
  expect(completed).toBe(0);
  expect(plate.getPosition().y).toBeLessThan(0.516);
  s.flush();
  expect(completed).toBe(1);
  for (const [tag, guid] of Object.entries(ids)) {
    const piece = s.find(tag);
    expect(piece.getGUID(), tag).toBe(guid);
    expect(piece.getPosition().y).toBeCloseTo(tag === 'dz:revival:coin' ? 0.516 : -0.5, 7);
    expect(hiddenFrom(piece), tag).toHaveLength(0);
    expect(piece.getLock() && !piece.interactable, tag).toBe(true);
  }
  raiseTanks();
  expect(completed).toBe(2);
});

test('the same medal locks and disables between revivals', () => {
  const t = start();
  const medal = t.s.find('dz:revival:coin');
  const guid = medal.getGUID();
  const click = medal.click;
  const single = medal.menu['Revive one troop'];
  t.step(2);
  for (let i = 0; i < 2; i += 1) {
    expect(t.s.find('dz:revival:coin').getGUID()).toBe(guid);
    expect(medal.getLock()).toBe(true);
    expect(medal.interactable).toBe(false);
    expect(medal.tooltip).toBeFalsy();
    expect(Object.keys(medal.menu)).toHaveLength(0);
    expect(medal.button).toBeUndefined();
    expect(medal.data.ColorDiffuse.r).toBe(1);
    click('White');
    single('White');
    t.g.onObjectNumberTyped(medal, 'White', 1);
    t.s.flush();
    expect(t.quantity()).toBe(2);
    t.reload();
  }
  t.step(1);
  expect(t.s.find('dz:revival:coin').getGUID()).toBe(guid);
  expect(medal.getLock()).toBe(false);
  expect(medal.interactable).toBe(true);
  expect(medal.tooltip).toBeTruthy();
  expect(medal.data.ColorDiffuse.r).toBe(1);
  expect(medal.menu['Revive one troop']).toBeDefined();
  t.take();
  expect(t.quantity()).toBe(4);
  t.expectStatus('Taken');
  t.step(2);
  expect(medal.getLock()).toBe(true);
  expect(medal.button).toBeUndefined();
});

test('the locked medal and the wide case share a level rail, and a reload restores the tray colour', () => {
  const t = start();
  t.step(2);
  const left = t.s.find('dz:revival:coin');
  const right = t.dockSharedCase();
  expect(left.getPosition().y).toBeCloseTo(right.getPosition().y, 7);
  for (const [piece, radius] of [
    [left, 19.65],
    [right, 18.795],
  ] as const) {
    const p = piece.getPosition();
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(radius, 7);
    expect(piece.getRotation().y).toBeCloseTo((-Math.atan2(p.x, -p.z) * 180) / Math.PI, 7);
  }
  expect(right.getPosition().x).toBeGreaterThan(-left.getPosition().x);
  expect(left.interactable).toBe(false);
  expect(right.interactable).toBe(true);
  expect(right.data.Name).toBe('Custom_Model_Bag');
  expect(right.data.CustomMesh.TypeIndex).toBe(6);
  expect(right.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/vats/decks.obj'));
  expect(right.data.CustomMesh.ColliderURL).toBe(staticUrl('/obj/vats/decks-collider.obj'));
  for (const key of ['DiffuseURL', 'MaterialIndex', 'CustomShader']) {
    expect(left.data.CustomMesh[key], key).toEqual(right.data.CustomMesh[key]);
  }
  const leftMark = left.data.ChildObjects[0] as Data;
  const rightMark = right.data.ChildObjects[0] as Data;
  expect(leftMark.CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/revival_standalone.obj'));
  expect(rightMark.CustomMesh.MeshURL).toBe(staticUrl('/obj/decal/tarot-deck.obj'));
  expect(leftMark.ColorDiffuse).toEqual(rightMark.ColorDiffuse);
  for (const key of ['ColliderURL', 'TypeIndex', 'MaterialIndex', 'CustomShader', 'CastShadows']) {
    expect(leftMark.CustomMesh[key], key).toEqual(rightMark.CustomMesh[key]);
  }
  for (const key of ['posY', 'scaleY']) {
    expect(leftMark.Transform[key], key).toBe(rightMark.Transform[key]);
  }
  const white = { r: 1, g: 1, b: 1, a: 1 };
  expect(left.data.ColorDiffuse).toEqual(white);
  expect(right.data.ColorDiffuse).toEqual(white);
  left.setColorTint({ r: 120 / 255, g: 134 / 255, b: 135 / 255, a: 1 });
  t.reload();
  expect(left.getGUID()).toBe(t.s.find('dz:revival:coin').getGUID());
  expect(left.data.ColorDiffuse).toEqual(white);
});

test('the tile vetoes drags and only single picks revive the acting player', () => {
  const t = start();
  const { g } = t;
  const tile = t.s.find('dz:revival:coin');
  const troop = t.stock(1, 1)!;
  for (const group of [
    [tile, troop],
    [troop, tile],
  ]) {
    expect(g.onPlayerAction(g.Player.Red, g.Player.Action.PickUp, group)).toBe(false);
  }
  expect(g.onPlayerAction(g.Player.Red, g.Player.Action.FlipOver, [tile])).toBe(true);
  expect(g.onPlayerAction(g.Player.White, g.Player.Action.PickUp, [troop])).toBe(true);
  const drops: string[] = [];
  tile.held_by_color = 'Red';
  tile.drop = () => drops.push(tile.getGUID());
  g.onObjectPickUp('Red', tile);
  expect(drops).toEqual([tile.getGUID()]);
  tile.held_by_color = undefined;
  t.expectStatus('Pending', 2);
  expect(tile.click('Red')).toBe(false);
  t.s.flush();
  t.expectStatus('Taken', 2);
  t.expectStatus('Pending', 1);
  expect([t.quantity(1), t.quantity(2)]).toEqual([2, 4]);
});

test('instant and delayed inputs take one allowance per turn', () => {
  const t = start();
  const medal = t.s.find('dz:revival:coin');
  expect(medal.data.Nickname).toBe('Take my free revival');
  expect(medal.button).toBeUndefined();
  expect(medal.click('White')).toBe(false);
  medal.click('White');
  t.s.flip(medal);
  expect(t.quantity()).toBe(4);
  t.expectStatus('Taken');
  t.expectStatus('Pending', 2);
  t.expectProgress('1 of 2 done');
  expect(medal.menu['Undo revival mark (White)']).toBeUndefined();
  t.expectStatusAfterReload('Taken');
  t.take();
  expect(t.quantity()).toBe(4);
  t.step(2);
  t.step(1);
  t.take();
  expect(t.quantity()).toBe(4);
  t.step(4);
  t.expectStatus('Pending');
  t.s.flip(t.s.find('dz:revival:coin'));
  expect(t.quantity()).toBe(6);
});

test('unknown text does not authorize an automatic count', () => {
  for (const rule of [null, '', 'N/A', '3 forces, or 1 if on a Jihad', 'You may revive unit 00 for free', '2.5']) {
    const t = start(rule);
    t.take();
    expect(t.quantity(), String(rule)).toBe(2);
    t.expectStatus('Pending');
    expect(t.g.onObjectNumberTyped(t.s.find('dz:revival:coin'), 'White', 3)).toBe(true);
    t.s.flush();
    expect(t.quantity()).toBe(5);
    t.expectStatus('Taken');
  }
});

test('flat allowances are bounded by the available troops', () => {
  for (const [rule, expected] of [
    ['2', 2],
    ['1 force/round', 1],
    ['1 free revival', 1],
    ['  2 Troops free to revive. ', 2],
    ['3 free revives', 3],
    ['1 force free; normal total limit 3', 1],
    ['8 troops', 6],
  ] as const) {
    const t = start(rule);
    t.take();
    expect(t.quantity(), rule).toBe(2 + expected);
    t.expectStatus('Taken');
  }
});

test('multiple types require an explicit quantity and use only the selection', () => {
  const t = start(undefined, true);
  t.take();
  expect(t.quantity()).toBe(2);
  const medal = t.s.find('dz:revival:coin');
  t.s.turn(medal, 15);
  expect(t.play.tanks[0].selected).toBe('2');
  expect(t.play.tanks[1].selected).toBe('1');
  expect(t.notice).toBe('Forces 2');
  const selected = troopPile(t, 'dz:troop:1:2');
  expect(selected.highlighted).toBeTruthy();
  t.s.turn(medal, -15, 'Red');
  expect(t.play.tanks[1].selected).toBe('2');
  t.s.turn(medal, -15);
  expect(t.play.tanks[0].selected).toBe('1');
  expect(selected.highlighted).toBeFalsy();
  t.s.turn(medal, 15);
  for (const n of [0, 3, -1, 1.5, 2, 2]) {
    expect(t.g.onObjectNumberTyped(medal, 'White', n)).toBe(true);
    t.s.flush();
    expect(t.quantity(1, 2), String(n)).toBe(n === 2 ? 4 : 2);
  }
  expect(t.quantity()).toBe(2);
});

test('a typed stack chooses its actual type and uses the same claim', () => {
  const t = start(undefined, true);
  const pile = troopPile(t, 'dz:troop:1:2');
  expect(t.play.tanks[0].selected).toBe('1');
  for (const [color, number] of [
    ['Grey', 1],
    ['White', 3],
  ] as const) {
    expect(t.g.onObjectNumberTyped(pile, color, number)).toBe(true);
    t.s.flush();
    t.expectStatus('Pending');
  }
  expect(t.g.onObjectNumberTyped(pile, 'Red', 2)).toBe(true);
  expect(t.g.onObjectNumberTyped(t.s.find('dz:revival:coin'), 'White', 1)).toBe(true);
  t.s.flush();
  expect(t.play.tanks[0].selected).toBe('2');
  expect([t.quantity(), t.quantity(1, 2)]).toEqual([2, 4]);
  expect([t.quantity(2), t.quantity(2, 2)]).toEqual([2, 2]);
  t.expectStatus('Pending', 2);
  t.expectStatus('Taken');
  expect(t.g.onObjectNumberTyped(pile, 'White', 1)).toBe(true);
  t.s.flush();
  expect(t.quantity(1, 2)).toBe(4);
});

test('a lone spectating host can revive a troop without a grey seat', () => {
  const t = start();
  const players = t.g.Player;
  delete players.Grey;
  t.g.Player = new Proxy(players, {
    get: (target, key) => {
      if (key === 'Grey') {
        throw new Error('Grey has no seat');
      }
      return target[key as string];
    },
  });
  players.getSpectators = () => [{ color: 'Grey', host: true, seated: false, steam_id: 'host' }];
  const pile = troopPile(t, 'dz:troop:1:1');
  expect(t.g.onObjectNumberTyped(pile, 'Grey', 1)).toBe(true);
  t.s.flush();
  t.expectStatus('Taken');
  expect(t.quantity()).toBe(3);
});

test('replacing the helper during a split returns the troops', () => {
  const t = start();
  const pile = troopPile(t, 'dz:troop:1:1');
  expect(t.g.onObjectNumberTyped(pile, 'Red', 2)).toBe(true);
  t.g.Player.Red.steam_id = 'new-player';
  t.s.flush();
  expect(pile.getQuantity()).toBe(6);
  expect([t.quantity(1), t.quantity(2)]).toEqual([2, 2]);
  t.expectStatus('Pending');
  t.expectStatus('Pending', 2);
});

test('picking up the selected stack preserves the choice until a turn', () => {
  for (const direction of [15, -15]) {
    const t = start(undefined, true);
    const medal = t.s.find('dz:revival:coin');
    t.s.turn(medal, 15);
    const elite = troopPile(t, 'dz:troop:1:2');
    elite.held_by_color = 'Red';
    t.g.onObjectPickUp('Red', elite);
    t.s.flush();
    expect(t.play.tanks[0].selected).toBe('2');
    expect(t.g.onObjectNumberTyped(medal, 'White', 2)).toBe(true);
    t.s.flush();
    expect([t.quantity(), t.quantity(1, 2)]).toEqual([2, 2]);
    t.expectStatus('Pending');
    t.s.turn(medal, direction);
    expect(t.play.tanks[0].selected).toBe('1');
    expect(t.g.onObjectNumberTyped(medal, 'White', 2)).toBe(true);
    t.s.flush();
    expect([t.quantity(), t.quantity(1, 2)]).toEqual([4, 2]);
    t.expectStatus('Taken');
  }
});

test('a direct count cannot borrow from the other face', () => {
  const t = start();
  const front = troopPile(t, 'dz:troop:1:1');
  const back = front.takeObject();
  back.setRotation([0, 180, 180]);
  t.s.dropOn(back, t.s.find('dz:tanks:1'));
  expect(t.g.onObjectNumberTyped(back, 'White', 2)).toBe(true);
  t.s.flush();
  t.expectStatus('Pending');
  expect(t.notice).toContain('1 troop');
  expect([t.quantity(), front.getQuantity()]).toEqual([2, 5]);
  expect(back.isDestroyed()).toBe(false);
  expect(t.g.onObjectNumberTyped(back, 'White', 1)).toBe(true);
  t.s.flush();
  expect([t.quantity(), front.getQuantity()]).toEqual([3, 5]);
  expect(back.isDestroyed()).toBe(true);
});

test('paid singles follow the medal selection and allow repeats', () => {
  const t = start(undefined, true);
  const medal = t.s.find('dz:revival:coin');
  const one = medal.menu['Revive one troop'];
  t.s.turn(medal, 15);
  for (const amount of [3, 4]) {
    one('White');
    t.s.flush();
    expect([t.quantity(), t.quantity(1, 2)]).toEqual([2, amount]);
  }
  t.expectStatus('Taken');
  t.expectStatus('Pending', 2);
  t.step(2);
  one('White');
  t.s.flush();
  expect(t.quantity(1, 2)).toBe(4);
});

test('a manual single revival prevents another automatic draw', () => {
  const t = start();
  t.s.find('dz:order:1').menu.Pass('White');
  t.expectStatus('Passed');
  const undo = t.s.find('dz:revival:coin').menu['Undo pass (White)'];
  t.s.find('dz:revival:coin').menu['Revive one troop']('White');
  t.s.flush();
  expect(t.quantity()).toBe(3);
  t.expectStatus('Taken');
  undo('White');
  expect(t.s.find('dz:revival:coin').menu['Undo pass (White)']).toBeUndefined();
  t.take();
  expect(t.quantity()).toBe(3);
});
