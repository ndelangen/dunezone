import { v } from 'convex/values';

import { componentGeometrySchema } from '../src/shared/asset-publishing/componentGeometry';
import { ARRAKIS_BOARD_SLUG } from '../src/shared/boards/arrakisOfficial';
import { arrakisBoardCapture } from '../src/shared/boards/arrakisPreset';
import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { createRulebookStarterContents } from '../src/shared/rulebooks/fixtures';
import arrakisOfficialGeometry from '../src/shared/rulebooks/fixtures/arrakis-official-geometry.json';
import { rulebookNameKey } from '../src/shared/rulebooks/metadata';
import type { Id, TableNames } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { mutation, publicQuery } from './functions';
import { scheduleSessionExpiry } from './lib/authSessionLifecycle';
import { insertFaction } from './lib/factionFamilies';
import { isIsolatedLoopbackBackend } from './lib/isolatedBackend';
import { rulebookDraftContentsHash, rulebookEditionContentsHash } from './lib/rulebookEditionContents';
import { nowIso, slugify } from './lib/utils';

function assertTestMode() {
  if (!isIsolatedLoopbackBackend()) {
    throw new Error('E2E helpers require an isolated loopback backend');
  }
}

async function deleteFromTable(ctx: MutationCtx, table: TableNames) {
  while (true) {
    const batch = await ctx.db.query(table).take(128);
    if (batch.length === 0) {
      break;
    }
    await Promise.all(batch.map((doc) => ctx.db.delete(doc._id)));
  }
}

async function clearAllAppData(ctx: MutationCtx) {
  /*
   * Children before parents, and genuinely all of it: a reset that skips a table produces the
   * mystifying flake months later, state from one run surfacing in another. The publication pair and
   * admin_settings had been missing since the faction-sheet era; the asset tables since they landed.
   */
  const tables = [
    'account_deletion_items',
    'account_deletion_operations',
    'leader_skill_stock_sets',
    'card_front_presets',
    'asset_relations',
    'ruleset_asset_slots',
    'publication_job_listings',
    'publication_jobs',
    'publication_assets',
    'former_slugs',
    'assets',
    'admin_settings',
    'ruleset_factions',
    'faq_answers',
    'faq_references',
    'faq_items',
    'group_members',
    'rulebook_edition_illustrations',
    'rulebook_edition_artifacts',
    'rulebook_edition_contents',
    'rulebook_editions',
    'rulebook_drafts',
    'rulebooks',
    'rulesets',
    'factions',
    'groups',
    'profiles',
    'counters',
    'migration_runs',
  ] as const;

  for (const table of tables) {
    await deleteFromTable(ctx, table);
  }

  /* Auth rows survive a fixture reset, so their expiry jobs must survive too. */
  const sessions = await ctx.db.query('authSessions').collect();
  const authJobs = sessions.flatMap((session) => (session.expiry_job_id ? [session.expiry_job_id] : []));
  while (true) {
    const scheduled = await ctx.db.system
      .query('_scheduled_functions')
      .filter((q) => q.and(q.eq(q.field('state.kind'), 'pending'), ...authJobs.map((id) => q.neq(q.field('_id'), id))))
      .take(128);
    if (scheduled.length === 0) {
      break;
    }
    await Promise.all(scheduled.map((job) => ctx.scheduler.cancel(job._id)));
  }

  /* A queued bootstrap may have been canceled before marking its retained session. */
  await Promise.all(sessions.map((session) => scheduleSessionExpiry(ctx, session)));

  while (true) {
    const storedFiles = await ctx.db.system.query('_storage').take(128);
    if (storedFiles.length === 0) {
      break;
    }
    await Promise.all(storedFiles.map((file) => ctx.storage.delete(file._id)));
  }
}

export const status = publicQuery({
  args: {},
  handler: async (ctx) => {
    assertTestMode();
    const profileCount = (await ctx.db.query('profiles').take(500)).length;
    const rulesetCount = (await ctx.db.query('rulesets').take(500)).length;
    return {
      isTest: process.env.IS_TEST === 'true',
      profileCount,
      rulesetCount,
    };
  },
});

export const clearAll = mutation({
  args: {},
  handler: async (ctx) => {
    assertTestMode();
    await clearAllAppData(ctx);
    return { ok: true };
  },
});

