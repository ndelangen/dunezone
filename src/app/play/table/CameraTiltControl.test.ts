import { expect, test } from 'vite-plus/test';

import { cameraTiltText, cameraTiltTooltip } from './CameraTiltControl';

test('names U in the camera button tooltip only while U is the camera key', () => {
  expect(cameraTiltTooltip(true)).toBe('Camera tilt\nU looks straight down and back');
  expect(cameraTiltTooltip(false)).toBe('Camera tilt');
});

test('names the three marked tilts and gives every other tilt as a share toward top-down', () => {
  expect(cameraTiltText(0)).toBe('Tilted');
  expect(cameraTiltText(50)).toBe('Halfway');
  expect(cameraTiltText(100)).toBe('Top-down');
  expect(cameraTiltText(35)).toBe('35%');
});
