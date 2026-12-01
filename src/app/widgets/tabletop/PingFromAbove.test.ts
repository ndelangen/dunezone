/* @vitest-environment jsdom */
import { PerspectiveCamera } from 'three';
import { afterEach, expect, test } from 'vite-plus/test';

import { pingLookFromAbove } from './PingFromAbove';
import { pickTopDownPingLook } from './pingTopDownLook';

function cameraLooking(from: [number, number, number]) {
  const camera = new PerspectiveCamera();
  camera.position.set(...from);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

const above = cameraLooking([0, 10, 0.01]);
const tilted = cameraLooking([0, 10, 8]);

let backToBeam = () => {};
afterEach(() => backToBeam());

test('with no look picked the ping is the beam from every angle', () => {
  expect(pingLookFromAbove(above)).toBeNull();
  expect(pingLookFromAbove(tilted)).toBeNull();
});

test('a picked look shows only from straight above, and only until it is put back', () => {
  backToBeam = pickTopDownPingLook('converge-crisp');
  expect(pingLookFromAbove(above)).toBe('converge-crisp');
  expect(pingLookFromAbove(tilted)).toBeNull();
  backToBeam();
  expect(pingLookFromAbove(above)).toBeNull();
});
