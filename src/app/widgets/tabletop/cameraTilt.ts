import { CAMERA_TILTED, CAMERA_TOP_DOWN } from './playView';
import { viewerPreference } from './viewerPreference';

/*
 * How far this viewer's camera leans over the table, a per-browser preference that never reaches the game.
 * 0 is the approved table angle and 1 looks straight down; the wheel's zoom leaves it alone (Norbert, 2026-12-12).
 */
const tilt = viewerPreference('dunezone-camera-tilt', {
  min: CAMERA_TILTED,
  max: CAMERA_TOP_DOWN,
  fallback: CAMERA_TILTED,
});

export const setCameraTilt = tilt.set;

/** For the wheel: follows every step on this page, and stores the tilt once the wheel pauses. */
export const setCameraTiltSoon = tilt.setSoon;

/** The viewer's tilt, from CAMERA_TILTED to CAMERA_TOP_DOWN. */
export const useCameraTilt = tilt.use;

export const readCameraTilt = tilt.read;

/*
 * The tilt U left to look straight down, so U comes back to it rather than to the approved angle.
 * Only U keeps it: a slider dragged or a wheel turned to top-down passes through every tilt on the way, none of which the viewer chose to come back to.
 */
const tiltBeforeTopDown = viewerPreference('dunezone-camera-tilt-before-top-down', {
  min: CAMERA_TILTED,
  max: CAMERA_TOP_DOWN,
  fallback: CAMERA_TILTED,
});

/** Straight down, or back to the tilt U last left for it (the approved angle if U never has). */
export function toggleCameraTopDown(): void {
  const current = tilt.read();
  if (current >= CAMERA_TOP_DOWN) {
    const back = tiltBeforeTopDown.read();
    tilt.set(back >= CAMERA_TOP_DOWN ? CAMERA_TILTED : back);
    return;
  }
  tiltBeforeTopDown.set(current);
  tilt.set(CAMERA_TOP_DOWN);
}
