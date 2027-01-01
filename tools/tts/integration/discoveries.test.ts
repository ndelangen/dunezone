/* Ported from test-discoveries.py: deal the selected ruleset's Tech and Discovery tokens. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { staticUrl } from './session';
import { createSuppliesTable } from './supplies';
import type { SuppliesTable } from './supplies';

const IMAGES = 'https://dune.zone/api/tts/v1/images';

let t: SuppliesTable;

beforeEach(() => {
  t = createSuppliesTable();
});

afterEach(() => {
  t.uninstall();
});

function token(name: string, back?: string, kind = 'token-disc', version = 1): Data {
  const family = kind === 'token-tech' ? 'gear-tokens' : 'round-tokens';
  const front = `/published/${family}/${name}/token.jpg`;
  return {
    asset: { type: kind, id: name, slug: name, name, data: { physicalSize: 1 } },
    front,
    back: back ? `/published/${family}/${back}.back/token.jpg?v=${version}` : front,
    backMode: back ? 'reference' : 'same',
    count: 1,
  };
}

function tokenStack(item: Data, copies: number, size = 1): Data {
  return { ...item, asset: { ...item.asset, data: { physicalSize: size } }, count: copies };
}

function supply(slot: string, item: Data) {
  const asset = item.asset;
  t.slots.push({ slot, asset });
  t.data[`assets/${asset.type}/${asset.slug}`] = item;
}

function bundle(slot: string, ...members: Data[]) {
  const asset = { type: 'bundle', name: slot, slug: slot.toLowerCase(), id: slot };
  supply(slot, { asset, members });
}

const objects = () => t.s.objects();
const find = (tag: string) => t.s.find(tag);

function deal({ vote = false } = {}) {
  const faction = t.data['factions/' + 'a'.repeat(32)].data;
  faction.extraPhases = (faction.extraPhases as Data[]).filter((step) => vote && step.id === 'vote');
  t.begin();
  find('dz:map');
  return objects().filter((o) => o.getGMNotes().startsWith('dz:draw:'));
}

function reload(saved: Data) {
  t.s.discardCallbacks();
  t.g.onLoad(JSON.stringify(saved));
  t.s.flush();
}

function ready() {
  for (const seat of [1, 2]) {
    t.s.flip(find(`dz:order:${seat}`));
  }
}

function openStorm() {
  ready();
  t.g.Player.Red.seated = true;
  t.s.flip(find('dz:setup:coin'));
}

function finishStorm() {
  answerStorm(t.s);
  t.s.flush();
  t.g.Player.Red.seated = false;
}

function expectStowed(piece: FakeObject) {
  expect(piece.getPosition().y).toBeLessThan(0);
  expect(piece.getLock()).toBe(true);
  expect(piece.interactable).toBeFalsy();
  const hidden = Object.values(piece.hidden as Data);
  for (const color of ['Grey', 'Black', 'White', 'Red']) {
    expect(hidden).toContain(color);
  }
}

function expectCase(bag: FakeObject, height = 0.516) {
  expect(bag.getPosition().y).toBeCloseTo(height, 7);
  expect(bag.getLock()).toBe(true);
  expect(bag.interactable).not.toBe(false);
  expect(Object.keys(bag.hidden ?? {})).toHaveLength(0);
}

function expectSlotPosition(piece: FakeObject, index: number, height = 0.516) {
  /* The deck case itself can be absent when no tokens are in play. */
  const middle = 0.61 + Math.asin(0.06 / 19.65) + 0.113;
  const p = piece.getPosition();
  expect(p.y).toBeCloseTo(height, 7);
  expect(Math.hypot(p.x, p.z)).toBeCloseTo(20.505, 7);
  expect(Math.atan2(p.x, -p.z)).toBeCloseTo(middle + ((index - 2) * 0.226) / 3, 7);
}

/* Older saves have a loose token with no record of a player draw. */
function legacyToken(bag: FakeObject) {
  const piece = bag.takeObject();
  piece.setPosition([3, 0.7, -2]);
  piece.setLock(false);
  return piece;
}

