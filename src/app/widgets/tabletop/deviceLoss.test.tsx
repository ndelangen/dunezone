/* @vitest-environment jsdom */

import { MantineProvider } from '@mantine/core';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import {
  DEVICE_RECOVERY_DELAY_MS,
  DEVICE_RECOVERY_LIMIT,
  DEVICE_RECOVERY_WINDOW_MS,
  nextDeviceRecovery,
  reportRendererErrors,
  watchDeviceLoss,
} from './deviceLoss';
import { TABLE_GRAPHICS_LOST, TABLE_GRAPHICS_UNAVAILABLE } from './useTableGraphics';

type LostInfo = { api: 'WebGL' | 'WebGPU'; message: string; reason: string | null; originalEvent: unknown };

/* A renderer as three builds one: its own loss handler marks it lost, and every later draw is skipped. */
function fakeRenderer(lost = false) {
  return {
    _isDeviceLost: lost,
    onDeviceLost(this: { _isDeviceLost: boolean }, _info: LostInfo) {
      this._isDeviceLost = true;
    },
  };
}

const LOSS: LostInfo = { api: 'WebGPU', message: 'GPU reset', reason: 'unknown', originalEvent: null };

/* The canvas under test draws nothing: each mount stands for one new renderer, handed to onCreated once as Fiber does. */
const renderers: ReturnType<typeof fakeRenderer>[] = [];
const failures = { next: 0 };
vi.mock('@react-three/fiber', () => ({
  Canvas: ({ onCreated, children }: { onCreated?: (state: { renderer: unknown }) => void; children: ReactNode }) => {
    if (failures.next > 0) {
      failures.next -= 1;
      throw new Error('no adapter while the GPU restarts');
    }
    const created = useRef(onCreated);
    created.current = onCreated;
    useEffect(() => {
      const renderer = fakeRenderer();
      renderers.push(renderer);
      created.current?.({ renderer });
    }, []);
    /* Only the scene's own markup: the table's lights are three objects that the DOM has no tags for. */
    const scene = (Array.isArray(children) ? children : [children]).at(-1) as ReactNode;
    return <div data-testid="canvas">{scene}</div>;
  },
  useFrame: () => {},
  useThree: (select: (state: unknown) => unknown) =>
    select({ renderer: { domElement: { isConnected: true } }, invalidate: () => {} }),
}));
vi.mock('./useTableGraphics', async (load) => ({
  ...(await load<Record<string, unknown>>()),
  useTableGraphics: () => 'ready',
}));
vi.mock('./tableLighting', () => ({ useTableLighting: () => 1 }));
vi.mock('./tablePalette', () => ({ useTablePalette: () => ({ keyLight: '#fff', fillLight: '#fff' }) }));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  renderers.length = 0;
  failures.next = 0;
});

async function renderTable() {
  const { TabletopCanvas } = await import('./TabletopCanvas');
  vi.useFakeTimers();
  render(
    <MantineProvider>
      <TabletopCanvas camera={{}} presentation="play">
        <span>scene</span>
      </TabletopCanvas>
    </MantineProvider>
  );
}

/** Loses the newest renderer's device and lets the pause before a new one pass. */
function loseDevice() {
  act(() => renderers.at(-1)!.onDeviceLost(LOSS));
  act(() => {
    vi.advanceTimersByTime(DEVICE_RECOVERY_DELAY_MS);
  });
}

test('three still marks the renderer lost, and the watcher hears the loss once', () => {
  const renderer = fakeRenderer();
  const onLost = vi.fn();
  watchDeviceLoss(renderer, onLost);
  renderer.onDeviceLost(LOSS);
  renderer.onDeviceLost(LOSS);
  expect(renderer._isDeviceLost).toBe(true);
  expect(onLost).toHaveBeenCalledOnce();
});

test('a watcher that stopped hears nothing', () => {
  const renderer = fakeRenderer();
  const onLost = vi.fn();
  watchDeviceLoss(renderer, onLost)();
  renderer.onDeviceLost(LOSS);
  expect(onLost).not.toHaveBeenCalled();
});

test('a renderer lost before the watcher came is answered as soon as it is watched', async () => {
  const onLost = vi.fn();
  watchDeviceLoss(fakeRenderer(true), onLost);
  await Promise.resolve();
  expect(onLost).toHaveBeenCalledOnce();
});

test('recoveries stop at the limit within a window, and older ones stop counting', () => {
  let recent: number[] = [];
  for (let index = 0; index < DEVICE_RECOVERY_LIMIT; index++) {
    const next = nextDeviceRecovery(recent, 1000 + index);
    expect(next.allowed).toBe(true);
    recent = next.recent;
  }
  expect(nextDeviceRecovery(recent, 2000).allowed).toBe(false);
  expect(nextDeviceRecovery(recent, 1000 + DEVICE_RECOVERY_WINDOW_MS).allowed).toBe(true);
});

test('a lost GPU device starts the table on a new renderer instead of freezing its last frame', async () => {
  await renderTable();
  expect(renderers).toHaveLength(1);
  act(() => renderers[0]!.onDeviceLost(LOSS));
  /* The GPU gets a moment to come back first. */
  expect(renderers).toHaveLength(1);
  act(() => {
    vi.advanceTimersByTime(DEVICE_RECOVERY_DELAY_MS);
  });
  expect(renderers).toHaveLength(2);
  expect(screen.getByText('scene')).toBeDefined();
});

test('a device that keeps failing ends in a reload message, not a loop of new renderers', async () => {
  await renderTable();
  for (let index = 0; index < DEVICE_RECOVERY_LIMIT + 1; index++) {
    loseDevice();
  }
  expect(renderers).toHaveLength(DEVICE_RECOVERY_LIMIT + 1);
  expect(screen.getByRole('alert').textContent).toBe(TABLE_GRAPHICS_LOST);
  expect(screen.queryByTestId('canvas')).toBeNull();
});

test('a replacement that fails to start is tried again within the budget', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await renderTable();
  /* React renders a throwing tree twice before the boundary takes it. */
  failures.next = 2;
  loseDevice();
  /* The failed start counts as one more loss and gets its own pause. */
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => {
    vi.advanceTimersByTime(DEVICE_RECOVERY_DELAY_MS);
  });
  expect(renderers).toHaveLength(2);
  expect(screen.getByText('scene')).toBeDefined();
});

test('the first renderer failing to start still says the browser cannot draw', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  failures.next = 2;
  await renderTable();
  expect(screen.getByRole('alert').textContent).toBe(TABLE_GRAPHICS_UNAVAILABLE);
});

test("an error three only logs is reported too, after three's own handling", () => {
  const seen: string[] = [];
  const renderer = {
    onError: (info: unknown) => {
      seen.push(`three: ${(info as { message: string }).message}`);
    },
  };
  reportRendererErrors(renderer as never, (name, detail) => seen.push(`${name}: ${detail}`));
  (renderer.onError as (info: unknown) => void)({
    api: 'WebGPU',
    type: 'GPUValidationError',
    message: 'frame refused',
  });
  expect(seen).toEqual(['three: frame refused', 'WebGPU GPUValidationError: frame refused']);
});
