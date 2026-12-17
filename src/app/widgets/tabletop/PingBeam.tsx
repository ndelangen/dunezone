/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { rendererColors } from '@shared/play/assetColors';
import { playUiColors, withAlpha } from '@shared/uiPalette';
import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { AdditiveBlending, CanvasTexture, NormalBlending, Vector3 } from 'three';
import type { Group, Mesh, MeshBasicMaterial, Object3D, Texture } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ignoreRaycast } from './ignoreRaycast';
import { pingAt, RIPPLE_COUNT } from './pingLife';

/*
 * The ping where it landed (#3046), drawn in shares of the ping's radius inside the mark ScenePings places and sizes.
 * The halo, the glow on the spot and the ripples are in the pinger's faction colour;
 * the light parts are chrome, as on the edge marker, and keep a dark faction's ping plain on any part of the table.
 */
export const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const RIM = playUiColors.pingEdgeRim;

/** When the ping's mark first drew; the ping's age is read from it. */
export type PingClock = RefObject<number | null>;

/** How long ago the ping landed, in ms, counted from the first frame that drew it. */
export function pingAge(clock: PingClock) {
  const now = performance.now();
  clock.current ??= now;
  return now - clock.current;
}

/* One part of the ping; `opacity` is what it shows at full strength, kept on the mesh for the frame that fades it. */
export function Part({
  color,
  opacity,
  order,
  map,
  additive = false,
  children,
  ...mesh
}: {
  color: string;
  opacity: number;
  order: number;
  map?: Texture;
  /* Adds its light to what is behind it instead of covering it. */
  additive?: boolean;
  children: ReactNode;
  position?: [number, number, number];
  /* False for geometry rewritten each frame, whose bounds three.js would measure once, at whatever size it first had. */
  frustumCulled?: boolean;
}) {
  return (
    <mesh raycast={ignoreRaycast} renderOrder={order} userData={{ opacity }} {...mesh}>
      {children}
      <meshBasicMaterial
        color={color}
        {...(map ? { map } : {})}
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
export function show(group: Object3D | null, strength: number) {
  group?.traverse((part) => {
    if ('material' in part) {
      materialOf(part).opacity = (part.userData.opacity as number) * strength;
    }
  });
}

/* Kept for the page's lifetime: a small fade, white so the material's colour tints it. */
let glowFade: CanvasTexture | undefined;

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
export function glowTexture() {
  glowFade ??= fadeTexture((context, size) => {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, rendererColors.white);
    gradient.addColorStop(0.5, withAlpha(rendererColors.white, 0.75));
    gradient.addColorStop(1, withAlpha(rendererColors.white, 0));
    return gradient;
  });
  return glowFade;
}

/*
 * The beam is one flat sheet turned to the camera and painted with a soft fade, never a cylinder:
 * a cylinder's flat-shaded sides read as a translucent slab, where the sheet is brightest down its middle and gone at its sides, so it reads as one shaft of light.
 * The colour sheet covers what is behind it, so a dark faction's beam still shows over pale sand; only the light core adds.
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
/* A wide sheet's lowest part melts into the glow on the ground, so its bottom edge never shows as a line across it. */
const foot = (along: number) => smooth(0, 0.18, along);

const SHEETS = {
  /* Bright for most of its height, then gone at the top. */
  core: (across, along) => bell(across) * (1 - smooth(0.35, 1, along)),
  /* The same run upwards, but fuller across: the colour round the core. */
  halo: (across, along) => bell(across) ** 0.75 * (1 - smooth(0.35, 1, along)) * foot(along),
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

/* The ping's parts, in shares of its radius: the beam stands about three stacked troop towers tall, so little of it runs up behind the chrome over the table. */
const BEAM_HEIGHT = 3.2;
const HALO_REACH = 0.5;
const CORE_REACH = 0.09;
const TIP_RADIUS = 0.42;
const GROUND_RADIUS = 1.2;
const STRIKE_RADIUS = 0.55;
/* The light on the spot keeps this much of its strength while the beam stands, and the strike adds the rest and spreads it this much wider. */
const STRIKE_STEADY = 0.4;
const STRIKE_SPREAD = 0.7;
const RIPPLES = Array.from({ length: RIPPLE_COUNT }, (_, index) => index);

/**
 * A ping where it landed (#3046): a thin beam of light, a bright core inside a halo in the pinger's faction colour, comes down onto the spot and strikes it with a flash.
 * It stands a moment, then thins and fades off the ground, while ripples in that colour spread from where it struck.
 * With Reduce motion the beam stands still on its lit spot for the same time and fades.
 */
export function PingBeam({ color, clock }: { color: string; clock: PingClock }) {
  const motion = useMotionAllowed();
  const ground = useRef<Group>(null);
  const strike = useRef<Group>(null);
  const ripples = useRef<Group>(null);
  const beam = useRef<Group>(null);
  const tip = useRef<Group>(null);
  useFrame(() => {
    const at = pingAt(pingAge(clock), motion);
    show(ground.current, at.ground);
    show(strike.current, at.ground * STRIKE_STEADY + at.flash * (1 - STRIKE_STEADY));
    strike.current?.scale.setScalar(1 + STRIKE_SPREAD * at.flash);
    ripples.current?.children.forEach((part, index) => {
      const ripple = at.ripples[index]!;
      part.visible = ripple.opacity > 0;
      part.scale.setScalar(ripple.scale);
      materialOf(part).opacity = ripple.opacity;
    });
    /* Lit from the light front up while it comes down, and from its foot up once that leaves the ground. */
    const base = Math.max(at.front, at.lift);
    show(beam.current, at.light);
    beam.current?.position.set(0, base * BEAM_HEIGHT, 0);
    beam.current?.scale.set(at.width, Math.max(1 - at.front, 0.001), 1);
    show(tip.current, at.tip);
    tip.current?.position.set(0, at.front * BEAM_HEIGHT, 0);
  });
  return (
    <>
      <group rotation={FLAT}>
        <group ref={ripples}>
          {RIPPLES.map((index) => (
            <Part key={index} color={color} opacity={0} order={10}>
              <ringGeometry args={[0.9, 1, 64]} />
            </Part>
          ))}
        </group>
        <group ref={ground}>
          <Part color={color} opacity={1} order={11} map={glowTexture()}>
            <circleGeometry args={[GROUND_RADIUS, 48]} />
          </Part>
        </group>
        <group ref={strike}>
          <Part color={RIM} opacity={1} order={12} map={glowTexture()} additive>
            <circleGeometry args={[STRIKE_RADIUS, 48]} />
          </Part>
        </group>
      </group>
      <Upright>
        <group ref={beam}>
          <Sheet color={color} opacity={1} order={15} map={sheet('halo')} reach={HALO_REACH} height={BEAM_HEIGHT} />
          <Sheet
            color={RIM}
            opacity={0.7}
            order={16}
            map={sheet('core')}
            additive
            reach={CORE_REACH}
            height={BEAM_HEIGHT}
          />
        </group>
        <group ref={tip}>
          <Part color={RIM} opacity={1} order={17} map={glowTexture()} additive>
            <circleGeometry args={[TIP_RADIUS, 32]} />
          </Part>
        </group>
      </Upright>
    </>
  );
}
