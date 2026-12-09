/* @jsxImportSource ./three-jsx */
import { Html } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { isFactionToken } from '@shared/play/factionToken';
import { pieceCount, topItemFaceUp } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';
import { pieceLabelHeight } from '@shared/play/tableGeometry';
import { useContext, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { Box3, Vector3 } from 'three';
import type { Camera, Object3D } from 'three';

import { countedLabel } from './countedLabel';
import { hoverTagOffset, HoverTagSideContext } from './hoverTagPlacement';
import type { HoverTagSide, ScreenRect } from './hoverTagPlacement';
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
  const nameRef = useHoverTagBeside(hovered, bodyRef, labelRef);
  return (
    <group ref={labelRef} position={[0, pieceLabelHeight(piece), 0]}>
      <Html center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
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

/* A world point on the canvas, in CSS pixels from its top left corner. */
function toScreen(point: Vector3, camera: Camera, width: number, height: number) {
  point.project(camera);
  return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
}

/*
 * The hovered tag moves beside the piece's outline on screen, so it never covers the piece it names (Norbert, 2026-12-09).
 * The outline is measured on every frame while the tag shows, so it keeps clear as the camera turns, tilts or zooms, and as the piece flips or moves.
 */
function useHoverTagBeside(
  hovered: boolean,
  bodyRef: RefObject<Object3D | null>,
  anchorRef: RefObject<Object3D | null>
): RefObject<HTMLSpanElement | null> {
  const side: HoverTagSide = useContext(HoverTagSideContext);
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const placed = useRef(false);
  /* The table draws only when something changes, and a hover changes nothing in the scene: ask for a frame, so the tag is measured and shows. */
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (hovered) {
      invalidate();
    }
  }, [hovered, invalidate]);
  useFrame(({ camera, size }) => {
    const name = nameRef.current;
    if (!name) {
      return;
    }
    const body = bodyRef.current;
    const anchor = anchorRef.current;
    if (!hovered || !body || !anchor) {
      if (placed.current) {
        placed.current = false;
        name.style.removeProperty('translate');
        delete name.dataset.placed;
      }
      return;
    }
    anchor.getWorldPosition(anchorPoint);
    const at = toScreen(anchorPoint, camera, size.width, size.height);
    bounds.setFromObject(body);
    if (bounds.isEmpty()) {
      return;
    }
    const outline: { -readonly [K in keyof ScreenRect]: number } = {
      left: Infinity,
      top: Infinity,
      right: -Infinity,
      bottom: -Infinity,
    };
    for (let index = 0; index < 8; index += 1) {
      corner.set(
        index & 1 ? bounds.max.x : bounds.min.x,
        index & 2 ? bounds.max.y : bounds.min.y,
        index & 4 ? bounds.max.z : bounds.min.z
      );
      const point = toScreen(corner, camera, size.width, size.height);
      outline.left = Math.min(outline.left, point.x - at.x);
      outline.right = Math.max(outline.right, point.x - at.x);
      outline.top = Math.min(outline.top, point.y - at.y);
      outline.bottom = Math.max(outline.bottom, point.y - at.y);
    }
    const offset = hoverTagOffset(
      side,
      outline,
      at,
      { width: name.offsetWidth, height: name.offsetHeight },
      { width: size.width, height: size.height }
    );
    name.style.translate = `calc(-50% + ${offset.x.toFixed(1)}px) calc(-50% + ${offset.y.toFixed(1)}px)`;
    if (!placed.current) {
      placed.current = true;
      name.dataset.placed = 'true';
    }
  });
  return nameRef;
}
