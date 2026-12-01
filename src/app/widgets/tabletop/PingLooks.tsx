/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { rendererColors } from '@shared/play/assetColors';
import { playUiColors, withAlpha } from '@shared/uiPalette';
import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { AdditiveBlending, CanvasTexture, DoubleSide, FrontSide, NormalBlending, Shape, Vector3 } from 'three';
import type { Group, Mesh, MeshBasicMaterial, Object3D, Texture } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ignoreRaycast } from './ignoreRaycast';
import {
  beaconAt,
  flareAt,
  glowAt,
  pingAt,
  pinLift,
  PULSE_COUNT,
  pulseAt,
  reticleAt,
  RIPPLE_COUNT,
  shaftRise,
  SHORT_SPAN,
  SONAR_COUNT,
  sonarAt,
  spotlightAt,
} from './pingLife';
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
  additive = false,
  children,
  ...mesh
}: {
  color: string;
  opacity: number;
  order: number;
  map?: Texture;
  bothSides?: boolean;
  /* Adds its light to what is behind it instead of covering it. */
  additive?: boolean;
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
        blending={additive ? AdditiveBlending : NormalBlending}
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

/*
 * The beacon's variations (#3046, round 3).
 * A column here is one flat sheet turned to the camera and painted with a soft fade, never a cylinder:
 * a cylinder's flat-shaded sides read as a translucent slab, where the sheet is brightest down its middle and gone at its sides, so it reads as one shaft of light.
 * The colour sheet covers what is behind it, so a dark faction's column still shows over pale sand; only the light core adds.
 */
type Fade = (across: number, along: number) => number;

/* A white sheet whose strength at each point is `fade(across, along)`: `across` runs -1 to 1 over its width, `along` 0 at the foot to 1 at the top. */
function sheetTexture(fade: Fade) {
  const width = 64;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  image.data.fill(255);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const strength = fade(((column + 0.5) / width) * 2 - 1, 1 - (row + 0.5) / height);
      image.data[(row * width + column) * 4 + 3] = Math.round(255 * Math.min(Math.max(strength, 0), 1));
    }
  }
  context.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

/* Full down the middle and gone at the sides, with no edge between. */
const bell = (across: number) => (Math.abs(across) < 1 ? (1 - across ** 2) ** 2 : 0);
const smooth = (from: number, to: number, value: number) => {
  const share = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return share * share * (3 - 2 * share);
};
/* A wide sheet's lowest part melts into the mark on the ground, so its bottom edge never shows as a line across the ring. */
const foot = (along: number) => smooth(0, 0.18, along);

const SHEETS = {
  /* Bright for most of its height, then gone at the top. */
  beam: (across, along) => bell(across) * (1 - smooth(0.35, 1, along)),
  /* The same run upwards, but fuller across: the colour round a beam's core. */
  halo: (across, along) => bell(across) ** 0.75 * (1 - smooth(0.35, 1, along)) * foot(along),
  /* Strongest at the foot and thinning steadily to nothing at the top. */
  pillar: (across, along) => bell(across) ** 0.75 * (1 - along) ** 1.2 * foot(along),
  /* A bright head with a tail thinning out below it. */
  flare: (across, along) => bell(across) * smooth(0, 0.65, along) * (1 - smooth(0.85, 1, along)),
  /* A cone of light from a narrow top down to the full width at the foot, fainter towards the lamp and melting into the pool it lights. */
  cone: (across, along) => bell(across / (1 - 0.82 * along)) * (1 - along) ** 0.9 * smooth(0, 0.18, along),
} satisfies Record<string, Fade>;

/* Kept for the page's lifetime, painted when first drawn. */
const sheets = new Map<keyof typeof SHEETS, CanvasTexture>();

function sheet(name: keyof typeof SHEETS) {
  let texture = sheets.get(name);
  if (!texture) {
    texture = sheetTexture(SHEETS[name]);
    sheets.set(name, texture);
  }
  return texture;
}

const stands = new Vector3();

