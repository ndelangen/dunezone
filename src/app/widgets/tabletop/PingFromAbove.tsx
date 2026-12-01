/* @jsxImportSource ./three-jsx */
import { useFrame } from '@react-three/fiber/webgpu';
import { playUiColors } from '@shared/uiPalette';
import { useRef } from 'react';
import { Vector3 } from 'three';
import type { Camera, Group, Mesh, Object3D } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { FLAT, glowTexture, Part, pingAge, show } from './PingBeam';
import type { PingClock } from './PingBeam';
import { pingAt, RIPPLE_COUNT } from './pingLife';
import { topDownPingLook } from './pingTopDownLook';
import type { TopDownPingLook } from './pingTopDownLook';

/*
 * Temporary, for review (#3046): looks for the ping seen from straight above, where the beam is end-on and only its flash, glow and ripples show.
 * Converge was picked: a ring in the faction colour closes onto the spot. It read too large, so it stays as the reference beside four smaller, lighter takes.
 * Each keeps the beam's beats, read from the same `pingAt`: it arrives while the light front comes down, strikes, holds, lets go, and the ripples spread from the strike.
 * Faction colour sits between a dark edge and a light one, both chrome, so a faction close to the sand in tone still shows.
 * With Reduce motion each appears where it lands, holds and fades.
 */
const LIGHT = playUiColors.pingEdgeRim;
const DARK = playUiColors.pingEdgeChip;
const RIPPLES = Array.from({ length: RIPPLE_COUNT }, (_, index) => index);
/* The camera counts as looking from above once its line of sight is this close to straight down. */
const FROM_ABOVE = 0.97;

const sight = new Vector3();

/** The look a story picked for pings from above, while `camera` looks straight down; otherwise none, and the ping is the beam. */
export function pingLookFromAbove(camera: Camera): TopDownPingLook | null {
  const look = topDownPingLook();
  return look && camera.getWorldDirection(sight).y < -FROM_ABOVE ? look : null;
}

type Look = Readonly<{ color: string; clock: PingClock }>;

/* The arrival's fade-in: there within the first third of the descent, and at once under Reduce motion, where the ping's own strength brings it in. */
const arriving = (ms: number, front: number) => (ms < 0 ? 0 : Math.min((1 - front) * 3, 1));

