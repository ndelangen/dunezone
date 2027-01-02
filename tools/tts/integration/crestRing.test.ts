/* Ported from test-ring.py: players move physical faction crests and the storm order follows them. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createCrestRing, dealCrestRing, dist, spot } from './crestRing';
import type { CrestRingTable } from './crestRing';
import type { Data } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { staticUrl } from './session';

let t: CrestRingTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function table(n = 6, start = true) {
  t?.s.uninstall();
  t = createCrestRing(n, start);
  return t;
}

function deal() {
  t = dealCrestRing();
  return t;
}

const at = (x: number, y: number, z: number) => ({ x, y, z });
const xz = (p: { x: number; z: number }) => [p.x, p.z] as const;
const byNumber = (a: number, b: number) => a - b;

test.each(Array.from({ length: 15 }, (_, i) => i + 2))('spacing and storm clearance with %i seats', (n) => {
  const r = table(n);
  const assigned = [...(r.play().ring as number[])].sort(byNumber);
  expect(new Set(assigned).size).toBe(n);
  r.expectRim(assigned);
  const gaps = assigned.map((a, i) => (i + 1 < n ? assigned[i + 1]! : assigned[0]! + 18) - a);
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
  for (let seat = 1; seat <= n; seat += 1) {
    const sector = r.play().ring[seat - 1];
    /* The generated Play layout must retain every chair's original TTS sector. */
    expect(sector, `${n} ${seat}`).toBe(((Math.floor(4.5 - (18 * (seat - 1)) / n) % 18) + 18) % 18);
    const p = r.expectCrest(seat, sector);
    expect(16.5 - p.getScale().x).toBeGreaterThan(15.16);
    expect(16.5 + p.getScale().x).toBeLessThan(17.84);
    r.play().storm = sector;
    r.modules().Storm.start(tableObject(r.map()), playState(r.play()));
    const marker = r.s.find('Storm').getPosition();
    expect(dist(spot(sector), xz(marker))).toBeGreaterThan(p.getScale().x + 0.5);
  }
});

test('a reset turns a crest face up even without a sector', () => {
  const r = table(6, false);
  const crest = r.crest(1);
  crest.setRotation(at(0, 60, 180));
  expect(crest.is_face_down).toBe(true);
  r.modules().Ring.home(tableObject(crest), playState(r.play()), 1, undefined, false);
  r.s.flush();
  expect(crest.is_face_down).toBe(false);
  expect(crest.getRotation().y).toBe(60);
});

test('a legacy marker keeps player attachments and refreshes once', () => {
  const r = table();
  const marker = r.s.find('Storm');
  marker.memo = '';
  const icon = marker.getAttachments()[0].gm_notes;
  marker.getAttachments()[1] = { gm_notes: 'Campaign', index: 1 };
  const oldWedge = r.s.find('dz:storm');
  oldWedge.memo = '';
  r.begin();
  const replacement = r.s.find('dz:storm').getGUID();
  expect(replacement).not.toBe(oldWedge.getGUID());
  r.begin();
  expect(r.s.find('dz:storm').getGUID()).toBe(replacement);
  expect((Object.values(marker.getAttachments()) as Data[]).map((a) => a.gm_notes)).toEqual(['Campaign', icon]);
});

test('the storm shares a sector and lifts over crests', () => {
  const r = table(16);
  const { Storm, Ring } = r.modules();
  const marker = r.s.find('Storm');
  r.move(5.3, 17.75);
  r.expectCrest(1, 5);
  marker.held_by_color = 'White';
  expect(Storm.place(playState(r.play()), 3)).toBeFalsy();
  marker.held_by_color = undefined;
  expect(Storm.place(playState(r.play()), 3)).toBe(true);
  r.s.flush();
  expect(Ring.sectorAt(marker.getPosition())).toBe(3);
  expect(Storm.advance(playState(r.play()), 18)).toBe(true);
  expect(Storm.place(playState(r.play()), 5)).toBeFalsy();
  const crests = (r.play().ring as number[]).map((index) => spot(index));
  let crossed = false;
  for (let i = 0; i < 160; i += 1) {
    r.s.flush(1);
    const p = marker.getPosition();
    if (Math.min(...crests.map((q) => dist(xz(p), q))) < 1.3 + 0.5) {
      crossed = true;
      expect(p.y - 0.13).toBeGreaterThan(0.67 + 0.22);
    }
  }
  expect(crossed).toBe(true);
  expect(marker.getLock()).toBeFalsy();
  expect(Ring.sectorAt(marker.getPosition())).toBe(3);
  r.expectCrest(1, 5);
});

