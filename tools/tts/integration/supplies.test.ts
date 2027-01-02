/* Ported from test-supplies.py: deck selection and retries in the starter, before the map is placed. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data } from './fakeTable';
import { staticUrl } from './session';
import { openSetupOptions } from './setupOptions';
import { CARD_IMAGES, CASE, createSuppliesTable } from './supplies';
import type { SuppliesTable } from './supplies';

let t: SuppliesTable;

beforeEach(() => {
  t = createSuppliesTable();
});

afterEach(() => {
  t.uninstall();
});

const count = (list: string[], key: string) => list.filter((item) => item === key).length;
const objects = () => t.s.objects();

test('an explicit storm beats custom and is placed once', () => {
  t.slots.unshift({ slot: 'custom', asset: t.deck('other') });
  t.slots.push({ slot: 'custom', asset: t.slots[1]!.asset });
  t.begin();
  t.expectStorm('storm');
  expect(count(t.requests, 'assets/deck/storm')).toBe(1);
  expect(t.requests).not.toContain('assets/deck/stock');
  expect(t.s.find(CASE).data.ContainedObjects).toHaveLength(1);
});

test('the first all-storm custom deck moves out of the spares', () => {
  t.slots.shift();
  const mixed = t.deck('mixed');
  t.data['assets/deck/mixed'].members.push(...t.data['assets/deck/spice'].members);
  for (const asset of [mixed, t.deck('first'), t.deck('second')]) {
    t.slots.push({ slot: 'custom', asset });
  }
  t.begin();
  t.expectStorm('first');
  expect(t.requests).not.toContain('assets/deck/stock');
  expect(t.s.find(CASE).data.ContainedObjects).toHaveLength(2);
});

test('the deck relief reads across the case before and after docking', () => {
  t.slots.push({ slot: 'custom', asset: t.deck('bonus', 'treachery') });
  t.begin();
  const bag = t.s.find(CASE);
  expect(bag.getRotation().y).toBeCloseTo(0, 7);
  const art = bag.data.ChildObjects[0].Transform;
  expect(art.rotY).toBe(180);
  expect(art.scaleX).toBeCloseTo(art.scaleZ, 7);
  expect(art.posX + 50 * art.scaleX).toBeCloseTo(0, 7);
  expect(art.posZ + 50 * art.scaleZ).toBeCloseTo(0, 7);
  /* The horizontal print is 100 by 49.2. Keep it inside the 1.59-inch strip. */
  expect(49.2 * art.scaleZ).toBeGreaterThan(1);
  expect(49.2 * art.scaleZ).toBeLessThan(1.59 - 2 * 0.12);
  t.showSupplies();
  expect(bag.getRotation().y).toBeLessThan(0);
  expect(bag.data.ChildObjects[0].Transform.rotY).toBe(180);
});

