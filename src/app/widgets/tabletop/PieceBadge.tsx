/* @jsxImportSource ./three-jsx */
import { Html } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { isFactionToken } from '@shared/play/factionToken';
import { pieceCount, topItemFaceUp } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';
import { isPointerToken } from '@shared/play/pointerToken';
import { pieceLabelHeight, tokenBoxRatio } from '@shared/play/tableGeometry';
import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { Box3, Matrix4, Vector3 } from 'three';
import type { Camera, Mesh, Object3D } from 'three';

import { countedLabel } from './countedLabel';
import { hoverTagOffset } from './hoverTagPlacement';
import type { ScreenRect } from './hoverTagPlacement';
import type { usePieceFlipAnimation } from './usePieceFlipAnimation';

export function PieceBadge({
  piece,
  owner,
  peeked,
  selected,
  hovered,
  labelRef,
  badgeRef,
  bodyRef,
  classNames,
}: {
  piece: TablePiece;
  owner: string | undefined;
  peeked: string | undefined;
  selected: boolean;
  hovered: boolean;
  /* The piece's own shape, whose outline on screen the hover tag keeps clear of. */
  bodyRef: RefObject<Object3D | null>;
} & Pick<ReturnType<typeof usePieceFlipAnimation>, 'labelRef' | 'badgeRef'> & { classNames: Record<string, string> }) {
  const count = pieceCount(piece);
  const uncounted = isFactionToken(piece);
  const counted = count > 1 && !uncounted ? countedLabel(piece, count) : null;
  /* Cards, square tokens and the teardrop pointer token are measured by their box's corners; every other piece is round. */
  const round = piece.kind !== 'card' && tokenBoxRatio(piece) == null && !isPointerToken(piece);
  const nameRef = useHoverTagBeside(hovered, round, bodyRef, labelRef);
  return (
    <group ref={labelRef} position={[0, pieceLabelHeight(piece), 0]}>
      {/* The hovered tag lies over every other piece's tag, as it can sit over a nearer piece's count. */}
      <Html center zIndexRange={[5, 0]} wrapperClass={TAG_ROOT_CLASS} style={{ pointerEvents: 'none' }}>
        {/*
         * The tag is as large as the count, so the count sits where it always has; the name hangs above it while Control is held.
         * When name and count show together, on the piece under the pointer or with both keys held, they read as one tooltip
         * at the count's place, "Harkonnen Troop ×10", so a player finds a stack's size without knowing the keys (#2988).
         * A faction token is one of a kind, so its count never shows, and its name takes the count's place.
         */}
        <span
          className={`scene-piece-tag ${classNames.pieceTag}`}
          data-hovered={hovered || undefined}
          data-uncounted={uncounted || undefined}
          data-selected={selected || undefined}
        >
          <span ref={nameRef} className={`scene-piece-name ${classNames.pieceName}`}>
            {/* The name alone while only names show; with the count it reads as one line, "Harkonnen Troop ×10". */}
            <span className="scene-piece-name__label">
              {counted ? (
                <>
                  <span className={`scene-piece-name__alone ${classNames.pieceNameAlone}`}>{piece.label.trim()}</span>
                  <span className={`scene-piece-name__count ${classNames.pieceNameCount}`}>{counted}</span>
                </>
              ) : (
                piece.label
              )}
            </span>
            {owner ? <span className={`scene-piece-name__owner ${classNames.pieceNameOwner}`}>{owner}</span> : null}
            {peeked ? <span className={`scene-piece-name__peeked ${classNames.pieceNamePeeked}`}>{peeked}</span> : null}
          </span>
          <span
            ref={badgeRef}
            className={`scene-piece-count ${classNames.pieceCount} ${selected ? `scene-piece-count--selected ${classNames.pieceCountSelected}` : ''}`}
            data-piece-id={piece.id}
            data-uncounted={uncounted || undefined}
            data-face-up={topItemFaceUp(piece)}
            data-flip-revision={piece.flipRevision ?? 0}
            data-flipping="false"
          >
            {count}
          </span>
        </span>
      </Html>
    </group>
  );
}

const corner = new Vector3();
const anchorPoint = new Vector3();
const bounds = new Box3();
const partBounds = new Box3();
const toBody = new Matrix4();
const partToBody = new Matrix4();

