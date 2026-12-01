import { createContext } from 'react';
import type { ReactNode } from 'react';

/*
 * The camera toggle's looks and places under trial (#3045).
 * `corner` is what the table ships: one icon in the top right corner, under the toolbar.
 * The others stand only in their stories until the owner picks one; the rest then go, with this file's union.
 */
export type CameraToggleVariant = 'corner' | 'toolbar' | 'flush' | 'dock' | 'segmented' | 'bar-switch' | 'bar-round';

/** Which camera toggle the table draws; a story sets another to show it. */
export const CameraToggleVariantContext = createContext<CameraToggleVariant>('corner');

/** A camera toggle that stands in the chat bar, at its start or its end; the bar draws what it is handed. */
export type BarCamera = Readonly<{ start?: ReactNode; end?: ReactNode }>;

export const BarCameraContext = createContext<BarCamera>({});
