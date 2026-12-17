import type { Vector3Tuple } from '@shared/play/model';
import {
  CARD_BAY_PLACEMENT_ANCHORS,
  SHARED_ITEM_PLACEMENT_ANCHORS,
  TABLE_TANKS_LABEL_POSITION,
  cardBaySlotPositions,
  CARD_SLOT_GAP,
  CARD_SLOT_OUTER_SIZE,
  FURNITURE_SURFACE_Y,
  placementAnchorAtPosition,
  placementAnchorForPose,
  SIDE_SHELF_CENTER_X,
  SIDE_SHELF_SIZE,
} from '@shared/play/tableFurnitureLayout';
import {
  CARD_DEPTH,
  CARD_FOOTPRINT_HALF_X,
  CARD_FOOTPRINT_HALF_Z,
  CARD_WIDTH,
  TABLE_VISIBLE_RADIUS,
} from '@shared/play/tableGeometry';
import { trackerArcSlots } from '@shared/play/tableTrackers';
import type { TrackerArcSlot } from '@shared/play/tableTrackers';
import {
  BOTTOM_SHELF_EDGE,
  isInTanks,
  isOnBottomShelf,
  isOnBottomShelfOrInFront,
  SHARED_COLUMN_HALF_WIDTH,
} from '@shared/play/tanksShelf';
import { ExtrudeGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import { describe, expect, test } from 'vite-plus/test';

import { CAMERA_TILTED, CAMERA_TOP_DOWN, cameraPoseAtPlace, tableCamera } from '../../../widgets/tabletop/playView';
import {
  createTablePlateShape,
  createTablePlateLayers,
  TABLE_PLATE_BOUNDS,
  TABLE_PLATE_CORNER_RADIUS,
  TABLE_PLATE_JOINS,
  TABLE_PLATE_THICKNESS,
  tablePlateOutline,
  tableSurfacePointOnRay,
  trackerScallopRadius,
} from '../../../widgets/tabletop/tablePlateGeometry';

/* The plate's x/z extent: the shelves' bounds widened to take in each tracker's scallop. */
function tablePlateBounds(slots: readonly TrackerArcSlot[]) {
  return slots.reduce(
    (bounds, slot) => {
      const radius = trackerScallopRadius(slot);
      return {
        minX: Math.min(bounds.minX, slot.position[0] - radius),
        maxX: Math.max(bounds.maxX, slot.position[0] + radius),
        minZ: Math.min(bounds.minZ, slot.position[2] - radius),
        maxZ: Math.max(bounds.maxZ, slot.position[2] + radius),
      };
    },
    { ...TABLE_PLATE_BOUNDS }
  );
}

type Point2D = Readonly<{ x: number; y: number }>;

function sideOfSegment(start: Point2D, end: Point2D, point: Point2D): number {
  return (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x);
}

function segmentsCross(firstStart: Point2D, firstEnd: Point2D, secondStart: Point2D, secondEnd: Point2D): boolean {
  const firstSide = sideOfSegment(firstStart, firstEnd, secondStart);
  const secondSide = sideOfSegment(firstStart, firstEnd, secondEnd);
  const thirdSide = sideOfSegment(secondStart, secondEnd, firstStart);
  const fourthSide = sideOfSegment(secondStart, secondEnd, firstEnd);
  return firstSide * secondSide < -1e-12 && thirdSide * fourthSide < -1e-12;
}

function contourCrossesItself(contour: readonly Point2D[]): boolean {
  for (let firstIndex = 0; firstIndex < contour.length; firstIndex += 1) {
    const firstEndIndex = (firstIndex + 1) % contour.length;
    for (let secondIndex = firstIndex + 2; secondIndex < contour.length; secondIndex += 1) {
      const secondEndIndex = (secondIndex + 1) % contour.length;
      if (firstIndex === 0 && secondEndIndex === 0) {
        continue;
      }
      if (segmentsCross(contour[firstIndex], contour[firstEndIndex], contour[secondIndex], contour[secondEndIndex])) {
        return true;
      }
    }
  }
  return false;
}

function contourContainsPoint(contour: readonly Point2D[], point: Point2D): boolean {
  let inside = false;
  for (let index = 0, previous = contour.length - 1; index < contour.length; previous = index, index += 1) {
    const currentPoint = contour[index];
    const previousPoint = contour[previous];
    const crossesRay =
      currentPoint.y > point.y !== previousPoint.y > point.y &&
      point.x <
        ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) / (previousPoint.y - currentPoint.y) +
          currentPoint.x;
    if (crossesRay) {
      inside = !inside;
    }
  }
  return inside;
}