/* A world point on the canvas, in CSS pixels from its top left corner; null for a point behind the camera, which would project mirrored. */
function toScreen(point: Vector3, camera: Camera, width: number, height: number) {
  point.project(camera);
  if (point.z > 1) {
    return null;
  }
  return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
}

/* The piece's box in its own frame, so a turned card or a tilted token is measured by its own shape rather than a larger box around it. */
function bodyBounds(body: Object3D): Box3 {
  body.updateWorldMatrix(true, true);
  toBody.copy(body.matrixWorld).invert();
  bounds.makeEmpty();
  body.traverseVisible((part) => {
    const geometry = (part as Mesh).geometry;
    if (!geometry) {
      return;
    }
    if (!geometry.boundingBox) {
      geometry.computeBoundingBox();
    }
    if (geometry.boundingBox) {
      partBounds.copy(geometry.boundingBox).applyMatrix4(partToBody.multiplyMatrices(toBody, part.matrixWorld));
      bounds.union(partBounds);
    }
  });
  return bounds;
}

type ScreenSize = Readonly<{ width: number; height: number }>;

/* Where the tag's anchor lies on screen, and the piece's outline measured from it; null while the piece cannot be measured. */
function measureOutline(body: Object3D, anchor: Object3D, round: boolean, camera: Camera, size: ScreenSize) {
  anchor.getWorldPosition(anchorPoint);
  const at = toScreen(anchorPoint, camera, size.width, size.height);
  const box = bodyBounds(body);
  if (!at || box.isEmpty()) {
    return null;
  }
  const outline: { -readonly [K in keyof ScreenRect]: number } = {
    left: Infinity,
    top: Infinity,
    right: -Infinity,
    bottom: -Infinity,
  };
  for (const local of outlinePoints(box, round)) {
    const point = toScreen(corner.copy(local).applyMatrix4(body.matrixWorld), camera, size.width, size.height);
    if (point) {
      outline.left = Math.min(outline.left, point.x - at.x);
      outline.right = Math.max(outline.right, point.x - at.x);
      outline.top = Math.min(outline.top, point.y - at.y);
      outline.bottom = Math.max(outline.bottom, point.y - at.y);
    }
  }
  return Number.isFinite(outline.top) ? { at, outline } : null;
}

/* The points, in the piece's own frame, whose places on screen make its outline: a round piece's two rims, or a box's eight corners. */
function* outlinePoints(box: Box3, round: boolean): Generator<Vector3> {
  const point = new Vector3();
  if (!round) {
    for (let index = 0; index < 8; index += 1) {
      yield point.set(
        index & 1 ? box.max.x : box.min.x,
        index & 2 ? box.max.y : box.min.y,
        index & 4 ? box.max.z : box.min.z
      );
    }
    return;
  }
  const centreX = (box.min.x + box.max.x) / 2;
  const centreZ = (box.min.z + box.max.z) / 2;
  const radiusX = (box.max.x - box.min.x) / 2;
  const radiusZ = (box.max.z - box.min.z) / 2;
  for (let index = 0; index < RIM_POINTS; index += 1) {
    const angle = (index / RIM_POINTS) * Math.PI * 2;
    const x = centreX + Math.cos(angle) * radiusX;
    const z = centreZ + Math.sin(angle) * radiusZ;
    yield point.set(x, box.max.y, z);
    yield point.set(x, box.min.y, z);
  }
}

/* Points around a round piece's top and bottom faces: a stack's outline on screen is its two rims, not the corners of a box around it. */
const RIM_POINTS = 24;

/*
 * The hovered tag sits just above the piece's outline on screen, so it never covers the piece it names (Norbert, 2026-12-09: "above, but closer").
 * The outline is measured on every frame while the tag shows, so it keeps clear as the camera turns, tilts or zooms, and as the piece flips or moves.
 */
