import { trackerArcSlots } from '@shared/play/tableTrackers';
import { isOnBottomShelf, nearestBottomShelfEdge } from '@shared/play/tanksShelf';
import { Vector3 } from 'three';
import { describe, expect, test } from 'vite-plus/test';

import {
  CAMERA_CLOSEST_DISTANCE,
  CAMERA_PAN_AT_REST,
  cameraGlideShare,
  cameraPanMotionAfter,
  cameraPoseFor as cameraPoseForCloseLook,
  cameraZoomAfterPanMotion,
  cameraZoomAfterWheelAt,
  cameraZoomLookingAt,
  cameraTiltForZoom,
  tablePointUnder,
  zoomedCameraPose,
  NO_CAMERA_ZOOM,
  cameraFogRange,
  cameraPoseAtPlace,
  cameraPoseFor,
  cameraViewTransitionProgress,
  cameraZoomAcrossProjection,
  cameraZoomForPlace,
  createTableViewState,
  reduceTableView,
  CAMERA_VIEW_TRANSITION_MS,
  MAP_VIEW_BOTTOM_LIMIT,
  MAP_VIEW_HORIZONTAL_LIMIT,
  MAP_VIEW_MINIMUM_CAMERA_SCALE,
  MAP_VIEW_TOP_LIMIT,
  tableCamera,
} from './playView';
import type { ScreenRect } from './playView';
import { mapViewFramingPoints } from './tablePlateGeometry';