/** Puts a Group into the deleted lifecycle state so specs can verify deleted-Group surfaces. */
export const softDeleteGroupBySlug = mutation({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    assertTestMode();
    const group = await ctx.db
      .query('groups')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique();
    if (!group) {
      throw new Error(`Group with slug ${args.slug} not found`);
    }
    await ctx.db.patch(group._id, { is_deleted: true });
    return { groupId: group._id };
  },
});

export const seedBaseline = mutation({
  args: {
    ownerEmail: v.optional(v.string()),
    disposableAccountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertTestMode();
    await clearAllAppData(ctx);

    const users = await ctx.db.query('users').take(500);
    for (const user of users) {
      await ctx.db.patch(user._id, {
        account_state: 'active',
        deleted_at: undefined,
        account_deletion_operation_id: undefined,
      });
    }

    const ownerEmail = args.ownerEmail?.trim().toLowerCase() ?? null;
    if (!ownerEmail) {
      return { seeded: false, reason: 'ownerEmail not provided' as const };
    }

    const ownerUser = users.find((user) => user.email === ownerEmail);

    if (!ownerUser) {
      return { seeded: false, reason: 'owner not found' as const };
    }

    const now = nowIso();
    const username = ownerEmail.split('@')[0] ?? 'e2e-user';
    const profileSlugBase = slugify(username);
    const profileSlug = profileSlugBase.length > 0 ? profileSlugBase : 'e2e-user';
    const profileId = await ctx.db.insert('profiles', {
      user_id: ownerUser._id as Id<'users'>,
      username,
      avatar_url: null,
      account_state: 'active',
      slug: profileSlug,
      created_at: now,
      updated_at: now,
    });

    const disposableAccountEmail = args.disposableAccountEmail?.trim().toLowerCase() ?? null;
    let disposableUserId: Id<'users'> | null = null;
    if (disposableAccountEmail) {
      const disposableUser = users.find((user) => user.email === disposableAccountEmail);
      if (!disposableUser) {
        throw new Error('Disposable account not found');
      }

      disposableUserId = disposableUser._id as Id<'users'>;
      const disposableUsername = disposableAccountEmail.split('@')[0] ?? 'e2e-account-delete';
      const disposableSlugBase = slugify(disposableUsername);
      await ctx.db.insert('profiles', {
        user_id: disposableUser._id as Id<'users'>,
        username: disposableUsername,
        avatar_url: null,
        account_state: 'active',
        slug: disposableSlugBase.length > 0 ? disposableSlugBase : 'e2e-account-delete',
        created_at: now,
        updated_at: now,
      });
    }

    const groupId = await ctx.db.insert('groups', {
      name: 'E2E Baseline Group',
      slug: 'e2e-baseline-group',
      created_at: now,
      created_by: ownerUser._id as Id<'users'>,
      is_deleted: false,
    });

    await ctx.db.insert('group_members', {
      group_id: groupId,
      user_id: ownerUser._id as Id<'users'>,
      status: 'active',
      requested_at: now,
      approved_at: now,
      approved_by: ownerUser._id as Id<'users'>,
    });
    /* Account deletion hands ownership only to a co-member, so the disposable account shares the baseline Group with its owner. */
    if (disposableUserId) {
      await ctx.db.insert('group_members', {
        group_id: groupId,
        user_id: disposableUserId,
        status: 'active',
        requested_at: now,
        approved_at: now,
        approved_by: ownerUser._id as Id<'users'>,
      });
    }

    const rulesetId = await ctx.db.insert('rulesets', {
      name: 'E2EBaselineRuleset',
      about: '',
      slug: 'e2ebaselineruleset',
      created_at: now,
      updated_at: now,
      owner_id: ownerUser._id as Id<'users'>,
      group_id: groupId,
      is_deleted: false,
      image_cover: null,
      cover: null,
    });

    /* The saved Arrakis, published as production's is, so a Rulebook scene can draw it and point at its territories without a publisher. */
    const arrakisId = await ctx.db.insert('assets', {
      type: 'board',
      slug: ARRAKIS_BOARD_SLUG,
      data: { name: 'Arrakis Official', about: '', board: arrakisBoardCapture.definition },
      owner_id: ownerUser._id as Id<'users'>,
      group_id: null,
      created_at: now,
      updated_at: now,
      is_deleted: false,
    });
    await ctx.db.insert('publication_assets', {
      asset_type: 'board',
      asset_id: arrakisId,
      /* A real token: the publisher's illustration answer parses it as a UUID. */
      cache_token: crypto.randomUUID(),
      published_at: Date.now(),
      component_geometry: componentGeometrySchema.parse(arrakisOfficialGeometry),
    });

    return {
      seeded: true,
      profileId,
      groupId,
      rulesetId,
    };
  },
});