/* Turns what stands in it about its own upright to face the camera, so a sheet of light is a column from every side; from straight above it is edge-on, and the mark on the ground is what shows. */
function Upright({ children }: { children: ReactNode }) {
  const camera = useThree((state) => state.camera);
  const turned = useRef<Group>(null);
  useFrame(() => {
    if (turned.current) {
      turned.current.getWorldPosition(stands);
      turned.current.rotation.y = Math.atan2(camera.position.x - stands.x, camera.position.z - stands.z);
    }
  });
  return <group ref={turned}>{children}</group>;
}

/* One sheet of light standing on the spot, `reach` to either side and `height` tall. */
function Sheet({
  reach,
  height,
  ...part
}: {
  color: string;
  opacity: number;
  order: number;
  map: Texture;
  additive?: boolean;
  reach: number;
  height: number;
}) {
  return (
    <Part {...part} position={[0, height / 2, 0]}>
      <planeGeometry args={[reach * 2, height]} />
    </Part>
  );
}

/* The mark every variation leaves on the spot: a soft glow under a ring in the faction colour, with a dot on the spot itself. */
function ShaftFoot({ color, glow = 0.9 }: { color: string; glow?: number }) {
  return (
    <>
      <Part color={color} opacity={glow} order={10} map={glowTexture()}>
        <circleGeometry args={[1.5, 48]} />
      </Part>
      <RimmedRing color={color} inner={0.84} order={11} />
      <SpotDot color={color} radius={0.14} order={13} />
    </>
  );
}

/* How tall the columns stand, in shares of the ping's radius: about three stacked troop towers, half the beacon, so less of one runs up behind the chrome over the table. */
const SHAFT_HEIGHT = 3.2;

/* A thin bright beam: a narrow core of light inside a soft halo in the faction colour, over a bright ring on the spot. */
function BeamLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const mark = useRef<Group>(null);
  const beam = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    show(mark.current, pingAt(age, motion, SHORT_SPAN).life);
    beam.current?.scale.set(1, Math.max(shaftRise(age, motion), 0.001), 1);
  });
  return (
    <group ref={mark}>
      <group rotation={FLAT}>
        <ShaftFoot color={color} glow={1} />
      </group>
      <Upright>
        <group ref={beam}>
          <Sheet color={color} opacity={1} order={15} map={sheet('halo')} reach={0.5} height={SHAFT_HEIGHT} />
          <Sheet color={RIM} opacity={0.7} order={16} map={sheet('beam')} additive reach={0.09} height={SHAFT_HEIGHT} />
        </group>
      </Upright>
    </group>
  );
}

const FLARE_HEIGHT = 3.6;

/* A flare: a shaft shoots up out of the spot, lets go of the ground and goes out from the bottom up; the ring it leaves on the spot fades last. */
function FlareLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const ground = useRef<Group>(null);
  const shaft = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const { life } = pingAt(age, motion, SHORT_SPAN);
    const at = flareAt(age, motion);
    show(ground.current, life);
    show(shaft.current, life * at.light);
    shaft.current?.position.set(0, at.foot * FLARE_HEIGHT, 0);
    shaft.current?.scale.set(1, Math.max(at.top - at.foot, 0.001), 1);
  });
  return (
    <>
      <group ref={ground} rotation={FLAT}>
        <ShaftFoot color={color} />
      </group>
      <Upright>
        <group ref={shaft}>
          <Sheet color={color} opacity={1} order={15} map={sheet('flare')} reach={0.5} height={FLARE_HEIGHT} />
          <Sheet color={RIM} opacity={0.7} order={16} map={sheet('flare')} additive reach={0.1} height={FLARE_HEIGHT} />
        </group>
      </Upright>
    </>
  );
}

const SPOTLIGHT_HEIGHT = 4;

