/* @jsxImportSource ./three-jsx */
import { MantineProvider } from '@mantine/core';
import { Html } from '@react-three/drei/webgpu';
import { useThree } from '@react-three/fiber';
import type { EmbeddedArtwork } from '@shared/boards/artwork';
import type { Board } from '@shared/boards/schema';
import type { BoardSkinCapture } from '@shared/play/capture';
import { LabeledAction } from '@ui/control/LabeledAction';
import { appContentTheme } from '@ui/theme';
import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { Texture } from 'three';

import { authoredBoardGeometry } from './authoredBoardGeometry';
import { authoredBoardTexture } from './authoredBoardTexture';
import { POLAR_SINK_RENDER_ORDER } from './boardRenderOrder';
import { tableSkin, useBoardSkinChoice } from './boardSkinPreference';
import { boardStallMs } from './boardStall';
import { useStartAfresh } from './sceneHolds';
import { rendersInSoftware } from './softwareRendering';
import { useBoardSkinPaint } from './useBoardSkinMaterial';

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
type State = { texture: Texture | null; error: false | Problem; attempt: number; waits: number };
const RETRY_LABEL: Record<Problem, string> = {
  load: 'Board artwork failed to load. Retry',
  slow: 'Board artwork is slow to load. Retry',
  stall: 'The board is taking too long to draw. Retry',
};
type Event =
  | { type: 'ready'; texture: Texture }
  | { type: 'failed'; by: Problem }
  | { type: 'retry' }
  | { type: 'keepWaiting' };
function reducer(state: State, event: Event): State {
  switch (event.type) {
    case 'ready':
      return { ...state, texture: event.texture, error: false };
    case 'failed':
      return { ...state, error: event.by };
    case 'retry':
      return { ...state, texture: null, error: false, attempt: state.attempt + 1 };
    /* A slow preparation keeps its artwork and its progress, and the wait starts again. */
    case 'keepWaiting':
      return { ...state, error: false, waits: state.waits + 1 };
  }
  throw new Error('Unreachable');
}

/* What the canvas's `data-board` says: the map drawn, a Retry offered, or still on its way. */
function boardMarker(complete: boolean, failed: boolean): 'drawn' | 'retry' | 'waiting' {
  if (complete) {
    return 'drawn';
  }
  return failed ? 'retry' : 'waiting';
}

/** Mounted once for a retained definition; geometry and decoded artwork share its lifetime. */
/** `onPainted` reports the board drawn in full, its artwork in its skin, or failed and offering a retry. */
export default function AuthoredBoard({
  board,
  artwork,
  skins,
  onPainted,
}: {
  board: Board;
  /** The custom skins the game offers at this table. */
  skins?: readonly BoardSkinCapture[];
  /** The decal artwork the game kept at creation. */
  artwork?: EmbeddedArtwork;
  onPainted?: () => void;
}) {
  const geometry = useMemo(() => authoredBoardGeometry(board), [board]);
  const polarSink = useMemo(() => authoredBoardGeometry(board, true), [board]);
  const invalidate = useThree((state) => state.invalidate);
  const canvas = useThree((state) => state.renderer.domElement);
  const startAfresh = useStartAfresh();
  const pageShown = usePageShown();
  const [state, dispatch] = useReducer(reducer, { texture: null, error: false, attempt: 0, waits: 0 });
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
    void authoredBoardTexture(board, controller.signal, artwork)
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
  }, [board, artwork, state.attempt, invalidate]);
  const { material: paint, ready: paintReady } = useBoardSkinPaint({
    geometry,
    board,
    skins,
    map: state.texture,
    vertexColors: false,
    polygonOffset: true,
    prepare: state.texture !== null,
  });
  const { material: polarPaint, ready: polarReady } = useBoardSkinPaint({
    geometry: polarSink,
    board,
    skins,
    map: state.texture,
    vertexColors: false,
    polygonOffset: true,
    prepare: state.texture !== null,
  });
  /* The map shows only once its artwork is on it in its prepared look; there is no plain stand-in before that. */
  const complete = state.texture !== null && paintReady && polarReady;
  const painted = complete || state.error !== false;
  const loaded = state.texture !== null;
  /* A skin's look compiles a far larger shader than the plain one, so its preparation gets longer (boardStall.ts). */
  const skinned = tableSkin(useBoardSkinChoice(), skins) !== 'none';
  useEffect(() => {
    if (painted) {
      onPainted?.();
    }
  }, [painted, onPainted]);
  /* A load or preparation that never settles is answered, rather than leaving the table without its map; a hidden page pauses the count. */
  useEffect(() => {
    if (painted || !pageShown) {
      return undefined;
    }
    const software = loaded && rendersInSoftware();
    const stalled = setTimeout(() => {
      if (!loaded) {
        console.error('The board artwork is slow to load');
        dispatch({ type: 'failed', by: 'slow' });
      } else {
        /* A new renderer usually recovers a stuck preparation, so only a stall it cannot answer is reported. */
        if (!software && startAfresh?.('stall')) {
          console.info('The board look took too long to prepare; starting a new renderer');
          return;
        }
        console.error('The board look took too long to prepare');
        dispatch({ type: 'failed', by: 'stall' });
      }
      invalidate();
    }, boardStallMs({ loaded, software, skinned }));
    return () => clearTimeout(stalled);
  }, [painted, loaded, skinned, pageShown, state.attempt, state.waits, invalidate, startAfresh]);
  /* The canvas says whether the map is drawn, so a test can tell a drawn board from one that is still on its way. */
  const boardState = boardMarker(complete, state.error !== false);
  useEffect(() => {
    canvas.setAttribute('data-board', boardState);
  }, [canvas, boardState]);
  const retry = () => {
    if (state.error !== 'stall') {
      dispatch({ type: 'retry' });
    } else if (rendersInSoftware()) {
      /* A software renderer is slow, not stuck: a new renderer would throw away the preparation it has done. */
      dispatch({ type: 'keepWaiting' });
      invalidate();
    } else if (!startAfresh?.('person')) {
      dispatch({ type: 'retry' });
    }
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
