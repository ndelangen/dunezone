/* @jsxImportSource ./three-jsx */

import { useFrame, useThree } from '@react-three/fiber/webgpu';
import type { ThreeEvent } from '@react-three/fiber/webgpu';
import { tokenShapeOfType } from '@shared/assets/tokenOutline';
import { tableTerritoryAt } from '@shared/boards/tableTerritories';
import { gameAssetColors, rendererColors } from '@shared/play/assetColors';
import { isFactionToken } from '@shared/play/factionToken';
import { pieceCount } from '@shared/play/model';
import type { TablePiece, TableState, Vector3Tuple } from '@shared/play/model';
import { peekersOf } from '@shared/play/peeking';
import { CARD_LAYER_STAGGER, stackLayerItemIndex } from '@shared/play/pieceFlip';
import { isPointerToken } from '@shared/play/pointerToken';
import type { GameSnapshot } from '@shared/play/protocol';
import { widestTroopSupply } from '@shared/play/setupLayout';
import {
  isSpicePiece,
  SPICE_LAYER_HEIGHT,
  SPICE_LAYER_PITCH,
  SPICE_TOKEN_RADIUS,
  SPICE_FOOTPRINT_RADIUS,
} from '@shared/play/spice';
import { SPICE_TOKEN_HREF } from '@shared/play/spiceToken';
import { stormSpinEventId } from '@shared/play/stormSpin';
import { pointOnPieceDragRay } from '@shared/play/tableDragGeometry';
import {
  CARD_DEPTH,
  CARD_CORNER_RADIUS,
  CARD_LAYER_HEIGHT,
  CARD_LAYER_PITCH,
  CARD_WIDTH,
  CONTACT_SHADOW_EPSILON,
  contactShadowHeightAt,
  contactShadowOpacity,
  contactShadowScale,
  contactShadowStop,
  TROOP_BOTTOM_RADIUS,
  TROOP_FACE_RADIUS,
  tokenBoxRatio,
  TROOP_LAYER_HEIGHT,
  TROOP_LAYER_PITCH,
  TROOP_TOP_RADIUS,
  tokenThickness,
  isPlainToken,
  troopScale,
  MARKER_BASE_HEIGHT,
  MARKER_BOTTOM_RADIUS,
  MARKER_CONE_CENTER_Y,
  MARKER_CONE_HEIGHT,
  MARKER_CONE_RADIUS,
  MARKER_TOP_RADIUS,
  stackTopHeight,
  visibleLayerCount,
  BOARD_SURFACE_Y,
  isPlate,
  TROOP_FOOTPRINT_RADIUS,
  CARRIED_BASE_Y,
} from '@shared/play/tableGeometry';
import { DEFAULT_TABLE_SEAT_COUNT } from '@shared/play/tableSettings';
import type { TableSeatCount } from '@shared/play/tableSettings';
import type { TrackerArcSlot } from '@shared/play/tableTrackers';
import { TRACKER_DISC_HEIGHT } from '@shared/play/tableTrackers';
import { tintsWithBattle } from '@shared/play/territoryTints';
import { isTroopStack } from '@shared/play/troop';
import { playUiColors } from '@shared/uiPalette';
import clsx from 'clsx';
import {
  createContext,
  memo,
  lazy,
  useContext,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Ray, Texture } from 'three';
import { DoubleSide, Mesh, MeshBasicMaterial, Path, Plane, RingGeometry, Shape, ShapeGeometry, Vector3 } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { tableCardFaceKey } from './cardFaceTexture';
import { TABLE_FOCUS_ATTRIBUTE } from './focusTable';
import { createHoverTag, HoverTagContext } from './hoverTag';
import { ignoreRaycast } from './ignoreRaycast';
import { MapPreviewCamera } from './MapPreviewCamera';
import { peekMarkerList } from './peekMarkers';
import { PeekMarkers } from './PeekMarkerTokens';
import { PieceArrival } from './PieceArrival';
import { topFaceHref } from './pieceFaceHref';
import { offersPieceMenus } from './pieceMenu';
import type { CameraViewCommand } from './playView';
import { usePointerSession } from './PointerSessionContext';
import { POINTER_SELECTION_RING, PointerTokenPlate } from './PointerTokenPlate';
import { SceneCardDraws } from './SceneCardDraws';
import { useSharedMeshes } from './sharedMeshes';
import type { SharedMeshes } from './sharedMeshes';
import { SpiceBankInteraction, SpiceBankMenuContext } from './SpiceBank';
import { useBoardTints, useSpiceBlowPins } from './spiceBlowTints';
import { SpiceStackIcon } from './SpiceStackIcon';
import { loadPieceBadge, loadPlayCamera, loadScenePings, loadScenePresence, loadTabletopTools } from './tableChunks';
import { useTableFraming } from './tableFraming';
import { compileTableMaterial } from './tableMaterialCompilation';
import { useTablePalette } from './tablePalette';
import { isPublicTablePoint } from './tablePointerPoint';
import { TabletopBoard } from './TabletopBoard';
import { TabletopCanvas } from './TabletopCanvas';
import { useTabletop, useTabletopActions, useTabletopCommands, useTabletopSelector } from './TabletopContext';
import type { TabletopContextValue } from './TabletopContext';
import styles from './TabletopScene.module.css';
import type { PieceMenuAnchor, SpiceBankMenuAnchor } from './TabletopTools';
import type { TableProgress } from './tableTrackers';
import { BRUSH_CURSOR, territoryBrush, useTerritoryBrush } from './territoryBrush';
import { useTurnedDownFaces } from './turnedDownFaces';
import { useDeckShuffleAnimation } from './useDeckShuffleAnimation';
import { usePieceFlipAnimation } from './usePieceFlipAnimation';
import { PieceMenuContext, useHoverFollowsTable, usePiecePointerEvents } from './usePiecePointerEvents';
import { usePublishedFace } from './usePublishedFace';
import { useSceneInteractions } from './useSceneInteractions';
import { useTablePointerRay } from './useTablePointerRay';
import { PlatePosesProvider, useTablePose } from './useTablePose';

type TabletopSceneProps = {
  readOnly?: boolean;
  children?: ReactNode;
  className?: string;
  cameraView?: CameraViewCommand;
  onInteractionActiveChange?: (active: boolean) => void;
  seatCount?: TableSeatCount;
  tableProgress?: TableProgress;
  /* Called when the renderer drew its first frame; the board may still be on its way. */
  onSceneStarted?: () => void;
  /* Called when the renderer is ready to draw, the moment there is a table to open the shell onto. */
  onSceneReady?: () => void;
  onSceneUnavailable?: () => void;
  presentation?: 'play' | 'preview';
  /* Absent on the fixture, which has no lifecycle. */
  stage?: GameSnapshot['stage'];
  mapVisible?: boolean;
  /** A territory the page lights for a moment, such as the one under a battle marker a player carries. */
  highlightTerritory?: string | null;
};

/** The play area's class and style: the paintbrush cursor while the brush is on. */
function usePaintingArea(className: string | undefined) {
  const brush = useTerritoryBrush();
  return brush
    ? { className: clsx(className, styles.painting), style: { '--brush-cursor': BRUSH_CURSOR } as CSSProperties }
    : { className };
}