function contourTurnAt(contour: readonly Point2D[], index: number): number {
  const previous = contour[(index - 1 + contour.length) % contour.length];
  const current = contour[index];
  const next = contour[(index + 1) % contour.length];
  const incoming = [current.x - previous.x, current.y - previous.y] as const;
  const outgoing = [next.x - current.x, next.y - current.y] as const;
  const incomingLength = Math.hypot(...incoming);
  const outgoingLength = Math.hypot(...outgoing);
  if (incomingLength === 0 || outgoingLength === 0) {
    return 0;
  }
  const cosine = (incoming[0] * outgoing[0] + incoming[1] * outgoing[1]) / (incomingLength * outgoingLength);
  return Math.acos(Math.max(-1, Math.min(1, cosine)));
}

function sharpestContourTurnNear(contour: readonly Point2D[], target: Point2D, searchRadius: number): number {
  return Math.max(
    ...contour.map((point, index) =>
      Math.hypot(point.x - target.x, point.y - target.y) <= searchRadius ? contourTurnAt(contour, index) : 0
    )
  );
}

function sideShelfPosition(side: 'left' | 'right'): Vector3Tuple {
  const direction = side === 'left' ? -1 : 1;
  return [direction * SIDE_SHELF_CENTER_X, FURNITURE_SURFACE_Y - SIDE_SHELF_SIZE[1] / 2, 0];
}

