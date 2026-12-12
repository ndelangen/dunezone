import { Object3D } from 'three';
import { describe, expect, test } from 'vite-plus/test';

import { CAMERA_TILTED, cameraPoseAtPlace, cameraPoseFor, tableCamera } from '../../widgets/tabletop/playView';
import { faceHalfHeight, faceHalfWidth, faceOnCanvas, PICKS_PER_LINE } from './bidderFacePosition';

const centre = new Object3D();
centre.updateMatrixWorld();

describe("the bidder's face", () => {
  test('sits over the board centre when the view frames it', () => {
    const size = { width: 1600, height: 900 };
    const [x, y] = faceOnCanvas(faceHalfWidth(null))(
      centre,
      tableCamera(cameraPoseFor(CAMERA_TILTED, 16 / 9), 16 / 9),
      size
    );
    expect(x).toBeCloseTo(800);
    expect(y).toBeGreaterThan(96);
    expect(y).toBeLessThan(804);
  });

  test("stays on the canvas in the Bidding phase's side view on a narrow window", () => {
    const size = { width: 900, height: 1200 };
    const [x, y] = faceOnCanvas(faceHalfWidth(null))(
      centre,
      tableCamera(cameraPoseAtPlace('left', CAMERA_TILTED, 0.75), 0.75),
      size
    );
    /* The ring and its deal-time label occupy 240px, so both edges stay reachable. */
    expect(x + 120).toBeLessThanOrEqual(size.width);
    expect(x - 120).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(96);
    expect(y).toBeLessThanOrEqual(1200 - 96);
  });

  test('keeps the whole start-at row on the canvas, however many factions it holds', () => {
    const size = { width: 600, height: 700 };
    for (const factions of [2, 6, 10, 18]) {
      const perLine = Math.min(factions, PICKS_PER_LINE);
      const row = perLine * 36 + (perLine - 1) * 4;
      const lines = Math.ceil(factions / PICKS_PER_LINE);
      const [x, y] = faceOnCanvas(faceHalfWidth(factions), faceHalfHeight(factions))(
        centre,
        tableCamera(cameraPoseAtPlace('left', CAMERA_TILTED, 600 / 700), 600 / 700),
        size
      );
      expect(x + row / 2).toBeLessThanOrEqual(size.width);
      expect(x - row / 2).toBeGreaterThanOrEqual(0);
      expect(y + 96 + ((lines - 1) * 40) / 2).toBeLessThanOrEqual(size.height);
    }
  });

  test('a larger interface asks for proportionally more room around the face', () => {
    for (const factions of [null, 4, 10]) {
      expect(faceHalfWidth(factions, 1.5)).toBe(faceHalfWidth(factions) * 1.5);
      expect(faceHalfHeight(factions, 1.5)).toBe(faceHalfHeight(factions) * 1.5);
    }
  });
});