/** With the paintbrush on, a click on the map adds the territory under it to the brush's tint, or takes it out. */
/* The board's face, where a paint click lands whatever piece the pointer passed through first. */
const BOARD_PLANE = new Plane(new Vector3(0, 1, 0), -BOARD_SURFACE_Y);

function paintTerritory(
  board: GameSnapshot['board'],
  { stage, mapVisible }: Readonly<{ stage: GameSnapshot['stage']; mapVisible?: boolean }>,
  ray: Ray
) {
  const brush = territoryBrush();
  /* Setup keeps the map off the table until it is shown, and nothing can be painted on a map that is not there. */
  const mapShown = stage !== 'setup' || !!mapVisible;
  const point = brush && mapShown && ray.intersectPlane(BOARD_PLANE, new Vector3());
  const territory = point && board && tableTerritoryAt(board.definition, point.x, point.z);
  if (brush && territory) {
    brush.paint(territory);
  }
}

/** A click reaches the scene once for each mesh the pointer passed through; the paintbrush takes the first, and paints on the board's face. */
function paintClick(
  event: ThreeEvent<MouseEvent>,
  board: GameSnapshot['board'],
  view: Readonly<{ stage: GameSnapshot['stage']; mapVisible?: boolean }>
) {
  if (territoryBrush()) {
    event.stopPropagation();
    paintTerritory(board, view, event.ray);
  }
}

const PieceBadge = lazy(() => loadPieceBadge().then((module) => ({ default: module.PieceBadge })));
const ScenePresence = lazy(() => loadScenePresence().then((module) => ({ default: module.ScenePresence })));
const ScenePings = lazy(() => loadScenePings().then((module) => ({ default: module.ScenePings })));
const PredictionOverlay = lazy(() =>
  import('./prediction/PredictionOverlay').then((module) => ({ default: module.PredictionOverlay }))
);
const TabletopTools = lazy(() => loadTabletopTools().then((module) => ({ default: module.TabletopTools })));
const PlayCamera = lazy(() => loadPlayCamera().then((module) => ({ default: module.PlayCamera })));

const DEFAULT_CAMERA_VIEW: CameraViewCommand = { projection: 'perspective', place: 'table', placeRevision: 0 };
const PHYSICAL_OBJECT_RENDER_ORDER = 2;

/* The item a stack layer shows, counted from the bottom of the layers drawn. */
function layerItemIndex(piece: TablePiece, index: number, shownLayers: number) {
  return stackLayerItemIndex(piece.items.length, shownLayers, index, piece.flipRevision);
}

function stackLayerFaceUp(piece: TablePiece, index: number, shownLayers: number) {
  return piece.items[layerItemIndex(piece, index, shownLayers)]?.faceUp ?? true;
}

function PieceFace({ height, underside, children }: { height: number; underside: boolean; children: ReactNode }) {
  return (
    <group
      position={[0, underside ? -0.001 : height + 0.001, 0]}
      /* The underside is also turned end over end, so the flip's half turn about the long edge shows it the same way up as the top face it replaces. */
      rotation={underside ? [Math.PI / 2, 0, Math.PI] : [-Math.PI / 2, 0, 0]}
    >
      {children}
    </group>
  );
}

/* The outline a token is cut to on the table: a box token's rectangle at its ratio, a tech token's gear, or round. */
type TokenCut = { ratio: number } | 'gear' | 'round';

function tokenCut(piece: TablePiece): TokenCut {
  const ratio = tokenBoxRatio(piece);
  return ratio != null ? { ratio } : tokenShapeOfType(piece.items[0]?.artwork?.type) === 'gear' ? 'gear' : 'round';
}

/*
 * A token's face in that outline.
 * A gear is not the same turned over: a face-down layer is the gear mirrored, as a real token turned over is, so a flip
 * swings the outline over instead of the teeth jumping round. Whichever side of the layer it is on, the face showing the
 * token's back lies on that mirrored gear and the face showing its front on the gear the page cuts.
 */
function tokenFaceGeometry(meshes: SharedMeshes, cut: TokenCut, showsFront = true) {
  if (cut === 'gear') {
    return meshes.gearPlane(TROOP_FACE_RADIUS, !showsFront);
  }
  return cut === 'round'
    ? meshes.circle(TROOP_FACE_RADIUS, 48)
    : meshes.plane(TROOP_FACE_RADIUS * 2, TROOP_FACE_RADIUS * 2 * cut.ratio);
}

const FaceArrivalContext = createContext(false);

function ArrivingFaceMaterial({ texture }: { texture: Texture }) {
  const material = useRef<MeshBasicMaterial>(null);
  const motion = useMotionAllowed();
  const invalidate = useThree((state) => state.invalidate);
  const elapsed = useRef(0);
  useLayoutEffect(() => {
    if (!material.current) {
      return;
    }
    if (!motion) {
      elapsed.current = 0.6;
    }
    const progress = Math.min(1, elapsed.current / 0.6);
    material.current.opacity = progress * progress * (3 - 2 * progress);
    invalidate();
  }, [invalidate, motion]);
  useFrame((_state, delta) => {
    if (!material.current || elapsed.current >= 0.6) {
      return;
    }
    elapsed.current += Math.min(delta, 0.05);
    const progress = Math.min(1, elapsed.current / 0.6);
    material.current.opacity = progress * progress * (3 - 2 * progress);
    invalidate();
  });
  return <meshBasicMaterial ref={material} map={texture} transparent />;
}

function PublishedFace({
  href,
  card,
  cut = 'round',
  showsFront = true,
}: {
  href: string;
  card: boolean;
  cut?: TokenCut;
  showsFront?: boolean;
}) {
  const meshes = useSharedMeshes();
  /* Piece art skips useTexture so a missing publication image retries in place instead of suspending the table. */
  const texture = usePublishedFace(href) ?? null;
  const arrive = useContext(FaceArrivalContext);
  const [cached] = useState(() => texture !== null);
  return (
    <mesh
      position={[0, 0, 0.002]}
      renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
      geometry={
        card
          ? meshes.roundedPlane(CARD_WIDTH, CARD_DEPTH, CARD_CORNER_RADIUS)
          : tokenFaceGeometry(meshes, cut, showsFront)
      }
    >
      {/* Printed art is drawn unlit: the warm table light washed out card, leader and token faces (#1756). The renderer still tone maps the whole frame in its output pass. The placeholder stays lit, like the piece beneath it. */}
      {texture ? (
        arrive && !cached ? (
          <ArrivingFaceMaterial key={href} texture={texture} />
        ) : (
          <meshBasicMaterial key={href} map={texture} transparent />
        )
      ) : (
        <meshStandardMaterial
          key="placeholder"
          color={playUiColors.placeholder}
          transparent
          roughness={0.68}
          metalness={0}
        />
      )}
    </mesh>
  );
}

/* Holds the image a piece shows on top and says whether it is loaded, so a flip can wait for a card's revealed face instead of turning up a placeholder. */
function usePublishedFaceReady(href: string | undefined): boolean {
  return usePublishedFace(href) !== undefined || !href;
}

