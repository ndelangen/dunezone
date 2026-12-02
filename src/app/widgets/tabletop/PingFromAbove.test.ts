/* @vitest-environment jsdom */
import { PerspectiveCamera } from 'three';
import { expect, test } from 'vite-plus/test';

import { seenFromAbove } from './PingFromAbove';

function cameraLooking(from: [number, number, number]) {
  const camera = new PerspectiveCamera();
  camera.position.set(...from);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

const above = cameraLooking([0, 10, 0.01]);
const tilted = cameraLooking([0, 10, 8]);

test('a ping takes its look from above only under a camera looking straight down', () => {
  expect(seenFromAbove(above)).toBe(true);
  expect(seenFromAbove(tilted)).toBe(false);
});
