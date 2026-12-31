import { afterEach, expect, test, vi } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import { createTableGeometry, matches, transform } from './tableGeometry';
import { createTabletop } from './tabletop';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sizes = [
  { radius: 32.75, scale: 1, width: 10.25, privateRear: 6.9 },
  { radius: 40, scale: 0.8, width: 7.6, privateRear: 6 },
];

function fixture(seats: () => readonly PlayerSeatColor[] = () => ['White', 'Red']) {
  return createTabletop({ seats, sizes, ringRadius: 16.5, version: '?v=test', url: (path) => path });
}

test('the first chair faces the centre and each scaled screen ends at the public radius', () => {
  const table = fixture();
  const geometry = createTableGeometry(sizes);
  expect(table.station(2, 1, 4, 2)).toEqual({ x: 4, z: -30.75 });
  expect(table.privateWidth(2)).toBeCloseTo(20.3);
  expect(table.privateWidth(3)).toBeCloseTo(18.8);
  expect(table.seatYaw(3, 2)).toBe(240);
  expect(table.seatYaw(3, 3)).toBe(120);
  for (let seat = 1; seat <= 3; seat++) {
    const pose = geometry.privatePose(3, seat);
    const front = table.station(3, seat, 0, 5.7);
    expect(Math.hypot(front.x, front.z)).toBeCloseTo(table.publicRadius(3));
    expect(Math.hypot(pose.posX, pose.posZ) - pose.scaleZ / 2).toBeCloseTo(table.publicRadius(3));
    expect(pose.scaleX).toBeCloseTo(18.8 * 0.8);
    expect(pose.posY - pose.scaleY / 2).toBeCloseTo(0.51);
  }
});

test('a rotated private zone excludes pieces touching the inset', () => {
  const zone = {
    getPosition: () => ({ x: 3, z: 1 }),
    getScale: () => ({ x: 10, z: 4 }),
    getRotation: () => ({ y: 90 }),
  } as GObject;
  const { covers } = fixture();
  expect(covers(zone, { x: 4.49, z: 1 }, 0.5)).toBe(true);
  expect(covers(zone, { x: 4.5, z: 1 }, 0.5)).toBe(false);
  expect(covers(zone, { x: 3, z: -3.5 }, 0.5)).toBe(false);
});

test('stock zones accept wrapped angles and small rounding differences but preserve host edits', () => {
  const pose = transform(0, 1.12, -39.4, 270, 15, 1.17, 2.4);
  expect(matches({ ...pose, rotX: 360, rotY: -90.01, posZ: -39.39 }, pose)).toBe(true);
  expect(matches({ ...pose, rotZ: -359.97 }, pose)).toBe(false);
  expect(matches({ ...pose, scaleX: 14.97 }, pose)).toBe(false);
});

test('leader tags follow the live seats while wheel and dial tags carry their own owner', () => {
  let seats: PlayerSeatColor[] = ['White', 'Red'];
  const { dealOwner } = fixture(() => seats);
  expect(dealOwner('dz:leader:02')).toBe('Red');
  seats = ['Red', 'Mint'];
  expect(dealOwner('dz:leader:02')).toBe('Mint');
  expect(dealOwner('dz:wheel:White:1')).toBe('White');
  expect(dealOwner('dz:dial:Sky:')).toBe('Sky');
  for (const tag of [undefined, 'dz:leader:1:2', 'dz:leader:0', 'dz:dial:Blue', 'dz:wheel:R2:', 'dz:dial::']) {
    expect(dealOwner(tag)).toBeUndefined();
  }
});

test('stations remain closed until the last opening step ends, including saves without a step index', () => {
  const { stationsOpen } = fixture();
  const steps = [{ kind: 'storm' }];
  expect(stationsOpen({})).toBe(true);
  expect(stationsOpen({ opening: { steps } })).toBe(false);
  expect(stationsOpen({ opening: { steps, index: 1 } })).toBe(false);
  expect(stationsOpen({ opening: { steps, index: 2 } })).toBe(true);
});

test('a spectating host can use public controls when the colour identifies one person', () => {
  const spectators = [{ host: false, seated: false }];
  vi.stubGlobal('printToColor', vi.fn());
  vi.stubGlobal('Player', {
    getSpectators: () => spectators,
    get Grey() {
      throw new Error('Grey has no player entry');
    },
    Black: { host: true, seated: false },
  });
  const { participating, notify } = fixture();
  expect(participating('Grey')).toBe(false);
  spectators[0].host = true;
  expect(participating('Grey')).toBe(true);
  notify('spectator', 'Grey');
  expect(printToColor).not.toHaveBeenCalled();
  spectators.push({ host: false, seated: false });
  expect(participating('Grey')).toBe(false);
  expect(participating('Black')).toBe(true);
});

test('a hotseat host keeps public controls but only an occupied seat receives private messages', () => {
  const print = vi.fn();
  const host = { seated: false, host: true };
  vi.stubGlobal('printToColor', print);
  vi.stubGlobal('Player', { White: host });
  const { participating, notify } = fixture();
  expect(participating('White')).toBe(true);
  notify('first', 'White');
  host.seated = true;
  notify('second', 'White');
  notify('third', 'White', { r: 1, g: 0, b: 0 });
  host.seated = false;
  notify('last', 'White');
  expect(print.mock.calls).toEqual([
    ['second', 'White'],
    ['third', 'White', { r: 1, g: 0, b: 0 }],
  ]);
});

test('a restored deal hides the flight from other players until the model loads', () => {
  const pending: (() => void)[] = [];
  vi.stubGlobal('Wait', {
    frames: (f: () => void, delay: number) => {
      expect(delay).toBe(4);
      pending.push(f);
    },
  });
  const hide = vi.fn();
  let loading = true;
  const restored: Partial<GObject> = {
    attachInvisibleHider: hide,
    isDestroyed: () => false,
    get loading_custom() {
      return loading;
    },
  };
  const piece = restored as GObject;
  const { shieldDeal } = fixture();
  shieldDeal(piece);
  expect(hide).toHaveBeenLastCalledWith('dz:landing', true, ['Grey', 'Black', ...seatColors]);
  expect(pending).toHaveLength(0);
  shieldDeal(piece, 'Red', true);
  pending[0]();
  expect(hide).toHaveBeenLastCalledWith('dz:landing', true, [
    'Grey',
    'Black',
    ...seatColors.filter((c) => c !== 'Red'),
  ]);
  loading = false;
  pending[1]();
  expect(hide).toHaveBeenLastCalledWith('dz:landing', false);
});
