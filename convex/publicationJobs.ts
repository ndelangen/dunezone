import { zodToConvex } from 'convex-helpers/server/zod4';
import { v } from 'convex/values';

import { componentGeometrySchema, isComponentAssetType } from '../src/shared/asset-publishing/componentGeometry';
import { componentPublicationEnvelopeSchema } from '../src/shared/asset-publishing/componentPublication';
import {
  isCurrentPublicationRequestSchema,
  parsePublicationAssetData,
  publicationCaptureReuseSchema,
  PUBLICATION_JOB_EXPIRY_MS,
  PUBLICATION_MAX_ATTEMPTS,
  PUBLICATION_MAX_PICKUP,
  RULEBOOK_FIRST_PAGE_ASSET_TYPE,
  takePublicationWorkRequestSchema,
} from '../src/shared/asset-publishing/publication';
import {
  isPublicationAssetType,
  PUBLICATION_ASSET_TYPES,
  publishedR2Key,
} from '../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../src/shared/asset-publishing/publicationTargets';
import { sha256Hex } from '../src/shared/sha256';
import type { Doc } from './_generated/dataModel';
import { internalQuery } from './_generated/server';
import { internalMutation } from './functions';
import { capturedBoardGeometry } from './lib/boardPublicationGeometry';
import { captureContent, isBeingCaptured, reusableCapture } from './lib/captureReuse';
import {
  currentFactionComponentData,
  currentFactionLeaderData,
  FACTION_TOKEN_BACK_REVISION,
  isFactionFaceAssetType,
  publicationJobsForAsset,
  publicationSettings,
} from './lib/publication';
import { rulebookForArtifactDelivery } from './lib/rulebookEditionArtifacts';
import type { MutationCtx, QueryCtx } from './types';

/**
 * Whether a first-page job still has a live Rulebook and Ruleset behind it, read from the job's own row before its frozen page is parsed.
 * A book discarded after its job was queued is settled here rather than captured, so the retained payload is never rendered.
 */
async function firstPageParentIsLive(ctx: Pick<QueryCtx, 'db'>, job: Doc<'publication_jobs'>) {
  if (job.asset_type !== RULEBOOK_FIRST_PAGE_ASSET_TYPE) {
    return true;
  }
  const rulebookId = (job.asset_data as { rulebookId?: unknown } | null)?.rulebookId;
  return typeof rulebookId === 'string' && (await rulebookForArtifactDelivery(ctx, rulebookId)) !== null;
}

function renderPayloadHash(job: Doc<'publication_jobs'>, payload: unknown) {
  return sha256Hex(
    JSON.stringify(job.asset_type === 'faction-leader' ? { payload, version: job.component_version } : payload)
  );
}

/* How many pending jobs one pickup reads past held ones to fill its batch. */
const PUBLICATION_PICKUP_SCAN = PUBLICATION_MAX_PICKUP * 5;
/*
 * What one more job may still read: itself, its siblings and its parent checks.
 * A board job carries its whole board definition (hundreds of KB), so recovery and pickup counted only in rows could pass the transaction's read limit, and every retry would then roll back without recovering or assigning anything.
 */
const PUBLICATION_JOB_READ_RESERVE_BYTES = 5_000_000;

const publicationJobResult = v.object({
  jobId: v.id('publication_jobs'),
  assetType: v.string(),
  assetId: v.string(),
  expiresAt: v.number(),
  /** A finished capture of identical drawn content, which the publisher copies under this job's own id instead of rendering. */
  reuse: v.optional(zodToConvex(publicationCaptureReuseSchema)),
});

const takeWorkResult = v.union(
  v.object({
    status: v.literal('empty'),
    reason: v.union(v.literal('disabled'), v.literal('no_pending_work')),
    recovered: v.number(),
    items: v.array(publicationJobResult),
  }),
  v.object({
    status: v.literal('assigned'),
    recovered: v.number(),
    items: v.array(publicationJobResult),
  })
);

