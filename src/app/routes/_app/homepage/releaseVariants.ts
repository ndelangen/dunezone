import { useContext } from 'react';

import { factions } from './ReleaseFactions';
import { gatherTable } from './ReleaseGatherTable';
import { openSeats } from './ReleaseOpenSeats';
import type { ReleaseVariant } from './releaseParts';
import { quiet } from './ReleaseQuiet';
import { rules } from './ReleaseRules';
import { threeSteps } from './ReleaseThreeSteps';
import { ReleaseVariantContext } from './releaseVariant';
import type { ReleaseVariantKey } from './releaseVariant';

const VARIANTS: Record<ReleaseVariantKey, ReleaseVariant> = {
  a: openSeats,
  b: threeSteps,
  c: factions,
  d: rules,
  e: gatherTable,
  f: quiet,
};

/** The release variant the homepage renders: the recommended one, unless a review story provides another. */
export function useReleaseVariant(): ReleaseVariant {
  return VARIANTS[useContext(ReleaseVariantContext)];
}