/* The key a piece's top face loads under, so a flip waits for the same image the face draws. */
function topFaceKey(piece: TablePiece) {
  const href = topFaceHref(piece);
  return href && piece.kind === 'card' ? tableCardFaceKey(href) : href;
}

/* A card turned face up in hand shows its face only once the room has sent it, so its flip waits for that too. */
function faceStillHidden(piece: TablePiece) {
  const shownLayers = visibleLayerCount(piece);
  const item = piece.items[layerItemIndex(piece, shownLayers - 1, shownLayers)];
  return piece.kind === 'card' && !!item?.faceUp && !!item.artwork && !item.artwork.front;
}

/* A face-down faction token wears a solid black prohibition sign over its front: a ring and the slash across it, the slash as thick as the ring (#1007). */
const SITTING_OUT_OUTER = TROOP_FACE_RADIUS * 0.86;
const SITTING_OUT_INNER = TROOP_FACE_RADIUS * 0.66;
const SITTING_OUT_STROKE = SITTING_OUT_OUTER - SITTING_OUT_INNER;

function SittingOutSign() {
  const meshes = useSharedMeshes();
  return (
    <group position={[0, 0, 0.003]}>
      <mesh renderOrder={PHYSICAL_OBJECT_RENDER_ORDER} geometry={meshes.ring(SITTING_OUT_INNER, SITTING_OUT_OUTER, 64)}>
        <meshBasicMaterial color={rendererColors.black} />
      </mesh>
      <mesh
        rotation={[0, 0, Math.PI / 4]}
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        geometry={meshes.plane(SITTING_OUT_INNER * 2, SITTING_OUT_STROKE)}
      >
        <meshBasicMaterial color={rendererColors.black} />
      </mesh>
    </group>
  );
}

/* Under printed art the plain face wears the piece's own colour: the art's anti-aliased rim lets it through where the disc's corners reach the image's edge, and a light accent there drew a dotted ring. */
function plainTokenFaceColor(piece: TablePiece, faceUp: boolean, printed: boolean) {
  /* Behind printed art, a card token's backing matches its dark edge, so no pale line shows round a soft-edged picture. */
  if (printed) {
    return isPlainToken(piece) ? playUiColors.plainTokenEdge : piece.color;
  }
  return faceUp ? piece.accent : playUiColors.faceDownInk;
}

function TokenFace({
  piece,
  faceUp,
  underside = false,
  itemIndex,
  cut,
}: {
  piece: TablePiece;
  faceUp: boolean;
  underside?: boolean;
  itemIndex: number;
  cut: TokenCut;
}) {
  const meshes = useSharedMeshes();
  /* A faction token has no back of its own: face down, it shows its front under a black prohibition sign. */
  const blocked = !faceUp && isFactionToken(piece);
  const href = piece.items[itemIndex]?.artwork?.[faceUp || blocked ? 'front' : 'back'];
  return (
    <PieceFace height={TROOP_LAYER_HEIGHT} underside={underside}>
      {href && <PublishedFace href={href} card={false} cut={cut} showsFront={faceUp} />}
      {blocked && <SittingOutSign />}
      <mesh renderOrder={PHYSICAL_OBJECT_RENDER_ORDER} geometry={tokenFaceGeometry(meshes, cut, faceUp)}>
        <meshStandardMaterial color={plainTokenFaceColor(piece, faceUp, !!href)} roughness={0.5} metalness={0.08} />
      </mesh>
      {!faceUp && !piece.items[itemIndex]?.artwork ? (
        <mesh
          position={[0, 0, 0.001]}
          renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
          geometry={meshes.ring(TROOP_FACE_RADIUS * 0.64, TROOP_FACE_RADIUS * 0.78, 48)}
        >
          <meshStandardMaterial color={piece.accent} roughness={0.5} metalness={0.08} />
        </mesh>
      ) : null}
    </PieceFace>
  );
}

/*
 * Layers overlap, so a face between two layers sits inside its neighbour and is never seen.
 * A stack draws only its top face and its underside, which shows when the whole stack turns over.
 */
function TroopStackLayers({ piece }: { piece: TablePiece }) {
  const meshes = useSharedMeshes();
  const shownLayers = visibleLayerCount(piece);
  const scale = troopScale(piece);
  const cut = tokenCut(piece);
  /* A plain token, such as a Discovery token, is thin card: its layers, faces and spacing all shrink to its thickness, and its cut edge is straight and dark. */
  const card = isPlainToken(piece);
  return (
    <group scale={[scale, tokenThickness(piece), scale]}>
      {Array.from({ length: shownLayers }, (_, index) => {
        const faceUp = stackLayerFaceUp(piece, index, shownLayers);
        const itemIndex = layerItemIndex(piece, index, shownLayers);
        const [offsetX, offsetZ, yaw] =
          index === shownLayers - 1 ? [0, 0, 0] : handStackedOffset(piece.items[itemIndex]?.id ?? `${index}`);
        return (
          <group key={index} position={[offsetX, index * TROOP_LAYER_PITCH, offsetZ]} rotation={[0, yaw, 0]}>
            <mesh
              position={[0, TROOP_LAYER_HEIGHT / 2, 0]}
              renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
              /* A face-down layer is turned over: a disc stands on its other end, and a gear is mirrored under its faces. */
              rotation={[0, 0, faceUp ? 0 : Math.PI]}
              geometry={tokenLayerGeometry(meshes, cut, card)}
            >
              <meshStandardMaterial
                color={card ? playUiColors.plainTokenEdge : piece.color}
                roughness={card ? 0.8 : 0.56}
                metalness={card ? 0 : 0.1}
              />
            </mesh>
            {index === shownLayers - 1 ? (
              <TokenFace piece={piece} faceUp={faceUp} itemIndex={itemIndex} cut={cut} />
            ) : null}
            {index === 0 ? (
              <TokenFace piece={piece} faceUp={!faceUp} underside itemIndex={itemIndex} cut={cut} />
            ) : null}
          </group>
        );
      })}
    </group>
  );
}

/* One layer of a token stack in its outline; a troop disc tapers to its base, a card token's edge is cut straight. */
function tokenLayerGeometry(meshes: SharedMeshes, cut: TokenCut, card = false) {
  if (cut === 'gear') {
    return meshes.gearSlab(TROOP_TOP_RADIUS, TROOP_LAYER_HEIGHT);
  }
  return cut === 'round'
    ? meshes.cylinder(TROOP_TOP_RADIUS, card ? TROOP_TOP_RADIUS : TROOP_BOTTOM_RADIUS, TROOP_LAYER_HEIGHT, 48)
    : meshes.box(TROOP_TOP_RADIUS * 2, TROOP_LAYER_HEIGHT, TROOP_TOP_RADIUS * 2 * cut.ratio);
}

/* How far a hand-stacked layer may sit off the one above it, and how far it may turn. */
const HAND_STACK_SHIFT = TROOP_TOP_RADIUS * 0.12;
const HAND_STACK_TURN = (5 * Math.PI) / 180;