test('a snap swap and a restore keep both faces and change the storm order', () => {
  const r = table();
  const marker = r.s.find('Storm');
  expect(marker.data.Description).toContain('White');
  r.crest(1).setRotation(at(0, 0, 180));
  r.move(1.3, 14);
  expect(r.expectCrest(1, 1).is_face_down).toBe(true);
  expect(r.expectCrest(2, 4).is_face_down).toBe(false);
  expect(marker.data.Description).toContain('Red');
  const saved = JSON.stringify(r.play());
  r.crest(1).setPosition(at(3, 0.8, 24));
  r.begin(saved);
  expect(r.expectCrest(1, 1).is_face_down).toBe(true);
  r.expectCrest(2, 4);
  r.move(0.1, 17);
  r.expectCrest(1, 0);
  r.expectCrest(2, 4);
});

test('moving a crest leaves its compass at home across reloads', () => {
  const r = deal();
  const homes = r.s.state().ring as number[];
  const frame = r.expectRim(homes);
  expect(homes).not.toContain(0);
  const [x, z] = spot(0);
  r.crest(1).setPosition(at(x, 1, z));
  r.g.onObjectDrop('White', r.crest(1));
  r.s.flush();
  const saved = r.s.save();
  expect(JSON.parse(saved).ring[0]).toBe(0);
  expect(r.expectRim(homes).getGUID()).toBe(frame.getGUID());

  /* A normal save keeps the frame. An older save rebuilds it from the starting positions, though its crests moved. */
  for (const rebuild of [false, true]) {
    if (rebuild) {
      frame.destruct();
    } else {
      frame.interactable = true;
    }
    r.reload(saved);
    const restored = r.expectRim(homes);
    expect(restored.getGUID() !== frame.getGUID()).toBe(rebuild);
    expect(dist(xz(r.crest(1).getPosition()), spot(0))).toBeCloseTo(0, 7);
  }
});

test("Brown can flip White's public crest during setup", () => {
  const r = deal();
  r.g.Player.Brown.seated = true;
  const token = r.crest(1);
  const messages: string[] = [];
  r.g.printToColor = (message: string) => messages.push(message);
  const before = r.s.state();
  expect(before).toHaveProperty('opening');
  for (const down of [true, false]) {
    r.s.rotate(token, 0, true, 'Brown');
    expect(token.is_face_down).toBe(down);
    expect(r.s.state().ring).toEqual(before.ring);
  }
  expect(messages).toHaveLength(0);
});

test('the dealt board allows every sector and payments return to the new sector', () => {
  const r = deal();
  r.s.turn(r.s.find('dz:setup:coin'), 15);
  const token = r.crest(1);
  for (let index = 0; index < 18; index += 1) {
    const [x, z] = spot(index + 0.25);
    token.setPosition(at(x, 1, z));
    r.g.onObjectDrop('White', token);
    r.s.flush();
    expect(r.s.state().ring[0]).toBe(index);
  }
  const marker = r.s.find('Storm');
  r.s.dropOn(marker, token);
  expect(r.s.state().storm).toBe(17);
  expect(dist(spot(17), xz(marker.getPosition()))).toBeGreaterThan(1.3 + 0.5);
  r.g.onObjectNumberTyped(token, 'White', 1);
  const target = r.crest(2).getPosition();
  token.setPosition(at(target.x + 1.25, 1, target.z));
  r.g.onObjectDrop('White', token);
  r.s.flush();
  expect(dist(spot(17), xz(token.getPosition()))).toBeCloseTo(0, 7);
  expect(r.s.find('dz:purse:2').getQuantity()).toBe(3);
  const deliveries = r.s.objects().filter((o) => ((o.memo as string) ?? '').startsWith('dz:payment:2:'));
  expect(deliveries).toHaveLength(1);
  expect(deliveries[0]!.getName()).toMatch(/^Spice from /);
});

test('a seated player can reposition a crest, but off-ring drops return home', () => {
  const r = table();
  r.move(2, undefined, undefined, 'Red');
  r.expectCrest(1, 2);
  r.move(4, undefined, undefined, 'Red');
  r.move(6, 12);
  r.expectCrest(1, 4);
});

