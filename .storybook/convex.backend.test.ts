import { convexTest } from 'convex-test';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { components } from '../convex/_generated/api';
import backend from './convex.backend';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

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
  test(`Storybook applies a queued write to ${name}`, async () => {
    const t = storyDatabase();
    await t.run((ctx) =>
      ctx.runMutation(aggregate.public.enqueue, {
        operation: { type: 'insert', key: 'example', value: 'item', summand: 9 },
      })
    );
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const total = await t.run((ctx) => ctx.runQuery(aggregate.btree.aggregateBetween, {}));
    expect(total).toEqual({ count: 1, sum: 9 });
  });
}

test('Storybook applies queued rate limit consumption', async () => {
  const t = storyDatabase();
  const name = 'example';
  const config = { kind: 'fixed window', rate: 10, period: 60_000, applyUpdates: 'asynchronously' } as const;
  await t.run((ctx) =>
    ctx.runMutation(components.rateLimiter.lib.enqueueUpdates, {
      updates: [{ kind: 'consume', name, config, count: 3, ts: Date.now() }],
    })
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const limit = await t.run((ctx) => ctx.runQuery(components.rateLimiter.lib.getValue, { name, config }));
  expect(limit.value).toBe(7);
});