describe('table views', () => {
  test('CHOAM Charity shows the whole table on entry and when the phase changes', () => {
    expect(createTableViewState('choam-charity').place).toBe('table');
    const state = reduceTableView(createTableViewState('spice-blow'), {
      type: 'phase.changed',
      phase: 'choam-charity',
    });
    expect(state.place).toBe('table');
  });

  test('frames the complete map area while preserving its approved angle', () => {
    const pose = cameraPoseFor('perspective', 1, mapViewFramingPoints(trackerArcSlots(9)));
    const scale = (pose.position[1] - pose.target[1]) / 9.4;

    expect(pose.target[0]).toBe(0);
    expect(pose.target[1]).toBe(0.1);
    expect(scale).toBeGreaterThan(0.85);
    /* A square canvas is held back by the frame: its width, seats' troop reserves included, and the raised battle beacon. */
    expect(scale).toBeLessThan(1.1);
    expect((pose.position[1] - pose.target[1]) / (pose.position[2] - pose.target[2])).toBeCloseTo(9.4 / 11.2);
  });

  test('a move to a side bay or the bottom shelf is a close look there, in the projection the camera holds', () => {
    for (const projection of ['perspective', 'top-down'] as const) {
      const poseAt = (tilt: number) => cameraPoseFor(projection, 1.6, undefined, tilt);
      const table = cameraPoseAtPlace('table', projection, 1.6);
      expect(cameraZoomForPlace('table', projection, poseAt, 1.6)).toBe(NO_CAMERA_ZOOM);
      expect(table).toEqual(cameraPoseFor(projection, 1.6));

      for (const place of ['left', 'right', 'bottom'] as const) {
        const zoom = cameraZoomForPlace(place, projection, poseAt, 1.6);
        const pose = cameraPoseAtPlace(place, projection, 1.6);
        /* A look like the wheel's own, so the wheel backs out of it; a wide canvas already shows the table from about as near. */
        expect(zoom).not.toBe(NO_CAMERA_ZOOM);
        expect(pose).toEqual(zoomedCameraPose(poseAt(cameraTiltForZoom(zoom)), zoom));
      }
      const left = cameraPoseAtPlace('left', projection, 1.6);
      const right = cameraPoseAtPlace('right', projection, 1.6);
      expect(left.target[0]).toBeLessThan(-3);
      expect(left.target[0]).toBeCloseTo(-right.target[0]);
      expect(cameraPoseAtPlace('bottom', projection, 1.6).target[2]).toBeGreaterThan(3);
    }

    /* Top-down stays top-down: the camera stands over the bay, within a hair of straight down. */
    const flat = cameraPoseAtPlace('left', 'top-down', 1.6);
    expect(flat.position[0]).toBeCloseTo(flat.target[0]);
    expect(Math.abs(flat.position[2] - flat.target[2])).toBeLessThan((flat.position[1] - flat.target[1]) * 0.03);
    /* Perspective stays tilted: the camera stands back from the bay, toward the viewer. */
    const tilted = cameraPoseAtPlace('left', 'perspective', 1.6);
    expect(tilted.position[2] - tilted.target[2]).toBeGreaterThan((tilted.position[1] - tilted.target[1]) * 0.3);
  });

  test('keeps side workspaces in frame on narrow screens', () => {
    const wideLeft = cameraPoseAtPlace('left', 'perspective', 1);
    const narrowLeft = cameraPoseAtPlace('left', 'perspective', 390 / 844);
    const narrowRight = cameraPoseAtPlace('right', 'perspective', 390 / 844);

    expect(narrowLeft.target[0]).toBeLessThan(wideLeft.target[0]);
    expect(narrowRight.target[0]).toBeCloseTo(-narrowLeft.target[0]);
    expect(narrowLeft.position[0] - narrowLeft.target[0]).toBeCloseTo(0);
  });

  test('the toggle carries a close look to the other projection, over the same spot and as close', () => {
    const tilted = (tilt: number) => cameraPoseFor('perspective', 1.6, undefined, tilt);
    const flat = (tilt: number) => cameraPoseFor('top-down', 1.6, undefined, tilt);
    const look = cameraZoomLookingAt(NO_CAMERA_ZOOM, tilted, [2.5, 0.1, -1.5]);
    const across = cameraZoomAcrossProjection(look, tilted, flat);
    const before = zoomedCameraPose(tilted(cameraTiltForZoom(look)), look).target;
    const after = zoomedCameraPose(flat(cameraTiltForZoom(across)), across).target;

    expect(across.scale).toBe(look.scale);
    after.forEach((value, axis) => expect(value).toBeCloseTo(before[axis]!));
    /* And back again, so two presses end where they began. */
    const back = cameraZoomAcrossProjection(across, flat, tilted);
    back.offset.forEach((value, axis) => expect(value).toBeCloseTo(look.offset[axis]!));
    /* The whole table stays the whole table. */
    expect(cameraZoomAcrossProjection(NO_CAMERA_ZOOM, tilted, flat)).toBe(NO_CAMERA_ZOOM);
  });

  test('backs the map camera away for narrow screens, and a composed turn keeps the standard arc', () => {
    const standardFrame = mapViewFramingPoints(trackerArcSlots(9));
    const wide = cameraPoseFor('perspective', 1, standardFrame);
    const narrow = cameraPoseFor('perspective', 390 / 844, standardFrame);
    const expandedArc = cameraPoseFor('perspective', 1, mapViewFramingPoints(trackerArcSlots(30)));

    expect(narrow.position[1]).toBeGreaterThan(wide.position[1]);
    expect(narrow.position[2]).toBeGreaterThan(wide.position[2]);
    /* Extra phase discs refit into the standard arc (#1138), so the map framing does not move. */
    expect(expandedArc.position).toEqual(wide.position);
    expect(expandedArc.target).toEqual(wide.target);
  });

  test('keeps a wide map tighter than the base pose while fitting its seats', () => {
    const pose = cameraPoseFor('perspective', 16 / 9, mapViewFramingPoints(trackerArcSlots(9)));
    const scale = (pose.position[1] - pose.target[1]) / 9.4;

    expect(scale).toBeGreaterThanOrEqual(MAP_VIEW_MINIMUM_CAMERA_SCALE);
    expect(scale).toBeLessThan(0.93);
  });

  /* A rectangle on a canvas, given in pixels from its top left corner, in normalised device coordinates. */
  const chipOn = (
    canvasWidth: number,
    canvasHeight: number,
    left: number,
    top: number,
    right: number,
    bottom: number
  ) =>
    ({
      left: (left / canvasWidth) * 2 - 1,
      right: (right / canvasWidth) * 2 - 1,
      top: 1 - (top / canvasHeight) * 2,
      bottom: 1 - (bottom / canvasHeight) * 2,
    }) satisfies ScreenRect;
  const projectedFrame = (pose: ReturnType<typeof cameraPoseFor>, aspectRatio: number) => {
    const camera = tableCamera(pose, aspectRatio);
    return mapViewFramingPoints(trackerArcSlots(9)).map((point) => new Vector3(...point).project(camera));
  };
  /* Inside by more than rounding: a point may sit right on a chip's edge. */
  const under = (point: Vector3, rect: ScreenRect) =>
    Math.min(point.x - rect.left, rect.right - point.x, point.y - rect.bottom, rect.top - point.y) > 1e-9;

  /* A short, wide table: the phase chips at the top left, the toolbar at the top right, the camera toggle at the bottom right. */
  test('runs the board up to the canvas top beside the chips over a short, wide canvas', () => {
    const [canvasWidth, canvasHeight] = [1497, 427];
    const aspectRatio = canvasWidth / canvasHeight;
    const chips = [
      chipOn(canvasWidth, canvasHeight, 7, 7, 168, 114),
      chipOn(canvasWidth, canvasHeight, 1263, 7, 1490, 68),
      chipOn(canvasWidth, canvasHeight, 1376, 300, 1490, 420),
    ];
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const pose = cameraPoseFor('perspective', aspectRatio, frame, 0, chips);
    const projected = projectedFrame(pose, aspectRatio);
    const top = Math.max(...projected.map((point) => point.y));
    const bottom = Math.min(...projected.map((point) => point.y));

    /* Within a tenth of the canvas of its top, where the old header band held it below a third. */
    expect(top).toBeGreaterThan(0.8);
    expect(top).toBeLessThanOrEqual(MAP_VIEW_TOP_LIMIT + 1e-9);
    expect(MAP_VIEW_TOP_LIMIT - top).toBeCloseTo(bottom + MAP_VIEW_BOTTOM_LIMIT, 3);
    projected.forEach((point) => chips.forEach((chip) => expect(under(point, chip)).toBe(false)));
  });

  /*
   * Narrow canvases, as in the three-column layout's middle or a phone, where the frame's width meets the chips first,
   * and a short one with the phase and game chips stacked at the left, where a point the camera backs away for can slide under the lower chip.
   */
  test.each([
    [
      814,
      900,
      [
        [0, 0, 326, 110],
        [448, 0, 814, 70],
      ],
    ],
    [
      390,
      456,
      [
        [0, 0, 156, 110],
        [215, 0, 390, 70],
      ],
    ],
    [
      500,
      400,
      [
        [0, 0, 120, 60],
        [0, 60, 180, 100],
        [300, 0, 500, 60],
      ],
    ],
  ] as const)('keeps the board out from under the chips over a %ipx canvas', (canvasWidth, canvasHeight, rects) => {
    const aspectRatio = canvasWidth / canvasHeight;
    const chips = rects.map(([left, top, right, bottom]) =>
      chipOn(canvasWidth, canvasHeight, left, top, right, bottom)
    );
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const projected = projectedFrame(cameraPoseFor('perspective', aspectRatio, frame, 0, chips), aspectRatio);

    projected.forEach((point) => {
      chips.forEach((chip) => expect(under(point, chip)).toBe(false));
      expect(Math.abs(point.x)).toBeLessThanOrEqual(MAP_VIEW_HORIZONTAL_LIMIT + 1e-9);
      expect(point.y).toBeLessThanOrEqual(MAP_VIEW_TOP_LIMIT + 1e-9);
      expect(point.y).toBeGreaterThanOrEqual(-MAP_VIEW_BOTTOM_LIMIT - 1e-9);
    });
  });

  test('top-down looks straight down at the board, centred, framing the whole map, whatever the tilt', () => {
    const aspectRatio = 1600 / 1000;
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const pose = cameraPoseFor('top-down', aspectRatio, frame);
    const height = pose.position[1] - pose.target[1];
    expect(pose.position[0]).toBe(pose.target[0]);
    /* Flat to the eye: the camera stands over its target within a hair of straight down. */
    expect(Math.abs(pose.position[2] - pose.target[2])).toBeLessThan(height * 0.03);
    expect(height).toBeGreaterThan(cameraPoseFor('perspective', aspectRatio, frame).position[1]);
    projectedFrame(pose, aspectRatio).forEach((point) => {
      expect(Math.abs(point.x)).toBeLessThanOrEqual(MAP_VIEW_HORIZONTAL_LIMIT + 1e-9);
      expect(point.y).toBeLessThanOrEqual(MAP_VIEW_TOP_LIMIT + 1e-9);
      expect(point.y).toBeGreaterThanOrEqual(-MAP_VIEW_BOTTOM_LIMIT - 1e-9);
    });
    expect(cameraPoseFor('top-down', aspectRatio, frame, 0.7)).toEqual(pose);
  });

  test('glides rather than steps as the camera turns past a cached tilt', () => {
    const aspectRatio = 1600 / 1000;
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const before = cameraPoseFor('perspective', aspectRatio, frame, 0.07812499);
    const after = cameraPoseFor('perspective', aspectRatio, frame, 0.07812501);

    before.target.forEach((value, axis) => expect(Math.abs(value - after.target[axis])).toBeLessThan(1e-4));
    before.position.forEach((value, axis) => expect(Math.abs(value - after.position[axis])).toBeLessThan(1e-4));
  });

  test('centres a board its width holds back between the canvas top and bottom', () => {
    const aspectRatio = 814 / 900;
    const projected = projectedFrame(
      cameraPoseFor('perspective', aspectRatio, mapViewFramingPoints(trackerArcSlots(9))),
      aspectRatio
    );
    const top = Math.max(...projected.map((point) => point.y));
    const bottom = Math.min(...projected.map((point) => point.y));

    expect(Math.max(...projected.map((point) => Math.abs(point.x)))).toBeCloseTo(MAP_VIEW_HORIZONTAL_LIMIT, 3);
    expect(MAP_VIEW_TOP_LIMIT - top).toBeCloseTo(bottom + MAP_VIEW_BOTTOM_LIMIT, 3);
  });

  test('a chip over the middle of the canvas frames nothing', () => {
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const middle = { left: -0.2, right: 0.2, bottom: -0.2, top: 0.2 };

    expect(cameraPoseFor('perspective', 1.6, frame, 0, [middle])).toEqual(cameraPoseFor('perspective', 1.6, frame));
  });

  test('changes map distance continuously around a square viewport', () => {
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const scaleAt = (aspectRatio: number) => {
      const pose = cameraPoseFor('perspective', aspectRatio, frame);
      return (pose.position[1] - pose.target[1]) / 9.4;
    };
    const belowSquare = scaleAt(0.99);
    const square = scaleAt(1);
    const aboveSquare = scaleAt(1.01);

    expect(Math.abs(belowSquare - square)).toBeLessThan(0.02);
    expect(Math.abs(square - aboveSquare)).toBeLessThan(0.02);
  });

  test('keeps every portrait look at a place closer than the whole table', () => {
    const aspectRatio = 390 / 844;
    const distance = (place: 'table' | 'left' | 'right' | 'bottom') => {
      const pose = cameraPoseAtPlace(place, 'perspective', aspectRatio);
      return Math.hypot(
        pose.position[0] - pose.target[0],
        pose.position[1] - pose.target[1],
        pose.position[2] - pose.target[2]
      );
    };
    const mapDistance = distance('table');

    for (const view of ['left', 'right', 'bottom'] as const) {
      expect(distance(view)).toBeLessThan(mapDistance);
    }
  });

  test('tilts toward top-down without losing the board from view', () => {
    const aspectRatio = 1165 / 920;
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    const polarAngle = (tilt: number) => {
      const pose = cameraPoseFor('perspective', aspectRatio, frame, tilt);
      return Math.atan2(pose.position[2] - pose.target[2], pose.position[1] - pose.target[1]);
    };

    expect(cameraPoseFor('perspective', aspectRatio, frame, 0)).toEqual(
      cameraPoseFor('perspective', aspectRatio, frame)
    );
    expect(polarAngle(0.5)).toBeLessThan(polarAngle(0));
    expect(polarAngle(1)).toBeLessThan(polarAngle(0.5));
    expect(polarAngle(1)).toBeCloseTo(0.2);
    expect(polarAngle(2)).toBeCloseTo(polarAngle(1));
    expect(polarAngle(-1)).toBeCloseTo(polarAngle(0));
    for (const tilt of [0.5, 1]) {
      const camera = tableCamera(cameraPoseFor('perspective', aspectRatio, frame, tilt), aspectRatio);
      frame.forEach((point) => {
        const projected = new Vector3(...point).project(camera);
        expect(projected.y).toBeLessThanOrEqual(MAP_VIEW_TOP_LIMIT + 1e-9);
        expect(projected.y).toBeGreaterThanOrEqual(-MAP_VIEW_BOTTOM_LIMIT - 1e-9);
        expect(Math.abs(projected.x)).toBeLessThanOrEqual(MAP_VIEW_HORIZONTAL_LIMIT + 1e-9);
      });
    }
  });

  test('moves the fog range with responsive camera framing', () => {
    const defaultRange = cameraFogRange(cameraPoseFor('perspective', 16 / 9).position);
    const distantPose = cameraPoseFor('perspective', 390 / 844, mapViewFramingPoints(trackerArcSlots(30)));
    const distantRange = cameraFogRange(distantPose.position);
    const distantCameraDistance = Math.hypot(
      distantPose.position[0],
      distantPose.position[1] - 0.1,
      distantPose.position[2]
    );

    expect(defaultRange).toEqual({ near: 10, far: 22 });
    expect(distantRange.near).toBeGreaterThan(defaultRange.near);
    expect(distantRange.far).toBeGreaterThan(distantCameraDistance);
  });

  test('eases camera moves over 300 ms along the configured cubic Bezier', () => {
    expect(CAMERA_VIEW_TRANSITION_MS).toBe(300);
    expect(cameraViewTransitionProgress(0)).toBe(0);
    expect(cameraViewTransitionProgress(CAMERA_VIEW_TRANSITION_MS / 2)).toBe(0.5);
    expect(cameraViewTransitionProgress(CAMERA_VIEW_TRANSITION_MS)).toBe(1);
  });

  test('clamps camera transition progress', () => {
    expect(cameraViewTransitionProgress(-100)).toBe(0);
    expect(cameraViewTransitionProgress(CAMERA_VIEW_TRANSITION_MS + 100)).toBe(1);
  });

  test('keeps the camera curve monotonic and symmetric', () => {
    const samples = Array.from({ length: 11 }, (_, index) =>
      cameraViewTransitionProgress((index / 10) * CAMERA_VIEW_TRANSITION_MS)
    );

    for (let index = 1; index < samples.length; index += 1) {
      expect(samples[index]).toBeGreaterThanOrEqual(samples[index - 1] ?? 0);
    }
    for (let index = 0; index < samples.length; index += 1) {
      expect(samples[index]).toBeCloseTo(1 - (samples.at(-index - 1) ?? 0));
    }
  });

  test('a table opened mid-phase stays on the whole table until the phase changes', () => {
    let state = createTableViewState('bidding');
    expect(state.place).toBe('table');

    state = reduceTableView(state, { type: 'phase.changed', phase: 'bidding' });
    expect(state.place).toBe('table');
    expect(state.placeRevision).toBe(0);

    state = reduceTableView(state, { type: 'phase.changed', phase: 'revival' });
    expect(state.place).toBe('bottom');
    expect(state.placeRevision).toBe(1);
  });

  test('the toggle switches between top-down and perspective, and a phase move keeps the projection it finds', () => {
    let state = createTableViewState('storm');
    expect(state.projection).toBe('perspective');
    state = reduceTableView(state, { type: 'projection.toggled' });
    expect(state.projection).toBe('top-down');
    /* The toggle moves nothing: the camera stays over the place it was at. */
    expect(state.placeRevision).toBe(0);
    state = reduceTableView(state, { type: 'phase.changed', phase: 'bidding' });
    expect(state.place).toBe('left');
    expect(state.projection).toBe('top-down');
    state = reduceTableView(state, { type: 'projection.toggled' });
    expect(state.projection).toBe('perspective');
    expect(state.place).toBe('left');
    expect(state.placeRevision).toBe(1);
  });

  test('the toggle pressed during an interaction answers when it ends, and pressed twice changes nothing', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'projection.toggled' });
    expect(state.projection).toBe('perspective');
    expect(state.pendingProjection).toBe('top-down');
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.projection).toBe('top-down');
    expect(state.pendingProjection).toBeNull();

    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'projection.toggled' });
    state = reduceTableView(state, { type: 'projection.toggled' });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.projection).toBe('top-down');
  });

  test('a reset returns to the whole table at the tilted angle', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'projection.toggled' });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'revival' });
    state = reduceTableView(state, { type: 'view.reset' });
    expect(state).toMatchObject({ projection: 'perspective', place: 'table', placeRevision: 2 });
  });

  test('lets a move the player asked for stand through the current phase', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });
    state = reduceTableView(state, { type: 'place.requested', place: 'table' });
    const overridden = state;
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });

    expect(state).toBe(overridden);
    expect(state.place).toBe('table');
  });

  test('a ready renderer opens the shell once; a second report changes nothing', () => {
    let state = createTableViewState();
    expect(state.sceneReady).toBe(false);
    state = reduceTableView(state, { type: 'scene.ready' });
    expect(state.sceneReady).toBe(true);
    const ready = state;
    state = reduceTableView(state, { type: 'scene.ready' });
    expect(state).toBe(ready);
  });

  test('waits for an active interaction before applying a phase change', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });

    expect(state.place).toBe('table');
    expect(state.placeRevision).toBe(0);

    state = reduceTableView(state, { type: 'interaction.changed', active: false });

    expect(state.place).toBe('right');
    expect(state.placeRevision).toBe(1);
  });

  test('discards a waiting phase move when the phase ends during an interaction', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });
    state = reduceTableView(state, { type: 'phase.changed', phase: null });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });

    expect(state.place).toBe('table');
    expect(state.placeRevision).toBe(0);
  });

  test('keeps a queued player choice when the phase ends', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'place.requested', place: 'left' });
    state = reduceTableView(state, { type: 'phase.changed', phase: null });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });

    expect(state.place).toBe('left');
    expect(state.placeRevision).toBe(1);
  });

  test('keeps the camera where the player put it when it does not follow phases', () => {
    let state = createTableViewState('storm', false);
    state = reduceTableView(state, { type: 'place.requested', place: 'left' });
    const chosen = state;
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });

    expect(state.place).toBe('left');
    expect(state.placeRevision).toBe(chosen.placeRevision);
    expect(state.phase).toBe('spice-blow');

    /* Turning following back on moves the camera at the next phase, not the one already showing. */
    state = reduceTableView(state, { type: 'follow.changed', follow: true });
    expect(state.place).toBe('left');
    state = reduceTableView(state, { type: 'phase.changed', phase: 'revival' });
    expect(state.place).toBe('bottom');
    expect(state.placeRevision).toBe(chosen.placeRevision + 1);
  });

  test('turning following off drops a waiting phase move, keeping a player choice', () => {
    let state = createTableViewState('storm');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });
    state = reduceTableView(state, { type: 'follow.changed', follow: false });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.place).toBe('table');
    expect(state.placeRevision).toBe(0);

    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'place.requested', place: 'right' });
    state = reduceTableView(state, { type: 'follow.changed', follow: true });
    state = reduceTableView(state, { type: 'follow.changed', follow: false });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.place).toBe('right');
  });

  test('a phase that begins while following is off keeps a queued player choice', () => {
    let state = createTableViewState('storm', false);
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'place.requested', place: 'left' });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.place).toBe('left');
    expect(state.placeRevision).toBe(1);
  });

  test('a phase that begins while following is off queues no move', () => {
    let state = createTableViewState('storm', false);
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'spice-blow' });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });
    expect(state.place).toBe('table');
    expect(state.placeRevision).toBe(0);
  });

  test('applies only the latest move queued during an interaction', () => {
    let state = createTableViewState('choam-charity');
    state = reduceTableView(state, { type: 'interaction.changed', active: true });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'bidding' });
    state = reduceTableView(state, { type: 'phase.changed', phase: 'revival' });
    state = reduceTableView(state, { type: 'interaction.changed', active: false });

    expect(state.place).toBe('bottom');
    expect(state.placeRevision).toBe(1);
  });
});