describe('table furniture', () => {
  test("uses the rulebook's five-slot pattern on each side", () => {
    const left = cardBaySlotPositions('left');
    const right = cardBaySlotPositions('right');
    const rowCounts = (slots: typeof left) => {
      const counts = new Map<number, number>();
      for (const [, , z] of slots) {
        counts.set(z, (counts.get(z) ?? 0) + 1);
      }
      return [...counts.entries()].sort(([leftZ], [rightZ]) => leftZ - rightZ).map(([, count]) => count);
    };

    expect(left).toHaveLength(5);
    expect(right).toHaveLength(5);
    expect(new Set(left.map(([x, , z]) => `${x}:${z}`)).size).toBe(5);
    expect(new Set(right.map(([x, , z]) => `${x}:${z}`)).size).toBe(5);
    expect(rowCounts(left)).toEqual([2, 2, 1]);
    expect(rowCounts(right)).toEqual([1, 2, 2]);
  });

  test('defines ten stable card-placement anchors from the rendered wells', () => {
    expect(CARD_BAY_PLACEMENT_ANCHORS).toHaveLength(10);
    expect(new Set(CARD_BAY_PLACEMENT_ANCHORS.map((anchor) => anchor.id)).size).toBe(10);

    for (const anchor of CARD_BAY_PLACEMENT_ANCHORS) {
      expect(anchor.id).toMatch(/^card-bay-(left|right)-[1-5]$/);
      expect(anchor.acceptedKinds).toEqual(['card']);
      expect(anchor.orientation).toBe(0);
      expect(anchor.position[1]).toBe(FURNITURE_SURFACE_Y);
      expect(
        placementAnchorAtPosition({ kind: 'card' }, [anchor.position[0] + 0.1, 0.38, anchor.position[2] - 0.1])?.id
      ).toBe(anchor.id);
      expect(placementAnchorForPose({ kind: 'card', orientation: 0 }, anchor.position)?.id).toBe(anchor.id);
    }

    expect(placementAnchorAtPosition({ kind: 'force' }, CARD_BAY_PLACEMENT_ANCHORS[0].position)).toBeNull();
    expect(placementAnchorAtPosition({ kind: 'card' }, [0, 0.38, 0])).toBeNull();
    expect(
      placementAnchorForPose({ kind: 'card', orientation: Math.PI / 12 }, CARD_BAY_PLACEMENT_ANCHORS[0].position)
    ).toBeNull();
  });

  test('leaves clearance between cards snapped into neighboring wells', () => {
    for (let firstIndex = 0; firstIndex < CARD_BAY_PLACEMENT_ANCHORS.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < CARD_BAY_PLACEMENT_ANCHORS.length; secondIndex += 1) {
        const first = CARD_BAY_PLACEMENT_ANCHORS[firstIndex];
        const second = CARD_BAY_PLACEMENT_ANCHORS[secondIndex];
        const separatedOnX = Math.abs(first.position[0] - second.position[0]) >= CARD_FOOTPRINT_HALF_X * 2;
        const separatedOnZ = Math.abs(first.position[2] - second.position[2]) >= CARD_FOOTPRINT_HALF_Z * 2;
        expect(separatedOnX || separatedOnZ).toBe(true);
      }
    }
  });

  test('keeps a card-sized opening and a consistent gap between slots', () => {
    const slots = cardBaySlotPositions('right');
    const middleRow = slots.filter(([, , z]) => z === 0).sort(([leftX], [rightX]) => leftX - rightX);
    const innerColumn = slots.filter(([x]) => x === 5.72).sort(([, , leftZ], [, , rightZ]) => leftZ - rightZ);

    expect(CARD_SLOT_OUTER_SIZE).toEqual({
      width: CARD_WIDTH + 0.12,
      depth: CARD_DEPTH + 0.12,
    });
    expect((middleRow[1]?.[0] ?? 0) - (middleRow[0]?.[0] ?? 0) - CARD_WIDTH).toBeCloseTo(CARD_SLOT_GAP);
    expect((innerColumn[1]?.[2] ?? 0) - (innerColumn[0]?.[2] ?? 0) - CARD_DEPTH).toBeCloseTo(CARD_SLOT_GAP);
  });

  test('keeps every card well inside its supporting shelf', () => {
    for (const side of ['left', 'right'] as const) {
      const shelf = sideShelfPosition(side);
      for (const slot of cardBaySlotPositions(side)) {
        expect(Math.abs(slot[0] - shelf[0]) + CARD_SLOT_OUTER_SIZE.width / 2).toBeLessThanOrEqual(
          SIDE_SHELF_SIZE[0] / 2
        );
        expect(Math.abs(slot[2] - shelf[2]) + CARD_SLOT_OUTER_SIZE.depth / 2).toBeLessThanOrEqual(
          SIDE_SHELF_SIZE[2] / 2
        );
      }
    }
  });

  test('frames every side shelf and card well in each supported layout', () => {
    for (const aspectRatio of [1, 0.75, 390 / 844]) {
      for (const side of ['left', 'right'] as const) {
        const camera = tableCamera(cameraPoseAtPlace(side, CAMERA_TILTED, aspectRatio), aspectRatio);
        const shelf = sideShelfPosition(side);
        const points = [
          ...cardBaySlotPositions(side).flatMap(([x, y, z]) =>
            [-1, 1].flatMap((xDirection) =>
              [-1, 1].map(
                (zDirection) =>
                  [
                    x + (xDirection * CARD_SLOT_OUTER_SIZE.width) / 2,
                    y,
                    z + (zDirection * CARD_SLOT_OUTER_SIZE.depth) / 2,
                  ] as const
              )
            )
          ),
          ...[-1, 1].flatMap((xDirection) =>
            [-1, 1].map(
              (zDirection) =>
                [
                  shelf[0] + (xDirection * SIDE_SHELF_SIZE[0]) / 2,
                  FURNITURE_SURFACE_Y,
                  shelf[2] + (zDirection * SIDE_SHELF_SIZE[2]) / 2,
                ] as const
            )
          ),
        ];

        for (const point of points) {
          const projected = new Vector3(...point).project(camera);
          expect(Math.abs(projected.x)).toBeLessThanOrEqual(0.93);
          expect(Math.abs(projected.y)).toBeLessThanOrEqual(0.93);
        }
      }
    }
  });

  test('the chord closing the shelf outline is no edge: the round table in front of the shelf counts with it', () => {
    const chordZ = Math.max(BOTTOM_SHELF_EDGE.points[0]![1], BOTTOM_SHELF_EDGE.points.at(-1)![1]);
    expect(isOnBottomShelfOrInFront(0, chordZ - 0.01)).toBe(true);
    expect(isOnBottomShelfOrInFront(0, chordZ + 0.01)).toBe(true);
    expect(isOnBottomShelfOrInFront(0, 9)).toBe(true);
    expect(isOnBottomShelfOrInFront(5.5, 1)).toBe(false);
    expect(isOnBottomShelfOrInFront(0, -3)).toBe(false);
  });

  test('supports eight equally spaced generic wells below the Tanks pad', () => {
    const anchors = SHARED_ITEM_PLACEMENT_ANCHORS;
    const rows = [...new Set(anchors.map((anchor) => anchor.position[2]))].sort((a, b) => a - b);
    expect(anchors).toHaveLength(8);
    expect(rows).toHaveLength(2);
    const columns = rows.map((row) =>
      anchors
        .filter((anchor) => anchor.position[2] === row)
        .map((anchor) => anchor.position[0])
        .sort((a, b) => a - b)
    );
    for (const xs of columns) {
      expect(xs).toHaveLength(4);
      const gaps = xs.slice(1).map((x, index) => x - xs[index]! - CARD_WIDTH);
      gaps.forEach((gap) => expect(gap).toBeCloseTo(CARD_SLOT_GAP));
    }
    expect(rows[1] - rows[0] - CARD_DEPTH).toBeCloseTo(CARD_SLOT_GAP);
    expect(rows[0] - CARD_SLOT_OUTER_SIZE.depth / 2 - TABLE_TANKS_LABEL_POSITION[2]).toBeGreaterThan(2);
    const corners = anchors.flatMap(({ position: [x, , z] }) =>
      [-1, 1].flatMap((dx) =>
        [-1, 1].map(
          (dz) => [x + (dx * CARD_SLOT_OUTER_SIZE.width) / 2, z + (dz * CARD_SLOT_OUTER_SIZE.depth) / 2] as const
        )
      )
    );
    for (const [cornerX, cornerZ] of corners) {
      expect(isOnBottomShelf(cornerX, cornerZ)).toBe(true);
      expect(isInTanks([cornerX, 0, cornerZ])).toBe(false);
    }
  });

  test.each(
    [1440 / 695, 1, 0.75, 390 / 844].flatMap((aspectRatio) =>
      ([CAMERA_TILTED, CAMERA_TOP_DOWN] as const).map((projection) => ({ aspectRatio, projection }))
    )
  )('frames the complete bottom shelf at aspect $aspectRatio, $projection', ({ aspectRatio, projection }) => {
    const camera = tableCamera(cameraPoseAtPlace('bottom', projection, aspectRatio), aspectRatio);

    for (const [x, z] of BOTTOM_SHELF_EDGE.points) {
      const projected = new Vector3(x, FURNITURE_SURFACE_Y, z).project(camera);
      expect(Math.abs(projected.x)).toBeLessThanOrEqual(0.92 + 1e-9);
      expect(Math.abs(projected.y)).toBeLessThanOrEqual(0.92 + 1e-9);
      expect(projected.z).toBeGreaterThanOrEqual(-1);
      expect(projected.z).toBeLessThanOrEqual(1);
    }
  });

  test('builds one continuous plate across the tracker crown and all three shelves', () => {
    const trackerSlots = trackerArcSlots(9);
    const shape = createTablePlateShape(trackerSlots);
    const bounds = tablePlateBounds(trackerSlots);
    const geometry = new ExtrudeGeometry(shape, {
      bevelEnabled: false,
      curveSegments: 48,
      depth: TABLE_PLATE_THICKNESS,
      steps: 1,
    });
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, FURNITURE_SURFACE_Y, 0);
    geometry.computeBoundingBox();

    expect(shape.holes).toHaveLength(0);
    expect(geometry.boundingBox?.min.x).toBeCloseTo(bounds.minX);
    expect(geometry.boundingBox?.max.x).toBeCloseTo(bounds.maxX);
    expect(geometry.boundingBox?.min.z).toBeCloseTo(bounds.minZ);
    expect(geometry.boundingBox?.max.z).toBeCloseTo(bounds.maxZ);
    expect(geometry.boundingBox?.min.y).toBeCloseTo(FURNITURE_SURFACE_Y - TABLE_PLATE_THICKNESS);
    expect(geometry.boundingBox?.max.y).toBeCloseTo(FURNITURE_SURFACE_Y);

    const sideShelfInnerX = SIDE_SHELF_CENTER_X - SIDE_SHELF_SIZE[0] / 2;
    expect(TABLE_PLATE_JOINS.sideX).toBeLessThan(sideShelfInnerX);
    /* The bottom shelf leaves the round edge and rejoins it, below the side shelves. */
    const [first, last] = [BOTTOM_SHELF_EDGE.points[0]!, BOTTOM_SHELF_EDGE.points.at(-1)!];
    expect(Math.hypot(...first)).toBeCloseTo(TABLE_VISIBLE_RADIUS);
    expect(Math.hypot(...last)).toBeCloseTo(TABLE_VISIBLE_RADIUS);
    expect(BOTTOM_SHELF_EDGE.startAngle).toBeGreaterThan(Math.asin(SIDE_SHELF_SIZE[2] / 2 / TABLE_VISIBLE_RADIUS));
  });

  test.each([0, 9, 20])(
    'wraps the full upper plate with a slightly larger lower plate in a %i-phase layout',
    (phaseCount) => {
      const layers = createTablePlateLayers(trackerArcSlots(phaseCount));
      const upperContour = layers.upper.shape.getPoints(96);
      const lowerContour = layers.lower.shape.getPoints(96);

      expect(lowerContour).toEqual(upperContour);
      expect(layers.upper.shape.holes).toHaveLength(0);
      expect(layers.lower.shape.holes).toHaveLength(0);
      expect(layers.lower.outlineScale).toBeGreaterThan(layers.upper.outlineScale);
      const expandedLowerContour = lowerContour.map((point) => ({
        x: point.x * layers.lower.outlineScale,
        y: point.y * layers.lower.outlineScale,
      }));
      upperContour.forEach((point) => {
        const upperRadius = Math.hypot(point.x, point.y) * layers.upper.outlineScale;
        const lowerRadius = Math.hypot(point.x, point.y) * layers.lower.outlineScale;
        expect(lowerRadius).toBeGreaterThan(upperRadius);
        expect(contourContainsPoint(expandedLowerContour, point)).toBe(true);
      });

      const upperBottom = layers.upper.surfaceY - layers.upper.thickness;
      const lowerBottom = layers.lower.surfaceY - layers.lower.thickness;
      expect(layers.lower.surfaceY).toBeLessThan(layers.upper.surfaceY);
      expect(layers.lower.surfaceY).toBeGreaterThan(upperBottom);
      expect(lowerBottom).toBeLessThan(upperBottom);
    }
  );

  test.each([0, 1, 9, 12, 30])(
    'supports every raised disc with solid wood and a scallop in a %i-phase layout',
    (phaseCount) => {
      const trackerSlots = trackerArcSlots(phaseCount);
      const shape = createTablePlateShape(trackerSlots);
      const contour = shape.extractPoints(1).shape;
      const geometry = new ExtrudeGeometry(shape, {
        bevelEnabled: false,
        curveSegments: 48,
        depth: TABLE_PLATE_THICKNESS,
        steps: 1,
      });
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, FURNITURE_SURFACE_Y, 0);
      /*
       * Mesh.raycast tests every plate triangle for each ray.
       * The BVH returns the same hits without that scan, and indirect mode leaves the geometry unindexed.
       */
      geometry.boundsTree = new MeshBVH(geometry, { indirect: true });
      const material = new MeshBasicMaterial();
      const plate = new Mesh(geometry, material);
      plate.raycast = acceleratedRaycast;
      const raycaster = new Raycaster();

      expect(shape.holes).toHaveLength(0);
      trackerSlots.forEach((slot) => {
        const sampleOffsets = [
          [0, 0],
          ...Array.from({ length: 16 }, (_, index) => {
            const angle = (index / 16) * Math.PI * 2;
            return [Math.cos(angle) * slot.radius, Math.sin(angle) * slot.radius];
          }),
        ];
        sampleOffsets.forEach(([offsetX, offsetZ]) => {
          const x = slot.position[0] + offsetX;
          const z = slot.position[2] + offsetZ;
          expect(contourContainsPoint(contour, { x, y: z })).toBe(true);
          raycaster.set(new Vector3(x, FURNITURE_SURFACE_Y + 1, z), new Vector3(0, -1, 0));
          const [hit] = raycaster.intersectObject(plate, false);
          expect(hit?.point.y).toBeCloseTo(FURNITURE_SURFACE_Y);
        });

        const radialX = slot.position[0] / slot.arcRadius;
        const radialZ = slot.position[2] / slot.arcRadius;
        const scallopRadius = trackerScallopRadius(slot);
        const expectedOuterPoint = {
          x: slot.position[0] + radialX * scallopRadius,
          z: slot.position[2] + radialZ * scallopRadius,
        };
        const nearestContourPoint = Math.min(
          ...contour.map(({ x, y }) => Math.hypot(x - expectedOuterPoint.x, y - expectedOuterPoint.z))
        );
        expect(nearestContourPoint).toBeLessThan(0.04);
      });

      const positions = geometry.getAttribute('position');
      expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
      geometry.dispose();
      material.dispose();
    }
  );

  /* Empty, full-size, standard, edge-gap-shrunk and smallest-disc arcs: the crown only sees disc size and placement. */
  test.each([0, 1, 9, 12, 30])('keeps the %i-phase crown connected and free of crossed edges', (phaseCount) => {
    const slots = trackerArcSlots(phaseCount);
    const contour = createTablePlateShape(slots).extractPoints(1).shape;

    expect(contourCrossesItself(contour)).toBe(false);
    slots.forEach((slot) => {
      expect(
        contourContainsPoint(contour, {
          x: slot.position[0],
          y: slot.position[2],
        })
      ).toBe(true);
    });
  });

  test.each([0, 1, 9, 20, 30])('rounds both tracker-crown shoulders in a %i-phase layout', (phaseCount) => {
    const slots = trackerArcSlots(phaseCount);
    const bounds = slots.map((slot) => {
      const centerAngle = slot.angle < 0 ? slot.angle + Math.PI * 2 : slot.angle;
      const halfExtent = Math.asin(trackerScallopRadius(slot) / slot.arcRadius);
      return [centerAngle - halfExtent, centerAngle + halfExtent] as const;
    });
    const shoulderAngles = [Math.min(...bounds.map(([lower]) => lower)), Math.max(...bounds.map(([, upper]) => upper))];
    const contour = createTablePlateShape(slots).getPoints(96);

    shoulderAngles.forEach((angle) => {
      const shoulder = {
        x: Math.cos(angle) * TABLE_VISIBLE_RADIUS,
        y: Math.sin(angle) * TABLE_VISIBLE_RADIUS,
      };
      expect(sharpestContourTurnNear(contour, shoulder, 0.45)).toBeLessThan(Math.PI / 6);
    });
  });

  test('rounds every exposed shelf corner', () => {
    const points = createTablePlateShape().getPoints(48);
    const sideHalfDepth = SIDE_SHELF_SIZE[2] / 2;
    const squareCorners = [
      [TABLE_PLATE_BOUNDS.minX, -sideHalfDepth],
      [TABLE_PLATE_BOUNDS.minX, sideHalfDepth],
      [TABLE_PLATE_BOUNDS.maxX, -sideHalfDepth],
      [TABLE_PLATE_BOUNDS.maxX, sideHalfDepth],
      [-SHARED_COLUMN_HALF_WIDTH, TABLE_PLATE_BOUNDS.maxZ],
      [SHARED_COLUMN_HALF_WIDTH, TABLE_PLATE_BOUNDS.maxZ],
    ] as const;

    expect(TABLE_PLATE_CORNER_RADIUS).toBeGreaterThan(0);
    squareCorners.forEach(([cornerX, cornerZ]) => {
      const nearestPoint = Math.min(...points.map(({ x, y }) => Math.hypot(x - cornerX, y - cornerZ)));
      expect(nearestPoint).toBeGreaterThan(0.08);
    });
  });
});

