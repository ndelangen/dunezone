import { convexTest } from 'convex-test';
import { expect, test } from 'vite-plus/test';

import { components } from '../convex/_generated/api';
import backend from './convex.backend';

function storyDatabase() {
  const t = convexTest({ schema: backend.schema, modules: backend.modules });
  backend.components?.(t);
  return t;
}

const aggregates = {
  statistics: components.statistics,
  profileDiscovery: components.profileDiscovery,
  profileActivity: components.profileActivity,
  catalogueOrder: components.catalogueOrder,
  publicationQueue: components.publicationQueue,
};

for (const [name, aggregate] of Object.entries(aggregates)) {
  test(`Storybook can queue a write to ${name}`, async () => {
    const t = storyDatabase();
    await expect(
      t.run((ctx) =>
        ctx.runMutation(aggregate.public.enqueue, {
          operation: { type: 'insert', key: 'example', value: 'item', summand: 1 },
        })
      )
    ).resolves.toBeNull();
  });
}

test('Storybook can queue a rate limit reset through the batch worker', async () => {
  const t = storyDatabase();
  await expect(
    t.run((ctx) =>
      ctx.runMutation(components.rateLimiter.lib.enqueueUpdates, {
        updates: [{ kind: 'reset', name: 'example' }],
      })
    )
  ).resolves.toBeNull();
});
