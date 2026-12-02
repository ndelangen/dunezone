import { expect, test } from 'vite-plus/test';

import { cameraToggleTooltip } from './CameraToggle';

test('the camera toggle names U only while U turns the camera, not while it flips the faction token up', () => {
  expect(cameraToggleTooltip(true, true)).toBe('Camera: top-down. Switch to perspective (U)');
  expect(cameraToggleTooltip(false, true)).toBe('Camera: perspective. Switch to top-down (U)');
  expect(cameraToggleTooltip(true, false)).toBe('Camera: top-down. Switch to perspective');
  expect(cameraToggleTooltip(false, false)).toBe('Camera: perspective. Switch to top-down');
});
