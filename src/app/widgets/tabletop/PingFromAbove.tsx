/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { playUiColors } from '@shared/uiPalette';
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Vector3 } from 'three';
import type { Camera, Group } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { BEAM_HEIGHT, CORE_REACH, FLAT, glowTexture, Part, pingAge, sheet, Sheet, show, TIP_RADIUS } from './PingBeam';
import type { PingClock } from './PingBeam';
import { pingAt, RIPPLE_COUNT } from './pingLife';
import { topDownPingLook } from './pingTopDownLook';
import type { TopDownPingLook } from './pingTopDownLook';

/*
 * Temporary, for review (#3046): four looks for the ping seen from straight above, where the beam is end-on and only its flash, glow and ripples show.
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

/* The streak is the beam leaned this far over, so this much of its height shows from above. */
const STREAK_LENGTH = BEAM_HEIGHT * 0.62;
/* The colour of the streak reaches this far to either side: fuller than the beam's halo, since from above it is all there is of the beam. */
const STREAK_REACH = 0.34;
const upScreen = new Vector3();

/* The beam itself, leaned towards the top of the screen, so from above it is a short streak of light landing on the spot. */
function Streak({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const camera = useThree((state) => state.camera);
  const turned = useRef<Group>(null);
  const beam = useRef<Group>(null);
  const tip = useRef<Group>(null);
  const ground = useRef<Group>(null);
  useFrame(() => {
    const at = pingAt(pingAge(clock), motion);
    /* The camera's own up, laid on the table: the streak runs that way from the spot. */
    upScreen.setFromMatrixColumn(camera.matrixWorld, 1);
    if (turned.current) {
      turned.current.rotation.y = Math.atan2(-upScreen.x, -upScreen.z);
    }
    const base = Math.max(at.front, at.lift);
    show(beam.current, at.light);
    beam.current?.position.set(0, base * STREAK_LENGTH, 0);
    beam.current?.scale.set(at.width, Math.max(1 - at.front, 0.001), 1);
    show(tip.current, at.tip);
    tip.current?.position.set(0, at.front * STREAK_LENGTH, 0);
    show(ground.current, at.ground);
  });
  return (
    <>
      <group ref={turned}>
        <group rotation={FLAT}>
          <group ref={ground}>
            <Part color={DARK} opacity={0.5} order={11} map={glowTexture()}>
              <circleGeometry args={[0.9, 48]} />
            </Part>
            <Part color={color} opacity={1} order={12} map={glowTexture()}>
              <circleGeometry args={[0.6, 48]} />
            </Part>
          </group>
          <group ref={beam}>
            <Sheet
              color={DARK}
              opacity={0.45}
              order={13}
              map={sheet('core')}
              reach={STREAK_REACH * 1.6}
              height={STREAK_LENGTH}
            />
            <Sheet
              color={color}
              opacity={1}
              order={15}
              map={sheet('core')}
              reach={STREAK_REACH}
              height={STREAK_LENGTH}
            />
            <Sheet
              color={LIGHT}
              opacity={0.9}
              order={16}
              map={sheet('core')}
              reach={CORE_REACH}
              height={STREAK_LENGTH}
            />
          </group>
          <group ref={tip}>
            <Part color={LIGHT} opacity={1} order={17} map={glowTexture()}>
              <circleGeometry args={[TIP_RADIUS, 32]} />
            </Part>
          </group>
        </group>
      </group>
      <group rotation={FLAT}>
        <Struck color={color} clock={clock} />
      </group>
    </>
  );
}

/* The four ticks: how long and wide each is, where its middle locks, and how far out it starts, in shares of the ping's radius. */
const TICK_LENGTH = 0.6;
const TICK_WIDTH = 0.26;
const TICK_LOCKS = 0.7;
const TICK_FROM = 2.3;
const TICK_EDGE = 0.05;
const TICKS = [0, 1, 2, 3];

/* Four ticks slide in from the sides as the light comes down and lock round the spot as it strikes. */
function Target({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const ticks = useRef<Group>(null);
  const centre = useRef<Group>(null);
  useFrame(() => {
    const ms = pingAge(clock);
    const at = pingAt(ms, motion);
    show(ticks.current, arriving(ms, at.front) * at.light);
    ticks.current?.children.forEach((arm) => {
      arm.children[0]?.position.set(0, TICK_LOCKS + (TICK_FROM - TICK_LOCKS) * at.front ** 1.5, 0);
    });
    show(centre.current, at.ground);
  });
  return (
    <group rotation={FLAT}>
      <group ref={centre}>
        <Part color={DARK} opacity={0.5} order={11} map={glowTexture()}>
          <circleGeometry args={[TICK_LOCKS + TICK_LENGTH, 48]} />
        </Part>
        <Part color={DARK} opacity={0.8} order={12}>
          <circleGeometry args={[0.2, 32]} />
        </Part>
        <Part color={LIGHT} opacity={1} order={13}>
          <circleGeometry args={[0.13, 32]} />
        </Part>
      </group>
      <group ref={ticks}>
        {TICKS.map((quarter) => (
          <group key={quarter} rotation={[0, 0, (quarter * Math.PI) / 2]}>
            <group>
              <Part color={LIGHT} opacity={1} order={14}>
                <planeGeometry args={[TICK_WIDTH + TICK_EDGE * 2, TICK_LENGTH + TICK_EDGE * 2]} />
              </Part>
              <Part color={color} opacity={1} order={15}>
                <planeGeometry args={[TICK_WIDTH, TICK_LENGTH]} />
              </Part>
            </group>
          </group>
        ))}
      </group>
      <Struck color={color} clock={clock} />
    </group>
  );
}

/* The pool lands from this much larger than it stands. */
const POOL_LANDS_FROM = 1.4;
const POOL_RADIUS = 0.8;

/* A soft disc of light with a crisp rim in the faction colour lands on the spot, over a dark halo that sets it off from the sand. */
function Pool({ color, clock }: Look) {
  const motion = useMotionAllowed();
  const pool = useRef<Group>(null);
  useFrame(() => {
    const ms = pingAge(clock);
    const at = pingAt(ms, motion);
    show(pool.current, arriving(ms, at.front) * at.light);
    pool.current?.scale.setScalar(1 + (POOL_LANDS_FROM - 1) * at.front);
  });
  return (
    <group rotation={FLAT}>
      <group ref={pool}>
        <Part color={DARK} opacity={0.7} order={11} map={glowTexture()}>
          <circleGeometry args={[POOL_RADIUS * 2, 48]} />
        </Part>
        <Part color={LIGHT} opacity={0.9} order={12} map={glowTexture()}>
          <circleGeometry args={[POOL_RADIUS, 48]} />
        </Part>
        <Part color={DARK} opacity={0.75} order={13}>
          <ringGeometry args={[POOL_RADIUS * 0.7, POOL_RADIUS * 1.1, 64]} />
        </Part>
        <Part color={color} opacity={1} order={14}>
          <ringGeometry args={[POOL_RADIUS * 0.74, POOL_RADIUS * 1.04, 64]} />
        </Part>
      </group>
      <Struck color={color} clock={clock} />
    </group>
  );
}

const LOOKS = { converge: Converge, streak: Streak, target: Target, pool: Pool } satisfies Record<
  TopDownPingLook,
  (look: Look) => ReactNode
>;

/** A ping where it landed, seen from straight above, in the look a story picked. */
export function PingFromAbove({ look, color, clock }: Look & { look: TopDownPingLook }) {
  const Shown = LOOKS[look];
  return <Shown color={color} clock={clock} />;
}