describe('the table plate a ping lands on', () => {
  const down: Vector3Tuple = [0, -1, 0];
  const slots = trackerArcSlots(9);
  const outline = tablePlateOutline(slots);
  const landing = (x: number, z: number) => tableSurfacePointOnRay([x, 5, z], down, outline);

  test.each([
    ['the board', [1, 0]],
    ['the round top', [5, 0]],
    ['a side shelf', [SIDE_SHELF_CENTER_X, 1]],
    ['the Tanks pad', [0, 7.6]],
    ["the Tanks pad's far corner", [Math.cos(1.13) * 8.9, Math.sin(1.13) * 8.9]],
    ['the shared item slots', [0, 11.5]],
  ] as const)('lands on %s', (_name, [x, z]) => {
    expect(landing(x, z)).not.toBeNull();
  });

  test('lands on every tracker disc the plate grows around', () => {
    for (const slot of slots) {
      expect(landing(slot.position[0], slot.position[2])).not.toBeNull();
    }
  });

  test('misses empty space past the plate, beside the rounded corners too', () => {
    expect(landing(10, 0)).toBeNull();
    expect(landing(5, -5)).toBeNull();
    expect(landing(7.3, 2.03)).toBeNull();
    const cornerX = SIDE_SHELF_CENTER_X + SIDE_SHELF_SIZE[0] / 2 - 0.02;
    const cornerZ = SIDE_SHELF_SIZE[2] / 2 - 0.02;
    expect(landing(cornerX, cornerZ)).toBeNull();
  });
});
