import type { ComponentType } from 'react';

type KeysOfUnion<U> = U extends unknown ? keyof U : never;

/** Every key any branch of a props union declares, each optional and typed as the union of what the branches allow there. */
export type FlatUnionProps<U> = {
  [K in KeysOfUnion<U>]?: U extends unknown ? (K extends keyof U ? U[K] : undefined) : never;
};

/**
 * Storybook 11 works out story args from the meta's args with `Pick` and `Omit`, which collapse a props union to the branch the meta's args happen to take, so a story could no longer switch branches (a `CallToAction` that submits instead of linking).
 * The meta takes the component through this instead: the same component, its union flattened.
 */
export function unionProps<P>(component: ComponentType<P>): ComponentType<FlatUnionProps<P>> {
  return component as unknown as ComponentType<FlatUnionProps<P>>;
}

/**
 * A stored card asset carries its `about` text beside the fields the card draws.
 * Storybook 11 rejects a meta arg the component does not take, so a meta seeded from a stored asset passes it through this first.
 */
export function drawnCardArgs<T extends { about?: unknown }>(asset: T): Omit<T, 'about'> {
  const { about: _about, ...drawn } = asset;
  return drawn;
}