describe('close look', () => {
  const poseAt = (tilt: number) => cameraPoseForCloseLook('perspective', 1.6, undefined, tilt);
  const spot = { ndcX: 0.3, ndcY: 0.2, aspectRatio: 1.6, height: 0.132 };
  const zoomIn = (turns: number) => {
    let zoom = NO_CAMERA_ZOOM;
    for (let turn = 0; turn < turns; turn++) {
      zoom = cameraZoomAfterWheelAt(zoom, poseAt, spot, -100);
    }
    return zoom;
  };
  const pointUnderSpot = (zoom: typeof NO_CAMERA_ZOOM) =>
    tablePointUnder(zoomedCameraPose(poseAt(cameraTiltForZoom(zoom)), zoom), 1.6, spot.ndcX, spot.ndcY, spot.height)!;

  test('a look at a spot centres the camera on it and comes closer, but never backs out of a closer look', () => {
    const at: [number, number, number] = [1.2, 0.18, -0.8];
    const look = cameraZoomLookingAt(NO_CAMERA_ZOOM, poseAt, at);
    const target = zoomedCameraPose(poseAt(cameraTiltForZoom(look)), look).target;
    expect(look.scale).toBeLessThan(1);
    expect(target[0]).toBeCloseTo(at[0], 5);
    expect(target[2]).toBeCloseTo(at[2], 5);
    const closer = zoomIn(20);
    expect(cameraZoomLookingAt(closer, poseAt, at).scale).toBe(closer.scale);
  });

  test('the closest look in either projection stays farther out than the controls allow, so its glide arrives', () => {
    for (const view of ['perspective', 'top-down'] as const) {
      for (const aspectRatio of [390 / 844, 1, 1.6, 2.4]) {
        const viewPoseAt = (tilt: number) => cameraPoseForCloseLook(view, aspectRatio, undefined, tilt);
        let zoom = NO_CAMERA_ZOOM;
        for (let turn = 0; turn < 40; turn++) {
          zoom = cameraZoomAfterWheelAt(zoom, viewPoseAt, { ...spot, aspectRatio }, -100);
        }
        const pose = zoomedCameraPose(viewPoseAt(cameraTiltForZoom(zoom)), zoom);
        const distance = new Vector3(...pose.position).distanceTo(new Vector3(...pose.target));
        expect(distance).toBeGreaterThan(CAMERA_CLOSEST_DISTANCE * 1.5);
      }
    }
  });

  test('scrolling up only ever brings the board closer, keeping the point under the pointer', () => {
    const anchor = pointUnderSpot(NO_CAMERA_ZOOM);
    let distance = Infinity;
    for (let turns = 1; turns <= 6; turns++) {
      const zoom = zoomIn(turns);
      const pose = zoomedCameraPose(poseAt(cameraTiltForZoom(zoom)), zoom);
      const nextDistance = new Vector3(...pose.position).distanceTo(new Vector3(...anchor));
      expect(nextDistance).toBeLessThan(distance);
      distance = nextDistance;
      const landed = pointUnderSpot(zoom);
      expect(Math.hypot(landed[0] - anchor[0], landed[2] - anchor[2])).toBeLessThan(0.05);
    }
  });

  test('scrolling back down returns to the view itself', () => {
    let zoom = zoomIn(5);
    for (let turn = 0; turn < 20; turn++) {
      zoom = cameraZoomAfterWheelAt(zoom, poseAt, spot, 100);
    }
    expect(zoom).toBe(NO_CAMERA_ZOOM);
  });

  test('a gentle scroll in from a look standing further back than the whole table closes in, and a scroll out backs out', () => {
    const far = { scale: 1.4, offset: [0, 0, 3] as [number, number, number] };
    const closer = cameraZoomAfterWheelAt(far, poseAt, spot, -10);
    expect(closer).not.toBe(NO_CAMERA_ZOOM);
    expect(closer.scale).toBeLessThan(far.scale);
    expect(cameraZoomAfterWheelAt(far, poseAt, spot, 10)).toBe(NO_CAMERA_ZOOM);
  });

  test('a held pan key builds speed up to a top speed, and coasts to rest when let go', () => {
    const zoom = zoomIn(5);
    let motion = CAMERA_PAN_AT_REST;
    const speeds: number[] = [];
    for (let frame = 0; frame < 180; frame++) {
      motion = cameraPanMotionAfter(motion, zoom, [1, 0], 1 / 60);
      speeds.push(motion.velocity[0]);
    }
    expect(speeds[30]).toBeGreaterThan(speeds[5]);
    expect(speeds[179]).toBeGreaterThan(speeds[30]);
    /* Most of the top speed is there within the first second. */
    expect(speeds[60]).toBeGreaterThan(speeds[179] * 0.95);
    expect(speeds[179] - speeds[170]).toBeLessThan(0.01);
    for (let frame = 0; frame < 240 && motion !== CAMERA_PAN_AT_REST; frame++) {
      motion = cameraPanMotionAfter(motion, zoom, [0, 0], 1 / 60);
    }
    expect(motion).toBe(CAMERA_PAN_AT_REST);
  });

  test('a held pan key gets going faster than a let-go one comes to rest', () => {
    const zoom = zoomIn(5);
    let motion = CAMERA_PAN_AT_REST;
    let framesToSpeed = 0;
    for (; framesToSpeed < 600 && motion.velocity[0] < 14 * zoom.scale; framesToSpeed++) {
      motion = cameraPanMotionAfter(motion, zoom, [1, 0], 1 / 60);
    }
    const top = motion.velocity[0];
    let framesToSlow = 0;
    for (; framesToSlow < 600 && motion.velocity[0] > top / 10; framesToSlow++) {
      motion = cameraPanMotionAfter(motion, zoom, [0, 0], 1 / 60);
    }
    expect(framesToSpeed).toBeLessThan(framesToSlow);
  });

  test("the viewer's pan speed scales the slide", () => {
    const zoom = zoomIn(5);
    let normal = CAMERA_PAN_AT_REST;
    let fast = CAMERA_PAN_AT_REST;
    for (let frame = 0; frame < 120; frame++) {
      normal = cameraPanMotionAfter(normal, zoom, [1, 0], 1 / 60);
      fast = cameraPanMotionAfter(fast, zoom, [1, 0], 1 / 60, 3);
    }
    expect(fast.velocity[0]).toBeCloseTo(normal.velocity[0] * 3);
  });

  test('sliding out toward the edge slows to a stop instead of running past it', () => {
    let zoom = zoomIn(5);
    const base = () => poseAt(cameraTiltForZoom(zoom));
    for (let frame = 0; frame < 600; frame++) {
      zoom = cameraZoomAfterPanMotion(zoom, base(), [20 * zoom.scale, 0], 1 / 60);
    }
    const target = zoomedCameraPose(base(), zoom).target;
    expect(target[0]).toBeLessThanOrEqual(6.9 + 1e-6);
  });

  test('the pan keys slide every view at its own distance too, starting from where it stands (#2666)', () => {
    /* The game's chips over the canvas: the phase header top left, the toolbar top right and the camera toggle under it. */
    const chips: ScreenRect[] = [
      { left: -1, right: -0.77, top: 1, bottom: 0.7 },
      { left: 0.69, right: 1, top: 1, bottom: 0.84 },
      { left: 0.84, right: 1, top: 0.2, bottom: -0.1 },
    ];
    const frame = mapViewFramingPoints(trackerArcSlots(9));
    for (const view of ['perspective', 'top-down'] as const) {
      for (const [aspectRatio, obstacles] of [
        [1, []],
        [1.6, []],
        [2.4, []],
        [1.6, chips],
        [2.4, chips],
      ] as const) {
        const viewPoseAt = (tilt: number) => cameraPoseForCloseLook(view, aspectRatio, frame, tilt, obstacles);
        const base = viewPoseAt(cameraTiltForZoom(NO_CAMERA_ZOOM));
        const start = zoomedCameraPose(base, NO_CAMERA_ZOOM).target;
        const firstFrame = cameraZoomAfterPanMotion(NO_CAMERA_ZOOM, base, [0.001, 0], 1 / 60);
        const nudged = zoomedCameraPose(base, firstFrame).target;
        expect(Math.hypot(nudged[0] - start[0], nudged[2] - start[2])).toBeLessThan(0.01);
        let zoom = NO_CAMERA_ZOOM;
        for (let frame = 0; frame < 30; frame++) {
          zoom = cameraZoomAfterPanMotion(zoom, base, [0, -16], 1 / 60);
        }
        expect(zoom.scale).toBe(1);
        expect(zoomedCameraPose(base, zoom).target[2]).toBeLessThan(start[2] - 0.5);
      }
    }
  });

  test("scrolling down at the view's own distance brings a slid look back to the view", () => {
    const base = poseAt(0);
    let zoom = NO_CAMERA_ZOOM;
    for (let frame = 0; frame < 30; frame++) {
      zoom = cameraZoomAfterPanMotion(zoom, base, [16, 0], 1 / 60);
    }
    expect(zoom).not.toBe(NO_CAMERA_ZOOM);
    expect(cameraZoomAfterWheelAt(zoom, poseAt, spot, 100)).toBe(NO_CAMERA_ZOOM);
  });

  test('a close look reaches the card wells and the bottom shelf, but never the empty corners beside them', () => {
    const slide = (velocity: readonly [number, number]) => {
      let zoom = zoomIn(5);
      const base = () => poseAt(cameraTiltForZoom(zoom));
      for (let frame = 0; frame < 300; frame++) {
        zoom = cameraZoomAfterPanMotion(zoom, base(), [velocity[0] * zoom.scale, velocity[1] * zoom.scale], 1 / 60);
      }
      return zoomedCameraPose(base(), zoom).target;
    };
    const wells = slide([20, 0]);
    expect(wells[0]).toBeGreaterThan(6.6);
    const shelf = slide([-6, 20]);
    expect(shelf[2]).toBeGreaterThan(7.5);
    const corner = slide([20, 20]);
    const edge = nearestBottomShelfEdge(corner[0], corner[2]).point;
    expect(
      Math.hypot(corner[0], corner[2]) <= 5.6 + 1e-6 ||
        Math.abs(corner[2]) <= 2 + 1e-6 ||
        isOnBottomShelf(corner[0], corner[2]) ||
        Math.hypot(edge[0] - corner[0], edge[1] - corner[2]) <= 1e-6
    ).toBe(true);
  });
});

describe('cameraGlideShare', () => {
  const leftAfter = (frames: readonly number[]) =>
    frames.reduce((left, seconds) => left * (1 - cameraGlideShare(seconds)), 1);

  test('a glide covers the same ground in the same time however few frames draw it', () => {
    const smooth = leftAfter(Array.from({ length: 30 }, () => 1 / 60));
    expect(leftAfter([0.25, 0.25])).toBeCloseTo(smooth, 12);
    expect(leftAfter([0.5])).toBeCloseTo(smooth, 12);
  });

  test('one frame that runs seconds late lands the glide on its pose', () => {
    /* Inside the camera's settle distance of 0.001 even for a glide that started 1,000 table units out. */
    expect(leftAfter([2])).toBeLessThan(1e-6);
    expect(cameraGlideShare(7.4)).toBeLessThanOrEqual(1);
  });

  test('a frame with no time in it leaves the camera where it is', () => {
    expect(cameraGlideShare(0)).toBe(0);
    expect(cameraGlideShare(-0.01)).toBe(0);
  });
});
