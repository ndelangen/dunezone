/* @vitest-environment jsdom */
/* @jsxImportSource ./three-jsx */
import { _roots, createRoot, extend, useFrame, useThree } from '@react-three/fiber/webgpu';
import { act } from '@testing-library/react';
import { useEffect } from 'react';
import { EventDispatcher, Group } from 'three';
import type { Scene } from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vite-plus/test';

/* These exercise the patched Fiber root and reconciler; only GPU driver calls are replaced. */
extend({ Group });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function rendererFor(canvas: HTMLCanvasElement, init = async () => {}) {
  return {
    domElement: canvas,
    backend: {},
    xr: new EventDispatcher(),
    init,
    render: vi.fn(),
    setPixelRatio: vi.fn(),
    getPixelRatio: () => 1,
    setSize: vi.fn(),
    dispose: vi.fn(),
  };
}

async function startPendingDisposal(outcome: 'successful' | 'failed') {
  const warn = vi.spyOn(console, 'warn');
  const disposalError = new Error('backend disposal failed');
  let finish!: () => void;
  const disposing = new Promise<void>((resolve, reject) => {
    finish = () => (outcome === 'failed' ? reject(disposalError) : resolve());
  });
  if (outcome === 'failed') {
    warn.mockImplementation(() => {});
  }
  const canvas = document.createElement('canvas');
  const originalRenderer = rendererFor(canvas);
  originalRenderer.dispose.mockImplementation(() => disposing);
  const first = createRoot(canvas);
  await first.configure({ renderer: () => originalRenderer as unknown as WebGPURenderer, frameloop: 'never' });
  await act(async () => {
    first.render(<group name="first" />);
  });
  vi.useFakeTimers();
  await act(async () => {
    first.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(originalRenderer.dispose).toHaveBeenCalledOnce();
  return { warn, disposalError, finish, canvas, originalRenderer };
}

function InvalidateOnUnmount() {
  useFrame(() => {});
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => () => invalidate(), [invalidate]);
  return <group />;
}

test('a mounted canvas releases its root without invalidating a retired scheduler root', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas);
  const disconnect = vi.spyOn(renderer.xr, 'removeEventListener');
  const root = createRoot(canvas);
  await root.configure({
    renderer: () => renderer as unknown as WebGPURenderer,
    frameloop: 'never',
    size: { width: 10, height: 10, top: 0, left: 0 },
  });
  await act(async () => {
    root.render(<InvalidateOnUnmount />);
  });
  const state = _roots.get(canvas)!.store.getState();
  const invalidate = vi.spyOn(state.internal.scheduler!, 'invalidateRoot');
  state.invalidate();
  expect(invalidate).toHaveBeenCalledWith(state.internal.rootId, 1, false);
  vi.useFakeTimers();
  await act(async () => {
    root.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(warn).not.toHaveBeenCalled();
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(Math.max(...disconnect.mock.invocationCallOrder)).toBeLessThan(renderer.dispose.mock.invocationCallOrder[0]);
});

test('a canvas removed while renderer initialization is pending finishes teardown after initialization', async () => {
  const warn = vi.spyOn(console, 'warn');
  let finish!: () => void;
  const initializing = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas, () => initializing);
  const root = createRoot(canvas);
  const configured = root.configure({
    renderer: () => renderer as unknown as WebGPURenderer,
    frameloop: 'never',
    size: { width: 10, height: 10, top: 0, left: 0 },
  });
  await Promise.resolve();
  vi.useFakeTimers();
  await act(async () => {
    root.unmount();
  });
  await act(async () => {
    finish();
    await configured;
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(warn).not.toHaveBeenCalled();
  expect(renderer.dispose).toHaveBeenCalledOnce();
});

test('an initialization failure still removes its partial root and releases the renderer', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  const renderer = {
    ...rendererFor(canvas, async () => {
      throw new Error('device refused');
    }),
    hasInitialized: () => false,
  };
  const root = createRoot(canvas);
  await expect(root.configure({ renderer: () => renderer as unknown as WebGPURenderer })).rejects.toThrow(
    'device refused'
  );
  vi.useFakeTimers();
  await act(async () => {
    root.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(warn).not.toHaveBeenCalled();
  expect(renderer.dispose).toHaveBeenCalledOnce();
});

test('the same canvas remounts without retaining or waking the previous root', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  for (let cycle = 0; cycle < 3; cycle += 1) {
    const renderer = rendererFor(canvas);
    const root = createRoot(canvas);
    await root.configure({ renderer: () => renderer as unknown as WebGPURenderer, frameloop: 'never' });
    await act(async () => {
      root.render(<InvalidateOnUnmount />);
    });
    const state = _roots.get(canvas)!.store.getState();
    vi.useFakeTimers();
    await act(async () => {
      root.unmount();
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(_roots.has(canvas)).toBe(false);
    state.invalidate();
    await act(async () => {
      root.render(<InvalidateOnUnmount />);
    });
    expect(_roots.has(canvas)).toBe(false);
    expect(renderer.dispose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  }
  expect(warn).not.toHaveBeenCalled();
});

test('a secondary canvas releases its root while the primary keeps the shared renderer', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas);
  Object.assign(renderer.backend, { isWebGPUBackend: true });
  const primary = createRoot(canvas);
  await primary.configure({
    id: 'lifecycle-primary',
    primary: true,
    renderer: () => renderer as unknown as WebGPURenderer,
    frameloop: 'never',
  });
  const otherCanvas = document.createElement('canvas');
  const secondary = createRoot(otherCanvas);
  const secondaryCreated = vi.fn();
  const secondaryRemoved = vi.fn();
  function SecondaryContent() {
    useEffect(() => secondaryRemoved, []);
    return <InvalidateOnUnmount />;
  }
  await secondary.configure({ share: 'lifecycle-primary', frameloop: 'never', onCreated: secondaryCreated });
  await act(async () => {
    primary.render(<InvalidateOnUnmount />);
    secondary.render(<SecondaryContent />);
  });
  expect(secondaryCreated).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ renderer }));
  vi.useFakeTimers();
  await act(async () => {
    secondary.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(secondaryRemoved).toHaveBeenCalledOnce();
  let primaryScene: Scene | undefined;
  await act(async () => {
    primaryScene = primary.render(<group name="still rendering" />).getState().scene;
  });
  expect(primaryScene?.getObjectByName('still rendering')).toBeDefined();
  expect(renderer.dispose).not.toHaveBeenCalled();
  await act(async () => {
    primary.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

test('an immediate remount cancels deferred teardown and keeps the canvas renderer alive', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas);
  const first = createRoot(canvas);
  const configuration = { renderer: () => renderer as unknown as WebGPURenderer, frameloop: 'never' as const };
  await first.configure(configuration);
  await act(async () => {
    first.render(<group name="first" />);
  });
  vi.useFakeTimers();
  await act(async () => {
    first.unmount();
  });
  const replacement = createRoot(canvas);
  await replacement.configure(configuration);
  await act(async () => {
    replacement.render(<group name="replacement" />);
  });
  await act(async () => {
    first.render(<group name="stale" />);
    first.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  const state = _roots.get(canvas)?.store.getState();
  expect(state?.scene.getObjectByName('replacement')).toBeDefined();
  expect(state?.internal.active).toBe(true);
  expect(renderer.dispose).not.toHaveBeenCalled();
  await act(async () => {
    replacement.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

test('an immediate remount shares pending initialization and retires the abandoned render', async () => {
  const warn = vi.spyOn(console, 'warn');
  let finish!: () => void;
  const initializing = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas, () => initializing);
  const makeRenderer = vi.fn(() => renderer as unknown as WebGPURenderer);
  const configuration = { renderer: makeRenderer, frameloop: 'never' as const };
  const first = createRoot(canvas);
  const firstConfigured = first.configure(configuration);
  first.render(<group name="abandoned" />);
  first.unmount();
  const replacement = createRoot(canvas);
  const replacementConfigured = replacement.configure(configuration);
  await act(async () => {
    finish();
    await Promise.all([firstConfigured, replacementConfigured]);
    replacement.render(<group name="replacement" />);
  });
  vi.useFakeTimers();
  await vi.advanceTimersByTimeAsync(500);
  const state = _roots.get(canvas)!.store.getState();
  expect(state.scene.getObjectByName('replacement')).toBeDefined();
  expect(state.scene.getObjectByName('abandoned')).toBeUndefined();
  expect(makeRenderer).toHaveBeenCalledOnce();
  expect(renderer.dispose).not.toHaveBeenCalled();
  await act(async () => {
    replacement.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

test('a completed root handle cannot unmount a new root on the same canvas', async () => {
  const warn = vi.spyOn(console, 'warn');
  const canvas = document.createElement('canvas');
  const originalRenderer = rendererFor(canvas);
  const first = createRoot(canvas);
  await first.configure({ renderer: () => originalRenderer as unknown as WebGPURenderer, frameloop: 'never' });
  await act(async () => {
    first.render(<group name="first" />);
  });
  vi.useFakeTimers();
  await act(async () => {
    first.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  const renderer = rendererFor(canvas);
  const replacement = createRoot(canvas);
  await replacement.configure({ renderer: () => renderer as unknown as WebGPURenderer, frameloop: 'never' });
  await act(async () => {
    replacement.render(<group name="replacement" />);
  });
  await act(async () => {
    first.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.get(canvas)?.store.getState().scene.getObjectByName('replacement')).toBeDefined();
  expect(renderer.dispose).not.toHaveBeenCalled();
  await act(async () => {
    replacement.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(originalRenderer.dispose).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

test.each(['successful', 'failed'] as const)(
  'a remount waits for %s asynchronous disposal before creating a fresh renderer',
  async (outcome) => {
    const { warn, disposalError, finish, canvas, originalRenderer } = await startPendingDisposal(outcome);
    const renderer = rendererFor(canvas);
    const makeRenderer = vi.fn(() => renderer as unknown as WebGPURenderer);
    const replacement = createRoot(canvas);
    const configured = replacement.configure({ renderer: makeRenderer, frameloop: 'never' });
    expect(makeRenderer).not.toHaveBeenCalled();
    await act(async () => {
      finish();
      await configured;
      replacement.render(<group name="replacement" />);
    });
    const state = _roots.get(canvas)?.store.getState();
    expect(state?.scene.getObjectByName('replacement')).toBeDefined();
    expect(state?.renderer).toBe(renderer);
    expect(makeRenderer).toHaveBeenCalledOnce();
    expect(renderer.dispose).not.toHaveBeenCalled();
    await act(async () => {
      replacement.unmount();
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(_roots.has(canvas)).toBe(false);
    expect(renderer.dispose).toHaveBeenCalledOnce();
    expect(originalRenderer.dispose).toHaveBeenCalledOnce();
    if (outcome === 'failed') {
      expect(warn).toHaveBeenCalledExactlyOnceWith('[R3F] Error disposing renderer', disposalError);
    } else {
      expect(warn).not.toHaveBeenCalled();
    }
  }
);

test('an abandoned replacement does not initialize after the old renderer releases the canvas', async () => {
  const { warn, finish, canvas, originalRenderer } = await startPendingDisposal('successful');
  const renderer = rendererFor(canvas);
  const factory = vi.fn(() => renderer as unknown as WebGPURenderer);
  const replacement = createRoot(canvas);
  const configured = replacement.configure({ renderer: factory, frameloop: 'never' });
  await act(async () => {
    replacement.unmount();
    finish();
    await configured;
  });
  await vi.advanceTimersByTimeAsync(500);

  expect(factory).not.toHaveBeenCalled();
  expect(_roots.has(canvas)).toBe(false);
  expect(originalRenderer.dispose).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

test.each(['successful', 'failed'] as const)(
  'repeated waiting replacements inherit the %s disposal gate and create only the latest renderer',
  async (outcome) => {
    const { warn, disposalError, finish, canvas, originalRenderer } = await startPendingDisposal(outcome);
    const unconfigured = createRoot(canvas);
    await act(async () => {
      unconfigured.unmount();
    });
    await vi.advanceTimersByTimeAsync(500);
    const waiting: {
      renderer: ReturnType<typeof rendererFor>;
      factory: ReturnType<typeof vi.fn<() => WebGPURenderer>>;
      root: ReturnType<typeof createRoot>;
      configured: ReturnType<ReturnType<typeof createRoot>['configure']>;
    }[] = [];
    for (let cycle = 0; cycle < 6; cycle += 1) {
      const renderer = rendererFor(canvas);
      const factory = vi.fn(() => renderer as unknown as WebGPURenderer);
      const root = createRoot(canvas);
      const configured = root.configure({ renderer: factory, frameloop: 'never' });
      root.render(<group name={`replacement-${cycle}`} />);
      await act(async () => {});
      waiting.push({ renderer, factory, root, configured });
      expect(waiting.flatMap((entry) => entry.factory.mock.calls)).toHaveLength(0);
      if (cycle < 5) {
        root.unmount();
      }
    }
    await act(async () => {
      finish();
      await Promise.all(waiting.map((entry) => entry.configured));
    });
    const latest = waiting.at(-1)!;
    expect(waiting.flatMap((entry) => entry.factory.mock.calls)).toHaveLength(1);
    expect(latest.factory).toHaveBeenCalledOnce();
    const state = _roots.get(canvas)!.store.getState();
    expect(state.renderer).toBe(latest.renderer);
    expect(state.scene.getObjectByName('replacement-5')).toBeDefined();
    expect(state.scene.children.filter((child) => child.name.startsWith('replacement-'))).toHaveLength(1);
    for (const entry of waiting) {
      expect(entry.renderer.dispose).not.toHaveBeenCalled();
    }
    await act(async () => {
      latest.root.unmount();
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(_roots.has(canvas)).toBe(false);
    expect(latest.renderer.dispose).toHaveBeenCalledOnce();
    expect(waiting.slice(0, -1).flatMap((entry) => entry.renderer.dispose.mock.calls)).toHaveLength(0);
    expect(originalRenderer.dispose).toHaveBeenCalledOnce();
    if (outcome === 'failed') {
      expect(warn).toHaveBeenCalledExactlyOnceWith('[R3F] Error disposing renderer', disposalError);
    } else {
      expect(warn).not.toHaveBeenCalled();
    }
  }
);

test('a real failed renderer startup stays observed during disposal', async () => {
  const canvas = document.createElement('canvas');
  vi.spyOn(canvas, 'getContext').mockReturnValue(null);
  const renderer = new WebGPURenderer({ canvas, forceWebGL: true });
  const root = createRoot(canvas);
  await expect(root.configure({ renderer: () => renderer, frameloop: 'never' })).rejects.toThrow(
    'getSupportedExtensions'
  );
  vi.useFakeTimers();
  await act(async () => {
    root.unmount();
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(_roots.has(canvas)).toBe(false);
});

test('disposing a real renderer before startup stays idle and can be repeated', async () => {
  const canvas = document.createElement('canvas');
  const getContext = vi.spyOn(canvas, 'getContext').mockReturnValue(null);
  const renderer = new WebGPURenderer({ canvas, forceWebGL: true });
  const init = vi.spyOn(renderer, 'init');
  await renderer.dispose();
  await renderer.dispose();
  expect(init).not.toHaveBeenCalled();
  expect(getContext).not.toHaveBeenCalled();
  expect(renderer.hasInitialized()).toBe(false);
});

test('configuring again with the same size props leaves the store alone, and a new size still reaches it', async () => {
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas);
  const root = createRoot(canvas);
  const configuration = {
    renderer: () => renderer as unknown as WebGPURenderer,
    frameloop: 'never' as const,
    size: { width: 10, height: 10, top: 0, left: 0 },
    /* Canvas memoizes these callbacks across renders. */
    onPointerMissed: () => {},
    onDragOverMissed: () => {},
    onDropMissed: () => {},
  };
  const props = (sizeProps: { width: number; height: number } | null) => ({
    ...configuration,
    _sizeProps: sizeProps,
  });
  await root.configure(props(null));
  const store = _roots.get(canvas)!.store;
  const notified = vi.fn();
  const unsubscribe = store.subscribe(notified);
  const invalidate = vi.spyOn(store.getState(), 'invalidate');
  /* `<Canvas>` configures on every render, with `null` while it has no width or height of its own. */
  await root.configure(props(null));
  await root.configure(props(null));
  expect(notified).not.toHaveBeenCalled();
  /* The store change used to draw a frame on every Canvas render, which scene changes rely on; it still does. */
  expect(invalidate).toHaveBeenCalledTimes(2);
  await root.configure(props({ width: 20, height: 10 }));
  expect(store.getState()._sizeProps).toEqual({ width: 20, height: 10 });
  notified.mockClear();
  await root.configure(props({ width: 20, height: 10 }));
  expect(notified).not.toHaveBeenCalled();
  unsubscribe();
  await act(async () => {
    root.unmount();
  });
});

test('removing an object from the scene asks for a frame', async () => {
  const canvas = document.createElement('canvas');
  const renderer = rendererFor(canvas);
  const root = createRoot(canvas);
  await root.configure({
    renderer: () => renderer as unknown as WebGPURenderer,
    frameloop: 'never',
    size: { width: 10, height: 10, top: 0, left: 0 },
  });
  await act(async () => {
    root.render(
      <group>
        <group name="removed" />
      </group>
    );
  });
  const invalidate = vi.spyOn(_roots.get(canvas)!.store.getState(), 'invalidate');
  await act(async () => {
    root.render(<group />);
  });
  expect(invalidate).toHaveBeenCalled();
  await act(async () => {
    root.unmount();
  });
});
