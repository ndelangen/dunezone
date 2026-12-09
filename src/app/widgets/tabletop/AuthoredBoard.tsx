/* @jsxImportSource ./three-jsx */
import { MantineProvider } from '@mantine/core';
import { Html } from '@react-three/drei/webgpu';
import { useThree } from '@react-three/fiber/webgpu';
import type { Board } from '@shared/boards/schema';
import { LabeledAction } from '@ui/control/LabeledAction';
import { appContentTheme } from '@ui/theme';
import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { Texture } from 'three';

import { authoredBoardGeometry } from './authoredBoardGeometry';
import { authoredBoardTexture } from './authoredBoardTexture';
import { POLAR_SINK_RENDER_ORDER } from './boardRenderOrder';
import { useStartAfresh } from './sceneHolds';
import { useBoardSkinPaint } from './useBoardSkinMaterial';

/*
 * The board has no stand-in look: until the real map is painted it draws nothing and the table stays on its loading screen,
 * so neither its artwork's load nor its look's preparation may stall in silence (Norbert, 2026-12-09).
 * A load slower than this offers a retry and keeps loading; the offer goes away if the artwork arrives.
 */
export const BOARD_LOAD_STALL_MS = 20_000;
/*
 * A look not prepared this long after its artwork arrived is stuck on the GPU: a shader compile that never resolves stays
 * cached in its renderer, so the table starts a new renderer, once a minute by itself, and otherwise offers a retry that does.
 */
export const BOARD_PAINT_STALL_MS = 15_000;

/* Whether the page is shown: a hidden tab runs no animation frames, so the board's preparation waits and is not stalled. */
function usePageShown() {
  const [shown, setShown] = useState(() => document.visibilityState !== 'hidden');
  useEffect(() => {
    const update = () => setShown(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return shown;
}

/* `error` names what went wrong: the artwork failed to load, is slow to load, or its look is stuck in preparation. */
type Problem = 'load' | 'slow' | 'stall';
type State = { texture: Texture | null; error: false | Problem; attempt: number };
const RETRY_LABEL: Record<Problem, string> = {
  load: 'Board artwork failed to load. Retry',
  slow: 'Board artwork is slow to load. Retry',
  stall: 'The board is taking too long to draw. Retry',
};
type Event = { type: 'ready'; texture: Texture } | { type: 'failed'; by: Problem } | { type: 'retry' };
function reducer(state: State, event: Event): State {
  switch (event.type) {
    case 'ready':
      return { ...state, texture: event.texture, error: false };
    case 'failed':
      return { ...state, error: event.by };
    case 'retry':
      return { texture: null, error: false, attempt: state.attempt + 1 };
  }
}

/** Mounted once for a retained definition; geometry and decoded artwork share its lifetime. */
/** `onPainted` reports the board drawn in full, its artwork in its skin, or failed and offering a retry. */
export default function AuthoredBoard({ board, onPainted }: { board: Board; onPainted?: () => void }) {
  const geometry = useMemo(() => authoredBoardGeometry(board), [board]);
  const polarSink = useMemo(() => authoredBoardGeometry(board, true), [board]);
  const invalidate = useThree((state) => state.invalidate);
  const startAfresh = useStartAfresh();
  const pageShown = usePageShown();
  const [state, dispatch] = useReducer(reducer, { texture: null, error: false, attempt: 0 });
  useEffect(
    () => () => {
      geometry.dispose();
      polarSink.dispose();
    },
    [geometry, polarSink]
  );
  useEffect(() => {
    const controller = new AbortController();
    let texture: Texture | undefined;
    void authoredBoardTexture(board, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) {
          value.dispose();
          return;
        }
        texture = value;
        dispatch({ type: 'ready', texture: value });
        invalidate();
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          dispatch({ type: 'failed', by: 'load' });
          invalidate();
        }
      });
    return () => {
      controller.abort();
      texture?.dispose();
    };
  }, [board, state.attempt, invalidate]);
  const { material: paint, ready: paintReady } = useBoardSkinPaint({
    geometry,
    board,
    map: state.texture,
    vertexColors: false,
    polygonOffset: true,
    prepare: state.texture !== null,
  });
  const { material: polarPaint, ready: polarReady } = useBoardSkinPaint({
    geometry: polarSink,
    /* The disc's geometry covers the Polar Sink too, so both paints read one bake. */
    bakeGeometry: geometry,
    board,
    map: state.texture,
    vertexColors: false,
    polygonOffset: true,
    prepare: state.texture !== null,
  });
  /* The map shows only once its artwork is on it in its prepared look; there is no plain stand-in before that. */
  const complete = state.texture !== null && paintReady && polarReady;
  const painted = complete || state.error !== false;
  const loaded = state.texture !== null;
  useEffect(() => {
    if (painted) {
      onPainted?.();
    }
  }, [painted, onPainted]);
  /* A load or preparation that never settles is answered, rather than leaving the table without its map; a hidden page pauses the count. */
  useEffect(() => {
    if (painted || !pageShown) {
      return;
    }
    const stalled = setTimeout(
      () => {
        if (!loaded) {
          console.error('The board artwork is slow to load');
          dispatch({ type: 'failed', by: 'slow' });
        } else {
          console.error('The board look took too long to prepare');
          if (startAfresh?.('stall')) {
            return;
          }
          dispatch({ type: 'failed', by: 'stall' });
        }
        invalidate();
      },
      loaded ? BOARD_PAINT_STALL_MS : BOARD_LOAD_STALL_MS
    );
    return () => clearTimeout(stalled);
  }, [painted, loaded, pageShown, state.attempt, invalidate, startAfresh]);
  const retry = () => {
    if (state.error === 'stall' && startAfresh?.('person')) {
      return;
    }
    dispatch({ type: 'retry' });
  };
  return (
    <>
      {/* The disc owns depth; its paint draws before the storm and stays above the disc at distant camera angles. */}
      <mesh geometry={geometry} material={paint} visible={complete} receiveShadow renderOrder={-3} raycast={() => {}} />
      <mesh
        geometry={polarSink}
        visible={complete}
        material={polarPaint}
        receiveShadow
        renderOrder={POLAR_SINK_RENDER_ORDER}
        raycast={() => {}}
      />
      {/* A look that finishes after all needs no retry. */}
      {state.error && !complete && (
        <Html center>
          <MantineProvider
            theme={appContentTheme}
            forceColorScheme="dark"
            getRootElement={() => undefined}
            withCssVariables={false}
          >
            <LabeledAction emphasis="strong" icon={<RotateCcw size={16} />} onClick={retry}>
              {RETRY_LABEL[state.error]}
            </LabeledAction>
          </MantineProvider>
        </Html>
      )}
    </>
  );
}
