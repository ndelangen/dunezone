import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createFlat } from './flat';

afterEach(() => {
  vi.unstubAllGlobals();
});

function controls() {
  const frames = vi.fn<typeof Wait.frames>();
  vi.stubGlobal('Wait', { frames });
  const flat = createFlat({
    tint: () => ({ r: 0.5, g: 0.5, b: 0.5, a: 1 }),
    model: (path) => path,
    action: { size: 42, ink: '#F2EEE3' },
  });
  return { flat, frames };
}

test('clicking again extends the flash and restores the original tint once', () => {
  const { flat, frames } = controls();
  const base = { r: 0.2, g: 0.3, b: 0.4 } as Color;
  const getColorTint = vi.fn(() => base);
  const setColorTint = vi.fn<GObject['setColorTint']>();
  const piece: Partial<GObject> = { getGUID: () => 'abc123', getColorTint, setColorTint, isDestroyed: () => false };
  flat.flash(piece as GObject);
  flat.flash(piece as GObject);
  expect(getColorTint).toHaveBeenCalledOnce();
  expect(frames.mock.calls.map(([, delay]) => delay)).toEqual([8, 8]);
  frames.mock.calls[0][0]();
  expect(setColorTint).toHaveBeenCalledTimes(2);
  frames.mock.calls[1][0]();
  expect(setColorTint).toHaveBeenCalledTimes(3);
  expect(setColorTint).toHaveBeenLastCalledWith(base);
});

test('the control becomes clickable only after all its colliders accept triggers', () => {
  const { flat, frames } = controls();
  const trigger = vi.fn<Component['set']>();
  const collider: Partial<Component> = { set: trigger };
  let loading = true;
  const piece: Partial<GObject> = {
    get loading_custom() {
      return loading;
    },
    use_gravity: true,
    interactable: false,
    isDestroyed: () => false,
    getComponentsInChildren: (kind) => (kind === 'Collider' ? [collider as Component, collider as Component] : []),
    setLock: vi.fn(),
  };
  flat.enable(piece as GObject);
  expect(piece.use_gravity).toBe(false);
  expect(piece.interactable).toBe(false);
  expect(piece.setLock).not.toHaveBeenCalled();
  expect(frames.mock.calls[0][1]).toBe(2);
  loading = false;
  frames.mock.calls[0][0]();
  expect(trigger.mock.calls).toEqual([
    ['isTrigger', true],
    ['isTrigger', true],
  ]);
  expect(piece.setLock).toHaveBeenCalledExactlyOnceWith(false);
  expect(piece.interactable).toBe(true);
});

test('the label stays above the mesh and shifts to center letters that descend below the baseline', () => {
  const { flat } = controls();
  const tile = flat.shape(1, 2, 5);
  const start = flat.caption('Start', 1, 2);
  const deal = flat.caption('Deal starting hands', 1, 2);
  expect(start.Transform.posY).toBeGreaterThan(tile.Transform.posY);
  expect(deal.Transform.posZ - start.Transform.posZ).toBeCloseTo(0.0672);
});
