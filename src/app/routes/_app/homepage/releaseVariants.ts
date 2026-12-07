import { useContext } from 'react';

import { boardAsHero } from './ReleaseBoardAsHero';
import { featureTour } from './ReleaseFeatureTour';
import { homebrew } from './ReleaseHomebrew';
import type { ReleaseVariant } from './releaseParts';
import { quiet } from './ReleaseQuiet';
import { tableIsOpen } from './ReleaseTableIsOpen';
import { threeSteps } from './ReleaseThreeSteps';
import { ReleaseVariantContext } from './releaseVariant';
import type { ReleaseVariantKey } from './releaseVariant';

const VARIANTS: Record<ReleaseVariantKey, ReleaseVariant> = {
  a: tableIsOpen,
  b: threeSteps,
  c: featureTour,
  d: homebrew,
  e: boardAsHero,
  f: quiet,
};

/** The release variant the homepage renders: the recommended one, unless a review story provides another. */
export function useReleaseVariant(): ReleaseVariant {
  return VARIANTS[useContext(ReleaseVariantContext)];
}
