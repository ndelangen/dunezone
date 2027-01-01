/* Ported from test-battle-stage-reveal.py: what goes public at the reveal and how the battle ends. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { isEmpty } from './auction';
import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';
import { staticUrl } from './session';

let b: BattleStage;

beforeEach(() => {
  b = createBattleStage();
});

afterEach(() => {
  b.s.uninstall();
});

test('the reveal keeps both private wheels in place for the next battle', () => {
  const unexpectedMove = () => {
    throw new Error('A private wheel moved during the battle');
  };
  const moves = ['setPosition', 'setPositionSmooth', 'setRotation', 'setRotationSmooth'];
  for (const wheel of [b.white, b.red]) {
    for (const key of moves) {
      wheel[key] = unexpectedMove;
    }
  }
  b.reveal();
  for (const wheel of [b.white, b.red]) {
    expect(wheel.getLock()).toBe(true);
    expect(wheel.interactable).toBe(false);
  }
  b.flip('control');
  b.expectResult('none');
  for (const [color, wheel] of [
    ['White', b.white],
    ['Red', b.red],
  ] as const) {
    expect(b.pieces(`dz:reveal:${color}:advanced`)).toHaveLength(0);
    expect(wheel.isDestroyed()).toBe(false);
    expect(wheel.getLock()).toBe(true);
    expect(wheel.interactable).toBe(true);
    expect(b.pieces(`dz:plan:${color}:advanced`)).toHaveLength(0);
    expect(b.state().wheels?.[color]).toBeUndefined();
  }
  b.claim();
  b.g.onObjectNumberTyped(b.white, 'White', 7);
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
  expect(b.state().wheels.White.value).toBe(7);
});

function fullPlan() {
  const card = b.s.find('dz:supply:treachery');
  const cardData = JSON.parse(JSON.stringify(card.getData())) as Data;
  const cards = [card, ...Array.from({ length: 3 }, () => b.s.spawnObjectData({ data: structuredClone(cardData) }))];
  const leaders = Array.from({ length: 3 }, (_, i) =>
    b.s.spawnObjectData({
      data: {
        Name: 'Custom_Tile',
        Nickname: `Leader ${i}`,
        GMNotes: 'dz:leader:1',
        CustomImage: { ImageURL: `https://dune.zone/leader-${i}.jpg` },
        Transform: { posX: 0, posY: 1, posZ: 0, scaleX: 0.9, scaleY: 1, scaleZ: 0.9 },
      },
    })
  );
  for (const piece of [...cards, ...leaders]) {
    piece.zones = b.white.zones;
    b.s.dropOn(piece, b.white, 'White');
  }
  return { card: cards, leader: leaders };
}

function expectRevealedGroup(face: FakeObject, kind: string, pieces: FakeObject[]) {
  const positions = new Set<string>();
  for (const piece of pieces) {
    expect(piece.isDestroyed()).toBe(false);
    const pos = piece.getPosition();
    positions.add(`${pos.x.toFixed(3)},${pos.z.toFixed(3)}`);
    expect(Math.abs(pos.x - face.getPosition().x)).toBeLessThan(3);
    expect(Math.abs(pos.z - face.getPosition().z)).toBeLessThan(4);
    if (kind === 'card') {
      expect(piece.memo).toMatch(/^dz:fan:/);
    } else {
      expect(piece.getLock()).toBe(false);
    }
  }
  expect(positions.size).toBe(pieces.length);
}

test('four real cards and three leaders follow the same public wheel', () => {
  b.claim();
  const groups = fullPlan();
  const saved = b.state();
  for (const [kind, pieces] of Object.entries(groups)) {
    const guids = new Set((saved.plans.White as Data[]).filter((e) => e.kind === kind).map((e) => e.guid));
    expect(guids).toEqual(new Set(pieces.map((piece) => piece.getGUID())));
  }
  b.load(saved);
  b.flip('left');
  b.flip('right', 'Red');
  expect(b.state().battle.stage).toBe('revealed');
  const face = b.s.find('dz:reveal:White:advanced');
  for (const [kind, pieces] of Object.entries(groups)) {
    expectRevealedGroup(face, kind, pieces);
  }
});

test('the public art keeps a legacy crest and the current layers only', () => {
  const root = 'https://dune.zone/obj/wheel/';
  const crest = { CustomMesh: { MeshURL: root + 'crest.obj?v=old', DiffuseURL: 'faction.png' }, LuaScript: 'private' };
  const extra = { CustomMesh: { MeshURL: 'https://example.org/crest.obj', DiffuseURL: 'other.png' } };
  b.white.data.ChildObjects = [crest, extra];
  b.red.data.ChildObjects[4] = extra;
  b.reveal();
  const white = b.s.find('dz:reveal:White:advanced').data.ChildObjects as Data[];
  expect(white).toHaveLength(1);
  expect(white[0]!.CustomMesh.MeshURL).toBe(staticUrl('/obj/wheel/crest.obj'));
  expect(white[0]!.CustomMesh.DiffuseURL).toBe('faction.png');
  expect(white[0]!.LuaScript).toBeUndefined();
  const red = b.s.find('dz:reveal:Red:advanced').data.ChildObjects as Data[];
  expect(red).toHaveLength(4);
  ['rim', 'token', 'cheap-hero', 'no-leader'].forEach((name, i) => {
    const source = b.red.data.ChildObjects[i] as Data;
    expect(red[i]!.GMNotes).toBe('dz:wheel-' + name);
    expect(red[i]!.CustomMesh.DiffuseURL).toBe(source.CustomMesh.DiffuseURL);
    expect(red[i]!.ColorDiffuse ?? {}).toEqual(source.ColorDiffuse ?? {});
  });
});

test('the reveal shows both plans and an agreement settles once', () => {
  const active = b.s.find('dz:battleTurn:active').data.Text.Text as string;
  b.prepare();
  b.s.flush(210);
  expect(b.state().battle.stage).toBe('countdown');
  b.expectPrivateCard();
  expect(b.pieces('dz:reveal:White:advanced')).toHaveLength(0);
  expect(b.pieces('dz:reveal:Red:advanced')).toHaveLength(0);
  b.expectBalances(0, 2);
  b.s.flush();
  const play = b.state();
  expect(play.battle.stage).toBe('revealed');
  b.expectPublicCard();
  const displays: Record<string, FakeObject> = {};
  for (const [color, strength] of [
    ['White', '2½'],
    ['Red', '4'],
  ]) {
    const dial = play.wheels[color!];
    expect(dial.revealed).toBeTruthy();
    const found = b.pieces(`dz:reveal:${color}:advanced`);
    expect(found).toHaveLength(1);
    const display = found[0]!;
    displays[color!] = display;
    expect(display.getGUID()).toBe(dial.floating);
    expect(display.getLock()).toBe(true);
    expect(display.xml).toContain(`>${strength}<`);
    expect(Math.abs(display.getPosition().z)).toBeLessThan(25);
  }
  expect(displays.White!.getPosition().x).toBeLessThan(displays.Red!.getPosition().x);
  b.expectBalances(2);
  b.s.dropOn(b.crest, displays.White!);
  b.expectBalances(2);
  expect(displays.White!.xml).toContain('>Paid 2<');
  b.flip('left', 'Red');
  expect(b.sides().left.choice).toBeFalsy();
  expect(b.sides().right.choice).toBe('left');
  b.flip('right');
  expect(b.sides().left.choice).toBe('right');
  expect(b.sides().right.choice).toBe('left');
  b.flip('left');
  b.expectResult('left');
  b.load(b.state());
  b.expectResult('left');
  /* A faction may fight several battles before it passes the turn. */
  expect(b.s.find('dz:battleTurn:active').data.Text.Text).toBe(active);
  expect(isEmpty(b.state().turns.done)).toBe(true);
  b.s.dropOn(b.crest, b.white);
  b.expectBalances(2);
});

