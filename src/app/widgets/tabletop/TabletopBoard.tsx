/* @jsxImportSource ./three-jsx */

import { useTexture } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber';
import { rendererColors } from '@shared/play/assetColors';
import type { Vector3Tuple } from '@shared/play/model';
import type { GameSnapshot } from '@shared/play/protocol';
import type { SpiceBlowPin } from '@shared/play/spiceBlowSpot';
import {
  nearestStormRotation,
  STORM_MARKER_INNER_X,
  STORM_MARKER_OUTER_X,
  STORM_MARKER_TANGENTIAL_WIDTH,
  STORM_SECTOR_ANGLE,
  STORM_SECTOR_FILL_OPACITY,
  STORM_SECTOR_OUTLINE_OPACITY,
  stormRotationForSector,
  stormTransitionProgress,
} from '@shared/play/stormSector';
import {
  STORM_SPIN_TICK_GAP_MS,
  stormSpinProgress,
  stormSpinSectorsPassed,
  stormSpinTarget,
} from '@shared/play/stormSpin';
import {
  BOARD_RADIUS,
  BOARD_RIM_RADIUS,
  BOARD_RIM_SURFACE_Y,
  BOARD_SURFACE_Y,
  CONTACT_SHADOW_EPSILON,
  TABLE_SURFACE_Y,
} from '@shared/play/tableGeometry';
import { PLAYER_RING_RADIUS, tableSeatAngles, TABLE_SECTOR_COUNT } from '@shared/play/tableSettings';
import type { TableSeatCount } from '@shared/play/tableSettings';
import { TRACKER_DISC_HEIGHT } from '@shared/play/tableTrackers';
import type { TrackerArcSlot } from '@shared/play/tableTrackers';
import { playUiColors } from '@shared/uiPalette';
import { lazy, Suspense, useCallback, useMemo, useRef, useLayoutEffect, useEffect, useState } from 'react';
import type { ExtrudeGeometry, Group } from 'three';
import { BufferGeometry, CircleGeometry, EdgesGeometry, Float32BufferAttribute, SRGBColorSpace } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ArtworkPending } from './ArtworkPending';
import stormMarkerUrl from './assets/storm-marker.webp?url';
import { boardFurnitureFor } from './boardFurniture';
import { STORM_OUTLINE_RENDER_ORDER, STORM_SECTOR_RENDER_ORDER } from './boardRenderOrder';
import { BOARD_RIM_DEPTH, BOARD_RIM_METALNESS, BOARD_RIM_ROUGHNESS, createBoardRimShape } from './boardRimGeometry';
import { ignoreRaycast } from './ignoreRaycast';
import { PhaseSymbol } from './PhaseSymbol';
import { useSceneHold } from './sceneHolds';
import { useSharedMeshes } from './sharedMeshes';
import { SoftShadow } from './SoftShadow';
import { loadAuthoredBoard } from './tableChunks';
import { loadSpiceBank } from './tableChunks';
import { TableFurniture } from './TableFurniture';
import { useTablePalette } from './tablePalette';
import { playTableSound } from './tableSounds';
import { activePhaseIndex, trackerDiscColor } from './tableTrackers';
import type { TableProgress } from './tableTrackers';
import { TurnTracker } from './TurnTracker';
const SpiceBank = lazy(() => loadSpiceBank().then((module) => ({ default: module.SpiceBank })));
const TerritoryTints = lazy(() => import('./TerritoryTints').then((module) => ({ default: module.TerritoryTints })));
useTexture.preload(stormMarkerUrl);

/* Under the map's own shapes, the colour of its outer ring, and how far above the disc the shapes lie. */
const BOARD_MAP_BASE_COLOR = rendererColors.black;
const BOARD_MAP_LIFT = 0.001;
const BOARD_RIM_DIVIDER_COLOR = playUiColors.boardDivider;
const BOARD_RIM_SHADOW_SPREAD = 0.2;
const BOARD_RIM_DIVIDER_OVERLAP = 0.002;
const BOARD_RIM_DIVIDER_WIDTH = 0.035;
const BOARD_RIM_EXTRUDE_OPTIONS = {
  bevelEnabled: false,
  curveSegments: 64,
  depth: BOARD_RIM_DEPTH,
  steps: 1,
} as const;