/** A capture blocked by a pending image has no failure to record. A newer save supersedes either outcome. */
async function releaseCapture(
  ctx: MutationCtx,
  job: Pick<Doc<'publication_jobs'>, '_id' | '_creationTime' | 'attempt_counter' | 'asset_type' | 'asset_id'>,
  error: string | undefined,
  now: number
): Promise<{ status: 'pending' | 'error'; attemptCounter: number } | { status: 'missing' }> {
  /*
   * A successor saved during the capture holds newer data, so this job is dropped rather than retried after it.
   * Only a newer pending job supersedes: an older one is left by captures that overlapped before they ran one at a time, and pickup order then captures it first.
   */
  const siblings = await publicationJobsForAsset(ctx, job.asset_type, job.asset_id);
  if (
    siblings.some(
      (sibling) => sibling.status === 'pending' && sibling._id !== job._id && sibling._creationTime > job._creationTime
    )
  ) {
    await ctx.db.delete(job._id);
    return { status: 'missing' };
  }
  const attemptCounter = job.attempt_counter + (error === undefined ? 0 : 1);
  const status = attemptCounter >= PUBLICATION_MAX_ATTEMPTS ? 'error' : 'pending';
  await ctx.db.patch(job._id, {
    status,
    attempt_counter: attemptCounter,
    expires_at: undefined,
    error,
    updated_at: now,
  });
  return { status, attemptCounter };
}

/**
 * Whether a captured payload still draws what the source draws now;
 * both sides go through the payload schema first.
 * The job holds parsed data in schema key order, while a background resolved from a preset keeps the preset's key order, so raw JSON discarded every finished capture of such a faction.
 */
function samePublicationData(assetType: PublicationAssetType, current: unknown, captured: unknown): boolean {
  if (current === null || current === undefined) {
    return false;
  }
  try {
    return (
      JSON.stringify(parsePublicationAssetData(assetType, current)) ===
      JSON.stringify(parsePublicationAssetData(assetType, captured))
    );
  } catch {
    /* A source that no longer parses draws something else, as the raw comparison judged it. */
    return false;
  }
}

async function hasReadHeadroom(ctx: MutationCtx) {
  return (await ctx.meta.getTransactionMetrics()).bytesRead.remaining > PUBLICATION_JOB_READ_RESERVE_BYTES;
}

async function recoverExpiredLeases(ctx: MutationCtx, now: number) {
  let recovered = 0;
  for await (const job of ctx.db
    .query('publication_jobs')
    .withIndex('by_status_and_expires_at', (q) => q.eq('status', 'in_progress').lte('expires_at', now))
    /* Recover newer saves first so they supersede older captures of the same asset. */
    .order('desc')) {
    if (recovered >= PUBLICATION_MAX_PICKUP || !(await hasReadHeadroom(ctx))) {
      break;
    }
    await releaseCapture(ctx, job, 'Capture expired before completion', now);
    recovered += 1;
  }
  return recovered;
}

function rendererSupportsFace(assetType: PublicationAssetType, assetId: string, revision: number | undefined) {
  if (assetType === 'faction-leader' || isFactionFaceAssetType(assetType)) {
    return Boolean(revision);
  }
  if (assetType === 'faction-token' && assetId.endsWith('.back')) {
    return (revision ?? 0) >= FACTION_TOKEN_BACK_REVISION;
  }
  return true;
}

type Pickup = {
  now: number;
  expiresAt: number;
  pendingImages: ReadonlySet<string>;
  revisions: Doc<'admin_settings'>['renderer_revisions'];
};

async function leasePendingJob(ctx: MutationCtx, job: Doc<'publication_jobs'>, pickup: Pickup) {
  const { asset_type: assetType, asset_id: assetId } = job;
  const revision = pickup.revisions[assetType];
  /* A retired or inactive face would invalidate the whole batch. Activation rescans every faction. */
  if (!isPublicationAssetType(assetType) || !rendererSupportsFace(assetType, assetId, revision)) {
    await ctx.db.delete(job._id);
    return null;
  }
  /* An expired lease can leave its image in R2. Wait for recovery before spending another attempt on that face. */
  if (pickup.pendingImages.size > 0 && pickup.pendingImages.has(publishedR2Key(assetType, assetId))) {
    return null;
  }
  /* Each publication renders one capture at a time, so an older capture can never land after a newer one. */
  const targetJobs = await publicationJobsForAsset(ctx, assetType, assetId);
  if (targetJobs.some((candidate) => candidate.status === 'in_progress')) {
    return null;
  }
  if (
    (await currentFactionComponentData(ctx, assetType, assetId)) === null ||
    !(await firstPageParentIsLive(ctx, job))
  ) {
    await ctx.db.delete(job._id);
    return null;
  }

  /* The active revision fixes the content key that completion stores for future copies. */
  const content = captureContent(assetType, revision, job.asset_data);
  const source = content ? await reusableCapture(ctx, assetId, content.key) : null;
  /* This mutation sees its own leases, so identical faces in the same batch can wait for the first capture. */
  if (content && !source && (await isBeingCaptured(ctx, content.key))) {
    return null;
  }
  await ctx.db.patch(job._id, {
    status: 'in_progress',
    expires_at: pickup.expiresAt,
    error: undefined,
    updated_at: pickup.now,
    content_key: content?.key,
  });
  return {
    jobId: job._id,
    assetType,
    assetId,
    expiresAt: pickup.expiresAt,
    ...(source && content ? { reuse: { ...source, payloadHash: renderPayloadHash(job, content.payload) } } : {}),
  };
}

