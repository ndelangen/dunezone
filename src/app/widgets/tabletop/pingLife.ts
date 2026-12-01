import type { PingLook } from './pingLook';

/* A ping stays this long, where it landed and on the edge marker alike: long enough to find it after a glance away (#3046). */
export const PING_MS = 5000;
/* The ping fades out over this last part of its life. */
export const PING_FADE_MS = 1000;
/* How long a ping lasts and how much of the end of that it spends fading out. */
export type PingSpan = Readonly<{ ms: number; fadeMs: number }>;
const FULL_SPAN: PingSpan = { ms: PING_MS, fadeMs: PING_FADE_MS };
/* The beacon stayed too long: its variations are over in half the time, and fade a little quicker. */
export const SHORT_SPAN: PingSpan = { ms: 2500, fadeMs: 700 };
const SHORT_LOOKS: ReadonlySet<PingLook> = new Set(['beam', 'flare', 'spotlight', 'pulse', 'pillar']);

/** How long a ping in `look` lasts; the mark, the edge marker and the ping's own removal all keep to it. */
export const pingSpan = (look: PingLook): PingSpan => (SHORT_LOOKS.has(look) ? SHORT_SPAN : FULL_SPAN);

/* The ping comes in over this long, so it does not snap into place. */
const APPEAR_MS = 150;
/* Ripples leave the pinged spot one after another, this far apart; the last is gone before the fade starts. */
export const RIPPLE_COUNT = 4;
const RIPPLE_EVERY_MS = 1000;
const RIPPLE_MS = 1000;
/* A ripple spreads from the chip out past the standing ring, as shares of the ping's radius. */
const RIPPLE_FROM = 0.45;
const RIPPLE_TO = 1.7;
/* How opaque a ripple is while it holds its colour, before it fades. */
const RIPPLE_OPACITY = 0.85;

/** One ripple at a moment of the ping's life: its radius as a share of the ping's, and its opacity; opacity 0 is not drawn. */
type RippleAt = Readonly<{ scale: number; opacity: number }>;

const STILL: RippleAt = { scale: RIPPLE_FROM, opacity: 0 };

/**
 * A ping at `ms` into its life.
 * `life` is the opacity of the standing marker, which holds until the last second and then fades out;
 * a look with a shorter life passes its own `span`.
 * `ripples` are the rings spreading from it;
 * without motion there are none, and the marker alone stands for the same time.
 */
export function pingAt(
  ms: number,
  motion: boolean,
  span: PingSpan = FULL_SPAN
): { life: number; ripples: readonly RippleAt[] } {
  const appear = Math.min(Math.max(ms / APPEAR_MS, 0), 1);
  const fade = Math.min(Math.max((span.ms - ms) / span.fadeMs, 0), 1);
  const life = appear * fade;
  const ripples = Array.from({ length: RIPPLE_COUNT }, (_, index) =>
    motion ? rippleAt(ms - index * RIPPLE_EVERY_MS, life) : STILL
  );
  return { life, ripples };
}

/* A ripple's spread and fade at `ms` into its own run: it holds its colour for the first half of the spread, then fades out. */
function rippleAt(ms: number, life: number, lasts = RIPPLE_MS): RippleAt {
  if (ms < 0 || ms >= lasts) {
    return STILL;
  }
  const progress = ms / lasts;
  const eased = 1 - (1 - progress) ** 3;
  const fade = progress < 0.5 ? 1 : (1 - progress) / 0.5;
  return { scale: RIPPLE_FROM + (RIPPLE_TO - RIPPLE_FROM) * eased, opacity: RIPPLE_OPACITY * fade * life };
}

/* The ping's radius is this share of the view's height at the ping's distance, so it reads the same from a close look and from top-down over the whole table. */
const VIEW_SHARE = 0.06;
/* Never smaller than this, in table units: a look zoomed all the way in still shows a ring round the spot. */
const LEAST_RADIUS = 0.3;

/** The ping's radius in table units, for a camera with vertical field of view `fov` in degrees standing `distance` away. */
export function pingRadius(distance: number, fov: number) {
  return Math.max(2 * distance * Math.tan((fov * Math.PI) / 360) * VIEW_SHARE, LEAST_RADIUS);
}

