import { createContext } from 'react';

/**
 * Where an open Panel is set, as its content sees it: the Logs Panel reads the log it was opened at, and moves to another.
 * It is the frame's own place, so it stays with the Panel as it is pinned, and a pinned Panel comes back where it was left.
 */
export type PanelTarget = Readonly<{ target: string | undefined; onTarget: (target: string) => void }>;

/** Null outside a table's frame, as in a Panel's own story, where the content keeps its place itself. */
export const PanelTargetContext = createContext<PanelTarget | null>(null);