/* A spotlight: a cone of light in the faction colour falls from above onto the spot and lights a pool on the table; it comes on wide and closes onto the spot. */
function SpotlightLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const mark = useRef<Group>(null);
  const cone = useRef<Group>(null);
  const pool = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const at = spotlightAt(age, motion);
    show(mark.current, pingAt(age, motion, SHORT_SPAN).life * at.light);
    cone.current?.scale.set(at.spread, 1, 1);
    pool.current?.scale.setScalar(at.spread);
  });
  return (
    <group ref={mark}>
      <group ref={pool} rotation={FLAT}>
        <Part color={color} opacity={1} order={10} map={glowTexture()}>
          <circleGeometry args={[1.6, 48]} />
        </Part>
        <RimmedRing color={color} inner={0.88} order={11} />
        {/* The pool is lit: the light adds to the table inside the ring. */}
        <Part color={RIM} opacity={0.2} order={13} map={glowTexture()} additive>
          <circleGeometry args={[0.95, 48]} />
        </Part>
      </group>
      <Upright>
        <group ref={cone}>
          <Sheet color={color} opacity={0.9} order={15} map={sheet('cone')} reach={1} height={SPOTLIGHT_HEIGHT} />
          <Sheet
            color={RIM}
            opacity={0.2}
            order={16}
            map={sheet('cone')}
            additive
            reach={0.45}
            height={SPOTLIGHT_HEIGHT}
          />
        </group>
      </Upright>
    </group>
  );
}

const PULSES = Array.from({ length: PULSE_COUNT }, (_, index) => index);

/* A pulse beam: a column in the faction colour flashes twice and settles, and each flash sends a ripple out from the ring at its foot. */
function PulseLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const ground = useRef<Group>(null);
  const ripples = useRef<Group>(null);
  const column = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    const { life } = pingAt(age, motion, SHORT_SPAN);
    const at = pulseAt(age, motion);
    show(ground.current, life);
    show(column.current, life * at.light);
    column.current?.scale.set(1, Math.max(shaftRise(age, motion), 0.001), 1);
    ripples.current?.children.forEach((part, index) => {
      const ripple = at.ripples[index]!;
      part.visible = ripple.opacity > 0;
      part.scale.setScalar(ripple.scale * 1.5);
      materialOf(part).opacity = ripple.opacity;
    });
  });
  return (
    <>
      <group rotation={FLAT}>
        <group ref={ripples}>
          {PULSES.map((index) => (
            <Part key={index} color={color} opacity={0} order={9}>
              <ringGeometry args={[0.93, 1, 64]} />
            </Part>
          ))}
        </group>
        <group ref={ground}>
          <ShaftFoot color={color} />
        </group>
      </group>
      <Upright>
        <group ref={column}>
          <Sheet color={color} opacity={1} order={15} map={sheet('halo')} reach={0.62} height={SHAFT_HEIGHT} />
          <Sheet color={RIM} opacity={0.6} order={16} map={sheet('beam')} additive reach={0.14} height={SHAFT_HEIGHT} />
        </group>
      </Upright>
    </>
  );
}

/* A soft pillar: a wider column, full in the faction colour at its foot and thinning to nothing at the top, over a gentle glow and ring; the beacon, tidied. */
function PillarLook({ color, clock }: LookProps) {
  const motion = useMotionAllowed();
  const mark = useRef<Group>(null);
  const pillar = useRef<Group>(null);
  useFrame(() => {
    const age = pingAge(clock);
    show(mark.current, pingAt(age, motion, SHORT_SPAN).life);
    pillar.current?.scale.set(1, Math.max(shaftRise(age, motion), 0.001), 1);
  });
  return (
    <group ref={mark}>
      <group rotation={FLAT}>
        <ShaftFoot color={color} glow={0.7} />
      </group>
      <Upright>
        <group ref={pillar}>
          <Sheet color={color} opacity={1} order={15} map={sheet('pillar')} reach={0.72} height={SHAFT_HEIGHT} />
          <Sheet
            color={RIM}
            opacity={0.25}
            order={16}
            map={sheet('pillar')}
            additive
            reach={0.16}
            height={SHAFT_HEIGHT}
          />
        </group>
      </Upright>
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
  beam: BeamLook,
  flare: FlareLook,
  spotlight: SpotlightLook,
  pulse: PulseLook,
  pillar: PillarLook,
};

/** One ping's mark in `look`, drawn round the origin of the group ScenePings places on the spot and sizes for the view. */
export function PingLookMark({ look, ...props }: LookProps & { look: PingLook }) {
  const Look = LOOKS[look];
  return <Look {...props} />;
}
