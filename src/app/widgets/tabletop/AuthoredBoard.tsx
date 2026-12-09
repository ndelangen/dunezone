/* @jsxImportSource ./three-jsx */
import { MantineProvider } from '@mantine/core';
import { Html } from '@react-three/drei/webgpu';
import { useThree } from '@react-three/fiber/webgpu';
import type { Board } from '@shared/boards/schema';
import { LabeledAction } from '@ui/control/LabeledAction';
import { appContentTheme } from '@ui/theme';
import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useReducer } from 'react';
import type { Texture } from 'three';

import { authoredBoardGeometry } from './authoredBoardGeometry';
import { authoredBoardTexture } from './authoredBoardTexture';
import { POLAR_SINK_RENDER_ORDER } from './boardRenderOrder';
import { useStartAfresh } from './sceneHolds';
import { useBoardSkinPaint } from './useBoardSkinMaterial';

/*
 * How long the board waits for its artwork to be drawn and its look prepared before it answers the stall.
 * The board has no stand-in look: until the real map is painted it draws nothing and the table stays on its loading screen,
 * so a stall must never stay silent. It first starts the table on a new renderer, then offers a retry.
 */
export const BOARD_PAINT_STALL_MS = 15_000;

/* `error` names what went wrong: the artwork failed to load, or loading or preparing it never finished. */
type State = { texture: Texture | null; error: false | 'load' | 'stall'; attempt: number };
type Event = { type: 'ready'; texture: Texture } | { type: 'failed'; by: 'load' | 'stall' } | { type: 'retry' };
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
    vertexColors: !state.texture,
    polygonOffset: true,
  });
  const { material: polarPaint, ready: polarReady } = useBoardSkinPaint({
    geometry: polarSink,
    /* The disc's geometry covers the Polar Sink too, so both paints read one bake. */
    bakeGeometry: geometry,
    board,
    map: state.texture,
    vertexColors: !state.texture,
    polygonOffset: true,
  });
  /* The map shows only once its artwork is on it in its prepared look; there is no plain stand-in before that. */
  const complete = state.texture !== null && paintReady && polarReady;
  const painted = state.error !== false || complete;
  useEffect(() => {
    if (painted) {
      onPainted?.();
    }
  }, [painted, onPainted]);
  /*
   * A load or preparation that never settles is answered, rather than leaving the table without its map:
   * a new renderer first, since a stuck shader compile stays stuck in the renderer that started it, then the retry.
   */
  useEffect(() => {
    if (painted) {
      return;
    }
    const stalled = setTimeout(() => {
      console.error('The board artwork took too long to paint');
      if (startAfresh?.('stall')) {
        return;
      }
      dispatch({ type: 'failed', by: 'stall' });
      invalidate();
    }, BOARD_PAINT_STALL_MS);
    return () => clearTimeout(stalled);
  }, [painted, state.attempt, invalidate, startAfresh]);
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
      {state.error && (
        <Html center>
          <MantineProvider
            theme={appContentTheme}
            forceColorScheme="dark"
            getRootElement={() => undefined}
            withCssVariables={false}
          >
            <LabeledAction emphasis="strong" icon={<RotateCcw size={16} />} onClick={retry}>
              Board artwork failed to load. Retry
            </LabeledAction>
          </MantineProvider>
        </Html>
      )}
    </>
  );
}
