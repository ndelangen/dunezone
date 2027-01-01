/*
 * The backend every page story runs on: the real Convex functions on convex-test, in the browser worker of
 * storybook-addon-convex. Stories describe their rows with `db()` from `@db/storybook`; `preview.tsx` hands those to the addon.
 */
import { getFunctionName } from 'convex/server';
import { defineStorybookBackend, NEVER_ANSWER } from 'storybook-addon-convex/backend';

import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import type { MutationCtx } from '../convex/_generated/server';
import { applicationTriggers } from '../convex/lib/applicationTriggers';
import { insertSeedFaction } from '../convex/lib/factionFamilies';
import schema from '../convex/schema';
import aggregateSchema from '../node_modules/@convex-dev/aggregate/src/component/schema';
import migrationsSchema from '../node_modules/@convex-dev/migrations/src/component/schema';
import rateLimiterSchema from '../node_modules/@convex-dev/rate-limiter/src/component/schema';

const modules = import.meta.glob([
  '../convex/**/*.{ts,js}',
  '!../convex/convex.config.ts',
  '!../convex/**/*.d.ts',
  '!../convex/**/*.test.ts',
  '!../convex/**/*.test.fixture.ts',
  '!../convex/**/*.stories.ts',
]);

const aggregateModules = import.meta.glob([
  '../node_modules/@convex-dev/aggregate/src/component/**/*.{ts,js}',
  '!../node_modules/@convex-dev/aggregate/src/component/convex.config.ts',
  '!../node_modules/@convex-dev/aggregate/src/component/**/*.helpers.ts',
  '!../node_modules/@convex-dev/aggregate/src/component/**/*.test.ts',
]);

const migrationsModules = import.meta.glob([
  '../node_modules/@convex-dev/migrations/src/component/**/*.{ts,js}',
  '!../node_modules/@convex-dev/migrations/src/component/convex.config.ts',
  '!../node_modules/@convex-dev/migrations/src/component/**/*.test.ts',
]);

const rateLimiterModules = import.meta.glob([
  '../node_modules/@convex-dev/rate-limiter/src/component/**/*.{ts,js}',
  '!../node_modules/@convex-dev/rate-limiter/src/component/convex.config.ts',
  '!../node_modules/@convex-dev/rate-limiter/src/component/**/*.test.ts',
]);

const profileSession = getFunctionName(api.profiles.session);
const factionPageSlug = getFunctionName(api.factions.pageSlug);
const factionSlugTaken = getFunctionName(api.factions.slugTaken);

export default defineStorybookBackend({
  schema,
  modules,
  components: (t) => {
    for (const name of ['statistics', 'profileActivity', 'profileDiscovery', 'catalogueOrder', 'publicationQueue']) {
      t.registerComponent(name, aggregateSchema, aggregateModules);
    }
    t.registerComponent('migrations', migrationsSchema, migrationsModules);
    t.registerComponent('rateLimiter', rateLimiterSchema, rateLimiterModules);
  },
  /*
   * Every sign-in provider is configured, as they are in production, so the pages that offer them show them as available; the values never reach a provider, since no story signs in.
   * Steam needs no secret, only the site its return page lives on.
   */
  env: {
    AUTH_GOOGLE_ID: 'storybook',
    AUTH_GOOGLE_SECRET: 'storybook',
    AUTH_DISCORD_ID: 'storybook',
    AUTH_DISCORD_SECRET: 'storybook',
    SITE_URL: 'https://storybook.invalid',
  },
  /* Seeds write through the application's triggers, so every read model a real write keeps is derived the same way here. */
  wrapSeedDb: (ctx) => applicationTriggers.wrapDB(ctx as unknown as MutationCtx) as never,
  /*
   * A faction is written with its Faction family, as `factions.create` writes it. A seeded variant's family goes by
   * `<the variant's key>:family`, so a seed patch can change it.
   */
  insertSeedRow: async (ctx, { table, key, value }) => {
    if (table !== 'factions') {
      return undefined;
    }
    const db = ctx.db as MutationCtx['db'];
    const id = await insertSeedFaction(
      { db } as MutationCtx,
      value as unknown as Parameters<typeof insertSeedFaction>[1]
    );
    const familyId = (await db.get('factions', id as Id<'factions'>))?.family_id;
    return { id, keys: key && familyId ? { [`${key}:family`]: familyId } : {} };
  },
  queryModes: {
    /* Every page query stays unanswered once the viewer's session is known; paginated lists still answer. */
    neverAnswers: ({ udfPath, args, run }) =>
      udfPath !== profileSession && !('paginationOpts' in args) ? NEVER_ANSWER : run(),
    /* A Play seat's faction page address answers from the catalogue, since Play's fixtures seat factions by slug. */
    seatFactionsResolve: async ({ udfPath, args, run, query }) => {
      if (udfPath !== factionPageSlug) {
        return await run();
      }
      const { id } = args as { id: string };
      return (await query(factionSlugTaken, { slug: id })) === 'live' ? id : null;
    },
  },
});
