import type { Opening } from '../runtime/openingState';
import type { Play } from '../runtime/sessionSave';
import type { Data, FakeObject } from './fakeTable';

/* Isolated phases only populate the part of a save they exercise. Keep the fixture conversions
 * here so the module bindings retain the real argument lists, callback types and return values.
 */
export function playState(value: Data): Play {
  return value as Play;
}

export function tableObject(value: FakeObject): GObject {
  return value as GObject;
}

export function collision(other: FakeObject): TTSCollisionInfo {
  return { collision_object: tableObject(other), contact_points: [], relative_velocity: [0, 0, 0] };
}

export function duringSetup(value: Data) {
  if (!value.opening) {
    throw new Error('Expected setup to be in progress.');
  }
  return value as Play & { opening: Opening };
}