/*
 * The other looks a ping can have (#3046), each a pure reading of the same five seconds.
 * All of them hold and fade by `pingAt(ms).life`; what follows is only the motion of each, in shares of the ping's radius.
 * Without motion each stands still in its settled shape for the same time.
 */
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const easeOut = (progress: number) => 1 - (1 - progress) ** 3;
/* A slow swell between 0 and 1, starting at 0. */
const swell = (ms: number, every: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * ms) / every);

/* The beacon's column rises over this long, then its light swells slowly. */
const BEACON_RISE_MS = 450;
const BEACON_SWELL_MS = 1400;

/** The beacon: `rise` is how much of the column's height stands, `light` how strongly it shows. */
export function beaconAt(ms: number, motion: boolean) {
  if (!motion) {
    return { rise: 1, light: 1 };
  }
  return { rise: easeOut(clamp(ms / BEACON_RISE_MS)), light: 0.75 + 0.25 * swell(ms, BEACON_SWELL_MS) };
}

/* The pin drops from this high, bounces twice, each lower, and then bobs. */
const PIN_DROP_FROM = 3;
const PIN_DROP_MS = 320;
const PIN_BOUNCES: readonly (readonly [height: number, ms: number])[] = [
  [0.5, 320],
  [0.16, 200],
];
const PIN_BOB = 0.12;
const PIN_BOB_MS = 1500;

/** The pin's height above the spot it points at. */
export function pinLift(ms: number, motion: boolean) {
  if (!motion) {
    return 0;
  }
  if (ms < PIN_DROP_MS) {
    return PIN_DROP_FROM * (1 - clamp(ms / PIN_DROP_MS) ** 2);
  }
  let since = ms - PIN_DROP_MS;
  for (const [height, lasts] of PIN_BOUNCES) {
    if (since < lasts) {
      const progress = since / lasts;
      return height * 4 * progress * (1 - progress);
    }
    since -= lasts;
  }
  return PIN_BOB * swell(since, PIN_BOB_MS);
}

/* Sonar rings leave the spot this far apart and sweep this wide, two and a half times as far as the chip's ripples. */
export const SONAR_COUNT = 3;
const SONAR_EVERY_MS = 650;
const SONAR_MS = SONAR_COUNT * SONAR_EVERY_MS;
const SONAR_FROM = 0.2;
export const SONAR_TO = RIPPLE_TO * 2.5;
/* Where the rings stand without motion, and how strongly: the outer the fainter. */
const SONAR_STILL: readonly RippleAt[] = [
  { scale: SONAR_TO * 0.3, opacity: RIPPLE_OPACITY },
  { scale: SONAR_TO * 0.6, opacity: RIPPLE_OPACITY * 0.6 },
  { scale: SONAR_TO * 0.9, opacity: RIPPLE_OPACITY * 0.3 },
];

/** The sonar's rings: each sweeps out and fades, and leaves again while the ping holds; none leaves once it could not finish before the ping is gone. */
export function sonarAt(ms: number, motion: boolean): readonly RippleAt[] {
  const { life } = pingAt(ms, motion);
  if (!motion) {
    return SONAR_STILL.map((ring) => ({ scale: ring.scale, opacity: ring.opacity * life }));
  }
  return Array.from({ length: SONAR_COUNT }, (_, index) => {
    const since = ms - index * SONAR_EVERY_MS;
    const left = since - (since % SONAR_MS);
    if (since < 0 || left + index * SONAR_EVERY_MS + SONAR_MS > PING_MS) {
      return STILL;
    }
    const progress = (since % SONAR_MS) / SONAR_MS;
    return {
      scale: SONAR_FROM + (SONAR_TO - SONAR_FROM) * easeOut(progress),
      opacity: RIPPLE_OPACITY * (1 - progress) * life,
    };
  });
}

/* The reticle's brackets close in from this far out, turning as they come, lock, and then pulse slowly. */
const RETICLE_FROM = 2.8;
const RETICLE_CLOSE_MS = 480;
const RETICLE_TURN = Math.PI / 2;
const RETICLE_PULSE = 0.1;
const RETICLE_PULSE_MS = 1300;

/** The reticle: `spread` is how far out its brackets stand, 1 being locked on the spot, and `turn` how far they are still turned, in radians. */
export function reticleAt(ms: number, motion: boolean) {
  if (!motion) {
    return { spread: 1, turn: 0 };
  }
  const closing = easeOut(clamp(ms / RETICLE_CLOSE_MS));
  const held = Math.max(ms - RETICLE_CLOSE_MS, 0);
  return {
    spread: RETICLE_FROM + (1 - RETICLE_FROM) * closing + RETICLE_PULSE * swell(held, RETICLE_PULSE_MS),
    turn: RETICLE_TURN * (1 - closing),
  };
}

