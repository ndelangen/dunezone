/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { rendererColors } from '@shared/play/assetColors';
import { playUiColors, withAlpha } from '@shared/uiPalette';
import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { CanvasTexture, DoubleSide, FrontSide, Shape } from 'three';
import type { Group, Mesh, MeshBasicMaterial, Object3D, Texture } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ignoreRaycast } from './ignoreRaycast';
import { beaconAt, glowAt, pingAt, pinLift, reticleAt, RIPPLE_COUNT, SONAR_COUNT, sonarAt } from './pingLife';
import type { PingLook } from './pingLook';

/*
 * The looks a ping can have where it landed (#3046), each drawn in shares of the ping's radius inside the mark ScenePings places and sizes.
 * Every look marks the exact spot in the pinger's faction colour for the ping's whole life;
 * the light rims are chrome, as on the edge marker, and keep a dark faction's mark plain on any part of the table.
 */
const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const RIM = playUiColors.pingEdgeRim;

/** When the ping's mark first drew; every look reads the ping's age from it. */
export type PingClock = RefObject<number | null>;

/** How long ago the ping landed, in ms, counted from the first frame that drew it. */
export function pingAge(clock: PingClock) {
  const now = performance.now();
  clock.current ??= now;
  return now - clock.current;
}

type LookProps = { color: string; clock: PingClock };

/* One part of a mark; `opacity` is what it shows at full strength, kept on the mesh for the frame that fades it. */
function Part({
  color,
  opacity,
  order,
  map,
  bothSides = false,
  children,
  ...mesh
}: {
  color: string;
  opacity: number;
  order: number;
  map?: Texture;
  bothSides?: boolean;
  children: ReactNode;
  position?: [number, number, number];
}) {
  return (
    <mesh raycast={ignoreRaycast} renderOrder={order} userData={{ opacity }} {...mesh}>
      {children}
      <meshBasicMaterial
        color={color}
        {...(map ? { map } : {})}
        side={bothSides ? DoubleSide : FrontSide}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

const materialOf = (part: Object3D) => (part as Mesh).material as MeshBasicMaterial;

/* Shows every part under `group` at its own strength times `strength`. */
function show(group: Object3D | null, strength: number) {
  group?.traverse((part) => {
    if ('material' in part) {
      materialOf(part).opacity = (part.userData.opacity as number) * strength;
    }
  });
}

/* Kept for the page's lifetime: two small fades, white so the material's colour tints them. */
let glowFade: CanvasTexture | undefined;
let columnFade: CanvasTexture | undefined;

function fadeTexture(paint: (context: CanvasRenderingContext2D, size: number) => CanvasGradient) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.fillStyle = paint(context, size);
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

/* Full in the middle and gone at the edge. */
function glowTexture() {
  glowFade ??= fadeTexture((context, size) => {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, rendererColors.white);
    gradient.addColorStop(0.5, withAlpha(rendererColors.white, 0.75));
    gradient.addColorStop(1, withAlpha(rendererColors.white, 0));
    return gradient;
  });
  return glowFade;
}

/* Full at the foot and gone at the top. */
function columnTexture() {
  columnFade ??= fadeTexture((context, size) => {
    const gradient = context.createLinearGradient(0, size, 0, 0);
    gradient.addColorStop(0, rendererColors.white);
    gradient.addColorStop(0.5, withAlpha(rendererColors.white, 0.45));
    gradient.addColorStop(1, withAlpha(rendererColors.white, 0));
    return gradient;
  });
  return columnFade;
}

/* The spot itself: a dot in the faction colour with a light rim. */
function SpotDot({ color, radius, order }: { color: string; radius: number; order: number }) {
  return (
    <>
      <Part color={RIM} opacity={1} order={order}>
        <circleGeometry args={[radius * 1.35, 32]} />
      </Part>
      <Part color={color} opacity={1} order={order + 1}>
        <circleGeometry args={[radius, 32]} />
      </Part>
    </>
  );
}

/* A ring in the faction colour, out to the ping's radius, over a slightly wider light one. */
function RimmedRing({ color, inner, order }: { color: string; inner: number; order: number }) {
  const rim = (1 - inner) * 0.36;
  return (
    <>
      <Part color={RIM} opacity={0.9} order={order}>
        <ringGeometry args={[inner - rim, 1 + rim, 64]} />
      </Part>
      <Part color={color} opacity={1} order={order + 1}>
        <ringGeometry args={[inner, 1, 64]} />
      </Part>
    </>
  );
}

/* The chip's parts as shares of the ping's radius: the chip on the spot itself, as on the edge marker, inside the standing ring. */
const CHIP_RADIUS = 0.4;
const CHIP_RIM = 0.07;
const DOT_RADIUS = 0.24;
const RIPPLES = Array.from({ length: RIPPLE_COUNT }, (_, index) => index);

/* A chip with a dot in the faction colour inside a standing ring of that colour, with ripples spreading from it. */
function ChipLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const standing = useRef<Group>(null);
  const ripples = useRef<Group>(null);
  useFrame(() => {
    const at = pingAt(pingAge(clock), motion);
    show(standing.current, at.life);
    ripples.current?.children.forEach((part, index) => {
      const ripple = at.ripples[index]!;
      part.visible = ripple.opacity > 0;
      part.scale.setScalar(ripple.scale);
      materialOf(part).opacity = ripple.opacity;
    });
  });
  return (
    <group rotation={FLAT}>
      <group ref={ripples}>
        {RIPPLES.map((index) => (
          <Part key={index} color={color} opacity={0} order={10}>
            <ringGeometry args={[0.93, 1, 64]} />
          </Part>
        ))}
      </group>
      <group ref={standing}>
        <RimmedRing color={color} inner={0.86} order={11} />
        <Part color={RIM} opacity={1} order={13}>
          <circleGeometry args={[CHIP_RADIUS + CHIP_RIM, 48]} />
        </Part>
        <Part color={playUiColors.pingEdgeChip} opacity={1} order={14}>
          <circleGeometry args={[CHIP_RADIUS, 48]} />
        </Part>
        <Part color={color} opacity={1} order={15}>
          <circleGeometry args={[DOT_RADIUS, 32]} />
        </Part>
      </group>
    </group>
  );
}