export const takeWork = internalMutation({
  args: zodToConvex(takePublicationWorkRequestSchema.omit({ schemaVersion: true })),
  returns: takeWorkResult,
  handler: async (ctx, args) => {
    const now = Date.now();
    const settings = await publicationSettings(ctx);
    const recovered = await recoverExpiredLeases(ctx, now);
    if (!settings?.publication_pickup_enabled) {
      return {
        status: 'empty' as const,
        reason: 'disabled' as const,
        recovered,
        items: [],
      };
    }

    /* Held jobs, such as successors waiting on their asset's capture, are read past rather than filling the batch, up to a bounded scan. */
    const pickup: Pickup = {
      now,
      expiresAt: now + PUBLICATION_JOB_EXPIRY_MS,
      pendingImages: new Set(args.pendingImages),
      revisions: settings.renderer_revisions,
    };
    const items = [];
    let scanned = 0;
    for await (const job of ctx.db
      .query('publication_jobs')
      .withIndex('by_status_and_created_at', (q) => q.eq('status', 'pending'))) {
      if (
        items.length >= PUBLICATION_MAX_PICKUP ||
        scanned >= PUBLICATION_PICKUP_SCAN ||
        !(await hasReadHeadroom(ctx))
      ) {
        break;
      }
      scanned += 1;
      const item = await leasePendingJob(ctx, job, pickup);
      if (item) {
        items.push(item);
      }
    }

    return items.length === 0
      ? {
          status: 'empty' as const,
          reason: 'no_pending_work' as const,
          recovered,
          items,
        }
      : {
          status: 'assigned' as const,
          recovered,
          items,
        };
  },
});

export const normalizeJobId = internalQuery({
  args: { jobId: v.string() },
  returns: v.union(v.id('publication_jobs'), v.null()),
  handler: async (ctx, args) => ctx.db.normalizeId('publication_jobs', args.jobId),
});

/**
 * The capture page's whole view of a job.
 *
 * The asset type comes off the job's own column rather than out of the payload, so what a snapshot claims to be and what the executor was assigned cannot disagree.
 * Ordinary assets retain their payload hash.
 * Component hashes also bind the saved member version, so an expired capture cannot complete a reused job.
 */
