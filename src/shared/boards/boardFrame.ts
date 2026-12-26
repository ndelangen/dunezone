import type { Point } from './schema';

/*
 * The circle every board is drawn in, in board drawing units.
 * Apart from `geometry.ts`, which brings the geometry library with it, so that a module that only places or samples a board can read the frame without it.
 */
export const CENTER: Point = [243.53, 243.53];
export const RADIUS = 242.5;