/* The glow breathes this slowly, between this strength and full. */
const GLOW_BREATH_MS = 1600;
const GLOW_LOW = 0.45;
const GLOW_GROW = 0.12;

/** The ground glow: how strongly it shows and how wide it lies, breathing together. */
export function glowAt(ms: number, motion: boolean) {
  if (!motion) {
    return { strength: 1, scale: 1 };
  }
  /* Starts full, so the spot lights up as the ping lands. */
  const breath = 1 - swell(ms, GLOW_BREATH_MS);
  return { strength: GLOW_LOW + (1 - GLOW_LOW) * breath, scale: 1 + GLOW_GROW * breath };
}

/*
 * The beacon's variations (#3046, round 3): five columns of light that all keep to SHORT_SPAN.
 * Each is up within SHAFT_RISE_MS, holds, and fades with `pingAt(ms, motion, SHORT_SPAN).life`.
 */
const SHAFT_RISE_MS = 300;

/** How much of a column's height stands: it shoots up out of the spot and then stays. */
export function shaftRise(ms: number, motion: boolean) {
  return motion ? easeOut(clamp(ms / SHAFT_RISE_MS)) : 1;
}

/* The flare leaves the ground once it is up, and is gone this long after; it climbs this much further on the way. */
const FLARE_LEAVE_AT_MS = 450;
const FLARE_LEAVE_MS = 950;
const FLARE_CLIMB = 0.35;

/**
 * The flare: its shaft reaches from `foot` to `top`, in shares of its height, and shows at `light`.
 * It shoots up, then lets go of the ground and goes out from the bottom up, which leaves the ring on the spot to fade last.
 */
export function flareAt(ms: number, motion: boolean) {
  if (!motion) {
    return { foot: 0, top: 1, light: 1 };
  }
  const leave = clamp((ms - FLARE_LEAVE_AT_MS) / FLARE_LEAVE_MS);
  return { foot: leave ** 2, top: shaftRise(ms, motion) + FLARE_CLIMB * leave, light: 1 - leave };
}

/* The spotlight comes on this much wider than it settles, as a lamp finding its spot. */
const SPOTLIGHT_FROM = 1.8;

/** The spotlight: `light` is how strongly it shines, `spread` how wide it falls, 1 being settled on the spot. */
export function spotlightAt(ms: number, motion: boolean) {
  if (!motion) {
    return { light: 1, spread: 1 };
  }
  const on = shaftRise(ms, motion);
  return { light: on, spread: SPOTLIGHT_FROM + (1 - SPOTLIGHT_FROM) * on };
}

/* The pulse beam flashes twice, this far apart; each flash snaps on and dies down to a steady light, and sends one ripple out from the foot. */
export const PULSE_COUNT = 2;
const PULSE_EVERY_MS = 550;
const PULSE_SNAP_MS = 60;
const PULSE_STEADY = 0.4;
const PULSE_RIPPLE_MS = 650;

/** The pulse beam: how strongly its column shows, and the ripple each flash sends out, which fade with the ping. */
export function pulseAt(ms: number, motion: boolean): { light: number; ripples: readonly RippleAt[] } {
  const { life } = pingAt(ms, motion, SHORT_SPAN);
  if (!motion) {
    return { light: 1, ripples: Array.from({ length: PULSE_COUNT }, () => STILL) };
  }
  const since = ms - Math.min(Math.floor(Math.max(ms, 0) / PULSE_EVERY_MS), PULSE_COUNT - 1) * PULSE_EVERY_MS;
  const flash =
    since < PULSE_SNAP_MS
      ? clamp(since / PULSE_SNAP_MS)
      : 1 - clamp((since - PULSE_SNAP_MS) / (PULSE_EVERY_MS - PULSE_SNAP_MS));
  return {
    light: PULSE_STEADY + (1 - PULSE_STEADY) * flash,
    ripples: Array.from({ length: PULSE_COUNT }, (_, index) =>
      rippleAt(ms - index * PULSE_EVERY_MS, life, PULSE_RIPPLE_MS)
    ),
  };
}