export const readJobForRender = internalQuery({
  /* Any string: an id that names no job reads as no job, so the render endpoint needs no separate normalizing call. */
  args: { jobId: v.string() },
  returns: v.union(
    v.object({
      assetType: v.union(...PUBLICATION_ASSET_TYPES.map((assetType) => v.literal(assetType))),
      payload: v.any(),
      payloadHash: v.string(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const jobId = ctx.db.normalizeId('publication_jobs', args.jobId);
    const job = jobId ? await ctx.db.get(jobId) : null;
    if (job?.status !== 'in_progress' || (job.expires_at ?? 0) <= Date.now()) {
      return null;
    }
    if (!isPublicationAssetType(job.asset_type)) {
      return null;
    }
    if ((await currentFactionComponentData(ctx, job.asset_type, job.asset_id)) === null) {
      return null;
    }
    if (!(await firstPageParentIsLive(ctx, job))) {
      return null;
    }
    const payload = parsePublicationAssetData(job.asset_type, job.asset_data);
    return {
      assetType: job.asset_type,
      payload,
      payloadHash: renderPayloadHash(job, payload),
    };
  },
});

/** Completion deletes the job, so a Worker that lost the reply checks the published token. */
export const isCurrentPublication = internalQuery({
  args: zodToConvex(isCurrentPublicationRequestSchema.omit({ schemaVersion: true })),
  returns: v.boolean(),
  handler: async (ctx, { assetType, assetId, cacheToken }) => {
    const publication = await ctx.db
      .query('publication_assets')
      .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
      .unique();
    return publication?.cache_token === cacheToken;
  },
});

export const completeJob = internalMutation({
  args: {
    jobId: v.id('publication_jobs'),
    cacheToken: v.string(),
    payloadHash: v.optional(v.string()),
    componentGeometry: v.optional(zodToConvex(componentGeometrySchema)),
  },
  returns: v.union(
    v.object({
      status: v.literal('completed'),
      publishedAt: v.number(),
    }),
    v.object({ status: v.literal('missing') })
  ),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (job?.status !== 'in_progress') {
      return { status: 'missing' as const };
    }

    const existing = await ctx.db
      .query('publication_assets')
      .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', job.asset_type).eq('asset_id', job.asset_id))
      .take(2);
    if (existing.length > 1) {
      throw new Error('Publication invariant violated: duplicate assets');
    }
    if (job.asset_type === 'faction-leader') {
      if (!componentPublicationEnvelopeSchema.shape.revision.safeParse(args.cacheToken).success) {
        return { status: 'missing' as const };
      }
      const capturedPayload = parsePublicationAssetData(job.asset_type, job.asset_data);
      if (args.payloadHash !== renderPayloadHash(job, capturedPayload)) {
        return { status: 'missing' as const };
      }
      const current = await currentFactionLeaderData(ctx, job.asset_id);
      const jobs = await publicationJobsForAsset(ctx, job.asset_type, job.asset_id);
      const superseded = jobs.some((candidate) => (candidate.component_version ?? 0) > (job.component_version ?? 0));
      const alreadyReplaced = (existing[0]?.component_version ?? 0) >= (job.component_version ?? 0);
      if (!current || superseded || alreadyReplaced || !samePublicationData(job.asset_type, current, job.asset_data)) {
        await ctx.db.delete(job._id);
        return { status: 'missing' as const };
      }
    }
    /* A face removed or changed while its capture ran keeps no stale image. */
    if (
      isFactionFaceAssetType(job.asset_type) &&
      !samePublicationData(
        job.asset_type,
        await currentFactionComponentData(ctx, job.asset_type, job.asset_id),
        job.asset_data
      )
    ) {
      await ctx.db.delete(job._id);
      return { status: 'missing' as const };
    }
    const geometry =
      args.componentGeometry === undefined ? undefined : componentGeometrySchema.parse(args.componentGeometry);
    if (!geometry && isComponentAssetType(job.asset_type) && job.asset_type !== 'faction-leader') {
      return { status: 'missing' as const };
    }
    if (geometry) {
      if (
        !isComponentAssetType(job.asset_type) ||
        args.payloadHash !== renderPayloadHash(job, parsePublicationAssetData(job.asset_type, job.asset_data))
      ) {
        return { status: 'missing' as const };
      }
    }
    /* A saved board publishes only its image; its territories are kept from the same captured save, so a Rulebook never pairs an old image with newer geometry. */
    const storedGeometry = job.asset_type === 'board' ? capturedBoardGeometry(job.asset_data) : geometry;
    const publishedAt = Date.now();
    if (existing[0]) {
      await ctx.db.patch(existing[0]._id, {
        cache_token: args.cacheToken,
        component_geometry: storedGeometry,
        component_version: job.component_version,
        content_key: job.content_key,
        published_at: publishedAt,
      });
    } else {
      await ctx.db.insert('publication_assets', {
        asset_type: job.asset_type,
        asset_id: job.asset_id,
        cache_token: args.cacheToken,
        component_geometry: storedGeometry,
        component_version: job.component_version,
        content_key: job.content_key,
        published_at: publishedAt,
      });
    }
    await ctx.db.delete(job._id);
    return { status: 'completed' as const, publishedAt };
  },
});

export const failJob = internalMutation({
  args: {
    jobId: v.id('publication_jobs'),
    error: v.string(),
    pendingImageLease: v.optional(v.number()),
  },
  returns: v.union(
    v.object({
      status: v.union(v.literal('pending'), v.literal('error')),
      attemptCounter: v.number(),
    }),
    v.object({ status: v.literal('missing') })
  ),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    const { pendingImageLease } = args;
    if (job?.status !== 'in_progress' || (pendingImageLease !== undefined && job.expires_at !== pendingImageLease)) {
      return { status: 'missing' as const };
    }
    const error = pendingImageLease === undefined ? args.error.slice(0, 2000) : undefined;
    return await releaseCapture(ctx, job, error, Date.now());
  },
});