/* The beacon's column, in shares of the ping's radius: tall enough to stand clear of the pieces round the spot. */
const BEACON_HEIGHT = 7;
const BEACON_WIDTH = 0.32;
const BEACON_CORE = 0.09;
const BEACON_MIDDLE: [number, number, number] = [0, BEACON_HEIGHT / 2, 0];

/* A column of light in the faction colour rising from a ring on the spot and fading upwards; from straight above it is the glowing disc at its foot. */
function BeaconLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const ground = useRef<Group>(null);
  const column = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const { life } = pingAt(age, motion);
    const at = beaconAt(age, motion);
    show(ground.current, life);
    show(column.current, life * at.light);
    column.current?.scale.set(1, Math.max(at.rise, 0.001), 1);
  });
  return (
    <>
      <group ref={ground} rotation={FLAT}>
        <Part color={color} opacity={0.9} order={10} map={glowTexture()}>
          <circleGeometry args={[1.5, 48]} />
        </Part>
        <RimmedRing color={color} inner={0.84} order={11} />
        <SpotDot color={color} radius={0.14} order={13} />
      </group>
      {/* Scaled from its foot, so it rises out of the spot. */}
      <group ref={column}>
        <Part color={color} opacity={0.85} order={15} map={columnTexture()} bothSides position={BEACON_MIDDLE}>
          <cylinderGeometry args={[BEACON_WIDTH, BEACON_WIDTH, BEACON_HEIGHT, 32, 1, true]} />
        </Part>
        {/* A light core, so the column reads as light in a dark faction's colour too. */}
        <Part color={RIM} opacity={0.7} order={16} map={columnTexture()} bothSides position={BEACON_MIDDLE}>
          <cylinderGeometry args={[BEACON_CORE, BEACON_CORE, BEACON_HEIGHT, 16, 1, true]} />
        </Part>
      </group>
    </>
  );
}

/* A teardrop with its point `height` below the middle of its round head. */
function teardrop(radius: number, height: number, middle: number) {
  const tangent = Math.acos(radius / height);
  const from = -Math.PI / 2 + tangent;
  const shape = new Shape();
  shape.moveTo(0, middle - height);
  /* An arc that opens a path draws no line to its own start, so the point's first side is drawn here. */
  shape.lineTo(radius * Math.cos(from), middle + radius * Math.sin(from));
  shape.absarc(0, middle, radius, from, Math.PI - from, false);
  shape.closePath();
  return shape;
}

/* The pin in shares of the ping's radius: its point on the spot, the middle of its head this far above. */
const PIN_HEAD = 0.62;
const PIN_HEIGHT = 1.55;
const PIN_RIM = 1.14;
const PIN_BODY = teardrop(PIN_HEAD, PIN_HEIGHT, PIN_HEIGHT);
const PIN_OUTLINE = teardrop(PIN_HEAD * PIN_RIM, PIN_HEIGHT * PIN_RIM, PIN_HEIGHT);
const PIN_EYE: [number, number, number] = [0, PIN_HEIGHT, 0];

/* A map pin in the faction colour standing with its point on the spot and facing the camera; it drops in, bounces and then bobs over a ring on the spot. */
function PinLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const camera = useThree((state) => state.camera);
  const ground = useRef<Group>(null);
  const pin = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const { life } = pingAt(age, motion);
    show(ground.current, life);
    show(pin.current, life);
    if (pin.current) {
      /* Turned to the camera and lifted along the camera's own up, so it reads as a pin from the seat and from straight above alike. */
      pin.current.quaternion.copy(camera.quaternion);
      pin.current.position.set(0, pinLift(age, motion), 0).applyQuaternion(camera.quaternion);
    }
  });
  return (
    <>
      <group ref={ground} rotation={FLAT}>
        <RimmedRing color={color} inner={0.8} order={10} />
      </group>
      <group ref={pin}>
        <Part color={RIM} opacity={1} order={12}>
          <shapeGeometry args={[PIN_OUTLINE, 24]} />
        </Part>
        <Part color={color} opacity={1} order={13}>
          <shapeGeometry args={[PIN_BODY, 24]} />
        </Part>
        <Part color={RIM} opacity={1} order={14} position={PIN_EYE}>
          <circleGeometry args={[PIN_HEAD * 0.42, 32]} />
        </Part>
      </group>
    </>
  );
}

