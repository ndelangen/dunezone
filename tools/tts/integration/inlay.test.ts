/* Ported from test-inlay.py: the seat emblems and the tank symbols. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, staticUrl } from './session';
import type { TestSession } from './session';

const ATREIDES = { emblemObj: '/obj/emblem/atreides.obj', color: '#216123' };
const CHOAM = { emblemObj: '/obj/generic/choam.obj', color: '#B11B20' };
const COLLIDER = '/obj/copperplate/collider.obj';

let s: TestSession;
let inlay: Data;
let tabletop: Data;
let vats: Data;
let tanks: Data;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  reload();
});

afterEach(() => {
  s.uninstall();
});

function seats(count: number) {
  s.session().session.seats = seatColors.slice(0, count);
}

function reload() {
  s.start();
  ({ Inlay: inlay, Tabletop: tabletop, Vats: vats, Tanks: tanks } = s.modules());
  seats(6);
}

const objects = () => s.objects();
const degrees = (radians: number) => (radians * 180) / Math.PI;

function only(): FakeObject {
  const all = objects();
  expect(all).toHaveLength(1);
  return all[0];
}

function tankPlay(count: number) {
  const rows = Array.from({ length: count }, (_, i) => ({ seat: i + 1 }));
  return { count, tanks: rows, inlays: rows.map((row) => ({ ...ATREIDES, ...row })) };
}

test('the tanks replace legacy tokens with the seat art or a clear bay', () => {
  const row = { seat: 1 };
  const game = { inlays: [{ ...CHOAM, seat: 1 }] };
  const old = s.spawnObjectData({ data: { Name: 'Custom_Tile', GMNotes: 'dz:tanks:1' } }) as FakeObject;
  const base = vats.symbol(game, row, 0, 6, old) as FakeObject;
  expect(old.isDestroyed()).toBe(true);
  expect(base.getLock()).toBeTruthy();
  expect(base.interactable).toBeFalsy();
  expect(base.getPosition().z).toBeCloseTo(-vats.center, 7);
  const crest = base.data.ChildObjects[0];
  expect(crest.CustomMesh.MeshURL).toBe(staticUrl(CHOAM.emblemObj));
  expect(crest.CustomMesh.ColliderURL).toBe(staticUrl(COLLIDER));
  expect(base.getPosition().y + crest.Transform.posY + 10 * crest.Transform.scaleY).toBeGreaterThan(0.504);
  expect((vats.symbol(game, row, 0, 6, base) as FakeObject).getGUID()).toBe(base.getGUID());
  const empty = vats.symbol({}, row, 0, 6, base) as FakeObject;
  expect(empty.interactable).toBeFalsy();
  expect(empty.data.ChildObjects ?? []).toHaveLength(0);
  expect(base.isDestroyed()).toBe(true);
});

test('the tank symbols keep even margins along the arc', () => {
  for (let count = 2; count <= 16; count += 1) {
    seats(count);
    tanks.start(tankPlay(count));
    s.flush();
    for (let seat = 1; seat <= count; seat += 1) {
      const mark = s.find(`dz:tanks:${seat}`);
      const p = mark.getPosition();
      const angle = Math.atan2(p.x, -p.z);
      const where = `${count} seats, seat ${seat}`;
      expect(angle, where).toBeCloseTo(vats.halfAngle * ((2 * seat - 1) / count - 1), 7);
      expect(mark.getRotation().y, where).toBeCloseTo(-degrees(angle), 7);
      const r = Math.hypot(p.x, p.z);
      const art = mark.data.ChildObjects[0].Transform;
      const half = 50 * art.scaleX;
      expect(art.scaleX).toBeCloseTo(art.scaleZ, 7);
      expect(art.posX).toBeCloseTo(-half, 7);
      expect(art.posZ).toBeCloseTo(-half, 7);
      expect(r - vats.inner).toBeCloseTo(vats.outer - r, 7);
      expect(r - half - vats.inner, where).toBeGreaterThan(0.4);
      expect(vats.outer - Math.hypot(r + half, half), where).toBeGreaterThan(0.4);
      /* Even a square homebrew mark must clear the radial edges. */
      expect((r - half) * Math.tan(vats.halfAngle / count) - half, where).toBeGreaterThan(0.15);
    }
  }
});

test('a reload retires the label and realigns reused marks', () => {
  const play = tankPlay(16);
  seats(16);
  tanks.start(play);
  s.flush();
  const label = s.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:tanks:label' } }) as FakeObject;
  label.setPosition([0, -0.5, -20.86]);
  /* A narrow bay keeps the same mark size with or without a label. */
  const mark = s.find('dz:tanks:1');
  mark.setPosition([0, -0.5, -19.4]);
  mark.setRotation([0, 0, 0]);
  reload();
  seats(16);
  tanks.start(play);
  s.flush();
  expect(label.isDestroyed()).toBe(true);
  expect(objects().map((o) => o.getGMNotes())).not.toContain('dz:tanks:label');
  expect(s.find('dz:tanks:1').getGUID()).toBe(mark.getGUID());
  const [first, last] = [mark.getPosition(), s.find('dz:tanks:16').getPosition()];
  expect(first.x).toBeCloseTo(-last.x, 7);
  expect(first.z).toBeCloseTo(last.z, 7);
  expect(Math.hypot(first.x, first.z)).toBeCloseTo(19.65, 7);
  expect(mark.getRotation().y).toBeCloseTo(-degrees(Math.atan2(first.x, -first.z)), 7);
});