test('any participant can return and flip a crest beside the storm', () => {
  const r = table();
  r.g.Player.White.host = false;
  r.g.Player.Orange.host = true;
  r.move(3);
  r.expectCrest(1, 3);
  r.move(4, undefined, undefined, 'Orange');
  r.expectCrest(1, 4);
  expect(r.canFlip(r.crest(1), 'Orange')).toBe(true);
  expect(r.canFlip(r.crest(1), 'Red')).toBe(true);
  expect(r.canFlip(r.crest(1), 'Brown')).toBeFalsy();
});

test('every phase track leaves the ring clear unless a coin moves', () => {
  const r = table(2);
  for (let count = 1; count < 12; count += 1) {
    r.setPhases(count);
    for (let i = 1; i <= count; i += 1) {
      const coin = r.s.find(`dz:phase:${i}`);
      const [p, size] = [coin.getPosition(), coin.getBoundsNormalized().size];
      expect(Math.hypot(p.x, p.z) - Math.max(size.x, size.z) / 2, `${count} ${i}`).toBeGreaterThan(17.84);
    }
    for (let index = 0; index < 18; index += 1) {
      r.move(index);
      r.expectCrest(1, index);
    }
  }
  const [x, z] = spot(12);
  r.s.find('dz:phase:1').setPosition(at(x, 0.56, z));
  r.move(12);
  r.expectCrest(1, 17);
});

test('both swap sites must be free and the other crest available', () => {
  const r = table();
  const other = r.crest(2);
  other.setLock(true);
  r.move(1.3);
  r.expectCrest(1, 4);
  other.setLock(false);
  other.held_by_color = 'Red';
  other.setPosition(at(0, 3, 0));
  r.move(1.3);
  r.expectCrest(1, 4);
  expect(other.getPosition().y).toBe(3);
  other.held_by_color = undefined;
  r.modules().Ring.home(tableObject(other), playState(r.play()), 2);
  for (const sector of [1, 4]) {
    const block = r.block(...spot(sector));
    r.move(1.3);
    r.expectCrest(1, 4);
    r.expectCrest(2, 1);
    block.destruct();
  }
});

test('an older save keeps a crest already on the brass ring', () => {
  const r = table(6, false);
  [15.44, 15.76, 16.5].forEach((radius, i) => {
    const seat = i + 1;
    const [x, z] = spot(seat + 7, radius);
    r.crest(seat).setPosition(at(x, 0.6, z));
    r.crest(seat).setScale(at(0.65, 1, 0.65));
  });
  r.begin();
  for (let seat = 1; seat <= 3; seat += 1) {
    r.expectCrest(seat, seat + 7);
  }
});

test('the satin rim and shared back decal survive a reload', () => {
  const r = deal();
  r.reload(r.s.save());
  const crest = r.crest(1).data;
  expect(crest.CustomImage.ImageSecondaryURL).toBe(crest.CustomImage.ImageURL);
  expect(crest.AttachedDecals).toHaveLength(1);
  expect(crest.AttachedDecals[0].CustomDecal.ImageURL).toBe(staticUrl('/obj/rim/sitting-out.png'));
  expect(crest.AttachedDecals[0].Transform).toMatchObject({ rotX: -90, posY: -0.01 });
  const parts: Data[] = r.s.find('dz:inlay:rim').data.ChildObjects;
  const shine = (layer: string) =>
    parts.find((part) => part.CustomMesh.MeshURL === staticUrl('/obj/rim/station-' + layer + '.obj'))!.CustomMesh
      .CustomShader.SpecularIntensity;
  expect(shine('brass')).toBeGreaterThan(shine('bevel'));
  expect(shine('bevel')).toBeGreaterThan(shine('body'));
});

test('the old rail and tile depth upgrade only once', () => {
  const r = deal();
  const token = r.crest(1);
  expect(token.getCustomObject().thickness).toBeCloseTo(0.22, 7);
  expect(token.reloads).toBe(0);
  token.data.CustomImage.CustomTile.Thickness = 0.1;
  const frame = r.s.find('dz:inlay:rim');
  frame.memo = 'old revision';
  for (let i = 0; i < 2; i += 1) {
    r.reload(r.s.save());
  }
  expect(frame.isDestroyed()).toBe(true);
  expect(token.reloads).toBe(1);
  expect(r.crest(1).getGUID()).toBe(token.getGUID());
  expect(token.getCustomObject().thickness).toBeCloseTo(0.22, 7);
  r.expectRim(r.s.state().ring);
});