test('a reload with a missing station discards both public faces and keeps the card private', () => {
  b.prepare();
  b.s.flush(245);
  const saved = b.state();
  expect(saved.battle.stage).toBe('opening');
  const displays = ['White', 'Red'].map((color) => {
    const found = b.pieces(`dz:reveal:${color}:advanced`);
    expect(found).toHaveLength(1);
    expect(found[0]!.getPosition().y).toBeLessThan(0);
    return found[0]!;
  });
  const privatePosition = { ...b.card.getPosition() };
  b.s.discardCallbacks();
  b.white.destruct();
  const hide = b.card.attachInvisibleHider;
  b.card.attachInvisibleHider = (key: string, enabled: boolean, ...rest: unknown[]) => {
    if (key === 'dz:battle-plan') {
      expect(enabled, 'The private card was exposed during recovery').toBe(true);
    }
    return hide(key, enabled, ...rest);
  };
  b.load(saved);
  const play = b.state();
  expect(play.battle.stage).toBe('preparing');
  ['White', 'Red'].forEach((color, i) => {
    expect(displays[i]!.isDestroyed()).toBe(true);
    expect(b.pieces(`dz:reveal:${color}:advanced`)).toHaveLength(0);
    expect(play.wheels[color].opening).toBeFalsy();
    expect(play.wheels[color].revealed).toBeFalsy();
  });
  expect(Object.values(b.sides()).some((side) => side.ready)).toBe(false);
  expect(play.plans.White[0].guid).toBe(b.cardGuid);
  expect(b.pieces('dz:supply:treachery').map((o) => o.getGUID())).toEqual([b.cardGuid]);
  expect({ ...b.card.getPosition() }).toEqual(privatePosition);
  expect(Object.values(b.card.hiders!['dz:battle-plan'] as Record<string, string>)).toContain('Red');
  expect(b.card.getLock()).toBe(false);
  expect(b.card.interactable).toBe(true);
});