/** Six catalogue factions for a real central-and-remote bidding journey on the isolated backend. */
export const seedBiddingTable = mutation({
  args: { ownerEmail: v.string(), slug: v.string() },
  returns: v.object({ rulesetId: v.id('rulesets'), rulesetName: v.string(), names: v.array(v.string()) }),
  handler: async (ctx, args) => {
    assertTestMode();
    const owner = await ctx.db
      .query('users')
      .withIndex('email', (q) => q.eq('email', args.ownerEmail))
      .unique();
    if (!owner) {
      throw new Error('The bidding fixture needs its seeded account.');
    }
    const now = nowIso();
    const rulesetName = `Bidding ${args.slug}`;
    const rulesetId = await ctx.db.insert('rulesets', {
      name: rulesetName,
      about: '',
      slug: args.slug,
      created_at: now,
      updated_at: now,
      owner_id: owner._id,
      group_id: null,
      is_deleted: false,
      image_cover: null,
      cover: null,
    });
    const names = ['Atreides', 'Harkonnen', 'Emperor', 'Spacing Guild', 'Fremen', 'Bene Gesserit'];
    for (const [position, name] of names.entries()) {
      const { _id: factionId } = await insertFaction(ctx, {
        slug: `${args.slug}-${slugify(name)}`,
        data: { ...assetPublishingFaction, name },
        created_at: now,
        updated_at: now,
        owner_id: owner._id,
        group_id: null,
        is_deleted: false,
      });
      await ctx.db.insert('ruleset_factions', { ruleset_id: rulesetId, faction_id: factionId, position });
    }
    return { rulesetId, rulesetName, names };
  },
});

/** Each editor spec gets a fresh saved draft; the two authors never share another spec's work. */
export const seedRulebookEditor = mutation({
  args: { ownerEmail: v.string(), memberEmail: v.string(), slug: v.string(), includeMember: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    assertTestMode();
    const users = await ctx.db.query('users').take(500);
    const owner = users.find((user) => user.email === args.ownerEmail);
    const member = users.find((user) => user.email === args.memberEmail);
    if (!owner || !member) {
      throw new Error('Rulebook authors must sign in before seeding');
    }
    const now = nowIso();
    const groupId = await ctx.db.insert('groups', {
      name: `Rulebook authors ${args.slug}`,
      slug: args.slug,
      created_at: now,
      created_by: owner._id,
      is_deleted: false,
    });
    for (const user of args.includeMember === false ? [owner] : [owner, member]) {
      await ctx.db.insert('group_members', {
        group_id: groupId,
        user_id: user._id,
        status: 'active',
        requested_at: now,
        approved_at: now,
        approved_by: owner._id,
      });
    }
    const rulesetId = await ctx.db.insert('rulesets', {
      name: 'Rulebook editor test',
      slug: args.slug,
      about: '',
      owner_id: owner._id,
      group_id: groupId,
      image_cover: null,
      created_at: now,
      updated_at: now,
      is_deleted: false,
    });
    const rulebookId = await ctx.db.insert('rulebooks', {
      ruleset_id: rulesetId,
      name: 'Starter',
      name_key: rulebookNameKey('Starter'),
      slug: 'starter',
      sort_order: 0,
      current_edition_number: 1,
      created_by: owner._id,
      created_at: now,
      updated_at: now,
      is_deleted: false,
      deleted_at: null,
    });
    const contents = createRulebookStarterContents();
    await ctx.db.insert('rulebook_drafts', {
      rulebook_id: rulebookId,
      revision: 1,
      contents,
      contents_hash: rulebookDraftContentsHash(contents),
      updated_by: owner._id,
      updated_at: now,
    });
    const editionId = await ctx.db.insert('rulebook_editions', {
      rulebook_id: rulebookId,
      edition_number: 1,
      contents_hash: rulebookEditionContentsHash(contents),
      created_by: owner._id,
      created_at: now,
    });
    await ctx.db.insert('rulebook_edition_contents', {
      edition_id: editionId,
      contents,
    });
    return { rulebookId, groupId, rulesetSlug: args.slug, rulebookSlug: 'starter' };
  },
});