test('crests wait for a slow rail even after the flight deadline', () => {
  const r = table();
  const frame = r.s.find('dz:inlay:rim');
  const original = frame.getBoundsNormalized;
  frame.getBoundsNormalized = () => ({ center: { y: -0.5 }, size: { y: 1 } });
  r.modules().Ring.start(playState(r.play()));
  r.s.flush(16 * 60);
  expect(r.crest(1).getLock()).toBe(true);
  expect(r.crest(1).interactable).toBeFalsy();
  frame.getBoundsNormalized = original;
  r.s.flush(4);
  expect(r.crest(1).getLock()).toBeFalsy();
  expect(r.crest(1).interactable).toBe(true);
});

test('a missing support cannot trap crests below the rail', () => {
  const r = table();
  const frame = r.s.find('dz:inlay:rim');
  frame.loading_custom = true;
  r.g.Time = { time: 0 };
  r.modules().Ring.start(playState(r.play()));
  r.s.flush(4);
  expect(r.crest(1).getLock()).toBe(true);
  r.g.Time.time = 61;
  r.s.flush(4);
  expect(frame.isDestroyed()).toBe(true);
  expect(r.crest(1).getLock()).toBeFalsy();
  expect(r.crest(1).interactable).toBe(true);
  r.expectCrest(1, 4);
});

test('eighteen dashed sector lines and a borderless storm', () => {
  const r = table(6, false);
  const angles = Array.from({ length: 18 }, (_, i) => (20 * i * Math.PI) / 180);
  const radius = 242.5 / 487.06;
  r.play().sectors = angles.map((a) => [
    [0.5, 0.5],
    [0.5 + radius * Math.cos(a), 0.5 + radius * Math.sin(a)],
  ]);
  r.map().setScale(at(32.4, 0.72, 32.8));
  r.begin();
  const lines = (Object.values(r.map().getVectorLines()) as Data[]).map((line) =>
    (Object.values(line.points) as unknown[]).map((p) => r.map().positionToWorld(p) as number[])
  );
  expect(lines).toHaveLength(18);
  angles.forEach((angle, n) => {
    const line = lines[n]!;
    expect(line).toHaveLength(35 * 3 - 1);
    line.forEach((p, i) => {
      const distance = (Math.min(Math.floor(i / 3) * 7 + [0, 5, 6][i % 3]!, 242.5) * 30) / 487.06;
      expect(p[0]).toBeCloseTo(distance * Math.cos(angle), 7);
      expect(p[2]).toBeCloseTo(-distance * Math.sin(angle), 7);
      if (i % 3 === 2) {
        expect(p[1]).toBeLessThan(0.6);
      } else {
        expect(p[1]).toBeGreaterThan(0.65);
      }
    });
  });
  const storm = r.s.find('dz:storm');
  expect(storm.interactable).toBeFalsy();
  expect(Object.keys(storm.getVectorLines())).toHaveLength(0);
  const [sector, banner] = storm.data.ChildObjects as Data[];
  expect(sector!.ColorDiffuse.a).toBeCloseTo(0.28, 7);
  expect(sector!.Transform.posY - 0.5).toBeCloseTo(0.664, 7);
  expect(sector!.CustomMesh.MeshURL).toBe(staticUrl('/obj/storm/sector.obj'));
  expect(banner!.CustomMesh.DiffuseURL).toBe(staticUrl('/obj/storm/marker.png'));
  for (const layer of [sector!, banner!]) {
    expect(layer.CustomMesh.CastShadows).toBe(false);
    expect(layer.CustomMesh.ColliderURL).toBe(staticUrl('/obj/copperplate/collider.obj'));
    expect(layer.Transform.posY - 0.5 - 254 * layer.Transform.scaleY).toBeLessThan(0);
  }

  storm.setVectorLines([{ thickness: 0.034 }]);
  r.begin(JSON.stringify(r.play()));
  expect(r.s.find('dz:storm').getGUID()).toBe(storm.getGUID());
  expect(Object.keys(storm.getVectorLines())).toHaveLength(0);
  expect(Object.keys(r.map().getVectorLines())).toHaveLength(18);
});