const SONAR_RINGS = Array.from({ length: SONAR_COUNT }, (_, index) => index);

/* Thin rings in the faction colour sweeping far out from a crisp dot on the spot, again and again. */
function SonarLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const dot = useRef<Group>(null);
  const rings = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    show(dot.current, pingAt(age, motion).life);
    const sweep = sonarAt(age, motion);
    rings.current?.children.forEach((ring, index) => {
      const at = sweep[index]!;
      ring.visible = at.opacity > 0;
      ring.scale.setScalar(at.scale);
      show(ring, at.opacity);
    });
  });
  return (
    <group rotation={FLAT}>
      <group ref={rings}>
        {SONAR_RINGS.map((index) => (
          <group key={index}>
            <Part color={RIM} opacity={0.7} order={10}>
              <ringGeometry args={[0.925, 1.015, 96]} />
            </Part>
            <Part color={color} opacity={1} order={11}>
              <ringGeometry args={[0.94, 1, 96]} />
            </Part>
          </group>
        ))}
      </group>
      <group ref={dot}>
        <SpotDot color={color} radius={0.24} order={12} />
      </group>
    </group>
  );
}

/* A corner bracket whose corner stands at (1, 1), its arms `arm` long and `thick` wide, grown by `grow` on every side. */
function bracket(arm: number, thick: number, grow = 0) {
  const shape = new Shape();
  shape.moveTo(1 + grow, 1 + grow);
  shape.lineTo(1 - arm - grow, 1 + grow);
  shape.lineTo(1 - arm - grow, 1 - thick - grow);
  shape.lineTo(1 - thick - grow, 1 - thick - grow);
  shape.lineTo(1 - thick - grow, 1 - arm - grow);
  shape.lineTo(1 + grow, 1 - arm - grow);
  shape.closePath();
  return shape;
}

const BRACKET = bracket(0.62, 0.16);
const BRACKET_OUTLINE = bracket(0.62, 0.16, 0.05);
const CORNERS = [0, 1, 2, 3].map((corner): [number, number, number] => [0, 0, (corner * Math.PI) / 2]);

/* Four corner brackets in the faction colour closing in on a dot on the spot and locking there, then holding with a slow pulse. */
function ReticleLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const mark = useRef<Group>(null);
  const brackets = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    show(mark.current, pingAt(age, motion).life);
    const at = reticleAt(age, motion);
    brackets.current?.scale.setScalar(at.spread);
    brackets.current?.rotation.set(0, 0, at.turn);
  });
  return (
    <group ref={mark} rotation={FLAT}>
      <group ref={brackets}>
        {CORNERS.map((rotation) => (
          <group key={rotation[2]} rotation={rotation}>
            <Part color={RIM} opacity={1} order={10}>
              <shapeGeometry args={[BRACKET_OUTLINE]} />
            </Part>
            <Part color={color} opacity={1} order={11}>
              <shapeGeometry args={[BRACKET]} />
            </Part>
          </group>
        ))}
      </group>
      <SpotDot color={color} radius={0.16} order={12} />
    </group>
  );
}

/* How far the glow reaches, in shares of the ping's radius; its outline stands at the radius itself. */
const GLOW_REACH = 2.6;

/* A soft glow in the faction colour lying on the table round the spot and breathing, inside a thin outline, with a small dot on the spot itself. */
function GlowLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const glow = useRef<Group>(null);
  const outline = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const { life } = pingAt(age, motion);
    const at = glowAt(age, motion);
    show(glow.current, life * at.strength);
    glow.current?.scale.setScalar(at.scale);
    show(outline.current, life);
  });
  return (
    <group rotation={FLAT}>
      <group ref={glow}>
        <Part color={color} opacity={1} order={10} map={glowTexture()}>
          <circleGeometry args={[GLOW_REACH, 64]} />
        </Part>
      </group>
      <group ref={outline}>
        <RimmedRing color={color} inner={0.9} order={11} />
        <SpotDot color={color} radius={0.12} order={13} />
      </group>
    </group>
  );
}

const LOOKS: Record<PingLook, (props: LookProps) => ReactNode> = {
  chip: ChipLook,
  beacon: BeaconLook,
  pin: PinLook,
  sonar: SonarLook,
  reticle: ReticleLook,
  glow: GlowLook,
};

/** One ping's mark in `look`, drawn round the origin of the group ScenePings places on the spot and sizes for the view. */
export function PingLookMark({ look, ...props }: LookProps & { look: PingLook }) {
  const Look = LOOKS[look];
  return <Look {...props} />;
}
