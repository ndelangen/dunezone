import { z } from 'zod';

import {
  isUserImageDeliveryOriginUrl,
  userImageIngestCallbackSchema,
  userImageSourceUrlSchema,
} from '../user-images/contract';

/* Older stored covers reach 3000 pixels; new ingestion keeps its own smaller encoder limit. */
const storedCoverDimensionSchema = z.number().int().min(1).max(3000);

/** The stored rendition and the author's source travel together through Save and immutable Editions. */
export const rulebookCoverImageSchema = userImageIngestCallbackSchema.pick({ url: true }).extend({
  width: storedCoverDimensionSchema,
  height: storedCoverDimensionSchema,
  url: userImageIngestCallbackSchema.shape.url.refine(
    isUserImageDeliveryOriginUrl,
    'Use a stored Dune Zone cover image'
  ),
  sourceUrl: userImageSourceUrlSchema,
});

export type RulebookCoverImage = z.infer<typeof rulebookCoverImageSchema>;