type StormTransition = {
  startedAt: number;
  fromRotation: number;
  toRotation: number;
  /* A random placement spins like a roulette wheel, ticking as sectors pass; any other move takes the short way. */
  spin?: { sectorsPassed: number; tickedAt: number };
};

const STORM_MARKER_HOVER_Y = BOARD_SURFACE_Y + CONTACT_SHADOW_EPSILON;
const STORM_MARKER_RENDER_ORDER = 1;
const PHYSICAL_OBJECT_RENDER_ORDER = 2;

function createStormMarkerGeometry(): BufferGeometry {
  const halfWidth = STORM_MARKER_TANGENTIAL_WIDTH / 2;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        STORM_MARKER_INNER_X,
        STORM_MARKER_HOVER_Y,
        -halfWidth,
        STORM_MARKER_INNER_X,
        STORM_MARKER_HOVER_Y,
        halfWidth,
        STORM_MARKER_OUTER_X,
        STORM_MARKER_HOVER_Y,
        halfWidth,
        STORM_MARKER_OUTER_X,
        STORM_MARKER_HOVER_Y,
        -halfWidth,
      ],
      3
    )
  );
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

function PlayerStations({ seatCount }: { seatCount: TableSeatCount }) {
  const seatAngles = tableSeatAngles(seatCount);

  return (
    <group>
      {seatAngles.map((angle, index) => {
        const position: Vector3Tuple = [
          Math.cos(angle) * PLAYER_RING_RADIUS,
          BOARD_RIM_SURFACE_Y,
          Math.sin(angle) * PLAYER_RING_RADIUS,
        ];

        return (
          <group key={index} position={position} userData={{ duneTableStation: index }}>
            <mesh
              position={[0, 0.001, 0]}
              renderOrder={PHYSICAL_OBJECT_RENDER_ORDER}
              rotation={[-Math.PI / 2, 0, 0]}
              raycast={ignoreRaycast}
            >
              <circleGeometry args={[0.19, 48]} />
              <meshBasicMaterial color={playUiColors.stationGround} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function BoardRim({ seatCount }: { seatCount: TableSeatCount }) {
  const palette = useTablePalette();
  /* Replace the mesh with its geometry so WebGPU cannot reuse disposed buffers. */
  const shape = useMemo(() => createBoardRimShape(seatCount), [seatCount]);
  const geometryArgs = useMemo(
    () => [shape, BOARD_RIM_EXTRUDE_OPTIONS] as ConstructorParameters<typeof ExtrudeGeometry>,
    [shape]
  );

  return (
    <mesh
      key={shape.uuid}
      receiveShadow
      position={[0, BOARD_RIM_SURFACE_Y, 0]}
      raycast={ignoreRaycast}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <extrudeGeometry args={geometryArgs} />
      <meshStandardMaterial color={palette.boardRim} roughness={BOARD_RIM_ROUGHNESS} metalness={BOARD_RIM_METALNESS} />
    </mesh>
  );
}

/* The board's rim stands above the table, so it casts a soft ring of shadow onto it. */
function BoardRimShadow() {
  return (
    <SoftShadow
      radius={BOARD_RIM_RADIUS}
      spread={BOARD_RIM_SHADOW_SPREAD}
      y={TABLE_SURFACE_Y + 0.001}
      opacity={0.4}
      size={1024}
    />
  );
}

function TrackerFace({
  slot,
  progress,
  color,
  highlighted,
  interactive,
}: {
  slot: TrackerArcSlot;
  progress: TableProgress;
  color: string;
  highlighted: boolean;
  interactive: boolean;
}) {
  switch (slot.kind) {
    case 'phase': {
      const symbol = slot.phaseIndex === null ? undefined : progress.phases[slot.phaseIndex]?.symbol;
      return <PhaseSymbol symbol={symbol} radius={slot.radius} faceColor={color} highlighted={highlighted} />;
    }
    case 'turn':
      return <TurnTracker radius={slot.radius} turn={progress.turn} lastTurn={progress.lastTurn} />;
    case 'spice': {
      const symbol = <PhaseSymbol symbol="/vector/icon/spice.svg" radius={slot.radius} faceColor={color} />;
      return interactive ? (
        <Suspense fallback={symbol}>
          <SpiceBank radius={slot.radius} />
        </Suspense>
      ) : (
        symbol
      );
    }
  }
}

function TableTrackers({
  progress,
  slots,
  interactive,
}: {
  progress: TableProgress;
  slots: readonly TrackerArcSlot[];
  interactive: boolean;
}) {
  const meshes = useSharedMeshes();
  const currentPhaseIndex = activePhaseIndex(progress);

  return (
    <group>
      {slots.map((slot) => {
        const highlighted = slot.kind === 'phase' && slot.phaseIndex === currentPhaseIndex;
        const color = trackerDiscColor(slot, currentPhaseIndex);
        return (
          <group
            key={slot.kind === 'phase' ? progress.phases[slot.phaseIndex ?? 0]?.id : slot.kind}
            position={slot.position}
          >
            <mesh
              key={slot.radius}
              receiveShadow
              position={[0, TRACKER_DISC_HEIGHT / 2, 0]}
              raycast={ignoreRaycast}
              geometry={meshes.cylinder(slot.radius, slot.radius, TRACKER_DISC_HEIGHT, 96)}
            >
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={highlighted ? 0.6 : 0}
                fog={false}
                roughness={1}
                metalness={0}
              />
            </mesh>
            <group position={[0, TRACKER_DISC_HEIGHT, 0]}>
              <TrackerFace
                slot={slot}
                progress={progress}
                color={color}
                highlighted={highlighted}
                interactive={interactive}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}

function StormSectorHighlight({ sectorIndex, spinKey = null }: { sectorIndex: number; spinKey?: string | null }) {
  const loadedMarkerTexture = useTexture(stormMarkerUrl);
  const markerTexture = useMemo(() => {
    const texture = loadedMarkerTexture.clone();
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [loadedMarkerTexture]);
  const markerGeometry = useMemo(() => createStormMarkerGeometry(), []);
  const outlineGeometry = useMemo(() => {
    const sectorGeometry = new CircleGeometry(BOARD_RADIUS, 96, -STORM_SECTOR_ANGLE / 2, STORM_SECTOR_ANGLE);
    const outline = new EdgesGeometry(sectorGeometry, 15);
    sectorGeometry.dispose();
    return outline;
  }, []);
  const groupRef = useRef<Group>(null);
  const renderedSectorIndex = useRef<number | null>(null);
  /* The spin this marker last saw: a table opened on a random placement shows it at rest. */
  const renderedSpinKey = useRef(spinKey);
  const transition = useRef<StormTransition | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  const motion = useMotionAllowed();

  useFrame(() => {
    const group = groupRef.current;
    const activeTransition = transition.current;
    if (!group || !activeTransition) {
      return;
    }
    const now = performance.now();
    const { spin } = activeTransition;
    const progress = (spin ? stormSpinProgress : stormTransitionProgress)(now - activeTransition.startedAt);
    group.rotation.y =
      activeTransition.fromRotation + (activeTransition.toRotation - activeTransition.fromRotation) * progress;
    if (spin) {
      const sectorsPassed = stormSpinSectorsPassed(activeTransition.fromRotation, group.rotation.y);
      if (sectorsPassed > spin.sectorsPassed && now - spin.tickedAt >= STORM_SPIN_TICK_GAP_MS) {
        spin.tickedAt = now;
        playTableSound('storm-tick');
      }
      spin.sectorsPassed = sectorsPassed;
    }
    if (progress >= 1) {
      group.rotation.y = activeTransition.toRotation;
      transition.current = null;
      return;
    }
    invalidate();
  });

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) {
      return;
    }
    /* A new random placement spins even when it draws the sector the storm already stands in. */
    const spins = spinKey !== null && spinKey !== renderedSpinKey.current;
    if (spinKey !== null) {
      renderedSpinKey.current = spinKey;
    }
    if (renderedSectorIndex.current === null) {
      group.rotation.y = stormRotationForSector(sectorIndex);
      renderedSectorIndex.current = sectorIndex;
      return;
    }
    if (spins && motion) {
      transition.current = {
        startedAt: performance.now(),
        fromRotation: group.rotation.y,
        toRotation: stormSpinTarget(group.rotation.y, sectorIndex),
        spin: { sectorsPassed: 0, tickedAt: 0 },
      };
    } else if (renderedSectorIndex.current !== sectorIndex) {
      /* Also where a move made by hand during a spin lands: it cuts the spin short from where the marker is. */
      transition.current = {
        startedAt: performance.now(),
        fromRotation: group.rotation.y,
        toRotation: nearestStormRotation(group.rotation.y, sectorIndex),
      };
    } else {
      return;
    }
    renderedSectorIndex.current = sectorIndex;
    invalidate();
  }, [invalidate, motion, sectorIndex, spinKey]);

  useEffect(
    () => () => {
      markerTexture.dispose();
      markerGeometry.dispose();
      outlineGeometry.dispose();
    },
    [markerTexture, markerGeometry, outlineGeometry]
  );

  return (
    <group ref={groupRef}>
      <mesh
        position={[0, BOARD_SURFACE_Y + 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={STORM_SECTOR_RENDER_ORDER}
        raycast={ignoreRaycast}
      >
        {/* The storm's sides meet at the board's centre, under the Polar Sink, which is drawn above it. */}
        <circleGeometry args={[BOARD_RADIUS, 96, -STORM_SECTOR_ANGLE / 2, STORM_SECTOR_ANGLE]} />
        <meshBasicMaterial
          color={playUiColors.stormSector}
          transparent
          opacity={STORM_SECTOR_FILL_OPACITY}
          depthTest
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <lineSegments
        key={outlineGeometry.uuid}
        geometry={outlineGeometry}
        position={[0, BOARD_SURFACE_Y + 0.003, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={STORM_OUTLINE_RENDER_ORDER}
        raycast={ignoreRaycast}
      >
        <lineBasicMaterial
          color={playUiColors.stormEdge}
          depthTest
          depthWrite={false}
          opacity={STORM_SECTOR_OUTLINE_OPACITY}
          toneMapped={false}
          transparent
        />
      </lineSegments>
      <mesh
        key={markerGeometry.uuid}
        geometry={markerGeometry}
        renderOrder={STORM_MARKER_RENDER_ORDER}
        raycast={ignoreRaycast}
      >
        {/* See-through, so it draws after the map, which writes no depth either. */}
        <meshBasicMaterial
          alphaTest={0.1}
          alphaToCoverage
          depthTest
          depthWrite={false}
          map={markerTexture}
          toneMapped={false}
          transparent
        />
      </mesh>
    </group>
  );
}

const AuthoredBoard = lazy(loadAuthoredBoard);

/*
 * A table without a board, such as one before its first view arrives, shows the bare disc.
 * The table's opening holds until the board's artwork is painted, its chunk and skin included, so the board never arrives after the frame lifts.
 */
function BoardPaint({ board }: { board: NonNullable<GameSnapshot['board']> }) {
  const [painted, setPainted] = useState<string | null>(null);
  useSceneHold(painted !== board.asset.id);
  const onPainted = useCallback(() => setPainted(board.asset.id), [board.asset.id]);
  return (
    <Suspense fallback={null}>
      <AuthoredBoard
        key={board.asset.id}
        board={board.definition}
        artwork={board.artwork}
        skins={board.skins}
        onPainted={onPainted}
      />
    </Suspense>
  );
}

function BoardMap({
  animate = false,
  board,
  tints,
  pins,
}: {
  animate?: boolean;
  board: GameSnapshot['board'];
  tints?: GameSnapshot['tints'];
  pins?: readonly SpiceBlowPin[];
}) {
  const invalidate = useThree((state) => state.invalidate);
  const group = useRef<Group>(null);
  const motion = useMotionAllowed();
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    elapsed.current += delta;
    if (group.current) {
      const progress = animate && motion ? Math.min(1, elapsed.current / 0.65) : 1;
      group.current.scale.setScalar(1 - (1 - progress) ** 3);
      if (progress < 1) {
        invalidate();
      }
    }
  });
  return (
    <group ref={group} scale={animate && motion ? 0 : 1}>
      <mesh receiveShadow position={[0, BOARD_SURFACE_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={ignoreRaycast}>
        <circleGeometry args={[BOARD_RADIUS, 128]} />
        <meshStandardMaterial color={BOARD_MAP_BASE_COLOR} roughness={0.88} metalness={0} />
      </mesh>
      {/*
        The map's shapes paint over one another in the source's order, so they write no depth; the disc below holds the board's depth.
        It draws first among the see-through things, so the storm's sector and every other overlay land on it.
      */}
      <group position={[0, BOARD_SURFACE_Y + BOARD_MAP_LIFT, 0]}>
        {board && <BoardPaint board={board} />}
        {board && (tints?.length || pins?.length) ? (
          <Suspense fallback={<ArtworkPending />}>
            <TerritoryTints board={board.definition} tints={tints ?? []} pins={pins} />
          </Suspense>
        ) : null}
      </group>
    </group>
  );
}

export function TabletopBoard({
  board,
  tints,
  pins,
  seatCount,
  stormSectorIndex,
  stormSpinKey,
  stage,
  mapVisible,
  tableProgress,
  trackerSlots,
  interactive = false,
  onClick,
}: {
  board?: GameSnapshot['board'];
  tints?: GameSnapshot['tints'];
  /** Exact spots face-up spice cards mark, where the board draws their spice sticker. */
  pins?: readonly SpiceBlowPin[];
  seatCount: TableSeatCount;
  stormSectorIndex?: number;
  /** The random placement that has just landed, which the marker spins to; null or omitted and the storm moves the short way. */
  stormSpinKey?: string | null;
  stage: GameSnapshot['stage'];
  mapVisible?: boolean;
  tableProgress?: TableProgress;
  trackerSlots: readonly TrackerArcSlot[];
  interactive?: boolean;
  onClick?: () => void;
}) {
  const meshes = useSharedMeshes();
  return (
    <group onClick={onClick}>
      <TableFurniture trackerSlots={trackerSlots} />
      <BoardRim seatCount={seatCount} />
      <BoardRimShadow />
      {/* The storm's texture must suspend inside its boundary so it cannot hide an already-painted board. */}
      {(stage !== 'setup' || mapVisible) && (
        <BoardMap animate={stage === 'setup'} board={board} tints={tints} pins={pins} />
      )}
      <Suspense fallback={<ArtworkPending />}>
        {boardFurnitureFor(stage).storm && stormSectorIndex !== undefined && (
          <StormSectorHighlight sectorIndex={stormSectorIndex} spinKey={stormSpinKey} />
        )}
      </Suspense>
      <mesh position={[0, BOARD_SURFACE_Y + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[BOARD_RADIUS, 128]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {Array.from({ length: TABLE_SECTOR_COUNT }, (_, index) => {
        const angle = (index / TABLE_SECTOR_COUNT) * Math.PI * 2;
        const radius = BOARD_RADIUS + (BOARD_RIM_RADIUS - BOARD_RADIUS) / 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * radius, BOARD_RIM_SURFACE_Y - BOARD_RIM_DEPTH / 2, Math.sin(angle) * radius]}
            rotation={[0, Math.PI / 2 - angle, 0]}
            raycast={ignoreRaycast}
            geometry={meshes.box(
              BOARD_RIM_DIVIDER_WIDTH,
              BOARD_RIM_DEPTH + BOARD_RIM_DIVIDER_OVERLAP,
              BOARD_RIM_RADIUS - BOARD_RADIUS + 0.01
            )}
          >
            <meshStandardMaterial color={BOARD_RIM_DIVIDER_COLOR} roughness={0.88} metalness={0} />
          </mesh>
        );
      })}
      <PlayerStations seatCount={seatCount} />
      {tableProgress ? <TableTrackers progress={tableProgress} slots={trackerSlots} interactive={interactive} /> : null}
    </group>
  );
}