test('the alignment and clearance', () => {
  for (let count = 2; count <= 16; count += 1) {
    seats(count);
    for (let seat = 1; seat <= count; seat += 1) {
      inlay.set(seat, { ...ATREIDES });
      const mark = only();
      const mesh = mark.data.CustomMesh;
      expect(mesh.MeshURL).toBe(staticUrl(ATREIDES.emblemObj));
      expect(mesh.ColliderURL).toBe(staticUrl(COLLIDER));
      expect(mark.interactable).toBeFalsy();
      expect(mark.getLock()).toBeTruthy();
      /* TTS mirrors OBJ X on import. Check the center, top and right in player space. */
      for (const [x, z] of [
        [50, 50],
        [50, 100],
        [100, 50],
      ]) {
        const p = mark.positionToWorld([-x, 10, -z]) as number[];
        const target = tabletop.station(count, seat, (x - 50) * 0.076, (z - 50) * 0.076);
        expect(p[0]).toBeCloseTo(target.x, 7);
        expect(p[2]).toBeCloseTo(target.z, 7);
        expect(p[1]).toBeGreaterThan(0.5);
        expect(p[1]).toBeLessThan(0.51);
      }
      expect((mark.positionToWorld([0, -254, 0]) as number[])[1]).toBeLessThan(0.5);
      inlay.clear();
    }
  }
});

test('a retired CHOAM emblem keeps its saved path and draws the generic mark', () => {
  const path = '/obj/emblem/choam.obj';
  inlay.set(2, { ...CHOAM, emblemObj: path });
  const mark = only();
  expect(mark.getGMNotes()).toContain(path);
  expect(mark.data.CustomMesh.MeshURL).toBe(staticUrl(CHOAM.emblemObj));
});

test('a swap and missing artwork', () => {
  inlay.set(2, { ...ATREIDES });
  const first = only();
  expect(first.data.ColorDiffuse.g).toBeGreaterThan(first.data.ColorDiffuse.r);
  inlay.set(2, { ...CHOAM });
  const second = only();
  expect(first.isDestroyed()).toBe(true);
  expect(second.data.CustomMesh.MeshURL).toBe(staticUrl(CHOAM.emblemObj));
  expect(second.data.ColorDiffuse.r).toBeGreaterThan(second.data.ColorDiffuse.g);
  inlay.set(2, {});
  expect(second.isDestroyed()).toBe(true);
  expect(objects()).toHaveLength(0);
});

test('a saved game reuses matching art and restores missing marks', () => {
  const kits = [
    { seat: 5, definition: { data: { themeColor: '#000000' } }, variant: ATREIDES },
    { seat: 2, definition: { ...CHOAM, data: { themeColor: CHOAM.color } }, variant: ATREIDES },
  ];
  const play = { inlays: inlay.prepare(kits) };
  inlay.set(5, { ...ATREIDES });
  const mark = only();
  mark.interactable = true;
  inlay.set(4, { ...CHOAM });
  reload();
  inlay.start(play);
  inlay.start(play);
  expect(objects()).toHaveLength(2);
  expect(mark.isDestroyed()).toBe(false);
  expect(mark.interactable).toBeFalsy();
  expect(mark.data.ColorDiffuse.r).toBeGreaterThan(0.062);
  expect(mark.data.ColorDiffuse.g).toBeLessThan(0.15);
  const others = objects().filter((o) => o.getGUID() !== mark.getGUID());
  expect(others).toHaveLength(1);
  expect(others[0].data.CustomMesh.MeshURL).toBe(staticUrl(CHOAM.emblemObj));
  expect((others[0].getGMNotes() as string).startsWith('dz:inlay:2:')).toBe(true);
});

test('a resize replaces only the mark', () => {
  const fog = s.spawnObjectData({ data: { Name: 'FogOfWarTrigger', GMNotes: 'dz:private' } }) as FakeObject;
  inlay.set(2, { ...CHOAM });
  const marks = objects().filter((o) => o.type === 'Custom_Model');
  expect(marks).toHaveLength(1);
  seats(16);
  inlay.set(2, { ...CHOAM });
  expect(marks[0].isDestroyed()).toBe(true);
  expect(objects()).toHaveLength(2);
  inlay.clear();
  expect(objects().map((o) => o.getGUID())).toEqual([fog.getGUID()]);
});