/* What every look shares with the beam: the ripples from the strike, and the burst of light on the spot. */
function Struck({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const ripples = useRef<Group>(null);
  const strike = useRef<Group>(null);
  useFrame(() => {
    const at = pingAt(pingAge(clock), motion);
    ripples.current?.children.forEach((part, index) => {
      const ripple = at.ripples[index]!;
      part.visible = ripple.opacity > 0;
      part.scale.setScalar(ripple.scale);
      show(part, ripple.opacity);
    });
    show(strike.current, at.flash);
    strike.current?.scale.setScalar(1 + 0.7 * at.flash);
  });
  return (
    <>
      <group ref={ripples}>
        {RIPPLES.map((index) => (
          <group key={index}>
            <Part color={DARK} opacity={0.45} order={9}>
              <ringGeometry args={[0.87, 1.03, 64]} />
            </Part>
            <Part color={color} opacity={1} order={10}>
              <ringGeometry args={[0.9, 1, 64]} />
            </Part>
          </group>
        ))}
      </group>
      <group ref={strike}>
        <Part color={LIGHT} opacity={1} order={18} map={glowTexture()}>
          <circleGeometry args={[0.7, 48]} />
        </Part>
      </group>
    </>
  );
}

/* The dot the converging ring closes onto, and how far out the ring starts, in shares of the ping's radius. */
const DOT_RADIUS = 0.5;
const RING_FROM = 2.4;

/* A ring in the faction colour closes onto the spot as the light comes down, and a solid dot stands where it struck. */
function Converge({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const ring = useRef<Group>(null);
  const dot = useRef<Group>(null);
  useFrame(() => {
    const ms = pingAge(clock);
    const at = pingAt(ms, motion);
    /* The ring is the dot's rim once it lands, and leaves with it. */
    show(ring.current, arriving(ms, at.front) * at.light);
    ring.current?.scale.setScalar(DOT_RADIUS + (RING_FROM - DOT_RADIUS) * at.front ** 1.5);
    show(dot.current, at.ground);
    dot.current?.scale.setScalar(1 + 0.35 * at.flash);
  });
  return (
    <group rotation={FLAT}>
      <group ref={dot}>
        <Part color={DARK} opacity={0.55} order={11} map={glowTexture()}>
          <circleGeometry args={[DOT_RADIUS * 2.6, 48]} />
        </Part>
        <Part color={LIGHT} opacity={1} order={12}>
          <circleGeometry args={[DOT_RADIUS * 0.78, 48]} />
        </Part>
        <Part color={color} opacity={1} order={13}>
          <circleGeometry args={[DOT_RADIUS * 0.6, 48]} />
        </Part>
      </group>
      <group ref={ring}>
        <Part color={DARK} opacity={0.7} order={14}>
          <ringGeometry args={[0.7, 1.24, 64]} />
        </Part>
        <Part color={color} opacity={1} order={15}>
          <ringGeometry args={[0.78, 1.16, 64]} />
        </Part>
      </group>
      <Struck color={color} clock={clock} />
    </group>
  );
}

/* One band of a ring drawn round a radius set each frame: it runs from `from` to `to` of that radius, inwards below 0 and outwards above. */
const RING_SEGMENTS = 64;

function Band({ from, to, ...part }: { from: number; to: number; color: string; opacity: number; order: number }) {
  return (
    <group userData={{ inner: from, outer: to }}>
      <Part {...part}>
        {/* Spans every size the ring takes, so it is never taken for out of view. */}
        <ringGeometry args={[0, 2, RING_SEGMENTS, 1]} />
      </Part>
    </group>
  );
}

/*
 * A ring in the faction colour, `width` thick, with a dark line outside it, and inside it too unless it is `filled`, where what stands in it sets it off; `lit` puts a light line inside it.
 * No band lies over another, so the ring keeps its colours as it fades.
 */
function Ring({
  color,
  width,
  edge,
  lit = 0,
  filled = false,
}: {
  color: string;
  width: number;
  edge: number;
  lit?: number;
  filled?: boolean;
}) {
  const half = width / 2;
  return (
    <>
      <Band color={DARK} opacity={edge} order={15} from={half} to={half + EDGE} />
      <Band color={color} opacity={1} order={15} from={-half} to={half} />
      {lit > 0 && <Band color={LIGHT} opacity={1} order={15} from={-half - lit} to={-half} />}
      {!filled && <Band color={DARK} opacity={edge} order={15} from={-half - lit - EDGE} to={-half - lit} />}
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

/* Every length is a share of the ping's radius. */
type Refined = Readonly<{
  /* The ring: where it starts, where it lands, and how thick its colour is. */
  from: number;
  lands: number;
  width: number;
  /* A light line inside the ring, for a ring that stands with nothing in it. */
  lit: number;
  /* What stands in the ring once it lands: a light disc out to `light`, the faction colour out to `faction`, and a bright point out to `point`; 0 leaves one out. */
  light: number;
  faction: number;
  point: number;
  /* The soft dark under it all, and the strike's burst of light. */
  shade: number;
  flash: number;
  /* How many ripples leave, how far the first gets, and how thick each is. */
  ripples: number;
  reach: number;
  ripple: number;
}>;

/* The dark line either side of a ring: about a pixel from top-down. */
const EDGE = 0.022;
/* The ripples of `pingAt` spread this far, in shares of the ping's radius. */
const RIPPLE_SPREADS = 1.6;

const REFINED = {
  /* A thin crisp ring closes onto a small faction dot in a light band. */
  'converge-crisp': {
    from: 1.5,
    lands: 0.3,
    width: 0.075,
    lit: 0,
    light: 0.27,
    faction: 0.18,
    point: 0,
    shade: 0.6,
    flash: 0.42,
    ripples: 2,
    reach: 1.2,
    ripple: 0.05,
  },
  /* Nothing stands in it: the ring closes to a small tight ring, lit on its inside. */
  'converge-ring': {
    from: 1.5,
    lands: 0.3,
    width: 0.1,
    lit: 0.035,
    light: 0,
    faction: 0,
    point: 0,
    shade: 0.55,
    flash: 0.42,
    ripples: 2,
    reach: 1.05,
    ripple: 0.05,
  },
  /* The smallest: the ring closes into a solid faction dot with a bright point at its centre, and one ripple leaves. */
  'converge-point': {
    from: 1.2,
    lands: 0.25,
    width: 0.07,
    lit: 0,
    light: 0,
    faction: 0.23,
    point: 0.085,
    shade: 0.45,
    flash: 0.36,
    ripples: 1,
    reach: 1,
    ripple: 0.045,
  },
} satisfies Partial<Record<TopDownPingLook, Refined>>;

/* Converge drawn finer: the ring keeps one thin line all the way in, and so do the ripples all the way out. */
function RefinedConverge({ color, clock, look }: Look & { look: Refined }) {
  const motion = useMotionAllowed();
  const ring = useRef<Group>(null);
  const held = useRef<Group>(null);
  const ripples = useRef<Group>(null);
  const strike = useRef<Group>(null);
  useFrame(() => {
    const ms = pingAge(clock);
    const at = pingAt(ms, motion);
    show(ring.current, arriving(ms, at.front) * at.light);
    ringAt(ring.current, look.lands + (look.from - look.lands) * at.front ** 1.5);
    show(held.current, at.ground);
    held.current?.scale.setScalar(1 + 0.25 * at.flash);
    ripples.current?.children.forEach((ripple, index) => {
      const { scale, opacity } = at.ripples[index]!;
      ripple.visible = opacity > 0;
      ringAt(ripple, (scale * look.reach) / RIPPLE_SPREADS);
      show(ripple, opacity);
    });
    show(strike.current, at.flash);
    strike.current?.scale.setScalar(1 + 0.5 * at.flash);
  });
  return (
    <group rotation={FLAT}>
      <group ref={ripples}>
        {RIPPLES.slice(0, look.ripples).map((index) => (
          <group key={index}>
            <Ring color={color} width={look.ripple} edge={0.4} />
          </group>
        ))}
      </group>
      <group ref={held}>
        <Part color={DARK} opacity={0.4} order={11} map={glowTexture()}>
          <circleGeometry args={[look.shade, 48]} />
        </Part>
        {look.light > 0 && (
          <Part color={LIGHT} opacity={1} order={12}>
            <ringGeometry args={[look.faction, look.light, 48]} />
          </Part>
        )}
        {look.faction > 0 && (
          <Part color={color} opacity={1} order={13}>
            <ringGeometry args={[look.point, look.faction, 48]} />
          </Part>
        )}
        {look.point > 0 && (
          <Part color={LIGHT} opacity={1} order={14}>
            <circleGeometry args={[look.point, 32]} />
          </Part>
        )}
      </group>
      <group ref={ring}>
        <Ring color={color} width={look.width} edge={0.85} lit={look.lit} filled={look.faction > 0} />
      </group>
      <group ref={strike}>
        <Part color={LIGHT} opacity={1} order={18} map={glowTexture()}>
          <circleGeometry args={[look.flash, 48]} />
        </Part>
      </group>
    </group>
  );
}

/* The whole of the reference at this share of its size: start, ring, dot and ripples alike. */
const COMPACT = 0.6;

/** A ping where it landed, seen from straight above, in the look a story picked. */
export function PingFromAbove({ look, color, clock }: Look & { look: TopDownPingLook }) {
  if (look === 'converge') {
    return <Converge color={color} clock={clock} />;
  }
  if (look === 'converge-compact') {
    return (
      <group scale={COMPACT}>
        <Converge color={color} clock={clock} />
      </group>
    );
  }
  return <RefinedConverge color={color} clock={clock} look={REFINED[look]} />;
}
