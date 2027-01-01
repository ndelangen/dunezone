/* Ported from test-alliance-offers.py: how offers work across seats, alliances and saved games. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createAllianceTable } from './alliances';
import type { AllianceTable, Link } from './alliances';
import type { Data, FakeObject } from './fakeTable';

let t: AllianceTable | undefined;

function table(...args: Parameters<typeof createAllianceTable>) {
  t = createAllianceTable(...args);
  return t;
}

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const face = (o: FakeObject) => Object.values(o.data.CustomDeck)[0] as Data;

test('a stand can offer on a moved crest and typed payments still pay', () => {
  const a = table();
  const { s, g } = a;
  const [sender, target] = [s.find('dz:faction:2'), s.find('dz:faction:3')];
  target.setPosition([11, 0.74, 12]);
  s.dropOn(sender, target, 'White');
  g.Player.Red.seated = false;
  s.dropOn(sender, target, 'White');
  g.Player.Red.seated = true;
  a.expect();
  expect(g.onObjectNumberTyped(sender, 'Red', 1)).toBe(true);
  s.dropOn(sender, target, 'Red');
  a.expect();
  expect(sender.getPosition().x).not.toBe(target.getPosition().x);
  expect([s.find('dz:purse:2').getQuantity(), s.find('dz:purse:3').getQuantity()]).toEqual([1, 2]);
  const payments = s.objects().filter((o) => o.getGMNotes() === 'dz:spice');
  expect(payments).toHaveLength(1);
  const well = s.find('dz:bribes:3').getPosition();
  expect(payments[0]!.getPosition().x).toBeCloseTo(well.x, 7);
  expect(payments[0]!.getPosition().z).toBeCloseTo(well.z, 7);
  a.offer(2, 3);
  a.expect([[2, 3, 1]]);
  a.expectHovering(2, 3);
  a.offer(3, 2);
  a.expect([], [[2, 3, 1]]);
});

test('a crest offer requires one public, unheld target', () => {
  const a = table();
  const { s } = a;
  const [sender, target] = [s.find('dz:alliance:1'), s.find('dz:faction:2')];
  target.held_by_color = 'Red';
  s.dropOn(sender, target);
  target.held_by_color = undefined;
  target.zones[0] = s.find('dz:private');
  s.dropOn(sender, target);
  target.zones.length = 0;
  const p = target.getPosition();
  s.find('dz:faction:3').setPosition([p.x, p.y, p.z]);
  s.dropOn(sender, target);
  a.expect();
});

test("a reply on the sender's crest accepts the existing offer", () => {
  const a = table();
  const card = a.s.find('dz:alliance:2');
  a.offer(2, 2);
  a.expect();
  a.offer(2, 3, 1);
  a.expect([[2, 3, 1]]);
  a.offer(2, 3, 4);
  a.offer(2, 3);
  a.expect([[2, 3, 1]]);
  a.offer(3, 2, 4);
  a.expect([], [[2, 3, 1]]);
  expect(a.s.find('dz:alliance:2').getGUID()).toBe(card.getGUID());
  a.expectDocked(2, 3);
  a.expectDocked(3, 2);
});

test('redirecting a stand replaces its offer and recenters the previous group', () => {
  const a = table();
  a.offer(1, 2);
  a.offer(3, 2);
  a.offer(1, 4);
  a.expect([
    [3, 2, 2],
    [1, 4, 3],
  ]);
  a.expectHovering(3, 2);
  a.expectHovering(1, 4);
  a.dropStand(1, 'dz:map', 2);
  a.expect([[3, 2, 2]]);
  a.expectDocked(1, 1);
  a.dropStand(3, 'dz:map', 3);
  a.expect();
  expect(a.state().serial).toBe(3);
});

test('two senders can offer to the same crest after one offered to the other', () => {
  const a = table();
  a.startRing();
  a.offer(1, 2);
  a.offer(2, 3);
  a.offer(1, 3);
  a.expect([
    [2, 3, 2],
    [1, 3, 3],
  ]);
  a.expectIncomingStands({ 3: [1, 2] });
});

test('a reciprocal offer uses the crest below another spinning stand', () => {
  const a = table();
  a.startRing();
  a.offer(1, 2);
  a.offer(2, 3);
  a.offer(3, 1);
  a.offer(2, 1);
  a.expect([[3, 1, 3]], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.expectHovering(3, 1);
});

test('a private faction crest cannot receive an offer', () => {
  const a = table();
  const crest = a.s.find('dz:faction:2');
  crest.zones[0] = a.s.find('dz:private');
  a.offer(1, 2);
  a.expect();
  crest.zones.length = 0;
  a.offer(1, 2);
  a.expect([[1, 2, 1]]);
});

test('a private stand cannot accept an offer', () => {
  const a = table();
  a.offer(1, 2);
  const stand = a.s.find('dz:alliance:1');
  stand.zones[0] = a.s.find('dz:private');
  a.touch(2, 1, 2);
  a.expect([[1, 2, 1]]);
  stand.zones.length = 0;
  a.touch(2, 1, 2);
  a.expect([], [[1, 2, 1]]);
});

test('a container rejects stands at home, hovering or exchanged', () => {
  const a = table();
  const { s, g } = a;
  const bag = g.spawnObjectData({ data: { Name: 'Bag' } });
  const stand = s.find('dz:alliance:1');
  expect(g.tryObjectEnterContainer(bag, stand)).toBe(false);
  a.offer(1, 2);
  expect(g.tryObjectEnterContainer(bag, stand)).toBe(false);
  a.touch(2, 1, 2);
  expect(g.tryObjectEnterContainer(bag, stand)).toBe(false);
});

test('a legacy save recovers the original card from its faction art', () => {
  const a = table();
  const { s, g } = a;
  const saved = s.state();
  delete saved.alliances;
  const faction = 'k17fybprvb614pr3r0bpy410q58a086q';
  saved.order[1].token = `/published/faction-tokens/${faction}/token.jpg`;
  const oldCard = (seat: number) => {
    const stand = s.find(`dz:alliance:${seat}`);
    const data = stand.data.ChildObjects[0];
    data.Transform = stand.data.Transform;
    stand.destruct();
    return g.spawnObjectData({ data }) as FakeObject;
  };
  const card = oldCard(2);
  card.setPosition([0, 1, -32]);
  face(card).FaceURL = `https://dune.zone/published/alliance-cards/${faction}/card.png`;
  const other = oldCard(3);
  face(other).FaceURL = 'https://dune.zone/published/cards/test/traitor.png';
  const current = oldCard(4);
  expect(face(current).FaceURL).toMatch(/\/alliance-cards\/4\/card\.jpg$/);
  face(current).FaceURL += '?v=one';
  a.reload(JSON.stringify(saved));
  expect(card.getGMNotes()).toBe('dz:alliance:2');
  expect(other.getGMNotes()).toBe('');
  expect(current.getGMNotes()).toBe('dz:alliance:4');
  a.offer(2, 1);
  a.expect([[2, 1, 1]]);
});

test('a guest can help an empty and an occupied seat', () => {
  const a = table();
  a.g.Player.Red.seated = false;
  a.offer(2, 3, 4);
  a.expect([[2, 3, 1]]);
  a.dropStand(2, 'dz:alliancePlate:3', 4);
  a.expect([], [[2, 3, 1]]);
  a.expectDocked(2, 3);
  a.expectDocked(3, 2);
  a.g.Player.Red.seated = true;
  a.dropStand(3, 'dz:map', 4);
  a.expect();
});

test("an offer ends only the sender's alliance until the recipient accepts", () => {
  const a = table();
  a.touch(1, 2, 1);
  a.touch(3, 4, 3);
  a.offer(2, 3);
  a.expect([[2, 3, 3]], [[3, 4, 2]]);
  a.expectDocked(1, 1);
  a.expectHovering(2, 3);
  a.expectDocked(3, 4);
  a.expectDocked(4, 3);
  a.offer(5, 3);
  a.dropStand(2, 'dz:alliancePlate:3', 3);
  a.expect([[5, 3, 4]], [[2, 3, 3]]);
  a.expectDocked(1, 1);
  a.expectDocked(2, 3);
  a.expectDocked(3, 2);
  a.expectDocked(4, 4);
  a.expectHovering(5, 3);
});

test('declining a new offer does not restore the previous alliance', () => {
  const a = table();
  a.touch(1, 2, 1);
  a.offer(1, 3);
  a.dropStand(1, 'dz:map', 3);
  a.expect();
  a.expectDocked(1, 1);
  a.expectDocked(2, 2);
});

test('a reload preserves offer identity and cards', () => {
  const a = table();
  a.offer(1, 2);
  a.touch(2, 1, 2);
  a.offer(3, 2);
  const saved = a.s.save();
  for (let i = 0; i < 2; i += 1) {
    a.reload(saved);
    a.expect([[3, 2, 2]], [[1, 2, 1]]);
  }
  a.dropStand(3, 'dz:alliancePlate:2', 2);
  a.offer(1, 4);
  a.expect([[1, 4, 3]], [[3, 2, 2]]);
  const cards = a.s
    .objects()
    .filter((o) => o.data.ChildObjects?.[0]?.Name === 'CardCustom')
    .map((o) => o.getGMNotes() as string);
  expect(cards.sort((x, y) => x.localeCompare(y))).toEqual(range(1, 7).map((i) => `dz:alliance:${i}`));
});

test('a reload removes old offer and ally markers and captions', () => {
  const a = table();
  a.touch(1, 2, 1);
  a.offer(3, 2);
  for (const tag of ['dz:pact:ally:1:1', 'dz:pact:ally:1:2', 'dz:pact:offer:2']) {
    a.g.spawnObjectData({ data: { Name: 'Custom_Tile', GMNotes: tag } });
    a.g.spawnObjectData({ data: { Name: '3DText', GMNotes: `dz:relation:${tag}` } });
  }
  a.reload();
  a.expect([[3, 2, 2]], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.expectHovering(3, 2);
  a.dropStand(3, 'dz:alliancePlate:2', 2);
  a.expect([], [[3, 2, 2]]);
});

test("a reload prefers an old hovering offer over the sender's stale alliance", () => {
  const a = table();
  a.touch(1, 2, 1);
  const saved = a.s.state();
  saved.alliances = {
    serial: 4,
    pairs: [{ from: 1, to: 2, id: 1 }],
    offers: [
      { from: 1, to: 4, id: 2, hover: true },
      { from: 1, to: 3, id: 3 },
      { from: 5, to: 4, id: 4, hover: true },
    ],
  };
  a.reload(JSON.stringify(saved));
  a.expect([
    [1, 4, 2],
    [5, 4, 4],
  ]);
  a.expectIncomingStands({ 4: [1, 5] });
  a.expectDocked(2, 2);
  a.offer(1, 6);
  a.expect([
    [5, 4, 4],
    [1, 6, 5],
  ]);
});

test('a reload of a pre-hover save keeps the last offer per unpaired sender', () => {
  const a = table();
  const saved = a.s.state();
  saved.alliances = {
    serial: 5,
    pairs: [{ from: 1, to: 2, id: 1 }],
    offers: [
      { from: 3, to: 4, id: 2 },
      { from: 1, to: 4, id: 3 },
      { from: 5, to: 2, id: 4 },
      { from: 3, to: 6, id: 5 },
    ],
  };
  a.reload(JSON.stringify(saved));
  a.expect(
    [
      [5, 2, 4],
      [3, 6, 5],
    ],
    [[1, 2, 1]]
  );
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.expectHovering(5, 2);
  a.expectHovering(3, 6);
});

test.each([1, 2, 3])('accepting one of fifteen offers leaves the rest hovering (%i troop kinds)', (troops) => {
  const a = table(16, troops);
  a.startRing();
  for (const sender of range(1, 16)) {
    a.offer(sender, 16);
  }
  a.expect(range(1, 16).map((i) => [i, 16, i] as Link));
  a.dropStand(11, 'dz:alliancePlate:16', 16);
  const remaining = range(1, 16).filter((i) => i !== 11);
  a.expect(
    remaining.map((i) => [i, 16, i] as Link),
    [[11, 16, 11]]
  );
  a.expectIncomingStands({ 16: remaining });
  a.expectDocked(11, 16);
  a.expectDocked(16, 11);
});
