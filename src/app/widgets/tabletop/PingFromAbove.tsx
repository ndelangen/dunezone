/* @jsxImportSource ./three-jsx */
import { useFrame } from '@react-three/fiber/webgpu';
import { playUiColors } from '@shared/uiPalette';
import { useRef } from 'react';
import { Vector3 } from 'three';
import type { Camera, Group, Mesh, Object3D } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { FLAT, glowTexture, Part, pingAge, show } from './PingBeam';
import type { PingClock } from './PingBeam';
import { PING_HOLD_MS, pingAt } from './pingLife';

/*
 * The ping seen from straight above (#3046), where the beam is end-on and would show only its flash and glow.
 * A thin ring in the faction colour closes onto the spot as the light comes down, and a small faction dot with a bright point at its centre stands where it struck.
 * It keeps the beam's beats, read from the same `pingAt`, but stands a little longer, and one thin ripple spreads from the strike.
 * Faction colour sits between a dark edge and a light one, both chrome, so a faction close to the sand in tone still shows.
 * With Reduce motion it appears where it lands, holds and fades.
 */
const LIGHT = playUiColors.pingEdgeRim;
const DARK = playUiColors.pingEdgeChip;
/* The camera counts as looking from above once its line of sight is within this angle of straight down, in radians:
 * between the top-down camera's 0.02 and the perspective camera's steepest tilt of 0.2, where the beam still reads as a column. */
const FROM_ABOVE = Math.cos(0.1);
/* The dot stands this much longer than the beam does. */
const HOLD_MS = PING_HOLD_MS + 200;

const sight = new Vector3();

/** Whether `camera` looks straight down, where a ping takes its look from above instead of the beam. */
export function seenFromAbove(camera: Camera) {
  return camera.getWorldDirection(sight).y < -FROM_ABOVE;
}

type Look = Readonly<{ color: string; clock: PingClock }>;

/* The arrival's fade-in: there within the first third of the descent, and at once under Reduce motion, where the ping's own strength brings it in. */
const arriving = (ms: number, front: number) => (ms < 0 ? 0 : Math.min((1 - front) * 3, 1));

/* One band of a ring drawn round a radius set each frame: it runs from `from` to `to` of that radius, inwards below 0 and outwards above. */
const RING_SEGMENTS = 64;

function Band({ from, to, ...part }: { from: number; to: number; color: string; opacity: number; order: number }) {
  return (
    <group userData={{ inner: from, outer: to }}>
      <Part {...part} frustumCulled={false}>
        <ringGeometry args={[0, 2, RING_SEGMENTS, 1]} />
      </Part>
    </group>
  );
}

/*
 * A ring in the faction colour, `width` thick, with a dark line outside it, and inside it too unless it is `filled`, where what stands in it sets it off.
 * No band lies over another, so the ring keeps its colours as it fades.
 */
function Ring({
  color,
  width,
  edge,
  filled = false,
}: {
  color: string;
  width: number;
  edge: number;
  filled?: boolean;
}) {
  const half = width / 2;
  return (
    <>
      <Band color={DARK} opacity={edge} order={15} from={half} to={half + EDGE} />
      <Band color={color} opacity={1} order={15} from={-half} to={half} />
      {!filled && <Band color={DARK} opacity={edge} order={15} from={-half - EDGE} to={-half} />}
    </>
  );
}

/* Draws every band of the rings under `ring` round `radius`: a ring scaled instead would thicken as it grows, and these stay the same thin line at any size. */
function ringAt(ring: Object3D | null, radius: number) {
  ring?.children.forEach((band) => {
    const { inner, outer } = band.userData as { inner: number; outer: number };
    const position = (band.children[0] as Mesh).geometry.getAttribute('position');
    /* The geometry lists its inner circle first, then its outer one. */
    for (let index = 0; index < position.count; index++) {
      const reach = Math.max(radius + (index <= RING_SEGMENTS ? inner : outer), 0);
      const turn = ((index % (RING_SEGMENTS + 1)) / RING_SEGMENTS) * Math.PI * 2;
      position.setXY(index, reach * Math.cos(turn), reach * Math.sin(turn));
    }
    position.needsUpdate = true;
  });
}

/* The dark line either side of a ring: about a pixel from top-down. */
const EDGE = 0.022;
/* The ripples of `pingAt` spread this far, in shares of the ping's radius. */
const RIPPLE_SPREADS = 1.6;

/* Every length is a share of the ping's radius. */
const RING_FROM = 1.2;
const RING_LANDS = 0.25;
const RING_WIDTH = 0.07;
const DOT = 0.23;
const POINT = 0.085;
const SHADE = 0.45;
const FLASH = 0.36;
const RIPPLE_REACH = 1;
const RIPPLE_WIDTH = 0.045;

/** A ping where it landed, seen from straight above: the ring keeps one thin line all the way in, and so does the ripple all the way out. */
export function PingFromAbove({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const ring = useRef<Group>(null);
  const held = useRef<Group>(null);
  const ripple = useRef<Group>(null);
  const strike = useRef<Group>(null);
  useFrame(() => {
    const ms = pingAge(clock);
    const at = pingAt(ms, motion, HOLD_MS);
    show(ring.current, arriving(ms, at.front) * at.light);
    ringAt(ring.current, RING_LANDS + (RING_FROM - RING_LANDS) * at.front ** 1.5);
    show(held.current, at.ground);
    held.current?.scale.setScalar(1 + 0.25 * at.flash);
    const { scale, opacity } = at.ripples[0]!;
    if (ripple.current) {
      ripple.current.visible = opacity > 0;
    }
    ringAt(ripple.current, (scale * RIPPLE_REACH) / RIPPLE_SPREADS);
    show(ripple.current, opacity);
    show(strike.current, at.flash);
    strike.current?.scale.setScalar(1 + 0.5 * at.flash);
  });
  return (
    <group rotation={FLAT}>
      <group ref={ripple}>
        <Ring color={color} width={RIPPLE_WIDTH} edge={0.4} />
      </group>
      <group ref={held}>
        <Part color={DARK} opacity={0.4} order={11} map={glowTexture()}>
          <circleGeometry args={[SHADE, 48]} />
        </Part>
        <Part color={color} opacity={1} order={13}>
          <ringGeometry args={[POINT, DOT, 48]} />
        </Part>
        <Part color={LIGHT} opacity={1} order={14}>
          <circleGeometry args={[POINT, 32]} />
        </Part>
      </group>
      <group ref={ring}>
        <Ring color={color} width={RING_WIDTH} edge={0.85} filled />
      </group>
      <group ref={strike}>
        <Part color={LIGHT} opacity={1} order={18} map={glowTexture()}>
          <circleGeometry args={[FLASH, 48]} />
        </Part>
      </group>
    </group>
  );
}
