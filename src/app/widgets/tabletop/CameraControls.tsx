import { OrbitControls } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber';
import type { Vector3Tuple } from '@shared/play/model';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Fog, Vector3 } from 'three';
import type { Camera } from 'three';

import { CameraLookContext } from './cameraLook';
import { readCameraTilt, setCameraTiltSoon, useCameraTilt } from './cameraTilt';
import {
  CAMERA_CLOSEST_DISTANCE,
  CAMERA_TOP_VIEW_POLAR_ANGLE,
  cameraFogRange,
  cameraGlideShare,
  cameraPoseFor,
  cameraTiltAfterWheel,
  cameraViewTransitionProgress,
  cameraZoomAcrossTilt,
  cameraZoomForPlace,
  cameraZoomLookingAt,
  CAMERA_PAN_AT_REST,
  cameraPanMotionAfter,
  cameraZoomAfterPanMotion,
  cameraZoomAfterWheelAt,
  zoomedCameraPose,
} from './playView';
import type { CameraPanMotion, CameraPose, CameraTilt, CameraViewCommand, CameraZoom, ScreenRect } from './playView';
import { usePointerSession } from './PointerSessionContext';
import { seatedHeaderOf, tableOverlayRects, tableOverlaysOf } from './seatedHeader';
import { TableKeyboardContext } from './TableKeyboardContext';
import { readTablePanSpeed } from './tablePanSpeed';

const CAMERA_POSE_EPSILON_SQUARED = 0.000001;
/* The table's surface, where the pointer's anchor for a close look lies. */
const ZOOM_ANCHOR_HEIGHT = 0.132;

type CameraTransition = {
  commandKey: string;
  signature: string;
  startedAt: number;
  fromPosition: Vector3;
  fromTarget: Vector3;
  toPosition: Vector3;
  toTarget: Vector3;
};

export function CameraRelativeFog() {
  useFrame(({ camera, scene }) => {
    if (!(scene.fog instanceof Fog)) {
      return;
    }
    const range = cameraFogRange([camera.position.x, camera.position.y, camera.position.z]);
    scene.fog.near = range.near;
    scene.fog.far = range.far;
  });

  return null;
}

type CameraDestination = Pick<CameraTransition, 'commandKey' | 'signature' | 'toPosition' | 'toTarget'>;
type CameraPlayback = {
  appliedCommand: string | null;
  appliedCommandKey: string | null;
  transition: CameraTransition | null;
  /* A close look the camera glides toward, wheel turn by wheel turn, instead of a timed move. */
  glide: CameraDestination | null;
};
type SeatedOrbitControls = ComponentRef<typeof OrbitControls>;

/* The camera has one view of the table: a new tilt, like a wheel turn or a place, is a close look that glides there. */
const TABLE_VIEW_KEY = 'table';

function cameraDestinationFor(base: CameraPose, tilt: CameraTilt, zoom: CameraZoom): CameraDestination {
  const pose = zoomedCameraPose(base, zoom);
  return {
    commandKey: TABLE_VIEW_KEY,
    signature: [
      tilt.toFixed(4),
      zoom.scale.toFixed(4),
      pose.position[0].toFixed(3),
      pose.position[1].toFixed(3),
      pose.position[2].toFixed(3),
      pose.target[0].toFixed(3),
      pose.target[2].toFixed(3),
    ].join(':'),
    toPosition: new Vector3(...pose.position),
    toTarget: new Vector3(...pose.target),
  };
}

/* Whether the camera and its target already stand at a destination's pose. */
function cameraAt(camera: Camera, controls: SeatedOrbitControls, destination: CameraDestination) {
  return (
    camera.position.distanceToSquared(destination.toPosition) <= CAMERA_POSE_EPSILON_SQUARED &&
    controls.target.distanceToSquared(destination.toTarget) <= CAMERA_POSE_EPSILON_SQUARED
  );
}

