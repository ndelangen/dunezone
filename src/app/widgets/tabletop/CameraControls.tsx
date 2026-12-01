import { OrbitControls } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import type { Vector3Tuple } from '@shared/play/model';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Fog, Vector3 } from 'three';
import type { Camera } from 'three';

import { CameraLookContext } from './cameraLook';
import {
  CAMERA_CLOSEST_DISTANCE,
  CAMERA_TOP_VIEW_POLAR_ANGLE,
  cameraFogRange,
  cameraGlideShare,
  cameraPoseFor,
  cameraViewTransitionProgress,
  cameraTiltForZoom,
  cameraZoomAcrossProjection,
  cameraZoomForPlace,
  cameraZoomLookingAt,
  CAMERA_PAN_AT_REST,
  cameraPanMotionAfter,
  cameraZoomAfterPanMotion,
  cameraZoomAfterWheelAt,
  zoomedCameraPose,
} from './playView';
import type {
  CameraPanMotion,
  CameraPose,
  CameraProjection,
  CameraViewCommand,
  CameraZoom,
  ScreenRect,
} from './playView';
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

/* The projection is the camera's only command: a new one is a timed move, and everything within one is a close look that glides. */
function cameraDestinationFor(
  projection: CameraProjection,
  aspectRatio: number,
  mapFramingPoints: readonly Vector3Tuple[],
  mapObstacles: readonly ScreenRect[],
  tilt: number,
  zoom: CameraZoom
): CameraDestination {
  const pose = zoomedCameraPose(cameraPoseFor(projection, aspectRatio, mapFramingPoints, tilt, mapObstacles), zoom);
  return {
    commandKey: projection,
    signature: [
      projection,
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
    /* A tilt or resize while the camera is still turning to this projection retargets the move instead of cutting it short. */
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

type PoseAt = { current: ((tilt: number) => CameraPose) | null };
type PoseFor = (projection: CameraProjection, tilt: number) => CameraPose;

/*
 * A close look at the board, steered by the wheel while the camera is free: scrolling up moves in toward the point under the pointer,
 * turning toward top-down as it goes, and scrolling down backs out to the whole table at the projection's own angle.
 * The pan keys slide the look at every distance, the whole table's too, and during a carry.
 * A place the table sends the camera to, such as a phase's, is such a look as well, so the wheel and the keys leave it like any other.
 * `poseAt` is the projection's pose at a tilt, and `poseFor` that of either projection.
 */
function useCloseLook(
  enabled: boolean,
  command: CameraViewCommand,
  aspectRatio: number,
  poseFor: PoseFor,
  poseAt: PoseAt
): WheelView {
  const { projection, place, placeRevision } = command;
  /* A camera that mounts after the table sent it somewhere starts there. */
  const [view, setView] = useState<WheelView>(() => ({
    zoom: cameraZoomForPlace(place, projection, (tilt) => poseFor(projection, tilt), aspectRatio),
    zoomRevision: 0,
  }));
  /* Only the board itself listens, so a scrollable panel or label over the table keeps its own wheel. */
  const surface = useThree((state) => state.renderer.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const keyboard = useContext(TableKeyboardContext);

  const [answered, setAnswered] = useState({ projection, placeRevision });
  if (answered.projection !== projection || answered.placeRevision !== placeRevision) {
    setAnswered({ projection, placeRevision });
    setView((current) => {
      const at = (tilt: number) => poseFor(projection, tilt);
      if (answered.placeRevision !== placeRevision) {
        /* A move to a place glides there as a wheel turn would, in the projection the camera holds. */
        return {
          zoom: cameraZoomForPlace(place, projection, at, aspectRatio),
          zoomRevision: current.zoomRevision + 1,
        };
      }
      /* The other projection looks at the same spot from as close, so the toggle changes the angle alone. */
      const zoom = cameraZoomAcrossProjection(current.zoom, (tilt) => poseFor(answered.projection, tilt), at);
      return zoom === current.zoom ? current : { ...current, zoom };
    });
  }

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      /* Ctrl with the wheel is the browser's zoom and a trackpad's pinch; that stays theirs. */
      if (event.ctrlKey || event.deltaY === 0) {
        return;
      }
      event.preventDefault();
      const spot = { ...canvasPoint(surface, event.clientX, event.clientY), height: ZOOM_ANCHOR_HEIGHT };
      setView((current) => {
        const at = poseAt.current;
        if (!at) {
          return current;
        }
        const zoom = cameraZoomAfterWheelAt(current.zoom, at, spot, event.deltaY, event.deltaMode);
        return { ...current, zoom, zoomRevision: current.zoomRevision + 1 };
      });
    };
    surface.addEventListener('wheel', onWheel, { passive: false });
    return () => surface.removeEventListener('wheel', onWheel);
  }, [enabled, poseAt, surface]);

  /* A look asked for from outside the scene, such as a notice about a ping, glides to that spot as a wheel turn would. */
  const look = useContext(CameraLookContext);
  useEffect(() => {
    if (!enabled || !look) {
      return;
    }
    return look.subscribe((spot) => {
      setView((current) => {
        const at = poseAt.current;
        if (!at) {
          return current;
        }
        return { zoom: cameraZoomLookingAt(current.zoom, at, spot), zoomRevision: current.zoomRevision + 1 };
      });
      invalidate();
    });
  }, [enabled, invalidate, look, poseAt]);

  /* The cursor over the scene gives the table the keys, ahead of a control the last click left focused. */
  useEffect(() => {
    if (!keyboard) {
      return;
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
      return;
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
  /* A pan leaves the tilt and closeness alone, so the view's pose under it is worked out once per pan, not once per frame. */
  const panBase = useRef<{ at: (tilt: number) => CameraPose; tilt: number; pose: CameraPose } | null>(null);
  /* A move or a new projection starts still, so no leftover speed carries into it; laid out before the next frame can slide it. */
  useLayoutEffect(() => {
    panMotion.current = CAMERA_PAN_AT_REST;
    panBase.current = null;
  }, [projection, placeRevision]);
  useFrame((_, delta) => {
    const direction = keyboard?.panDirection() ?? NO_PAN_DIRECTION;
    const motion = cameraPanMotionAfter(panMotion.current, view.zoom, direction, delta, readTablePanSpeed());
    panMotion.current = motion;
    if (motion === CAMERA_PAN_AT_REST) {
      panBase.current = null;
      return;
    }
    setView((current) => {
      const at = poseAt.current;
      if (!at) {
        return current;
      }
      const tilt = cameraTiltForZoom(current.zoom);
      const cached = panBase.current;
      const base = cached?.at === at && cached.tilt === tilt ? cached.pose : at(tilt);
      panBase.current = { at, tilt, pose: base };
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
 * The chips and camera toggle floating over the canvas, kept current as they grow, shrink or move (a status appearing, a phase's copy
 * changing, the toggle moving under a grown toolbar), so the whole-table view reframes around them without waiting for a command.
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
      return;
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
  const poseAt = useRef<((tilt: number) => CameraPose) | null>(null);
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

  /* A projection's pose at a tilt changes only with the canvas, so a close look's frames reuse it. */
  const poseFor = useCallback<PoseFor>(
    (projection, atTilt) => cameraPoseFor(projection, aspectRatio, mapFramingPoints, atTilt, overlays),
    [aspectRatio, mapFramingPoints, overlays]
  );
  useLayoutEffect(() => {
    poseAt.current = (atTilt) => poseFor(command.projection, atTilt);
  }, [command.projection, poseFor]);
  const { zoom, zoomRevision } = useCloseLook(enabled, command, aspectRatio, poseFor, poseAt);
  const tilt = cameraTiltForZoom(zoom);
  const glidingRevision = useRef(zoomRevision);

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    const destination = cameraDestinationFor(command.projection, aspectRatio, mapFramingPoints, overlays, tilt, zoom);
    /* A wheel turn glides, and so does a pan that starts while a glide is still on its way, instead of jumping the rest of it. */
    const glide = glidingRevision.current !== zoomRevision || playback.current.glide !== null;
    glidingRevision.current = zoomRevision;
    /* While a piece is carried the projection holds, except that the pan keys may slide a close look in it. */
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
  }, [
    aspectRatio,
    camera,
    command.projection,
    enabled,
    invalidate,
    mapFramingPoints,
    overlays,
    pointerSession,
    tilt,
    zoom,
    zoomRevision,
  ]);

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
