/* @vitest-environment jsdom */

import { MantineProvider } from '@mantine/core';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { DEVICE_RECOVERY_LIMIT, DEVICE_RECOVERY_WINDOW_MS, nextDeviceRecovery, watchDeviceLoss } from './deviceLoss';
import { TABLE_GRAPHICS_UNAVAILABLE } from './useTableGraphics';

type LostInfo = { api: string; message: string; reason: string | null; originalEvent: unknown };

/* A renderer as three builds one: its own loss handler marks it lost, and every later draw is skipped. */
function fakeRenderer() {
  const renderer = {
    lost: false,
    onDeviceLost(this: { lost: boolean }, _info: LostInfo) {
      this.lost = true;
    },
  };
  return renderer;
}

const LOSS: LostInfo = { api: 'WebGPU', message: 'GPU reset', reason: 'unknown', originalEvent: null };

/* The canvas under test draws nothing: each mount stands for a new renderer, handed to onCreated as Fiber does. */
const renderers: ReturnType<typeof fakeRenderer>[] = [];
vi.mock('@react-three/fiber/webgpu', () => ({
  Canvas: ({ onCreated, children }: { onCreated?: (state: { renderer: unknown }) => void; children: ReactNode }) => {
    useEffect(() => {
      const renderer = fakeRenderer();
      renderers.push(renderer);
      onCreated?.({ renderer });
    }, [onCreated]);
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  renderers.length = 0;
});

test('three still marks the renderer lost, and the watcher hears the loss once', () => {
  const renderer = fakeRenderer();
  const onLost = vi.fn();
  watchDeviceLoss(renderer, onLost);
  renderer.onDeviceLost(LOSS);
  renderer.onDeviceLost(LOSS);
  expect(renderer.lost).toBe(true);
  expect(onLost).toHaveBeenCalledExactlyOnceWith(LOSS);
});

test('a watcher that stopped hears nothing', () => {
  const renderer = fakeRenderer();
  const onLost = vi.fn();
  watchDeviceLoss(renderer, onLost)();
  renderer.onDeviceLost(LOSS);
  expect(onLost).not.toHaveBeenCalled();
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
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const { TabletopCanvas } = await import('./TabletopCanvas');
  render(
    <MantineProvider>
      <TabletopCanvas camera={{}} presentation="play">
        <span>scene</span>
      </TabletopCanvas>
    </MantineProvider>
  );
  expect(renderers).toHaveLength(1);
  act(() => renderers[0]!.onDeviceLost(LOSS));
  expect(renderers).toHaveLength(2);
  expect(screen.getByText('scene')).toBeDefined();
  /* A device that keeps failing ends in the message, not a loop of new renderers. */
  for (let index = 1; index < DEVICE_RECOVERY_LIMIT + 1; index++) {
    act(() => renderers[index]!.onDeviceLost(LOSS));
  }
  expect(renderers).toHaveLength(DEVICE_RECOVERY_LIMIT + 1);
  expect(screen.getByRole('alert').textContent).toBe(TABLE_GRAPHICS_UNAVAILABLE);
  expect(screen.queryByTestId('canvas')).toBeNull();
});