const contents = (o: FakeObject) => Object.values(o.data.ContainedObjects) as Data[];

test('all draw cases are available before the opening storm', () => {
  bundle('discovery', token('shrine', 'hiereg'), token('stash', 'smuggler'));
  bundle('techToken', tokenStack(token('customs', undefined, 'token-tech'), 2));
  const cases = deal();
  expect(cases).toHaveLength(3);
  cases.forEach((bag) => expectCase(bag));
  const discovery = find('dz:draw:discovery:1');
  const drawn = discovery.takeObject();
  t.g.onObjectLeaveContainer(discovery, drawn);
  drawn.setPosition([3, 0.7, -2]);
  reload(t.s.state());
  expect(drawn.is_face_down).toBe(true);
  expect({ ...drawn.getPosition() }).toEqual({ x: 3, y: 0.7, z: -2 });
  expect(discovery.getQuantity()).toBe(0);
  openStorm();
  cases.forEach((bag) => expectCase(bag));
  finishStorm();
  cases.forEach((bag) => expectCase(bag));
});

test('an extra phase delays only legacy loose discoveries', () => {
  bundle('discovery', token('shrine', 'hiereg'), token('stash', 'smuggler'));
  const cases = deal({ vote: true });
  const loose = legacyToken(cases[0]!);
  reload(t.s.state());
  openStorm();
  finishStorm();
  const vote = find('dz:phase:1');
  t.s.turn(vote, 15);
  cases.forEach((bag) => expectCase(bag));
  expectStowed(loose);
  ready();
  t.s.turn(vote, 30);
  expect(loose.getPosition().y).toBeCloseTo(0.7, 7);
  cases.forEach((bag) => expectCase(bag));
  t.s.turn(find('dz:phase:3'), -15);
  const saved = t.s.state();
  expect(saved.phaseStep).toBe(0);
  reload(saved);
  expect(loose.getPosition().y).toBeCloseTo(0.7, 7);
  cases.forEach((bag) => expectCase(bag));
});

test('an interrupted deal spawns below the table and recovers the original height', () => {
  t.data['factions/' + 'a'.repeat(32)].data.rules.treacheryCount = 1;
  supply('discovery', token('shrine', 'hiereg'));
  const [first] = deal();
  const [y, , , x, z] = JSON.parse((first!.memo as string).replace(/^dz:stowed:/, '')) as number[];
  const data = structuredClone(first!.data) as Data;
  first!.destruct();
  const saved = t.s.state();
  Object.assign(data.Transform, { posX: x, posY: y, posZ: z });
  saved.queue = [data];
  const spawned: number[] = [];
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: Data) => {
    if (params.data.GMNotes === data.GMNotes) {
      spawned.push(params.data.Transform.posY);
    }
    return spawn(params);
  };
  reload(saved);
  expect(spawned).toHaveLength(1);
  expect(spawned[0]).toBeLessThan(0);
  const bag = find(data.GMNotes);
  expectStowed(bag);
  reload(t.s.state());
  expectStowed(bag);
  t.s.turn(find('dz:setup:coin'), 15);
  expectCase(bag);
  expectSlotPosition(bag, 1);
});

test('an interrupted legacy queue unparks discovery cases during placement', () => {
  supply('discovery', token('station', 'hiereg'));
  const [first] = deal();
  const data = structuredClone(first!.getData()) as Data;
  data.Transform.posY = 0.516 - 5;
  first!.destruct();
  const saved = t.s.state();
  saved.queue = [data];
  reload(saved);
  expectCase(find('dz:draw:discovery:1'));
});