test('a reload during the launch reveals the card once', () => {
  b.prepare();
  b.s.flush(245);
  const play = b.state();
  expect(play.battle.stage).toBe('opening');
  b.expectPrivateCard();
  const found = b.pieces('dz:reveal:White:advanced');
  expect(found).toHaveLength(1);
  const display = found[0]!;
  expect(display.getPosition().y).toBeLessThan(0);
  expect(display.interactable).toBe(false);
  b.s.discardCallbacks();
  b.load(play);
  expect(b.state().battle.stage).toBe('revealed');
  expect(b.pieces('dz:reveal:White:advanced')).toHaveLength(1);
  expect(display.isDestroyed()).toBe(false);
  expect(display.getPosition().y).toBeGreaterThan(0);
  b.expectPublicCard();
  expect(b.pieces('dz:supply:treachery')).toHaveLength(1);
  b.flip('control');
  b.expectResult('none');
});

test('a reload during the launch finds the card before TTS indexes it', () => {
  b.prepare();
  b.s.flush(245);
  const play = b.state();
  expect(play.battle.stage).toBe('opening');
  b.s.discardCallbacks();
  const lookup = b.g.getObjectFromGUID;
  b.g.getObjectFromGUID = (guid: string) => (guid === b.cardGuid ? undefined : lookup(guid));
  b.load(play);
  expect(b.state().battle.stage).toBe('revealed');
  b.expectPublicCard();
  expect(b.card.getPosition().y).toBeGreaterThan(0);
});

test('a reload restores the public strength and payment on the same display', () => {
  b.reveal();
  const display = b.s.find('dz:reveal:White:advanced');
  display.UI.setXml('');
  b.load(b.state());
  expect(b.pieces('dz:reveal:White:advanced')).toHaveLength(1);
  expect(display.isDestroyed()).toBe(false);
  expect(display.xml).toContain('>2½<');
  expect(b.white.getLock()).toBe(true);
  expect(b.white.interactable).toBe(false);
  expect(b.pieces('dz:supply:treachery')).toHaveLength(1);
  b.s.dropOn(b.crest, display);
  b.expectBalances(2);
  expect(display.xml).toContain('>Paid 2<');
});

test('both can call no winner', () => {
  b.reveal();
  b.flip('none', 'Red');
  expect(b.sides().right.choice).toBe('none');
  b.flip('none');
  b.expectResult('none');
});

test('the resolve uses the only call', () => {
  b.reveal();
  b.turn('right', -15);
  expect(b.sides().left.choice).toBe('right');
  const messages: [string, unknown][] = [];
  b.g.printToAll = (text: string, color?: unknown) => messages.push([text, color]);
  b.flip('control', 'Red');
  b.expectResult('right');
  const [announcement, color] = messages.at(-1)!;
  expect(announcement).toContain('Hill');
  expect(announcement).toContain('Blue');
  /* TTS rejects a number as a chat colour, as the old Lua passed gsub's count. */
  expect(typeof color).not.toBe('number');
});

test('a resolve with conflicting calls has no winner', () => {
  b.reveal();
  b.flip('right');
  b.turn('left', 15, 'Red');
  expect(b.sides().left.choice).toBe('right');
  expect(b.sides().right.choice).toBe('left');
  b.flip('control');
  b.expectResult('none');
});