/* The same small, steady shift and turn for an item wherever it lies, so a stack does not shuffle as it changes. */
function handStackedOffset(id: string): [number, number, number] {
  let hash = 2_166_136_261;
  for (let index = 0; index < id.length; index++) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 16_777_619);
  }
  const unit = (shift: number) => (((hash >>> shift) & 0xff) / 255) * 2 - 1;
  const angle = unit(0) * Math.PI;
  const distance = Math.abs(unit(8)) * HAND_STACK_SHIFT;
  return [Math.cos(angle) * distance, Math.sin(angle) * distance, unit(16) * HAND_STACK_TURN];
}

function CardFace({
  piece,
  faceUp,
  underside = false,
  covered = false,
  itemIndex,
}: {
  piece: TablePiece;
  faceUp: boolean;
  underside?: boolean;
  /* A card under another shows only a sliver at its edge, never its centre panel. */
  covered?: boolean;
  itemIndex: number;
}) {
  const meshes = useSharedMeshes();
  const artwork = piece.items[itemIndex]?.artwork;
  const href = artwork?.[faceUp ? 'front' : 'back'];
  return (
    <PieceFace height={CARD_LAYER_HEIGHT} underside={underside}>
      {href && <PublishedFace href={tableCardFaceKey(href)} card />}
      {faceUp && artwork?.prediction && (
        <Suspense fallback={null}>
          <PredictionOverlay prediction={artwork.prediction} />
        </Suspense>
      )}
      <mesh
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        geometry={meshes.roundedPlane(CARD_WIDTH, CARD_DEPTH, CARD_CORNER_RADIUS)}
      >
        <meshStandardMaterial
          color={faceUp ? piece.color : playUiColors.faceDownCard}
          roughness={0.68}
          metalness={0.03}
        />
      </mesh>
      {covered ? null : (
        <mesh position={[0, 0, 0.001]} renderOrder={PHYSICAL_OBJECT_RENDER_ORDER} geometry={meshes.plane(0.58, 0.82)}>
          <meshBasicMaterial color={piece.accent} transparent depthWrite={false} opacity={faceUp ? 0.74 : 0.38} />
        </mesh>
      )}
    </PieceFace>
  );
}

/*
 * Staggered cards show a sliver of every face, on top and, while the stack turns over, underneath.
 * Only the centre panel of a covered face is always hidden, so a covered card skips it.
 */
function CardStackLayers({ piece }: { piece: TablePiece }) {
  const meshes = useSharedMeshes();
  const shownLayers = visibleLayerCount(piece);
  return (
    <group>
      {Array.from({ length: shownLayers }, (_, index) => {
        const faceUp = stackLayerFaceUp(piece, index, shownLayers);
        const itemIndex = layerItemIndex(piece, index, shownLayers);
        return (
          <group
            key={index}
            position={[(index - (shownLayers - 1) / 2) * CARD_LAYER_STAGGER, index * CARD_LAYER_PITCH, 0]}
          >
            <mesh
              position={[0, CARD_LAYER_HEIGHT / 2, 0]}
              renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
              geometry={meshes.roundedSlab(CARD_WIDTH, CARD_LAYER_HEIGHT, CARD_DEPTH, CARD_CORNER_RADIUS)}
            >
              <meshStandardMaterial color={gameAssetColors.pieceAccent} roughness={0.68} metalness={0.03} />
            </mesh>
            <CardFace piece={piece} faceUp={faceUp} covered={index < shownLayers - 1} itemIndex={itemIndex} />
            <CardFace piece={piece} faceUp={!faceUp} underside covered={index > 0} itemIndex={itemIndex} />
          </group>
        );
      })}
    </group>
  );
}

function MarkerLayers({ piece }: { piece: TablePiece }) {
  const meshes = useSharedMeshes();
  if (isSpicePiece(piece)) {
    return <SpiceLayers piece={piece} />;
  }
  return (
    <group rotation={[0, piece.orientation, 0]}>
      <mesh
        position={[0, MARKER_BASE_HEIGHT / 2, 0]}
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        geometry={meshes.cylinder(MARKER_TOP_RADIUS, MARKER_BOTTOM_RADIUS, MARKER_BASE_HEIGHT, 8)}
      >
        <meshStandardMaterial color={piece.color} roughness={0.48} metalness={0.28} />
      </mesh>
      <mesh
        position={[0, MARKER_CONE_CENTER_Y, 0]}
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        rotation={[0, 0.2, 0]}
        geometry={meshes.cone(MARKER_CONE_RADIUS, MARKER_CONE_HEIGHT, 8)}
      >
        <meshStandardMaterial color={piece.accent} roughness={0.45} metalness={0.2} />
      </mesh>
    </group>
  );
}

function SpiceLayers({ piece }: { piece: TablePiece }) {
  const meshes = useSharedMeshes();
  return (
    <group>
      {Array.from({ length: visibleLayerCount(piece) }, (_, index) => (
        <group key={index} position={[0, index * SPICE_LAYER_PITCH, 0]}>
          <mesh
            position={[0, SPICE_LAYER_HEIGHT / 2, 0]}
            renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
            geometry={meshes.cylinder(SPICE_TOKEN_RADIUS, SPICE_TOKEN_RADIUS, SPICE_LAYER_HEIGHT, 48)}
          >
            <meshStandardMaterial color={gameAssetColors.spiceStack} roughness={0.8} metalness={0} />
          </mesh>
          <SpiceFace />
        </group>
      ))}
    </group>
  );
}

