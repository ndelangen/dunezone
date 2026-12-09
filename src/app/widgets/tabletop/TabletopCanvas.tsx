/* @jsxImportSource ./three-jsx */

import { Canvas, useFrame, useThree } from '@react-three/fiber/webgpu';
import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NeutralToneMapping } from 'three';
import type { WebGPURenderer } from 'three/webgpu';

import { nextDeviceRecovery, watchDeviceLoss } from './deviceLoss';
import { SceneHoldsContext } from './sceneHolds';
import type { SceneHolds } from './sceneHolds';
import { releaseSharedMeshes } from './sharedMeshes';
import { rendersInSoftware } from './softwareRendering';
import { TableGraphicsBoundary, TableGraphicsUnavailable } from './TableGraphicsBoundary';
import { useTableLighting } from './tableLighting';
import { useTablePalette } from './tablePalette';
import { TABLE_ANTIALIAS, TABLE_DPR } from './tableRendering';
import { useTableGraphics } from './useTableGraphics';

/** Releases the table's shared shapes before Fiber disposes the renderer after root teardown. */
function ReleaseSharedMeshesOnUnmount() {
  const renderer = useThree((state) => state.renderer);
  useEffect(
    () => () => {
      if (!renderer.domElement.isConnected) {
        releaseSharedMeshes(renderer);
      }
    },
    [renderer]
  );
  return null;
}

/* The table's lights, scaled by this viewer's lighting choice; only they re-render while the slider moves. */
function TableLights() {
  const lighting = useTableLighting();
  const palette = useTablePalette();
  return (
    <>
      <ambientLight intensity={1.25 * lighting} />
      <directionalLight position={[-4, 9, 5]} intensity={3.1 * lighting} color={palette.keyLight} />
      <pointLight position={[5, 4, -4]} intensity={14 * lighting} distance={16} color={palette.fillLight} />
    </>
  );
}

/* A part that never lets go stops holding the scene after this long, so the renderer still settles to drawing on demand. */
const HOLD_LIMIT_MS = 10_000;

/* Reports the renderer's first frame, then the ready scene: a few frames painted after every hold let go. */
function PaintedFrames({
  held,
  onStarted,
  onReady,
}: {
  held: () => boolean;
  onStarted?: () => void;
  onReady?: () => void;
}) {
  const startedAt = useRef<number | null>(null);
  const frames = useRef(0);
  const complete = useRef(false);
  const pending = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (pending.current !== null) {
        cancelAnimationFrame(pending.current);
      }
    },
    []
  );
  useFrame(() => {
    if (complete.current) {
      return;
    }
    if (startedAt.current === null) {
      startedAt.current = performance.now();
      onStarted?.();
    }
    /* A held part restarts the count, so the frames that count are the ones that drew it. */
    if (held() && performance.now() - startedAt.current < HOLD_LIMIT_MS) {
      frames.current = 0;
      return;
    }
    if (++frames.current > 3) {
      complete.current = true;
      pending.current = requestAnimationFrame(() => onReady?.());
    }
  });
  return null;
}

/** Keeps the renderer independent of live table data, so a preview can open onto its board while connecting. */
export function TabletopCanvas({
  camera,
  presentation,
  onSceneStarted,
  onSceneReady,
  onSceneUnavailable,
  children,
}: {
  camera: ComponentProps<typeof Canvas>['camera'];
  presentation: 'play' | 'preview';
  /** The renderer drew its first frame; the scene may still be waiting on parts that hold it. */
  onSceneStarted?: () => void;
  onSceneReady?: () => void;
  onSceneUnavailable?: () => void;
  children: ReactNode;
}) {
  const graphics = useTableGraphics();
  const [painted, setPainted] = useState(false);
  /* Each lost GPU device starts the canvas afresh with a new renderer, within a budget; past it the table says it cannot draw. */
  const [renderers, setRenderers] = useState(0);
  const [lost, setLost] = useState(false);
  const recoveries = useRef<number[]>([]);
  const stopWatching = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWatching.current?.(), []);
  const watchRenderer = useCallback((renderer: WebGPURenderer) => {
    stopWatching.current?.();
    stopWatching.current = watchDeviceLoss(renderer, () => {
      const next = nextDeviceRecovery(recoveries.current, performance.now());
      recoveries.current = next.recent;
      if (!next.allowed) {
        setLost(true);
        return;
      }
      setPainted(false);
      setRenderers((count) => count + 1);
    });
  }, []);
  const ready = useCallback(() => {
    setPainted(true);
    onSceneReady?.();
  }, [onSceneReady]);
  const onUnavailable = onSceneUnavailable ?? onSceneReady;
  const holdCount = useRef(0);
  const holds = useMemo<SceneHolds>(
    () => ({
      hold: () => {
        holdCount.current += 1;
        let released = false;
        return () => {
          if (!released) {
            released = true;
            holdCount.current -= 1;
          }
        };
      },
    }),
    []
  );
  const held = useCallback(() => holdCount.current > 0, []);
  return (
    <>
      {(graphics === 'unavailable' || lost) && (
        <TableGraphicsUnavailable silent={presentation === 'preview'} onShown={onUnavailable} />
      )}
      {graphics === 'ready' && !lost && (
        <TableGraphicsBoundary silent={presentation === 'preview'} onShown={onUnavailable}>
          <Canvas
            key={renderers}
            onCreated={(state) => watchRenderer(state.renderer)}
            camera={camera}
            dpr={TABLE_DPR}
            /* Startup owns its first painted frames; later draws follow interaction and artwork changes. */
            frameloop={!painted ? 'always' : 'demand'}
            renderer={{
              /* Software WebGL spends seconds multisampling a frame, so it draws plain edges instead. */
              antialias: TABLE_ANTIALIAS && !rendersInSoftware(),
              alpha: presentation === 'preview',
              powerPreference: 'high-performance',
              toneMapping: NeutralToneMapping,
            }}
          >
            <ReleaseSharedMeshesOnUnmount />
            <TableLights />
            <PaintedFrames held={held} onStarted={onSceneStarted} onReady={ready} />
            <SceneHoldsContext value={holds}>{children}</SceneHoldsContext>
          </Canvas>
        </TableGraphicsBoundary>
      )}
    </>
  );
}
