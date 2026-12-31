import { afterEach, expect, test, vi } from 'vite-plus/test';

import { below } from './motion';
import { createVats } from './vats';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fixture() {
  const onlyFor = vi.fn();
  const vats = createVats({
    pad: { inner: 18, outer: 21.3, halfAngle: 0.61, revivalHeight: 0.016 },
    model: (path) => path,
    url: (path) => path,
    inlay: { model: () => undefined },
    version: 'test',
    onlyFor,
  });
  return { vats, onlyFor };
}

test('the control and the cases face along the same curve at different radii', () => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const { vats } = fixture();
  const firstSeat = vats.halfAngle * (1 / 6 - 1);
  expect(vats.pose(firstSeat)[3]).toBe(29.125354585816844);
  for (const radius of [undefined, 18.5]) {
    const [x, y, z, yaw] = vats.pose(-0.2, radius);
    expect(Math.hypot(x, z)).toBeCloseTo(radius ?? 19.65);
    expect(y).toBe(0.516);
    expect(yaw).toBeCloseTo((0.2 * 180) / Math.PI);
  }
});

test('the old casualty row stays marked while covered and is collected at the first reveal', () => {
  const { vats, onlyFor } = fixture();
  const rim = { memo: 'test', setColorTint: vi.fn(), setLock: vi.fn(), setPosition: vi.fn() } as unknown as GObject;
  const label = {
    getPosition: () => ({ z: -20.4 }),
    setPosition: vi.fn(),
    setLock: vi.fn(),
    destruct: vi.fn(),
  } as unknown as GObject;
  vats.start({ rim, label }, { covered: true });
  expect(onlyFor).toHaveBeenCalledWith(label);
  expect(label.setPosition).toHaveBeenCalledWith(below);
  expect(label.memo).toBe('dz:legacy:casualties');
  expect(label.destruct).not.toHaveBeenCalled();
  expect(vats.start({ rim, label }, [])).toBe(16.45);
  expect(label.destruct).toHaveBeenCalledOnce();
});
