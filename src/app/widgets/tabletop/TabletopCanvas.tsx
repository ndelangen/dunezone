/* @jsxImportSource ./three-jsx */

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NeutralToneMapping } from 'three';
import type { WebGPURenderer } from 'three/webgpu';

import { boardSafetyNetMs } from './boardStall';
import { useCappedPixelRatio } from './canvasSizeLimit';
import { DEVICE_RECOVERY_DELAY_MS, nextDeviceRecovery, watchDeviceLoss } from './deviceLoss';
import { SceneHoldsContext } from './sceneHolds';
import type { SceneHolds } from './sceneHolds';
import { releaseSharedMeshes } from './sharedMeshes';
import { shownNow } from './shownTime';
import { rendersInSoftware } from './softwareRendering';
import { TableGraphicsBoundary, TableGraphicsUnavailable } from './TableGraphicsBoundary';
import { useTableLighting } from './tableLighting';
import { useTablePalette } from './tablePalette';
import { TABLE_ANTIALIAS, TABLE_DPR } from './tableRendering';
import { TABLE_GRAPHICS_LOST, useTableGraphics } from './useTableGraphics';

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

/*
 * A part that never lets go stops holding the scene after the board's safety net, so the renderer still settles to drawing on demand.
 * The board's paint is the only part that holds the scene, and it always lets go first: painted, failed or stalled,
 * on a software renderer too (see boardStall.ts).
 */

/* A part stuck on the GPU starts a new renderer by itself at most this often; past that it offers its own retry. */
const STALL_RESTART_WINDOW_MS = 60_000;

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
      startedAt.current = shownNow();
      onStarted?.();
    }
    /* A held part restarts the count, so the frames that count are the ones that drew it; time hidden does not count against the hold. */
    if (held() && shownNow() - startedAt.current < boardSafetyNetMs()) {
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
  /** The scene is painted; a renderer that replaces a lost one reports its own start and paint again. */
  onSceneReady?: () => void;
  onSceneUnavailable?: () => void;
  children: ReactNode;
}) {
  const graphics = useTableGraphics();
  const dpr = useCappedPixelRatio(TABLE_DPR);
  const [painted, setPainted] = useState(false);
  /*
   * Each lost GPU device starts the canvas afresh with a new renderer, after a short pause for the GPU to come back;
   * a renderer that fails to start then counts as another loss. Past the budget the table says it stopped drawing.
   */
  const [renderers, setRenderers] = useState(0);
  const [lost, setLost] = useState(false);
  const recoveries = useRef<number[]>([]);
  const restart = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopWatching = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      stopWatching.current?.();
      if (restart.current !== null) {
        clearTimeout(restart.current);
      }
    },
    []
  );
  const recover = useCallback(() => {
    if (restart.current !== null) {
      return;
    }
    const next = nextDeviceRecovery(recoveries.current, performance.now());
    recoveries.current = next.recent;
    if (!next.allowed) {
      setLost(true);
      return;
    }
    restart.current = setTimeout(() => {
      restart.current = null;
      setPainted(false);
      setRenderers((count) => count + 1);
    }, DEVICE_RECOVERY_DELAY_MS);
  }, []);
  const watchRenderer = useCallback(
    (renderer: WebGPURenderer) => {
      stopWatching.current?.();
      stopWatching.current = watchDeviceLoss(renderer, recover);
    },
    [recover]
  );
  /* Set by a stall's new renderer and cleared once the scene draws, so only a stall that comes back before then is reported. */
  const stallUnanswered = useRef(false);
  const ready = useCallback(() => {
    stallUnanswered.current = false;
    setPainted(true);
    onSceneReady?.();
  }, [onSceneReady]);
  const onUnavailable = onSceneUnavailable ?? onSceneReady;
  const holdCount = useRef(0);
  /*
   * A shader that never finishes compiling stays cached in its renderer and keeps every draw that needs it waiting,
   * so a stuck part is answered with a new renderer: once a minute by itself, and whenever the person asks.
   */
  const lastStallRestart = useRef<number | null>(null);
  const startAfresh = useCallback((by: 'stall' | 'person') => {
    /* A device-loss recovery already on its way brings the new renderer; a stall it answers still counts as one. */
    if (restart.current !== null) {
      if (by === 'stall') {
        stallUnanswered.current = true;
      }
      return true;
    }
    const now = performance.now();
    if (
      by === 'stall' &&
      lastStallRestart.current !== null &&
      now - lastStallRestart.current < STALL_RESTART_WINDOW_MS
    ) {
      return false;
    }
    /* A stall that a new renderer did not answer is reported: the board that stalled only logged that it was starting again. */
    if (by === 'stall' && stallUnanswered.current) {
      console.error('The board look took too long to prepare, even with a new renderer');
    }
    stallUnanswered.current = by === 'stall';
    lastStallRestart.current = now;
    stopWatching.current?.();
    setPainted(false);
    setRenderers((count) => count + 1);
    return true;
  }, []);
  const holds = useMemo<SceneHolds>(
    () => ({
      startAfresh,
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
    [startAfresh]
  );
  const held = useCallback(() => holdCount.current > 0, []);
  return (
    <>
      {graphics === 'unavailable' && (
        <TableGraphicsUnavailable silent={presentation === 'preview'} onShown={onUnavailable} />
      )}
      {graphics === 'ready' && lost && (
        <TableGraphicsUnavailable
          silent={presentation === 'preview'}
          onShown={onUnavailable}
          message={TABLE_GRAPHICS_LOST}
        />
      )}
      {graphics === 'ready' && !lost && (
        <TableGraphicsBoundary
          key={renderers}
          silent={presentation === 'preview'}
          onShown={onUnavailable}
          /* The first renderer failing to start means this browser cannot draw; a replacement failing is one more loss. */
          onFailed={renderers > 0 ? recover : undefined}
        >
          <Canvas
            onCreated={(state) => watchRenderer(state.renderer)}
            camera={camera}
            dpr={dpr}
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