test('a legacy setup stows loose tokens without repacking or moving them', () => {
  supply('discovery', token('shrine', 'hiereg'));
  const [bag] = deal() as [FakeObject];
  bag.memo = '';
  bag.setPosition([18, 0.69, -8]);
  bag.interactable = true;
  bag.setInvisibleTo([]);
  const piece = legacyToken(bag);
  const old = find('dz:map');
  old.data.Name = 'backgammon_piece_white';
  old.data.CustomMesh = undefined;
  const saved = t.s.state();
  delete saved.discoveriesShown;
  t.g.onLoad(JSON.stringify(saved));
  /* A legacy board can spend several frames waiting for its replacement. */
  expect(old.isDestroyed()).toBe(false);
  expectCase(bag, 0.69);
  expectStowed(piece);
  t.s.flush();
  expect(old.isDestroyed()).toBe(true);
  expectCase(bag, 0.69);
  expectStowed(piece);
  saved.map = find('dz:map').getGUID();
  saved.opening.index = saved.opening.steps.length + 1;
  saved.phaseStep = saved.phases.length;
  reload(saved);
  expectCase(bag, 0.69);
  expect(bag.getQuantity()).toBe(0);
  expect(piece.getPosition().y).toBeCloseTo(0.7, 7);
  expect([piece.getPosition().x, piece.getPosition().z]).toEqual([3, -2]);
  expect(piece.getLock()).toBeFalsy();
  expect(piece.interactable).toBeTruthy();
});

test('without a spice blow phase, legacy loose tokens come out at the end of setup', () => {
  t.data.catalogue.phases = [];
  supply('discovery', token('station', 'hiereg'));
  const [bag] = deal() as [FakeObject];
  const loose = legacyToken(bag);
  reload(t.s.state());
  expectCase(bag);
  expectStowed(loose);
  openStorm();
  finishStorm();
  expectCase(bag);
  expect(loose.getPosition().y).toBeCloseTo(0.7, 7);
});

test('discovery piles follow the back and keep the contents secret', () => {
  bundle(
    'discovery',
    tokenStack(token('cistern', 'hiereg'), 2, 2),
    token('stash', 'smuggler'),
    token('shrine', 'hiereg', 'token-disc', 2)
  );
  const cases = deal();
  expect(cases).toHaveLength(2);
  const first = find('dz:draw:discovery:1');
  const second = find('dz:draw:discovery:2');
  for (const [bag, back, count] of [
    [first, 'hiereg', 3],
    [second, 'smuggler', 1],
  ] as const) {
    expect(bag.getLock()).toBe(true);
    expect(bag.getQuantity()).toBe(count);
    expect(bag.data.Name).toBe('Custom_Model_Bag');
    expect(bag.data.CustomMesh.CustomShader.SpecularIntensity).toBe(0);
    expect(bag.data.ChildObjects[0].CustomMesh.DiffuseURL).toBe(`${IMAGES}/round-tokens/${back}.back/token.jpg?v=1`);
    for (const item of contents(bag)) {
      expect(item.Transform.rotZ).toBe(180);
      expect(item.Nickname).toBe('Discovery token');
      expect(item.HideWhenFaceDown).toBeFalsy();
      expect(item.CustomImage.CustomTile.Stackable).toBeFalsy();
      expect(item.CustomImage.ImageSecondaryURL).toContain(`/${back}.back/`);
    }
  }
  expect(
    contents(first)
      .map((item) => item.Transform.scaleX as number)
      .sort((a, b) => a - b)
  ).toEqual([0.4, 0.8, 0.8]);
});

test('piles follow publications even when the same file serves two backs', () => {
  const [first, second] = [token('a', 'gold'), token('b', 'silver')];
  const revised = token('c', 'gold', 'token-disc', 2);
  bundle('discovery', first, second, revised);
  const shared = '/published/files/' + 'a'.repeat(64) + '.jpg';
  t.data['assets/bundle/discovery'].files = {
    [first.back]: shared,
    [second.back]: shared,
    [revised.back]: '/published/files/' + 'b'.repeat(64) + '.jpg',
  };
  const cases = deal();
  expect(cases.map((bag) => bag.getQuantity() as number).sort((a, b) => a - b)).toEqual([1, 2]);
  for (const bag of cases) {
    expect(bag.data.ChildObjects[0].CustomMesh.DiffuseURL).toBe('https://dune.zone' + shared);
  }
});