/* Each layer wears the published spice token; until it loads, or where it is unavailable, a plain face with the spice icon stands in. */
function SpiceFace() {
  const meshes = useSharedMeshes();
  const texture = usePublishedFace(SPICE_TOKEN_HREF);
  if (texture) {
    return (
      <mesh
        position={[0, SPICE_LAYER_HEIGHT + 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        geometry={meshes.circle(SPICE_TOKEN_RADIUS, 48)}
      >
        {/* Printed art is drawn unlit, like every other piece face (#1756). */}
        <meshBasicMaterial map={texture} />
      </mesh>
    );
  }
  return (
    <>
      <mesh
        position={[0, SPICE_LAYER_HEIGHT + 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
        geometry={meshes.circle(SPICE_TOKEN_RADIUS * 0.79, 48)}
      >
        <meshStandardMaterial color={gameAssetColors.spiceFallbackFace} roughness={1} metalness={0} />
      </mesh>
      <SpiceStackIcon y={SPICE_LAYER_HEIGHT} renderOrder={PHYSICAL_OBJECT_RENDER_ORDER} />
    </>
  );
}

/*
 * What a piece shows besides itself, worked out by the scene so each piece receives plain values.
 * A piece renders again only when one of them or the piece changes, not on every update to the table.
 */
export type PieceSceneState = {
  selected: boolean;
  stackTargeted: boolean;
  drafted: boolean;
  remoteCarried: boolean;
  /* The plate in someone's hand that this piece rides, which it follows as the plate is shown. */
  ridingPlateId: string | undefined;
  locallyCarried: boolean;
  reserved: boolean;
  interactionBlocked: boolean;
  canHandleTable: boolean;
  /* No piece opens its menu while a piece is in hand. */
  carrying: boolean;
  owner: string | undefined;
  /* Who peeked at the piece, as its tag says it under the name. */
  peeked: string | undefined;
  /* The peekers' tokens a card or deck carries in its corner, as the table shows them. */
  peekMarkers: readonly TablePiece[];
};

type TablePieceMeshProps = { piece: TablePiece; showLabels?: boolean; arrivalDelay?: number } & PieceSceneState;

function pieceSceneState(
  piece: TablePiece,
  {
    state,
    gestureActivePieceId,
    canHandleTable,
    remoteCarriedIds,
    plateRiders,
    reservedPieceIds,
  }: Pick<
    TabletopContextValue,
    'state' | 'gestureActivePieceId' | 'canHandleTable' | 'remoteCarriedIds' | 'plateRiders' | 'reservedPieceIds'
  >
): PieceSceneState {
  const drafted = state.draftMove?.pieceId === piece.id;
  const remoteCarried = remoteCarriedIds.has(piece.id);
  const reserved = reservedPieceIds.has(piece.id);
  const localSource = state.draftMove?.sourcePieceId === piece.id;
  return {
    selected: state.selectedPieceId === piece.id,
    stackTargeted: state.draftMove?.targetPieceId === piece.id,
    drafted,
    remoteCarried,
    ridingPlateId: plateRiders.get(piece.id),
    locallyCarried: drafted && gestureActivePieceId !== null,
    reserved,
    interactionBlocked: !canHandleTable || remoteCarried || (reserved && !localSource),
    canHandleTable,
    carrying: Boolean(state.draftMove),
    owner: pieceOwnerName(piece, state),
    peeked: peekedLine(piece, state),
    peekMarkers: peekMarkerList(piece, state.pieces),
  };
}

/* "Fremen peeked at this", naming every faction that peeked at a card or token of the piece. */
function peekedLine(piece: TablePiece, state: Pick<TableState, 'factionNames'>) {
  const names = peekersOf(piece).map((id) => state.factionNames[id] ?? id);
  if (!names.length) {
    return undefined;
  }
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${who} peeked at this`;
}

function useTablePointFromClient() {
  const { renderer } = useThree();
  const pointerRay = useTablePointerRay();
  return useCallback(
    (piece: TablePiece, clientX: number, clientY: number): Vector3Tuple | null => {
      if (!isPublicTablePoint(renderer.domElement, clientX, clientY)) {
        return null;
      }
      const { origin, direction } = pointerRay(clientX, clientY);
      return pointOnPieceDragRay(piece, origin, direction);
    },
    [pointerRay, renderer.domElement]
  );
}

function useScenePointerSession(onActiveChange: (active: boolean) => void) {
  const session = usePointerSession();
  const { state, beginGesture, updateGesture, finishGesture, cancelDraft, canHandleTable, publishPointer } =
    useTabletop();
  const { renderer } = useThree();
  const point = useTablePointFromClient();
  const pointerRay = useTablePointerRay();
  const controls = {
    canHandleTable,
    hasDraft: Boolean(state.draftMove),
    piece: (id: string) => state.pieces.find((piece) => piece.id === id),
    point,
    pointerRay,
    isPublicPoint: (x: number, y: number) => isPublicTablePoint(renderer.domElement, x, y),
    beginGesture,
    updateGesture,
    finishGesture,
    cancelDraft,
    publishPointer,
    onActiveChange,
  };
  const live = useRef(controls);
  useLayoutEffect(() => {
    live.current = controls;
    session.reconcile();
  });
  useLayoutEffect(
    () => session.bind({ events: window, canvas: renderer.domElement, read: () => live.current }),
    [renderer.domElement, session]
  );
}

/**
 * Ends every hover when the pointer leaves the canvas, the window loses focus or the page hides, so no hover-armed shortcut acts off the table.
 * R3F's own `pointerleave` on its wrapper clears only pointer id 0, and a Chromium mouse is id 1, so its hover would outlive the leave.
 * Its `onPointerCancel` handler forgets the given pointer and fires the real leave handlers, and the next move over an object enters it afresh.
 * The leave is heard on the canvas too, because drei's `Html` overlays sit inside the wrapper, so a move onto one leaves the canvas but not the wrapper.
 */
function useCanvasHoverReset() {
  const connected = useThree((state) => state.events.connected as EventTarget | undefined);
  const cancel = useThree((state) => state.events.handlers?.onPointerCancel);
  const internal = useThree((state) => state.internal);
  const { renderer } = useThree();
  useEffect(() => {
    if (!connected || !cancel) {
      return;
    }
    const canvas = renderer.domElement;
    const leave = (event: PointerEvent) => cancel(event);
    const cancelAll = () => {
      for (const pointerId of internal.pointerMap.keys()) {
        cancel(new PointerEvent('pointercancel', { pointerId }));
      }
    };
    const hidden = () => {
      if (document.visibilityState === 'hidden') {
        cancelAll();
      }
    };
    connected.addEventListener('pointerleave', leave as EventListener);
    canvas.addEventListener('pointerleave', leave);
    window.addEventListener('blur', cancelAll);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      connected.removeEventListener('pointerleave', leave as EventListener);
      canvas.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', cancelAll);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [connected, cancel, internal, renderer]);
}

/*
 * Names the drawing surface itself, not R3F's wrapper: drei's `Html` overlays, the battle callout's buttons among them, sit inside the wrapper, and an image role there would hide them from assistive technology.
 */
function useCanvasName() {
  const { renderer } = useThree();
  useLayoutEffect(() => {
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Game table');
  }, [renderer]);
}

const PIECE_SELECTION_RING_MATERIAL = { transparent: true, opacity: 0.92 } as const;

const PIECE_SELECTION_RADII: Record<'card' | 'marker', [number, number, number]> = {
  card: [0.7, 0.78, 64],
  marker: [0.4, 0.47, 64],
};

/* How wide the ring is; its inside edge is the piece's footprint, so a held piece lands exactly inside it. */
const SELECTION_RING_WIDTH = 0.03;

function selectionRadii(piece: TablePiece): [number, number, number] {
  if (isSpicePiece(piece)) {
    return [SPICE_FOOTPRINT_RADIUS, SPICE_FOOTPRINT_RADIUS + SELECTION_RING_WIDTH, 64];
  }
  if (piece.kind === 'force') {
    const radius = TROOP_FOOTPRINT_RADIUS * troopScale(piece);
    return [radius, radius + SELECTION_RING_WIDTH, 64];
  }
  return PIECE_SELECTION_RADII[piece.kind];
}

/* A rounded rectangle centred on the origin, in the plane a ring is drawn in before it is laid flat. */
function roundedRectangle(halfX: number, halfY: number, radius: number, hole = false) {
  const shape = hole ? new Path() : new Shape();
  shape.moveTo(-halfX + radius, -halfY);
  shape.lineTo(halfX - radius, -halfY);
  shape.quadraticCurveTo(halfX, -halfY, halfX, -halfY + radius);
  shape.lineTo(halfX, halfY - radius);
  shape.quadraticCurveTo(halfX, halfY, halfX - radius, halfY);
  shape.lineTo(-halfX + radius, halfY);
  shape.quadraticCurveTo(-halfX, halfY, -halfX, halfY - radius);
  shape.lineTo(-halfX, -halfY + radius);
  shape.quadraticCurveTo(-halfX, -halfY, -halfX + radius, -halfY);
  return shape;
}

/* A ring that hugs a rounded rectangle footprint from outside, so a held piece lands exactly inside it, turned as the piece is. */
function boxSelectionRing(halfX: number, halfZ: number, corner: number) {
  const band = roundedRectangle(
    halfX + SELECTION_RING_WIDTH,
    halfZ + SELECTION_RING_WIDTH,
    corner + SELECTION_RING_WIDTH
  ) as Shape;
  band.holes.push(roundedRectangle(halfX, halfZ, corner, true));
  return new ShapeGeometry(band, 6);
}

/* A card's ring is the card's own rounded outline. */
const CARD_SELECTION_RING = boxSelectionRing(CARD_WIDTH / 2, CARD_DEPTH / 2, CARD_CORNER_RADIUS);

/* A box token keeps sharp corners; the smallest corner the shape allows. */
const TOKEN_BOX_CORNER = 0.005;
const tokenBoxRings = new Map<string, ShapeGeometry>();

/* A box token's ring follows its own box, one geometry per size. */
function tokenBoxSelectionRing(piece: TablePiece, ratio: number) {
  const halfX = TROOP_FOOTPRINT_RADIUS * troopScale(piece);
  const key = `${halfX}:${ratio}`;
  let ring = tokenBoxRings.get(key);
  if (!ring) {
    ring = boxSelectionRing(halfX, halfX * ratio, TOKEN_BOX_CORNER);
    tokenBoxRings.set(key, ring);
  }
  return ring;
}

/* A plate's ring follows its teardrop, a card's and a square token's their box; every other piece's is round. */
function selectionRingGeometry(meshes: ReturnType<typeof useSharedMeshes>, piece: TablePiece) {
  if (isPointerToken(piece)) {
    return POINTER_SELECTION_RING;
  }
  if (piece.kind === 'card') {
    return CARD_SELECTION_RING;
  }
  const ratio = tokenBoxRatio(piece);
  return ratio === null ? meshes.ring(...selectionRadii(piece)) : tokenBoxSelectionRing(piece, ratio);
}

function PieceSelectionRing({
  piece,
  shadowLocalY,
  stackTargeted,
  drafted,
}: {
  piece: TablePiece;
  shadowLocalY: number;
  stackTargeted: boolean;
  drafted: boolean;
}) {
  const meshes = useSharedMeshes();
  const geometry = selectionRingGeometry(meshes, piece);
  /* The ring lies under the piece's contact shadow, so it never hides the shadow; a dark edge either side keeps it clear on sand and on the dark table alike. */
  const y = shadowLocalY - CONTACT_SHADOW_EPSILON / 2;
  return (
    <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {SELECTION_RING_EDGE_SCALES.map((scale) => (
        <mesh key={scale} scale={[scale, scale, 1]} renderOrder={-2} geometry={geometry}>
          <meshBasicMaterial color={playUiColors.selectionRingEdge} {...PIECE_SELECTION_RING_MATERIAL} />
        </mesh>
      ))}
      <mesh position={[0, 0, CONTACT_SHADOW_EPSILON / 8]} renderOrder={-1} geometry={geometry}>
        <meshBasicMaterial
          color={
            stackTargeted ? playUiColors.stackTarget : drafted ? playUiColors.draftHighlight : playUiColors.pieceLabel
          }
          {...PIECE_SELECTION_RING_MATERIAL}
        />
      </mesh>
    </group>
  );
}

/* The ring's dark edge: the ring drawn a little wider and a little narrower beneath it, so a thin band shows outside and inside. */
const SELECTION_RING_EDGE_SCALES = [1.07, 0.93] as const;

/**
 * Compiles the selection ring's shader while the table loads.
 * No ring is on the table until a piece is first pressed, so without this the first press waits for a shader compile, the slowest step on a phone's GPU.
 * The material lives as long as the table: disposing it would release the compiled program with it.
 */
function SelectionRingWarmup() {
  const { renderer, scene, camera } = useThree();
  useEffect(() => {
    const geometry = new RingGeometry(...PIECE_SELECTION_RADII.card);
    const material = new MeshBasicMaterial(PIECE_SELECTION_RING_MATERIAL);
    const ring = new Mesh(geometry, material);
    const lifetime = new AbortController();
    /* Off-screen or not, it must compile. */
    ring.frustumCulled = false;
    const compiled = compileTableMaterial(renderer, () => {
      lifetime.signal.throwIfAborted();
      return renderer.compileAsync(ring, camera, scene);
    }).catch(() => {});
    return () => {
      lifetime.abort();
      void compiled.then(() => {
        geometry.dispose();
        material.dispose();
      });
    };
  }, [renderer, scene, camera]);
  return null;
}

/* A pointer token shows the face it lies on: its front face up, its back face down. */
function PointerTokenLayers({ piece }: { piece: TablePiece }) {
  const item = piece.items[0];
  const front = usePublishedFace(item?.artwork?.front);
  const back = usePublishedFace(item?.artwork?.back);
  const [face, under] = item?.faceUp ? [front, back] : [back, front];
  return <PointerTokenPlate piece={piece} face={face} under={under} renderOrder={PHYSICAL_OBJECT_RENDER_ORDER} />;
}

export function TabletopPieceLayers({ piece }: { readonly piece: TablePiece }) {
  if (isPointerToken(piece)) {
    return <PointerTokenLayers piece={piece} />;
  }
  if (piece.kind === 'marker') {
    return <MarkerLayers piece={piece} />;
  }
  return piece.kind === 'card' ? <CardStackLayers piece={piece} /> : <TroopStackLayers piece={piece} />;
}

function PieceLock({ piece }: { piece: TablePiece }) {
  const meshes = useSharedMeshes();
  if (!piece.locked) {
    return null;
  }
  const lock = (
    <mesh
      position={[0.3, 0.42, 0.2]}
      renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
      geometry={meshes.box(0.16, 0.19, 0.09)}
    >
      <meshStandardMaterial color={playUiColors.nameplate} roughness={0.6} metalness={0.3} />
    </mesh>
  );
  return piece.kind === 'force' ? <group scale={0.5 * troopScale(piece)}>{lock}</group> : lock;
}

/*
 * The faction that owns a piece, by its display name; a shared piece, or an owner the roster does not name, has none.
 * A label that already carries the name ('Atreides troops', 'Atreides alliance') names it once, and when another
 * seat's faction shares that name the badge adds only what tells them apart (#1667).
 */
function pieceOwnerName(piece: TablePiece, state: Pick<TableState, 'factionNames' | 'factionTieBreaks'>) {
  const owner = piece.owner === 'shared' ? undefined : state.factionNames[piece.owner];
  if (!owner) {
    return undefined;
  }
  const tieBreak = state.factionTieBreaks?.[piece.owner];
  if (piece.label.includes(owner)) {
    return tieBreak;
  }
  return tieBreak ? `${owner} (${tieBreak})` : owner;
}

const PIECE_BADGE_CLASS_NAMES = {
  pieceTag: styles.pieceTag,
  pieceName: styles.pieceName,
  pieceNameOwner: styles.pieceNameOwner,
  pieceNamePeeked: styles.pieceNamePeeked,
  pieceNameCount: styles.pieceNameCount,
  pieceNameAlone: styles.pieceNameAlone,
  pieceCount: styles.pieceCount,
  pieceCountSelected: styles.pieceCountSelected,
};

/* Where a piece's contact shadow and ring lie: a piece resting on a plate casts them on the plate's top rather than on the board beneath it. */
function shadowHeightOf(piece: TablePiece) {
  const ground = contactShadowHeightAt(piece.position, piece);
  return piece.position[1] < CARRIED_BASE_Y ? Math.max(ground, piece.position[1] + CONTACT_SHADOW_EPSILON) : ground;
}

const TablePieceMesh = memo(function TablePieceMesh(props: TablePieceMeshProps) {
  const meshes = useSharedMeshes();
  const {
    piece,
    drafted,
    remoteCarried,
    ridingPlateId,
    locallyCarried,
    reserved,
    selected,
    stackTargeted,
    owner,
    peeked,
    peekMarkers,
  } = props;
  const { finishPieceFlip } = useTabletopActions();
  const { handlers: pointerEvents, hovered } = usePiecePointerEvents(props);
  const displayedCount = pieceCount(piece);
  const emptyProjection = displayedCount === 0;
  const carried = locallyCarried || remoteCarried;
  const poseRef = useTablePose(piece.position, piece.orientation, remoteCarried, locallyCarried, {
    plateId: isPlate(piece) ? piece.id : undefined,
    follows: ridingPlateId,
  });
  const faceReady = usePublishedFaceReady(topFaceKey(piece)) && !faceStillHidden(piece);
  /* A held piece turns over in hand too, so only an emptied projection cuts a flip short. */
  const { pivotRef, labelRef, shadowRef, badgeRef } = usePieceFlipAnimation(
    piece,
    emptyProjection,
    finishPieceFlip,
    faceReady
  );
  const shuffleRef = useDeckShuffleAnimation(piece, carried || emptyProjection);
  const drawnPiece = useTurnedDownFaces(piece);
  const flipPivotY = stackTopHeight(piece) / 2;
  const shadowLocalY = shadowHeightOf(piece) - piece.position[1];

  return (
    <group
      ref={poseRef}
      userData={{
        duneTablePiece: {
          id: piece.id,
          count: displayedCount,
          itemIds: piece.items.map((item) => item.id),
          localCarried: locallyCarried,
          remoteCarried,
          reserved,
          selected,
        },
      }}
      {...pointerEvents}
    >
      {!emptyProjection ? (
        <>
          <group ref={shadowRef}>
            <mesh
              rotation-x={-Math.PI / 2}
              position={[0, shadowLocalY, 0]}
              renderOrder={1}
              scale={contactShadowScale(piece, carried)}
              raycast={ignoreRaycast}
              geometry={meshes.plane()}
            >
              <meshBasicMaterial
                transparent
                opacity={contactShadowOpacity(carried, piece)}
                fog={false}
                depthWrite={false}
                side={DoubleSide}
              >
                {/* Attached as drei attached its own: a `map` property would have Fiber mark the texture sRGB and darken the shadow. */}
                <primitive
                  object={meshes.contactShadow(playUiColors.contactShadow, contactShadowStop(piece))}
                  attach="map"
                />
              </meshBasicMaterial>
            </mesh>
          </group>
          {selected || stackTargeted ? (
            <PieceSelectionRing
              piece={piece}
              shadowLocalY={shadowLocalY}
              stackTargeted={stackTargeted}
              drafted={drafted}
            />
          ) : null}
          <PieceArrival delay={props.arrivalDelay} interaction={props}>
            <group ref={pivotRef} position={[0, flipPivotY, 0]}>
              <group position={[0, -flipPivotY, 0]}>
                <group ref={shuffleRef}>
                  <TabletopPieceLayers piece={drawnPiece} />
                </group>
              </group>
            </group>
            <PieceLock piece={piece} />
            <PeekMarkers piece={piece} tokens={peekMarkers} Token={TroopStackLayers} />
            {props.showLabels !== false && (
              <Suspense fallback={null}>
                <PieceBadge
                  classNames={PIECE_BADGE_CLASS_NAMES}
                  piece={piece}
                  owner={owner}
                  peeked={peeked}
                  selected={selected}
                  hovered={hovered}
                  labelRef={labelRef}
                  badgeRef={badgeRef}
                />
              </Suspense>
            )}
          </PieceArrival>
        </>
      ) : null}
    </group>
  );
});

function boardSelection(
  board: GameSnapshot['board'],
  view: Parameters<typeof paintClick>[2] & Pick<TabletopSceneProps, 'readOnly'>,
  selectPiece: TabletopContextValue['selectPiece']
) {
  return (event: ThreeEvent<MouseEvent>) => {
    if (view.readOnly) {
      return;
    }
    paintClick(event, board, view);
    selectPiece(null);
  };
}

/* The board's tints; the page's highlight, such as a carried battle marker's territory, wins over the battle's own, which stays lit while the battle lasts. */
function useSceneTints(highlightTerritory: string | null | undefined) {
  const tableTints = useBoardTints();
  const battleTerritory = useTabletopSelector((value) => value.snapshot.battle?.territoryId);
  return tintsWithBattle(tableTints, highlightTerritory ?? battleTerritory);
}

function SceneContents({
  cameraView = DEFAULT_CAMERA_VIEW,
  onInteractionActiveChange,
  seatCount = DEFAULT_TABLE_SEAT_COUNT,
  tableProgress,
  trackerSlots,
  mapFramingPoints,
  stage,
  mapVisible,
  presentation,
  readOnly = false,
  drawBoard = true,
  highlightTerritory,
}: Pick<
  TabletopSceneProps,
  | 'highlightTerritory'
  | 'cameraView'
  | 'onInteractionActiveChange'
  | 'seatCount'
  | 'tableProgress'
  | 'stage'
  | 'mapVisible'
  | 'presentation'
  | 'readOnly'
> & {
  drawBoard?: boolean;
  trackerSlots: readonly TrackerArcSlot[];
  mapFramingPoints: readonly Vector3Tuple[];
}) {
  const table = useTabletop();
  const palette = useTablePalette();
  const board = useTabletopSelector((value) => value.snapshot.board);
  const pins = useSpiceBlowPins();
  const tints = useSceneTints(highlightTerritory);
  const { state, renderedPieces, selectPiece } = table;
  const { controlsEnabled, onPointerSessionChange } = useSceneInteractions(onInteractionActiveChange);
  useScenePointerSession(onPointerSessionChange);
  useCanvasHoverReset();
  /* Each table keeps its own hover tag, so two tables on one page never share one. */
  const [hoverTag] = useState(createHoverTag);
  useHoverFollowsTable(hoverTag);
  useCanvasName();

  return (
    <HoverTagContext.Provider value={hoverTag}>
      {presentation !== 'preview' && (
        <>
          <color attach="background" args={[palette.ground]} />
          <fog attach="fog" args={[palette.ground, 10, 22]} />
        </>
      )}
      {presentation !== 'preview' && (
        <>
          <Suspense fallback={null}>
            <ScenePresence showNames trackerSlots={trackerSlots} />
            <ScenePings />
          </Suspense>
          <SceneCardDraws />
        </>
      )}
      <group onClick={boardSelection(board, { stage, mapVisible, readOnly }, selectPiece)}>
        {drawBoard && (
          <TabletopBoard
            board={board}
            tints={tints}
            pins={pins}
            seatCount={seatCount}
            interactive={!readOnly}
            stormSectorIndex={state.stormSectorIndex}
            stormSpinKey={stormSpinEventId(state.events)}
            stage={stage}
            mapVisible={mapVisible}
            tableProgress={tableProgress}
            trackerSlots={trackerSlots}
          />
        )}
        <PlatePosesProvider>
          {renderedPieces
            /* Troop reserves arrive with the board: setup keeps them off the table until the map shows. */
            .filter((piece) => !piece.battleOverlay && (stage !== 'setup' || mapVisible || !isTroopStack(piece)))
            .map((piece, index) => (
              <TablePieceMesh
                showLabels={presentation !== 'preview'}
                arrivalDelay={presentation === 'preview' ? Math.min(index * 32, 320) : undefined}
                key={piece.id}
                piece={piece}
                {...pieceSceneState(piece, table)}
              />
            ))}
        </PlatePosesProvider>
      </group>
      {presentation === 'preview' ? (
        <MapPreviewCamera mapFramingPoints={mapFramingPoints} />
      ) : (
        <Suspense fallback={<MapPreviewCamera mapFramingPoints={mapFramingPoints} />}>
          <PlayCamera enabled={controlsEnabled} command={cameraView} mapFramingPoints={mapFramingPoints} />
        </Suspense>
      )}
      <SelectionRingWarmup />
    </HoverTagContext.Provider>
  );
}

export function TabletopScene({
  children,
  className,
  cameraView = DEFAULT_CAMERA_VIEW,
  onInteractionActiveChange,
  seatCount = DEFAULT_TABLE_SEAT_COUNT,
  tableProgress: providedProgress,
  onSceneStarted,
  onSceneReady,
  onSceneUnavailable,
  presentation = 'play',
  readOnly = false,
  stage,
  mapVisible,
  highlightTerritory,
}: TabletopSceneProps) {
  const editing = presentation === 'play' && !readOnly;
  const { takeAdditionalFromTarget } = useTabletopCommands();
  /* The frame around the canvas follows only what it shows, so a held piece moving renders the pieces and not the canvas. */
  const hasDraft = useTabletopSelector((table) => table.state.draftMove !== null);
  const menuAvailable = useTabletopSelector(offersPieceMenus);
  const [pieceMenu, setPieceMenu] = useState<PieceMenuAnchor | null>(null);
  /* One opener for the table's life: a new one on every update would render every piece again. */
  const openPieceMenu = useCallback((pieceId: string, x: number, y: number) => setPieceMenu({ pieceId, x, y }), []);
  const [spiceBankMenu, setSpiceBankMenu] = useState<SpiceBankMenuAnchor | null>(null);
  const openSpiceBankMenu = useCallback((x: number, y: number) => setSpiceBankMenu({ x, y }), []);
  /* A custom faction with four or more troop kinds spreads its reserves wider than the stock framing reaches. */
  const troopKinds = useTabletopSelector((table) => widestTroopSupply(table.state.pieces));
  const { tableProgress, trackerSlots, mapFramingPoints, camera } = useTableFraming(
    stage,
    providedProgress,
    seatCount,
    troopKinds
  );
  const areaRef = useRef<HTMLDivElement>(null);
  const painting = usePaintingArea(className);

  return (
    <div
      ref={areaRef}
      {...painting}
      className={clsx(painting.className, styles.focusTarget)}
      tabIndex={-1}
      /* The focus target a chat's Escape hands the keys back to (focusTable). */
      {...{ [TABLE_FOCUS_ATTRIBUTE]: '' }}
      data-highlight-territory={highlightTerritory ?? undefined}
      onContextMenu={(event) => {
        event.preventDefault();
        if (hasDraft) {
          takeAdditionalFromTarget();
        }
      }}
    >
      {editing && (
        <Suspense fallback={null}>
          <TabletopTools
            pieceMenu={pieceMenu}
            onMenuChange={setPieceMenu}
            spiceBankMenu={spiceBankMenu}
            onSpiceBankMenuChange={setSpiceBankMenu}
            area={areaRef}
            keyboardActionsClassName={styles.keyboardActions}
          />
        </Suspense>
      )}
      <PieceMenuContext.Provider value={editing && menuAvailable ? openPieceMenu : null}>
        <SpiceBankMenuContext.Provider value={editing ? openSpiceBankMenu : null}>
          <TabletopCanvas
            camera={camera}
            presentation={presentation}
            onSceneStarted={onSceneStarted}
            onSceneReady={onSceneReady}
            onSceneUnavailable={onSceneUnavailable}
          >
            {children}
            <SceneContents
              readOnly={readOnly}
              presentation={presentation}
              stage={stage}
              mapVisible={mapVisible}
              highlightTerritory={highlightTerritory}
              cameraView={cameraView}
              onInteractionActiveChange={onInteractionActiveChange}
              seatCount={seatCount}
              tableProgress={tableProgress}
              trackerSlots={trackerSlots}
              mapFramingPoints={mapFramingPoints}
            />
          </TabletopCanvas>
        </SpiceBankMenuContext.Provider>
      </PieceMenuContext.Provider>
    </div>
  );
}

/** Adds live pieces and pointer presence to an already-painted preview canvas. */
export function TabletopPreviewContents({
  demo,
  stage,
  seatCount,
  mapVisible,
  tableProgress,
  trackerSlots,
  mapFramingPoints,
}: Pick<TabletopSceneProps, 'stage' | 'mapVisible' | 'tableProgress'> & {
  demo?: ReactNode;
  seatCount: TableSeatCount;
  trackerSlots: readonly TrackerArcSlot[];
  mapFramingPoints: readonly Vector3Tuple[];
}) {
  return (
    <FaceArrivalContext value={true}>
      {trackerSlots
        .filter((slot) => slot.kind === 'spice')
        .map((slot) => (
          <group key={slot.kind} position={slot.position}>
            <group position={[0, TRACKER_DISC_HEIGHT, 0]}>
              <SpiceBankInteraction radius={slot.radius} />
            </group>
          </group>
        ))}
      <SceneContents
        drawBoard={false}
        presentation="preview"
        stage={stage}
        seatCount={seatCount}
        mapVisible={mapVisible}
        tableProgress={tableProgress}
        trackerSlots={trackerSlots}
        mapFramingPoints={mapFramingPoints}
      />
      <Suspense fallback={null}>
        <ScenePresence showNames={false} showLocal trackerSlots={trackerSlots} />
        {demo}
      </Suspense>
    </FaceArrivalContext>
  );
}