function useHoverTagBeside(
  hovered: boolean,
  round: boolean,
  bodyRef: RefObject<Object3D | null>,
  anchorRef: RefObject<Object3D | null>
): (name: HTMLSpanElement | null) => void {
  const nameRef = useRef<HTMLSpanElement | null>(null);
  /* The tag's size, measured once per hover, so a moving camera does not make the page lay out on every frame. */
  const tagSize = useRef<{ width: number; height: number } | null>(null);
  /* Frames asked for while the tag waits to be placed, such as for its name to mount: a few, never an endless redraw. */
  const retries = useRef(0);
  /*
   * The table draws only when something changes, and a hover changes nothing in the scene: ask for a frame, so the tag is measured and shows.
   * While hovered, a tag that changes size, such as a peek line added under it, is measured and placed again.
   * When the hover ends, the tag goes back to its place at once, as no frame may follow.
   */
  const invalidate = useThree((state) => state.invalidate);
  /*
   * The name mounts in the overlay's own root, often after the hover starts, so it is watched from whichever comes last:
   * the hover beginning, or the name mounting while hovered.
   */
  const hoveredNow = useRef(hovered);
  const resized = useRef<ResizeObserver | null>(null);
  const watch = useCallback(
    (name: HTMLSpanElement | null) => {
      if (!name || typeof ResizeObserver === 'undefined') {
        return;
      }
      if (!resized.current) {
        resized.current = new ResizeObserver(() => {
          tagSize.current = null;
          invalidate();
        });
      }
      resized.current.observe(name);
    },
    [invalidate]
  );
  const attachName = useCallback(
    (name: HTMLSpanElement | null) => {
      nameRef.current = name;
      if (hoveredNow.current) {
        watch(name);
      }
    },
    [watch]
  );
  useEffect(() => {
    hoveredNow.current = hovered;
    tagSize.current = null;
    retries.current = 0;
    if (hovered) {
      invalidate();
      watch(nameRef.current);
      return;
    }
    resized.current?.disconnect();
    unplaceTag(nameRef.current);
  }, [hovered, invalidate, watch]);
  useEffect(() => () => resized.current?.disconnect(), []);
  useFrame(({ camera, size }) => {
    const name = nameRef.current;
    const body = bodyRef.current;
    const anchor = anchorRef.current;
    const measured = hovered && name && body && anchor ? measureOutline(body, anchor, round, camera, size) : null;
    if (!name || !measured) {
      if (hovered && retries.current < PLACE_RETRIES) {
        retries.current += 1;
        invalidate();
      }
      return;
    }
    if (!tagSize.current) {
      tagSize.current = { width: name.offsetWidth, height: name.offsetHeight };
    }
    placeTag(
      name,
      hoverTagOffset({
        piece: measured.outline,
        anchor: measured.at,
        tag: tagSize.current,
        view: { width: size.width, height: size.height },
      })
    );
  });
  return attachName;
}

const PLACE_RETRIES = 10;

/* The class on the overlay root each piece's tag is drawn in, whose stacking order the table sets by depth. */
const TAG_ROOT_CLASS = 'scene-piece-tag-root';
/* Above every resting tag (the table stacks them 0 to 5 by depth), as the hovered tag can sit over a nearer piece's count. */
const HOVERED_TAG_Z = '6';

/*
 * The tag moves to its place beside the piece, is lifted over the other tags, and shows (the stylesheet hides a hovered tag until it is placed).
 * The table sets the root's stacking order only when the piece moves on screen, so the order it set is kept to put back when the hover ends.
 */
function placeTag(name: HTMLElement, offset: { x: number; y: number }) {
  name.style.translate = `calc(-50% + ${offset.x.toFixed(1)}px) calc(-50% + ${offset.y.toFixed(1)}px)`;
  name.dataset.placed = 'true';
  const root = name.closest<HTMLElement>(`.${TAG_ROOT_CLASS}`);
  if (root && root.style.zIndex !== HOVERED_TAG_Z) {
    root.dataset.restingZ = root.style.zIndex;
    root.style.zIndex = HOVERED_TAG_Z;
  }
}

/* The tag goes back to its resting place, over its count where the held keys show it, and to its own depth among the other tags. */
function unplaceTag(name: HTMLElement | null) {
  name?.style.removeProperty('translate');
  delete name?.dataset.placed;
  const root = name?.closest<HTMLElement>(`.${TAG_ROOT_CLASS}`);
  if (root?.dataset.restingZ !== undefined) {
    root.style.zIndex = root.dataset.restingZ;
    delete root.dataset.restingZ;
  }
}
