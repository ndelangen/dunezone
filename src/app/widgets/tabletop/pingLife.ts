/* A ping stays this long, where it landed and on the edge marker alike: long enough to find it after a glance away (#3046). */
export const PING_MS = 5000;
/* The ping fades out over this last part of its life. */
export const PING_FADE_MS = 1000;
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
 * `life` is the opacity of the standing marker, which holds until the last second and then fades out.
 * `ripples` are the rings spreading from it;
 * without motion there are none, and the marker alone stands for the same time.
 */
export function pingAt(ms: number, motion: boolean): { life: number; ripples: readonly RippleAt[] } {
  const appear = Math.min(Math.max(ms / APPEAR_MS, 0), 1);
  const fade = Math.min(Math.max((PING_MS - ms) / PING_FADE_MS, 0), 1);
  const life = appear * fade;
  const ripples = Array.from({ length: RIPPLE_COUNT }, (_, index) =>
    motion ? rippleAt(ms - index * RIPPLE_EVERY_MS, life) : STILL
  );
  return { life, ripples };
}

/* A ripple's spread and fade at `ms` into its own run: it holds its colour for the first half of the spread, then fades out. */
function rippleAt(ms: number, life: number): RippleAt {
  if (ms < 0 || ms >= RIPPLE_MS) {
    return STILL;
  }
  const progress = ms / RIPPLE_MS;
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
