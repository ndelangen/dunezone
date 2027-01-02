import aggregateTest from '@convex-dev/aggregate/test';
import migrationsTest from '@convex-dev/migrations/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import type { TestConvex } from 'convex-test';
import type { GenericSchema, SchemaDefinition } from 'convex/server';

import type { components } from './_generated/api';

/* Every aggregate instance `convex/convex.config.ts` mounts; a trigger may write to any of them from any mutation. */
const AGGREGATE_COMPONENTS = [
  'statistics',
  'profileDiscovery',
  'profileActivity',
  'catalogueOrder',
  'publicationQueue',
] as const satisfies readonly (keyof typeof components)[];

export function registerApplicationComponents(t: TestConvex<SchemaDefinition<GenericSchema, boolean>>) {
  for (const name of AGGREGATE_COMPONENTS) {
    aggregateTest.register(t, name);
  }
  migrationsTest.register(t);
  rateLimiterTest.register(t);
}