test('a single disc needs no bundle', () => {
  supply('discovery', token('station', 'hiereg'));
  const [bag] = deal() as [FakeObject];
  expect(bag.getQuantity()).toBe(1);
  openStorm();
  finishStorm();
  const item = bag.takeObject();
  expect(item.is_face_down).toBe(true);
  expect(item.data.CustomImage.ImageURL).toBe(`${IMAGES}/round-tokens/station/token.jpg`);
});

type Slot = [present: boolean, title: string, symbol: string];

function expectStockRow(slots: Slot[], brightness: { true: number[]; false: number[] }) {
  const pieces = objects().filter((o) => /^dz:draw(-slot)?:/.test(o.getGMNotes()));
  expect(pieces).toHaveLength(3);
  return slots.map(([present, title, symbol], i) => {
    const index = i + 1;
    const piece = find(present ? title + ' tokens' : `dz:draw-slot:${index}`);
    if (present) {
      expectCase(piece);
      expect(piece.data.Name).toBe('Custom_Model_Bag');
      expect(piece.getQuantity()).toBe(1);
    } else {
      expect(piece.data.Name).toBe('Custom_Model');
      expect(piece.data.Bag).toBeUndefined();
      expect(piece.data.ContainedObjects).toBeUndefined();
      expect(piece.getLock()).toBe(true);
      expect(piece.interactable).toBe(false);
      expect(piece.data.DragSelectable).toBe(false);
      expect(piece.data.Tooltip).toBe(false);
      expect(Object.keys(piece.hidden ?? {})).toHaveLength(0);
    }
    expect(piece.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/vats/draw.obj'));
    expect(piece.data.CustomMesh.ColliderURL).toBe(staticUrl('/obj/vats/draw-collider.obj'));
    const mark = piece.data.ChildObjects[0];
    expect(mark.CustomMesh.MeshURL).toBe(staticUrl(`/obj/${symbol}.obj`));
    const ink = mark.ColorDiffuse;
    brightness[String(present) as 'true' | 'false'].push((ink.r + ink.g + ink.b) * ink.a);
    expectSlotPosition(piece, index);
    return piece.getGUID() as string;
  });
}

function supplyStockSlots(slots: Slot[]) {
  if (slots[1]![0]) {
    supply('techToken', token('customs', undefined, 'token-tech'));
  }
  const members: Data[] = [];
  /* Supply the backs in reverse to catch layouts based on bundle order. */
  for (const [present, title, symbol] of [slots[2]!, slots[0]!]) {
    if (present) {
      const member = token(title, title);
      member.asset.data.backKey = `/vector/${symbol}.svg`;
      members.push(member);
    }
  }
  if (members.length > 0) {
    bundle('discovery', ...members);
  }
}

function reloadStockSlots() {
  /* TTS saves the lock but resets interaction when loading the table. */
  for (const piece of objects()) {
    if (piece.getGMNotes().startsWith('dz:draw-slot:')) {
      piece.interactable = true;
    }
  }
  reload(t.s.state());
}

test('stock slots keep their positions and dim missing tokens after a reload', () => {
  const brightness = { true: [] as number[], false: [] as number[] };
  for (const hiereg of [true, false]) {
    for (const tech of [true, false]) {
      for (const smuggler of [true, false]) {
        t.uninstall();
        t = createSuppliesTable();
        const slots: Slot[] = [
          [hiereg, 'Hiereg', 'emblem/fremen'],
          [tech, 'Tech', 'decal/sun-gear'],
          [smuggler, 'Smuggler', 'emblem/guild'],
        ];
        supplyStockSlots(slots);
        const cases = deal();
        expect(cases).toHaveLength(Number(hiereg) + Number(tech) + Number(smuggler));
        const guids = expectStockRow(slots, brightness);
        openStorm();
        finishStorm();
        expect(expectStockRow(slots, brightness)).toEqual(guids);
        reloadStockSlots();
        expect(expectStockRow(slots, brightness)).toEqual(guids);
      }
    }
  }
  expect(Math.max(...brightness.false)).toBeLessThan(Math.min(...brightness.true));
});

test('round cases from old saves fit their slots, even without a name', () => {
  const member = token('stash', 'smuggler');
  member.asset.data.backKey = '/vector/emblem/guild.svg';
  supply('discovery', member);
  supply('techToken', token('customs', undefined, 'token-tech'));
  const cases = deal();
  for (const piece of cases) {
    piece.data.CustomMesh.MeshURL = 'https://dune.zone/obj/cases/reserve.obj';
    piece.setScale([0.963, 0.38, 0.963]);
  }
  const discovery = find('dz:draw:discovery:1');
  discovery.setName('Discovery tokens');
  discovery.setPosition([1, 0.69, 2]);
  reload(t.s.state());
  expectSlotPosition(discovery, 3, 0.69);
  expectSlotPosition(find('dz:draw-slot:1'), 1);
  for (const piece of cases) {
    expect(piece.getScale().x).toBeLessThan(0.76);
    expect(piece.getQuantity()).toBe(1);
  }
});

test('distinct prints with the same emblem keep their own backs', () => {
  const items = [token('a', 'gold'), token('b', 'silver')];
  for (const item of items) {
    item.asset.data.backKey = '/vector/emblem/fremen.svg';
  }
  bundle('discovery', ...items);
  expect(deal()).toHaveLength(2);
  ['gold', 'silver'].forEach((back, i) => {
    expect(find(`dz:draw:discovery:${i + 1}`).data.ChildObjects[0].CustomMesh.DiffuseURL).toContain(`/${back}.back/`);
  });
});

test('the tech draw includes custom tech but keeps distinct prints', () => {
  supply('custom', token('tank', undefined, 'token-tech'));
  bundle('techToken', token('customs', 'other', 'token-tech'));
  const [bag] = deal() as [FakeObject];
  expect(bag.getGMNotes()).toBe('dz:draw:tech');
  expectCase(bag);
  const deck = find('More decks and tokens');
  expect(bag.getRotation().y).toBeCloseTo(deck.getRotation().y, 7);
  expect(Math.hypot(bag.getPosition().x, bag.getPosition().z)).toBeCloseTo(20.505, 7);
  expect(bag.getQuantity()).toBe(2);
  expect(bag.data.CustomMesh.DiffuseURL).toBe(staticUrl('/obj/wells/tray.png'));
  expect(bag.data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/decal/sun-gear.obj'));
  const byName = Object.fromEntries(contents(bag).map((item) => [item.Nickname, item]));
  const tank = byName.tank!;
  expect(tank.Name).toBe('Custom_Model');
  expect(tank.CustomMesh.MeshURL).toBe(staticUrl('/obj/cases/tech.obj'));
  expect(tank.CustomMesh.ColliderURL).toBe(tank.CustomMesh.MeshURL);
  expect(tank.CustomMesh.DiffuseURL).toBe(`${IMAGES}/gear-tokens/tank/token.jpg`);
  expect(tank.Transform.rotZ).toBe(0);
  expect(tank.Transform.scaleX).toBe(0.975);
  const alternate = byName.customs!;
  expect(alternate.CustomImage.ImageURL).toBe(`${IMAGES}/gear-tokens/customs/token.jpg`);
  expect(alternate.CustomImage.ImageSecondaryURL).toBe(`${IMAGES}/gear-tokens/other.back/token.jpg?v=1`);
});

test('a mixed bundle does not hide unrelated tokens or leak a front', () => {
  bundle(
    'discovery',
    token('shrine', 'hiereg'),
    token('water', undefined, 'token-tech'),
    tokenStack(token('plate', undefined, 'token-plate'), 2)
  );
  bundle('custom', token('ordinary', 'hiereg'));
  t.slots.push({ slot: 'custom', asset: t.deck('surprise', 'treachery') });
  expect(deal()).toHaveLength(2);
  expect(find('dz:draw:discovery:1').getQuantity()).toBe(1);
  expect(find('dz:draw:tech').getQuantity()).toBe(1);
  const bag = find('More decks and tokens');
  const [extra, ordinary, deck] = contents(bag) as [Data, Data, Data];
  expect(extra.CustomMesh.DiffuseURL).toBe(`${IMAGES}/round-tokens/plate/token.jpg`);
  expect(extra.ContainedObjects).toHaveLength(2);
  expect(ordinary.ContainedObjects[0].Nickname).toBe('ordinary');
  expect(deck.ContainedObjects[1].GMNotes).toBe('dz:double-back');
  const taken = bag.takeObject();
  t.g.onObjectLeaveContainer(bag, taken);
  t.s.flush();
  expect(taken.getQuantity()).toBe(2);
  expect(t.g.tryObjectEnterContainer(bag, taken)).toBe(true);
  bag.putObject(taken);
  expect(bag.getQuantity()).toBe(3);
  expect(contents(bag)[2]!.ContainedObjects).toHaveLength(2);
});

test('a return requires a matching case and a redraw restores the side', () => {
  bundle('discovery', token('shrine', 'hiereg'), token('stash', 'smuggler'));
  supply('techToken', token('tank', undefined, 'token-tech'));
  const cases = deal();
  openStorm();
  finishStorm();
  for (const bag of cases) {
    const piece = bag.takeObject();
    const down = bag.getGMNotes() !== 'dz:draw:tech';
    for (const other of cases) {
      expect(t.g.tryObjectEnterContainer(other, piece)).toBe(other.getGUID() === bag.getGUID());
    }
    piece.setRotation(down ? [0, 115, 0] : [0, 115, 180]);
    expect(t.g.tryObjectEnterContainer(bag, piece)).toBe(true);
    expect(piece.is_face_down).toBe(down);
    bag.putObject(piece);
    const redrawn = bag.takeObject();
    t.g.onObjectLeaveContainer(bag, redrawn);
    expect(redrawn.is_face_down).toBe(down);
    expect(redrawn.getRotation().y).toBe(115);
    redrawn.setRotation(down ? [0, 115, 0] : [0, 115, 180]);
    t.s.flush();
    expect(redrawn.is_face_down).toBe(down);
  }
  t.g.onLoad(t.g.onSave());
  t.s.flush();
  for (const bag of cases) {
    expect(find(bag.getGMNotes()).getQuantity()).toBe(0);
  }
});

function expectRingClearance(cases: FakeObject[]) {
  const deck = find('More decks and tokens');
  const middle = (-deck.getRotation().y * Math.PI) / 180;
  for (const bag of cases) {
    const [p, scale] = [bag.getPosition(), bag.getScale().x as number];
    const r = 0.795 * scale;
    expect(bag.getRotation().y).toBeCloseTo((-Math.atan2(p.x, -p.z) * 180) / Math.PI, 7);
    expect(Math.hypot(p.x, p.z) - r).toBeGreaterThan(19.709);
    expect(Math.hypot(p.x, p.z) + r).toBeLessThan(21.301);
    expect(Math.abs(Math.atan2(p.x, -p.z) - middle) + (0.113 / 3) * scale).toBeLessThan(0.1131);
    expect(-p.z - r).toBeGreaterThan(3.34 + 1.55);
  }
}

function expectCaseSpacing(cases: FakeObject[]) {
  cases.forEach((a, i) => {
    for (const b of cases.slice(i + 1)) {
      const [p, q] = [a.getPosition(), b.getPosition()];
      const scale = a.getScale().x + b.getScale().x;
      if (Math.abs(Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)) < 0.795 * scale) {
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.74 * scale);
      }
    }
  });
}

test.each([1, 2, 3, 4, 6, 7, 12, 24, 50])('%i homebrew piles clear the market, the tanks and the ring', (count) => {
  bundle('discovery', ...Array.from({ length: count }, (_, i) => token(`entry${i}`, `back${i}`)));
  supply('techToken', token('tank', undefined, 'token-tech'));
  const cases = deal();
  expect(cases).toHaveLength(count + 1);
  openStorm();
  finishStorm();
  expectRingClearance(cases);
  expectCaseSpacing(cases);
});

test('there are no draw cases without matching tokens', () => {
  bundle('custom', token('ordinary', 'smuggler'));
  expect(deal()).toEqual([]);
});