function settleCameraDestination(
  camera: Camera,
  controls: SeatedOrbitControls,
  playback: CameraPlayback,
  destination: CameraDestination
) {
  camera.position.copy(destination.toPosition);
  controls.target.copy(destination.toTarget);
  controls.update();
  controls.saveState();
  playback.appliedCommand = destination.signature;
  playback.appliedCommandKey = destination.commandKey;
  playback.transition = null;
  playback.glide = null;
}

function advanceCameraGlide(
  camera: Camera,
  controls: SeatedOrbitControls | null,
  playback: CameraPlayback,
  delta: number,
  invalidate: () => void
) {
  const glide = playback.glide;
  if (!controls || !glide) {
    return;
  }
  const share = cameraGlideShare(delta);
  camera.position.lerp(glide.toPosition, share);
  controls.target.lerp(glide.toTarget, share);
  controls.update();
  if (cameraAt(camera, controls, glide)) {
    settleCameraDestination(camera, controls, playback, glide);
  }
  /* The tags over the board may have read the camera earlier in this frame, so one more frame places them where it settled (#2510). */
  invalidate();
}

function advanceCameraTransition(
  camera: Camera,
  controls: SeatedOrbitControls | null,
  playback: CameraPlayback,
  invalidate: () => void
) {
  const activeTransition = playback.transition;
  if (!controls || !activeTransition) {
    return;
  }
  const progress = cameraViewTransitionProgress(performance.now() - activeTransition.startedAt);
  camera.position.lerpVectors(activeTransition.fromPosition, activeTransition.toPosition, progress);
  controls.target.lerpVectors(activeTransition.fromTarget, activeTransition.toTarget, progress);
  controls.update();
  if (progress >= 1) {
    settleCameraDestination(camera, controls, playback, activeTransition);
  }
  /* As for a glide, one more frame places the tags where the move ends. */
  invalidate();
}

function applyCameraDestination(
  camera: Camera,
  controls: SeatedOrbitControls,
  playback: CameraPlayback,
  destination: CameraDestination,
  glide: boolean
): boolean {
  if (playback.appliedCommand === destination.signature) {
    return false;
  }
  if (glide && !playback.transition && playback.appliedCommandKey === destination.commandKey) {
    /* A wheel turn toward or away from the board glides there, so a mouse's notches read as one smooth move. */
    playback.glide = destination;
    playback.appliedCommand = destination.signature;
    return true;
  }
  playback.glide = null;
  const atDestination = cameraAt(camera, controls, destination);
  const inFlight = playback.transition;
  if (inFlight && inFlight.commandKey === destination.commandKey && !atDestination) {
    /* A resize while the camera is still on its way retargets the move instead of cutting it short. */
    playback.transition = { ...inFlight, ...destination };
    return true;
  }
  const resizedCurrentView = playback.appliedCommandKey === destination.commandKey;
  const snapToDestination = playback.appliedCommand === null || atDestination || resizedCurrentView;
  if (snapToDestination) {
    settleCameraDestination(camera, controls, playback, destination);
    return true;
  }
  playback.transition = {
    ...destination,
    startedAt: performance.now(),
    fromPosition: camera.position.clone(),
    fromTarget: controls.target.clone(),
  };
  playback.appliedCommandKey = destination.commandKey;
  return true;
}

type WheelView = Readonly<{ zoom: CameraZoom; zoomRevision: number }>;

/** Where a client point lies on the canvas, as normalised device coordinates and the canvas's aspect ratio. */
function canvasPoint(surface: HTMLElement, clientX: number, clientY: number) {
  const bounds = surface.getBoundingClientRect();
  return {
    ndcX: ((clientX - bounds.left) / Math.max(1, bounds.width)) * 2 - 1,
    ndcY: 1 - ((clientY - bounds.top) / Math.max(1, bounds.height)) * 2,
    aspectRatio: bounds.width / Math.max(1, bounds.height),
  };
}

const NO_PAN_DIRECTION: readonly [number, number] = [0, 0];

type BasePose = { current: CameraPose | null };
type PoseFor = (tilt: CameraTilt) => CameraPose;

