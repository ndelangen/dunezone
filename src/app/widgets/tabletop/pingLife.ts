/*
 * A ping's life (#3046): a beam of light comes down onto the spot, strikes it, stands, and dissipates, while ripples spread from where it struck.
 * Everything here is a pure reading of how long ago the ping landed.
 */

/* The light front takes this long from the top of the beam down to the spot. */
export const PING_DESCEND_MS = 180;
/* The beam stands whole this long after it strikes. */
export const PING_HOLD_MS = 400;
/* Then it thins, fades and lets go of the ground over this long. */
export const PING_DISSIPATE_MS = 450;
/* The strike lights the spot up for this long. */
const FLASH_MS = 220;
/* Ripples leave the spot as the beam strikes, this far apart; each spreads and fades over a second, as the ping's one ripple did before the beam. */
export const RIPPLE_COUNT = 2;
const RIPPLE_EVERY_MS = 250;
const RIPPLE_MS = 1000;
/* A ripple spreads from the spot out past the ping's radius, as shares of that radius. */
const RIPPLE_FROM = 0.15;
const RIPPLE_TO = 1.6;
/* How opaque the first ripple is while it holds its colour, before it fades; each one after is this much fainter. */
const RIPPLE_OPACITY = 0.85;
const RIPPLE_FAINTER = 0.65;

/* A ping lasts this long, where it landed and on the edge marker alike: the last ripple is just gone by then. */
export const PING_MS = 1500;
/* The edge marker, and the still beam under Reduce motion, fade out over this last part of that. */
const PING_FADE_MS = PING_DISSIPATE_MS;
/* Under Reduce motion the beam comes in over this long, so it does not snap into place. */
const APPEAR_MS = 150;
/* How thin the beam gets as it dissipates, as a share of its width, and how far its foot rises off the ground, as a share of its height. */
const THINS_TO = 0.2;
const LIFTS_TO = 0.45;

/** One ripple at a moment of the ping's life: its radius as a share of the ping's, and its opacity; opacity 0 is not drawn. */
type RippleAt = Readonly<{ scale: number; opacity: number }>;

/** The ping at a moment of its life; every strength runs 0 to 1, and heights are shares of the beam's height. */
export type PingAt = Readonly<{
  /* How high the light front still is: 1 at the top of the beam, 0 once it has struck. The beam is lit from there up. */
  front: number;
  /* How strongly the bright tip of the light front shows; it leads the beam down and goes out in the strike. */
  tip: number;
  /* How strongly the beam shows, how wide it is as a share of its full width, and how far its foot has left the ground. */
  light: number;
  width: number;
  lift: number;
  /* The burst of light on the spot as the beam strikes. */
  flash: number;
  /* The glow the beam casts on the spot while it stands. */
  ground: number;
  ripples: readonly RippleAt[];
}>;

const STILL: RippleAt = { scale: RIPPLE_FROM, opacity: 0 };
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/**
 * A ping at `ms` into its life.
 * With motion the beam descends, strikes, holds and dissipates, and ripples leave the spot from the strike.
 * `hold` is how long it stands after the strike;
 * the ripples keep their own time.
 * Without motion nothing descends and nothing ripples: the whole beam appears, stands for the same life, and fades.
 */
export function pingAt(ms: number, motion: boolean, hold = PING_HOLD_MS): PingAt {
  if (!motion) {
    const light = clamp(ms / APPEAR_MS) * clamp((PING_MS - ms) / PING_FADE_MS);
    return {
      front: 0,
      tip: 0,
      light,
      width: 1,
      lift: 0,
      flash: 0,
      ground: light,
      ripples: Array.from({ length: RIPPLE_COUNT }, () => STILL),
    };
  }
  const struck = ms - PING_DESCEND_MS;
  const leave = clamp((struck - hold) / PING_DISSIPATE_MS);
  const light = ms < 0 ? 0 : 1 - leave;
  const burst = struck < 0 ? 0 : 1 - clamp(struck / FLASH_MS);
  return {
    front: 1 - clamp(ms / PING_DESCEND_MS),
    tip: ms < 0 ? 0 : struck < 0 ? 1 : burst,
    light,
    width: 1 - (1 - THINS_TO) * leave,
    /* Slow to let go, then away. */
    lift: LIFTS_TO * leave ** 2,
    flash: burst ** 2,
    ground: struck < 0 ? 0 : light,
    ripples: Array.from({ length: RIPPLE_COUNT }, (_, index) =>
      rippleAt(struck - index * RIPPLE_EVERY_MS, RIPPLE_OPACITY * RIPPLE_FAINTER ** index)
    ),
  };
}

/* A ripple's spread and fade at `ms` into its own run: it holds its colour for the first half of the spread, then fades out. */
function rippleAt(ms: number, strength: number): RippleAt {
  if (ms < 0 || ms >= RIPPLE_MS) {
    return STILL;
  }
  const progress = ms / RIPPLE_MS;
  const eased = 1 - (1 - progress) ** 3;
  const fade = progress < 0.5 ? 1 : (1 - progress) / 0.5;
  return { scale: RIPPLE_FROM + (RIPPLE_TO - RIPPLE_FROM) * eased, opacity: strength * fade };
}

/* The ping's radius is this share of the view's height at the ping's distance, so it reads the same from a close look and from top-down over the whole table. */
const VIEW_SHARE = 0.06;
/* Never smaller than this, in table units: a look zoomed all the way in still shows the ping round the spot. */
const LEAST_RADIUS = 0.3;

/** The ping's radius in table units, for a camera with vertical field of view `fov` in degrees standing `distance` away. */
export function pingRadius(distance: number, fov: number) {
  return Math.max(2 * distance * Math.tan((fov * Math.PI) / 360) * VIEW_SHARE, LEAST_RADIUS);
}
