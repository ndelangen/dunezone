import { Migrations } from '@convex-dev/migrations';
import type { FunctionReference } from 'convex/server';

import { components, internal } from './_generated/api';
import { internalMutation } from './functions';
import { parseStoredFactionForRead } from './lib/factionInput';
import { storeVariantData } from './lib/factionVariants';
import schema from './schema';

/*
 * Harkonnen start with two Treachery cards where every other faction starts with one.
 * Norbert chose on 22 December 2026 to write that number onto the four variants of the GF9 Harkonnen faction, and only those;
 * another author's Harkonnen design stays as its author keeps it.
 * Harkonnen also hold up to eight Treachery cards where every other faction holds four, as each of those variants' rules text says;
 * Norbert chose on 25 December 2026 to write that hand limit onto every Harkonnen: those four variants and another author's Harkonnen design.
 * A one-off family in its own module, deleted with its id once production has run it.
 */
const migrations = new Migrations(components.migrations, {
  internalMutation,
  migrationsLocationPrefix: 'factionTreacheryMigrations:',
  schema,
});

/** The addresses of the GF9 Harkonnen faction's variants: GF9, Dreamrules, KISS and GF9 2.0. */
const HARKONNEN_VARIANTS: ReadonlySet<string> = new Set([
  'harkonnen-gf9',
  'harkonnen-dreamrules',
  'harkonnen-kiss',
  'harkonnen-gf9-2-0',
]);

/** Every Harkonnen holds up to eight, the GF9 variants and another author's design alike. */
const HARKONNEN_HAND_LIMIT_VARIANTS: ReadonlySet<string> = new Set([...HARKONNEN_VARIANTS, 'harkonnen-2-original']);

const HARKONNEN_STARTING_TREACHERY_CARDS = 2;
const HARKONNEN_HAND_LIMIT = 8;

/**
 * Gives each listed Harkonnen variant two starting Treachery cards, through the save path, so its sheet republishes.
 * A variant that already names a number keeps it, so a replay, and any deployment without these rows, writes nothing.
 */
export const harkonnen_treachery_count_v1 = migrations.define({
  table: 'factions',
  /* One save per transaction: each schedules its publications and its children's push-down. */
  batchSize: 1,
  migrateOne: async (ctx, row) => {
    if (!HARKONNEN_VARIANTS.has(row.slug) || row.is_deleted) {
      return;
    }
    const data = parseStoredFactionForRead(row.data);
    if (data.rules.treacheryCount !== undefined) {
      return;
    }
    await storeVariantData(ctx, row, {
      ...data,
      rules: { ...data.rules, treacheryCount: HARKONNEN_STARTING_TREACHERY_CARDS },
    });
    console.log(`Faction ${row.slug} now starts with ${HARKONNEN_STARTING_TREACHERY_CARDS} Treachery cards.`);
  },
});

/**
 * Gives each listed Harkonnen a hand limit of eight, through the save path, so its sheet republishes.
 * A variant that already names a hand limit keeps it, so a replay, and any deployment without these rows, writes nothing.
 */
export const harkonnen_hand_limit_v1 = migrations.define({
  table: 'factions',
  /* One save per transaction: each schedules its publications and its children's push-down. */
  batchSize: 1,
  migrateOne: async (ctx, row) => {
    if (!HARKONNEN_HAND_LIMIT_VARIANTS.has(row.slug) || row.is_deleted) {
      return;
    }
    const data = parseStoredFactionForRead(row.data);
    if (data.rules.handLimit !== undefined) {
      return;
    }
    await storeVariantData(ctx, row, { ...data, rules: { ...data.rules, handLimit: HARKONNEN_HAND_LIMIT } });
    console.log(`Faction ${row.slug} now holds up to ${HARKONNEN_HAND_LIMIT} Treachery cards.`);
  },
});

/** Typed by hand, as `CATALOGUE_MIGRATION_IDS` is, so the generated api does not reference itself. */
export const FACTION_TREACHERY_MIGRATION_IDS: Record<string, FunctionReference<'mutation', 'internal'>> = {
  harkonnen_treachery_count_v1: internal.factionTreacheryMigrations.harkonnen_treachery_count_v1,
  harkonnen_hand_limit_v1: internal.factionTreacheryMigrations.harkonnen_hand_limit_v1,
};
