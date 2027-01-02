import * as z from 'zod';

import { TABLE_SEAT_COUNTS } from './tableSettings';

/* Apart from the table's own schema, so a Convex read that needs only the count does not load the faction schemas. */
export const tableSeatCountSchema = z.literal([...TABLE_SEAT_COUNTS]);