/*
 * A close look at the board, steered by the wheel while the camera is free: scrolling up moves in toward the point under the pointer,
 * and scrolling down backs out to the whole table, both at the viewer's tilt.
 * The pan keys slide the look at every distance, the whole table's too, and during a carry.
 * A place the table sends the camera to, such as a phase's, is such a look as well, so the wheel and the keys leave it like any other.
 * `basePose` is the whole-table pose at the tilt the camera holds, and `poseFor` that at any tilt.
 */
function useCloseLook(
  enabled: boolean,
  command: CameraViewCommand,
  tilt: CameraTilt,
  aspectRatio: number,
  poseFor: PoseFor,
  basePose: BasePose
): WheelView {
  const { place, placeRevision } = command;
  /* A camera that mounts after the table sent it somewhere starts there. */
  const [view, setView] = useState<WheelView>(() => ({
    zoom: cameraZoomForPlace(place, tilt, poseFor(tilt), aspectRatio),
    zoomRevision: 0,
  }));
  /* Only the board itself listens, so a scrollable panel or label over the table keeps its own wheel. */
  const surface = useThree((state) => state.renderer.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const keyboard = useContext(TableKeyboardContext);

  const [answered, setAnswered] = useState({ tilt, placeRevision });
  if (answered.tilt !== tilt || answered.placeRevision !== placeRevision) {
    setAnswered({ tilt, placeRevision });
    setView((current) => {
      const base = poseFor(tilt);
      if (answered.placeRevision !== placeRevision) {
        /* A move to a place glides there as a wheel turn would, at the tilt the camera holds. */
        return { zoom: cameraZoomForPlace(place, tilt, base, aspectRatio), zoomRevision: current.zoomRevision + 1 };
      }
      /* A new tilt looks at the same spot from as close, so it changes the angle alone, and glides there. */
      const zoom = cameraZoomAcrossTilt(current.zoom, poseFor(answered.tilt), base);
      return { zoom, zoomRevision: current.zoomRevision + 1 };
    });
  }

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const onWheel = (event: WheelEvent) => {
      /* Ctrl with the wheel is the browser's zoom and a trackpad's pinch; that stays theirs. */
      if (event.ctrlKey) {
        return;
      }
      if (event.shiftKey) {
        /* Some browsers turn Shift with the wheel into a sideways scroll, so the turn is read from whichever axis carries it. */
        const delta = event.deltaY || event.deltaX;
        if (delta !== 0) {
          event.preventDefault();
          setCameraTiltSoon(cameraTiltAfterWheel(readCameraTilt(), delta, event.deltaMode));
        }
        return;
      }
      if (event.deltaY === 0) {
        return;
      }
      event.preventDefault();
      const spot = { ...canvasPoint(surface, event.clientX, event.clientY), height: ZOOM_ANCHOR_HEIGHT };
      setView((current) => {
        const base = basePose.current;
        if (!base) {
          return current;
        }
        const zoom = cameraZoomAfterWheelAt(current.zoom, base, spot, event.deltaY, event.deltaMode);
        return { ...current, zoom, zoomRevision: current.zoomRevision + 1 };
      });
    };
    surface.addEventListener('wheel', onWheel, { passive: false });
    return () => surface.removeEventListener('wheel', onWheel);
  }, [enabled, basePose, surface]);

  /* A look asked for from outside the scene, such as a notice about a ping, glides to that spot as a wheel turn would. */
  const look = useContext(CameraLookContext);
  useEffect(() => {
    if (!enabled || !look) {
      return undefined;
    }
    return look.subscribe((spot) => {
      setView((current) => {
        const base = basePose.current;
        if (!base) {
          return current;
        }
        return { zoom: cameraZoomLookingAt(current.zoom, base, spot), zoomRevision: current.zoomRevision + 1 };
      });
      invalidate();
    });
  }, [enabled, invalidate, look, basePose]);

  /* The cursor over the scene gives the table the keys, ahead of a control the last click left focused. */
  useEffect(() => {
    if (!keyboard) {
      return undefined;
    }
    const enter = () => keyboard.hoverTable(true);
    const leave = () => keyboard.hoverTable(false);
    surface.addEventListener('pointerenter', enter);
    surface.addEventListener('pointerleave', leave);
    return () => {
      surface.removeEventListener('pointerenter', enter);
      surface.removeEventListener('pointerleave', leave);
      keyboard.hoverTable(false);
    };
  }, [keyboard, surface]);

  /* The pan keys answer at every distance, so a look backed all the way out slides too (#2666). */
  useEffect(() => {
    if (!keyboard) {
      return undefined;
    }
    keyboard.setPanAvailable(true);
    const stopListening = keyboard.onPanChange(invalidate);
    return () => {
      stopListening();
      keyboard.setPanAvailable(false);
    };
  }, [invalidate, keyboard]);

  /* The pan keys' momentum, kept outside React; only the slid look goes through state. */
  const panMotion = useRef<CameraPanMotion>(CAMERA_PAN_AT_REST);
  /* A move or a new tilt starts still, so no leftover speed carries into it; laid out before the next frame can slide it. */
  useLayoutEffect(() => {
    panMotion.current = CAMERA_PAN_AT_REST;
  }, [tilt, placeRevision]);
  useFrame((_, delta) => {
    const direction = keyboard?.panDirection() ?? NO_PAN_DIRECTION;
    const motion = cameraPanMotionAfter(panMotion.current, view.zoom, direction, delta, readTablePanSpeed());
    panMotion.current = motion;
    if (motion === CAMERA_PAN_AT_REST) {
      return;
    }
    setView((current) => {
      const base = basePose.current;
      if (!base) {
        return current;
      }
      const zoom = cameraZoomAfterPanMotion(current.zoom, base, motion.velocity, delta);
      /* Held against the board's edge, the look stays put and nothing re-renders. */
      const moved = zoom.offset.some((value, index) => value !== current.zoom.offset[index]);
      return moved ? { ...current, zoom } : current;
    });
    invalidate();
  });

  return view;
}