test('the case keeps whole decks and never uses card art for its lid', () => {
  const extra = t.deck('nexus', 'treachery');
  t.data['assets/deck/nexus'].members = [0, 1, 2, 3].map((i) => ({
    asset: { type: 'card-custom' },
    count: 1,
    front: `/published/custom-cards/nexus/${i}.jpg`,
  }));
  t.slots.push({ slot: 'custom', asset: extra });
  t.begin();
  const bag = t.s.find(CASE);
  expect(bag.getLock()).toBe(true);
  expect(bag.interactable).not.toBe(false);
  expect(bag.getGMNotes()).toBe('dz:case');
  expect(bag.data.Name).toBe('Custom_Model_Bag');
  expect(bag.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/vats/decks.obj'));
  expect(bag.data.CustomMesh.DiffuseURL).toBe(staticUrl('/obj/wells/tray.png'));
  expect(bag.data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/decal/tarot-deck.obj'));
  expect(bag.getQuantity()).toBe(1);
  const pack = t.search(bag, 4);
  expect(pack.data.Nickname).toBe('nexus');
  expect(pack.getGMNotes()).toBe('dz:supply:custom');
  expect(pack.getQuantity()).toBe(4);
  expect(new Set(t.cardOrder(pack.data).map((card) => card[2])).size).toBe(4);
  expect((pack.data.ContainedObjects as Data[]).every((card) => card.Nickname === undefined)).toBe(true);
  t.returnToCase(bag, pack);
  expect(count(t.requests, 'assets/deck/nexus')).toBe(1);
});

test('a singleton spice expansion stays in the case, even when listed first', () => {
  t.slots.unshift({ slot: 'spiceExtras', asset: t.deck('expansion', 'spice') });
  t.begin();
  t.showSupplies();
  const spice = objects().find((o) => o.getGMNotes().startsWith('dz:supply:spice'))!;
  expect((Object.values(spice.data.CustomDeck)[0] as Data).FaceURL).toBe(`${CARD_IMAGES}/test/spice.jpg`);
  const bag = t.s.find(CASE);
  const card = t.search(bag, 1);
  expect(card.data.Nickname).toBe('expansion');
  expect(card.getGMNotes().startsWith('dz:supply:spice|')).toBe(true);
  expect(card.data.supplySlot).toBeUndefined();
  t.returnToCase(bag, card);
});

test('a loose homebrew card returns to its original face after a search', () => {
  const asset = { type: 'card-homeworld', name: 'Home', slug: 'home', id: 'home' };
  t.slots.push({ slot: 'custom', asset });
  t.data['assets/card-homeworld/home'] = {
    asset,
    front: '/published/cards/home/front.jpg',
    back: '/published/cards/home/back.jpg',
  };
  t.begin();
  const bag = t.s.find(CASE);
  const card = t.search(bag, 1);
  expect(card.getGMNotes()).toBe('dz:supply:custom');
  expect(t.cardOrder(card.data)[0]![2]).toBe(`${CARD_IMAGES}/home/front.jpg`);
  t.returnToCase(bag, card);
});

test('a reload protects uncovered homebrew cards from older saves only once', () => {
  t.slots.push({ slot: 'custom', asset: t.deck('bonus', 'treachery') });
  t.begin();
  const g = t.g;
  const bag = t.s.find(CASE);
  const card = t.search(bag, 1);
  card.setName('Local variant');
  card.setGMNotes("players' notes");
  const order = t.cardOrder(card.data);
  /* Older saves put real cards straight into the bag. */
  bag.putObject(card);
  g.onLoad(g.onSave());
  t.s.flush();
  const covered = t.s.find(CASE);
  expect(t.protected(covered, 1)).toEqual(['Local variant', "players' notes", order]);
  const guid = covered.getGUID();
  g.onLoad(g.onSave());
  t.s.flush();
  expect(t.s.find(CASE).getGUID()).toBe(guid);
  expect(t.cardOrder(t.search(covered, 1).data)).toEqual(order);
});

test('a non-storm card in the storm slot uses the stock deck', () => {
  t.data['assets/deck/storm'].members.push(...t.data['assets/deck/spice'].members);
  t.begin();
  t.expectStorm('stock');
  expect(t.s.find('dz:map').data.Description).toContain('Skipped storm');
});

test('a mixed storm slot prefers custom over stock', () => {
  t.data['assets/deck/storm'].members.push(...t.data['assets/deck/spice'].members);
  t.slots.push({ slot: 'custom', asset: t.deck('gusts') });
  t.begin();
  t.expectStorm('gusts');
  expect(t.requests).not.toContain('assets/deck/stock');
});

test('an unavailable stock fallback never blocks the deal', () => {
  t.slots.shift();
  const path = 'assets/deck/stock';
  const card = t.data[path].members[0];
  const issues: [string | number, Data][] = [
    ['front', { members: [{ ...card, front: undefined }] }],
    ['back', { back: undefined }],
    ['empty', { members: [] }],
    ['truncated', { membersTruncated: true }],
    ['mixed', { members: [card, t.data['assets/deck/spice'].members[0]] }],
    [404, {}],
    [503, {}],
  ];
  for (const [issue, changes] of issues) {
    t.deck('stock');
    Object.assign(t.data[path], changes);
    if (typeof issue === 'number') {
      t.failures[path] = issue;
    }
    t.begin();
    expect(t.s.find('dz:map').data.Description, String(issue)).not.toContain('stock');
    t.showSupplies();
    expect(
      objects().some((o) => o.getGMNotes().startsWith('dz:supply:storm')),
      String(issue)
    ).toBe(false);
  }
});

test.each(['storm', 'custom'])('a missing face still blocks a selected stock deck in the %s slot', (slot) => {
  t.data['assets/deck/stock'].members[0].front = undefined;
  t.slots[0] = { slot, asset: t.rules.defaultStorm };
  t.begin();
  t.expectRetry('stock');
});

test('a broken stock deck cannot hide a failed required card', () => {
  t.slots.shift();
  t.data['assets/deck/stock'].back = undefined;
  t.data['factions/' + 'a'.repeat(32)].data.extras.push({ type: 'card-homeworld', slug: 'home', name: 'Home' });
  t.begin();
  t.expectRetry('Home');
});

test('an unavailable explicit storm deck blocks the deal', () => {
  delete t.data['assets/deck/storm'];
  t.begin();
  t.expectRetry('storm');
});

test('a missing configured core deck can retry', () => {
  const value = t.data['assets/deck/spice'];
  delete t.data['assets/deck/spice'];
  t.begin();
  t.expectRetry('spice');
  t.data['assets/deck/spice'] = value;
  t.s.flip(t.s.find('dz:swap:start'));
  t.s.find('dz:map');
});

test('a missing card in a core deck blocks the deal', () => {
  t.data['assets/deck/treachery'].members[0].front = undefined;
  t.begin();
  t.expectRetry('treachery');
  for (let i = 0; i < 2; i += 1) {
    t.s.flip(t.s.find('dz:swap:redraft'));
  }
  expect(openSetupOptions(t.s, 'draft').textContent).toContain('Borrow Treachery deck');
});

test('a missing supplied faction card blocks the deal', () => {
  t.data['factions/' + 'a'.repeat(32)].data.extras.push({ type: 'card-homeworld', slug: 'home', name: 'Home' });
  t.begin();
  t.expectRetry('Home');
});

test('a supplement fills broken and absent core decks', () => {
  t.slots.splice(1, 1);
  t.data['assets/deck/treachery'].membersTruncated = true;
  t.begin([
    { slot: 'spice', asset: t.deck('more-spice', 'spice') },
    { slot: 'treachery', asset: t.deck('more-tricks', 'treachery') },
  ]);
  t.s.find('dz:map');
  t.showSupplies();
  expect(objects().some((o) => o.getGMNotes().startsWith('dz:supply:spice'))).toBe(true);
  t.s.find('dz:supply:treachery');
});

test('an intentionally empty slot can stay empty', () => {
  t.slots.splice(1, 1);
  t.begin();
  expect(t.s.find('dz:map').data.Description).toContain('Playing without a spice deck');
});

test('a missing supplement is not an intentionally empty slot', () => {
  const [missing] = t.slots.splice(1, 1);
  delete t.data['assets/deck/spice'];
  t.begin([missing!]);
  t.expectRetry('spice');
});
