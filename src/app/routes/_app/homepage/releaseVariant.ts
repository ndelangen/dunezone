import { createContext } from 'react';

/*
 * The release homepage is built six ways for Norbert to choose between (2026-12-07).
 * This is a review mechanism: once one is chosen, the others and this context are deleted and the page renders the winner outright.
 */
export const RELEASE_VARIANT_KEYS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
export type ReleaseVariantKey = (typeof RELEASE_VARIANT_KEYS)[number];

/** The variant the page renders where nothing says otherwise: the recommended one. */
export const DEFAULT_RELEASE_VARIANT: ReleaseVariantKey = 'b';

/** Which variant the homepage renders. Only the review stories provide one. */
export const ReleaseVariantContext = createContext<ReleaseVariantKey>(DEFAULT_RELEASE_VARIANT);
