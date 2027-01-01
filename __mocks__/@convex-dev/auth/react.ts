import { useConvexAuth as useStoryConvexAuth } from 'convex/react';
import type { ReactNode } from 'react';
import { fn } from 'storybook/test';

const unconfigured = (operation: string) =>
  fn(async () => {
    throw new Error(`Unconfigured Storybook Convex auth ${operation}`);
  });

/** The Convex auth surface currently reachable from Storybook. */
export const useAuthActions = fn(() => ({
  signIn: unconfigured('signIn'),
  signOut: unconfigured('signOut'),
}));

/* The story's own sign-in: the story's Convex provider reports its identity, and Convex confirms it. */
export const useConvexAuth = fn(useStoryConvexAuth);

/* The story's Convex provider stands in for Convex Auth's, so this one only renders its children. */
export function ConvexAuthProvider({ children }: { children: ReactNode }) {
  return children;
}