/*
 * The chips floating over the canvas, kept current as they grow, shrink or move (a status appearing, a phase's copy
 * changing, a toolbar that wraps), so the whole-table view reframes around them without waiting for a command.
 */
function useTableOverlayRects(canvas: HTMLCanvasElement): readonly ScreenRect[] {
  const [measured, setMeasured] = useState<{ canvas: HTMLCanvasElement; key: string; rects: readonly ScreenRect[] }>({
    canvas,
    key: '',
    rects: [],
  });
  if (measured.canvas !== canvas) {
    setMeasured({ canvas, key: '', rects: [] });
  }

  useLayoutEffect(() => {
    const measure = () => {
      const rects = tableOverlayRects(canvas);
      const key = rects
        .map((rect) => [rect.left, rect.right, rect.bottom, rect.top].map((v) => v.toFixed(4)))
        .join(';');
      setMeasured((current) => (current.canvas === canvas && current.key === key ? current : { canvas, key, rects }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    let frame = 0;
    /* The toggle settles under the toolbar a moment after the canvas shrinks, so a change is measured again once it has settled. */
    const observer = new ResizeObserver(() => {
      measure();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    const observeOverlays = () => {
      for (const element of [canvas, seatedHeaderOf(canvas), ...tableOverlaysOf(canvas)]) {
        if (element) {
          observer.observe(element);
        }
      }
    };
    observeOverlays();
    /* The toggle mounts after drafting ends and a chip can appear later, so new overlays are observed and measured too. */
    const shell = canvas.closest('.dune-play-shell');
    let mutationFrame = 0;
    const mutations =
      shell && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            cancelAnimationFrame(mutationFrame);
            mutationFrame = requestAnimationFrame(() => {
              observeOverlays();
              measure();
            });
          })
        : null;
    if (shell) {
      mutations?.observe(shell, { childList: true, subtree: true });
    }
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(mutationFrame);
      observer.disconnect();
      mutations?.disconnect();
    };
  }, [canvas]);

  return measured.rects;
}

type SeatedCameraProps = {
  command: CameraViewCommand;
  enabled: boolean;
  mapFramingPoints: readonly Vector3Tuple[];
};

function useSeatedCameraTransition({ command, enabled, mapFramingPoints }: SeatedCameraProps) {
  const controlsRef = useRef<SeatedOrbitControls>(null);
  const playback = useRef<CameraPlayback>({
    appliedCommand: null,
    appliedCommandKey: null,
    transition: null,
    glide: null,
  });
  const { camera, invalidate, renderer, size } = useThree();
  const basePose = useRef<CameraPose | null>(null);
  const pointerSession = usePointerSession();
  const aspectRatio = size.width / Math.max(1, size.height);

  useFrame((_, delta) => {
    const moving = playback.current.transition !== null || playback.current.glide !== null;
    advanceCameraTransition(camera, controlsRef.current, playback.current, invalidate);
    advanceCameraGlide(camera, controlsRef.current, playback.current, delta, invalidate);
    if (moving) {
      /* A piece picked up while the camera still moves stays under the pointer as the board slides. */
      camera.updateMatrixWorld();
      pointerSession.refreshCarry();
    }
  });

  const measuredOverlays = useTableOverlayRects(renderer.domElement);
  /* While a piece is carried the chips may come and go, but the board holds still under the drop until the carry ends. */
  const [overlays, setOverlays] = useState(measuredOverlays);
  if (enabled && overlays !== measuredOverlays) {
    setOverlays(measuredOverlays);
  }

  /* The whole table's pose at a tilt changes only with the canvas, so a close look's frames reuse it. */
  const poseFor = useCallback<PoseFor>(
    (atTilt) => cameraPoseFor(atTilt, aspectRatio, mapFramingPoints, overlays),
    [aspectRatio, mapFramingPoints, overlays]
  );
  /* While a piece is carried the camera keeps the tilt it had, so the board holds still under the drop; a new one is taken when the carry ends. */
  const viewerTilt = useCameraTilt();
  const [tilt, setTilt] = useState(viewerTilt);
  if (enabled && tilt !== viewerTilt) {
    setTilt(viewerTilt);
  }
  const base = useMemo(() => poseFor(tilt), [poseFor, tilt]);
  useLayoutEffect(() => {
    basePose.current = base;
  }, [base]);
  const { zoom, zoomRevision } = useCloseLook(enabled, command, tilt, aspectRatio, poseFor, basePose);
  const glidingRevision = useRef(zoomRevision);

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    const destination = cameraDestinationFor(base, tilt, zoom);
    /* A wheel turn glides, and so does a pan that starts while a glide is still on its way, instead of jumping the rest of it. */
    const glide = glidingRevision.current !== zoomRevision || playback.current.glide !== null;
    glidingRevision.current = zoomRevision;
    /* While a piece is carried the view holds, except that the pan keys may slide a close look in it. */
    const sameView = destination.commandKey === playback.current.appliedCommandKey;
    if (!enabled && !sameView) {
      playback.current.transition = null;
      return;
    }
    if (!controls) {
      return;
    }
    const changed = applyCameraDestination(camera, controls, playback.current, destination, glide && enabled);
    if (changed) {
      camera.updateMatrixWorld();
      /* A carried piece stays under the still pointer as the board slides beneath it. */
      pointerSession.refreshCarry();
      invalidate();
    }
  }, [base, camera, enabled, invalidate, pointerSession, tilt, zoom, zoomRevision]);

  return controlsRef;
}

export function CameraControls(props: SeatedCameraProps) {
  const controlsRef = useSeatedCameraTransition(props);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={false}
      enableDamping={false}
      enablePan={false}
      enableRotate={false}
      enableZoom={false}
      minDistance={CAMERA_CLOSEST_DISTANCE}
      maxDistance={96}
      minPolarAngle={CAMERA_TOP_VIEW_POLAR_ANGLE}
      maxPolarAngle={1.08}
      minAzimuthAngle={-0.72}
      maxAzimuthAngle={0.72}
    />
  );
}
