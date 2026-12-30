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

async function recordFailure(
  ctx: MutationCtx,
  job: Pick<Doc<'publication_jobs'>, '_id' | '_creationTime' | 'attempt_counter' | 'asset_type' | 'asset_id'>,
  error: string,
  now: number
): Promise<'pending' | 'error' | 'superseded'> {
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
    return 'superseded';
  }
  const attemptCounter = job.attempt_counter + 1;
  const status = attemptCounter >= PUBLICATION_MAX_ATTEMPTS ? 'error' : 'pending';
  await ctx.db.patch(job._id, {
    status,
    attempt_counter: attemptCounter,
    expires_at: undefined,
    error,
    updated_at: now,
  });
  return status;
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

export const takeWork = internalMutation({
  args: zodToConvex(takePublicationWorkRequestSchema.omit({ schemaVersion: true })),
  returns: takeWorkResult,
  handler: async (ctx, args) => {
    const now = Date.now();
    const settings = await publicationSettings(ctx);
    const pickupEnabled = settings?.publication_pickup_enabled ?? false;

    const hasReadHeadroom = async () =>
      (await ctx.meta.getTransactionMetrics()).bytesRead.remaining > PUBLICATION_JOB_READ_RESERVE_BYTES;

    let recovered = 0;
    for await (const job of ctx.db
      .query('publication_jobs')
      .withIndex('by_status_and_expires_at', (q) => q.eq('status', 'in_progress').lte('expires_at', now))
      /* Newest lease first, so of two overlapping captures the later one is recovered before the earlier is weighed against it. */
      .order('desc')) {
      if (recovered >= PUBLICATION_MAX_PICKUP || !(await hasReadHeadroom())) {
        break;
      }
      await recordFailure(ctx, job, 'Capture expired before completion', now);
      recovered += 1;
    }

    if (!pickupEnabled) {
      return {
        status: 'empty' as const,
        reason: 'disabled' as const,
        recovered,
        items: [],
      };
    }

    /* Held jobs, such as successors waiting on their asset's capture, are read past rather than filling the batch, up to a bounded scan. */
    const expiresAt = now + PUBLICATION_JOB_EXPIRY_MS;
    const pendingImages = new Set(args.pendingImages);
    const items = [];
    let scanned = 0;
    for await (const job of ctx.db
      .query('publication_jobs')
      .withIndex('by_status_and_created_at', (q) => q.eq('status', 'pending'))) {
      if (items.length >= PUBLICATION_MAX_PICKUP || scanned >= PUBLICATION_PICKUP_SCAN || !(await hasReadHeadroom())) {
        break;
      }
      scanned += 1;
      /* A job for a type the publisher no longer draws, such as the retired enhance token (#3013), would fail the Worker's parse of the whole batch, so it is dropped. */
      if (!isPublicationAssetType(job.asset_type)) {
        await ctx.db.delete(job._id);
        continue;
      }
      /*
       * The new Worker deploys before activation makes this type eligible for pickup.
       * Until then its jobs are dropped rather than held, where they would fill the scan and keep other work waiting; activation rescans every faction.
       */
      if (job.asset_type === 'faction-leader' && !settings?.renderer_revisions['faction-leader']) {
        await ctx.db.delete(job._id);
        continue;
      }
      /* A plain faction face whose revision was rolled back is dropped rather than held, like the blocked token face below; reactivation rescans. */
      if (isFactionFaceAssetType(job.asset_type) && !settings?.renderer_revisions[job.asset_type]) {
        await ctx.db.delete(job._id);
        continue;
      }
      /*
       * A publisher rolled back below the blocked face would reject its payload, so its `.back` jobs are dropped rather than held, which would let them fill the pickup window.
       * Activating the revision that draws the face again rescans every faction, and that re-enqueues them.
       */
      if (
        job.asset_type === 'faction-token' &&
        job.asset_id.endsWith('.back') &&
        (settings?.renderer_revisions['faction-token'] ?? 0) < FACTION_TOKEN_BACK_REVISION
      ) {
        await ctx.db.delete(job._id);
        continue;
      }
      /* An expired lease can leave its image in R2. Wait for recovery before spending another attempt on that face. */
      if (pendingImages.size > 0 && pendingImages.has(publishedR2Key(job.asset_type, job.asset_id))) {
        continue;
      }
      /* Each publication renders one capture at a time, so an older capture can never land after a newer one. */
      const targetJobs = await publicationJobsForAsset(ctx, job.asset_type, job.asset_id);
      if (targetJobs.some((candidate) => candidate.status === 'in_progress')) {
        continue;
      }
      if ((await currentFactionComponentData(ctx, job.asset_type, job.asset_id)) === null) {
        await ctx.db.delete(job._id);
        continue;
      }
      if (!(await firstPageParentIsLive(ctx, job))) {
        await ctx.db.delete(job._id);
        continue;
      }
      /*
       * The key is fixed under the revision active at assignment, which is the one the capture will be drawn with: a Worker deploys before its revision activates.
       * Completion stores it on the publication, so a later job drawing the same content can copy the file rather than render it (#2922).
       */
      const content = captureContent(job.asset_type, settings?.renderer_revisions[job.asset_type], job.asset_data);
      const source = content ? await reusableCapture(ctx, job.asset_id, content.key) : null;
      /*
       * Identical content already being drawn for another asset is held, so the next pickup copies that capture instead of drawing it twice.
       * That includes a twin assigned earlier in this pickup: the mutation reads its own writes.
       */
      if (content && !source && (await isBeingCaptured(ctx, content.key))) {
        continue;
      }
      await ctx.db.patch(job._id, {
        status: 'in_progress',
        expires_at: expiresAt,
        error: undefined,
        updated_at: now,
        content_key: content?.key,
      });
      items.push({
        jobId: job._id,
        assetType: job.asset_type,
        assetId: job.asset_id,
        expiresAt,
        ...(source && content ? { reuse: { ...source, payloadHash: renderPayloadHash(job, content.payload) } } : {}),
      });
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
    if (job?.status !== 'in_progress') {
      return { status: 'missing' as const };
    }
    const status = await recordFailure(ctx, job, args.error.slice(0, 2000), Date.now());
    /* The job is gone and its successor carries the newer save, which the Worker counts like any vanished job. */
    if (status === 'superseded') {
      return { status: 'missing' as const };
    }
    return { status, attemptCounter: job.attempt_counter + 1 };
  },
});
