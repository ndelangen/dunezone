/* The shared control tile checks from smoke_table.py. */
import { expect } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
import type { TestSession } from './session';
import { staticUrl } from './session';

/* Clicks a control tile the way a player does, after checking it takes a click. */
export function clickControl(s: TestSession, tag: string, color = 'White', duration?: number) {
  const piece = s.find(tag);
  expect(piece.interactable, tag).toBeTruthy();
  expect(piece.getLock(), tag).toBeFalsy();
  expect(piece.getButtons(), tag).toHaveLength(0);
  expect(s.press(piece, color), tag).toBe(false);
  s.flush(duration);
}

/* A control is a neutral tile with its caption just above it. */
export function expectControl(piece: FakeObject, label: FakeObject, title: string) {
  expect(piece.data.Name).toBe('Custom_Model');
  expect(piece.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/battle/choice.obj'));
  expect(piece.interactable).toBeTruthy();
  expect(piece.getLock()).toBeFalsy();
  expect(piece.getButtons()).toHaveLength(0);
  expect(label.interactable).toBeFalsy();
  expect(label.data.Text.Text).toBe(title);
  const [face, ink] = [piece.getPosition(), label.getPosition()];
  expect(face.y).toBeGreaterThanOrEqual(0.5);
  expect(face.y).toBeLessThan(ink.y);
  expect(ink.y).toBeLessThan(0.75);
  expect(Math.abs(face.x - ink.x)).toBeLessThan(0.01);
  expect(Math.abs(face.z - ink.z)).toBeLessThan(0.65);
  const { r, g, b } = piece.data.ColorDiffuse as { r: number; g: number; b: number };
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.15);
}
