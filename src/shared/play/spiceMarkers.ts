import { z } from 'zod';

import { ALL } from '../assetIds';
import { PhysicalSize } from '../assets/physicalSize';
import { holdsBundleMembership } from '../assets/types';
import { BOARD_MAX_TOKENS } from '../boards/markup';
import { canonicalVectorArtwork } from '../vectorRules';

/** A Discovery card depicts the emblem on the back of a pile, using a separate marker asset. */
export const markerFace = z.object({ image: z.string().transform(canonicalVectorArtwork).pipe(ALL) });

const markerData = z.object({
  front: markerFace.optional().catch(undefined),
  physicalSize: PhysicalSize.optional().catch(undefined),
});

export function markerDetails(data: unknown) {
  const parsed = markerData.safeParse(data);
  const { front, physicalSize } = parsed.data ?? {};
  return {
    ...(front && { symbol: front.image }),
    ...(physicalSize && { physicalSize }),
  };
}

/** One batch can supply a board full of distinct markers. Repeated placements share the same print. */
export const spiceMarkersSchema = z
  .array(
    z.object({
      id: z.string(),
      type: z.string().refine(holdsBundleMembership),
      name: z.string(),
      front: z.string(),
      back: z.string(),
      physicalSize: PhysicalSize.optional(),
      symbol: z.string().optional(),
    })
  )
  .max(BOARD_MAX_TOKENS);
