import { httpRouter } from 'convex/server';

import { resolveComponentDeliveryRequestSchema } from '../src/shared/asset-publishing/componentPublication';
import {
  completePublicationJobRequestSchema,
  failPublicationJobRequestSchema,
  isCurrentPublicationRequestSchema,
  publicationRevisionRequestSchema,
  takePublicationWorkRequestSchema,
} from '../src/shared/asset-publishing/publication';
import { publisherCaptureSnapshotSchema } from '../src/shared/asset-publishing/publisher-snapshot';
import { resolveRulebookAnnotatedIllustrationRequestSchema } from '../src/shared/rulebooks/annotatedIllustration';
import { RULEBOOK_EDITION_ARTIFACT_KINDS } from '../src/shared/rulebooks/editionArtifacts';
import type { RulebookEditionArtifactKind } from '../src/shared/rulebooks/editionArtifacts';
import {
  RULEBOOK_INDEXING_HEADER,
  completeRulebookArtifactWorkRequestSchema,
  failRulebookArtifactWorkRequestSchema,
  resolveRulebookArtifactDeliveryRequestSchemas,
  takeRulebookArtifactWorkRequestSchema,
} from '../src/shared/rulebooks/editionArtifactWork';
import type { ResolveRulebookArtifactDeliveryRequest } from '../src/shared/rulebooks/editionArtifactWork';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { httpAction } from './_generated/server';
import type { ActionCtx } from './_generated/server';
import { auth } from './auth';
import { handleAuthenticatedJson, InvalidPublicationRequestError, publicationJson } from './lib/publicationHttp';

const http = httpRouter();

auth.addHttpRoutes(http);

function executorSecret() {
  const executor = process.env.ASSET_PUBLISHER_EXECUTOR_SECRET;
  const activation = process.env.ASSET_PUBLISHER_ACTIVATION_SECRET;
  if (!executor || executor === activation) {
    return undefined;
  }
  return executor;
}

function activationSecret() {
  const activation = process.env.ASSET_PUBLISHER_ACTIVATION_SECRET;
  if (!activation || activation === process.env.ASSET_PUBLISHER_EXECUTOR_SECRET) {
    return undefined;
  }
  return activation;
}

async function normalizeJobId(ctx: ActionCtx, jobId: string) {
  const normalized: Id<'publication_jobs'> | null = await ctx.runQuery(internal.publicationJobs.normalizeJobId, {
    jobId,
  });
  if (!normalized) {
    throw new InvalidPublicationRequestError('Invalid Publication job id');
  }
  return normalized;
}

async function normalizeRulebookArtifactId(
  ctx: ActionCtx,
  artifactKind: RulebookEditionArtifactKind,
  artifactId: string
) {
  const normalized: Id<'rulebook_edition_artifacts'> | null = await ctx.runQuery(
    internal.rulebookEditionArtifactWork.normalize,
    { artifactId }
  );
  if (!normalized) {
    throw new InvalidPublicationRequestError(`Invalid Rulebook ${artifactKind.toUpperCase()} artifact id`);
  }
  return normalized;
}

http.route({
  path: '/asset-publishing/revisions',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    return await handleAuthenticatedJson(request, {
      expectedSecret: activationSecret(),
      schema: publicationRevisionRequestSchema,
      execute: async (body) => {
        if (body.operation === 'read') {
          return {
            ok: true,
            schemaVersion: body.schemaVersion,
            operation: body.operation,
            rendererRevisions: await ctx.runQuery(internal.publicationAdmin.readRevisions, {}),
          };
        }
        if (body.operation === 'initialize') {
          return {
            ok: true,
            schemaVersion: body.schemaVersion,
            operation: body.operation,
            ...(await ctx.runMutation(internal.publicationAdmin.initialize, {
              rendererRevisions: body.rendererRevisions,
            })),
          };
        }
        return {
          ok: true,
          schemaVersion: body.schemaVersion,
          operation: body.operation,
          ...(await ctx.runMutation(internal.publicationAdmin.activateRevisions, {
            rendererRevisions: body.rendererRevisions,
          })),
        };
      },
    });
  }),
});

http.route({
  path: '/asset-publishing/executor/take-work',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    return await handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: takePublicationWorkRequestSchema,
      execute: async (body) => ({
        ok: true,
        schemaVersion: body.schemaVersion,
        ...(await ctx.runMutation(internal.publicationJobs.takeWork, { pendingImages: body.pendingImages })),
      }),
    });
  }),
});

http.route({
  path: '/asset-publishing/executor/rulebook-illustration/resolve-delivery',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    return await handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: resolveRulebookAnnotatedIllustrationRequestSchema,
      execute: async ({ schemaVersion: _schemaVersion, ...identity }) =>
        ctx.runQuery(internal.rulebookAnnotatedIllustration.resolveDelivery, identity),
    });
  }),
});

http.route({
  path: '/asset-publishing/executor/component/resolve-delivery',
  method: 'POST',
  handler: httpAction(async (ctx, request) =>
    handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: resolveComponentDeliveryRequestSchema,
      execute: async (body) =>
        ctx.runQuery(internal.componentPublication.resolveDelivery, {
          assetId: body.assetId,
          assetType: body.assetType,
        }),
    })
  ),
});

http.route({
  path: '/asset-publishing/executor/is-current-publication',
  method: 'POST',
  handler: httpAction((ctx, request) =>
    handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: isCurrentPublicationRequestSchema,
      execute: async ({ schemaVersion: _schemaVersion, ...identity }) => ({
        ok: true,
        current: await ctx.runQuery(internal.publicationJobs.isCurrentPublication, identity),
      }),
    })
  ),
});

http.route({
  path: '/asset-publishing/executor/complete-job',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    return await handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: completePublicationJobRequestSchema,
      execute: async (body) => ({
        ok: true,
        ...(await ctx.runMutation(internal.publicationJobs.completeJob, {
          jobId: await normalizeJobId(ctx, body.jobId),
          cacheToken: body.cacheToken,
          payloadHash: body.payloadHash,
          componentGeometry: body.componentGeometry,
        })),
      }),
    });
  }),
});

http.route({
  path: '/asset-publishing/executor/fail-job',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    return await handleAuthenticatedJson(request, {
      expectedSecret: executorSecret(),
      schema: failPublicationJobRequestSchema,
      execute: async (body) => ({
        ok: true,
        ...(await ctx.runMutation(internal.publicationJobs.failJob, {
          jobId: await normalizeJobId(ctx, body.jobId),
          error: body.error,
          pendingImageLease: body.pendingImageLease,
        })),
      }),
    });
  }),
});

for (const artifactKind of RULEBOOK_EDITION_ARTIFACT_KINDS) {
  const executorPath = `/asset-publishing/executor/rulebook-${artifactKind}`;

  http.route({
    path: `${executorPath}/take-work`,
    method: 'POST',
    handler: httpAction(async (ctx, request) =>
      handleAuthenticatedJson(request, {
        expectedSecret: executorSecret(),
        schema: takeRulebookArtifactWorkRequestSchema,
        execute: async (body) => ({
          ok: true,
          schemaVersion: body.schemaVersion,
          items: await ctx.runMutation(internal.rulebookEditionArtifactWork.take, { artifactKind }),
        }),
      })
    ),
  });

  http.route({
    path: `${executorPath}/complete-work`,
    method: 'POST',
    handler: httpAction(async (ctx, request) =>
      handleAuthenticatedJson(request, {
        expectedSecret: executorSecret(),
        schema: completeRulebookArtifactWorkRequestSchema,
        execute: async (body) => ({
          ok: true,
          status: await ctx.runMutation(internal.rulebookEditionArtifactWork.complete, {
            artifactKind,
            artifactId: await normalizeRulebookArtifactId(ctx, artifactKind, body.artifactId),
          }),
        }),
      })
    ),
  });

  http.route({
    path: `${executorPath}/fail-work`,
    method: 'POST',
    handler: httpAction(async (ctx, request) =>
      handleAuthenticatedJson(request, {
        expectedSecret: executorSecret(),
        schema: failRulebookArtifactWorkRequestSchema,
        execute: async (body) => ({
          ok: true,
          status: await ctx.runMutation(internal.rulebookEditionArtifactWork.fail, {
            artifactKind,
            artifactId: await normalizeRulebookArtifactId(ctx, artifactKind, body.artifactId),
            error: body.error,
          }),
        }),
      })
    ),
  });

  http.route({
    path: `${executorPath}/resolve-delivery`,
    method: 'POST',
    handler: httpAction(async (ctx, request) =>
      handleAuthenticatedJson<ResolveRulebookArtifactDeliveryRequest>(request, {
        expectedSecret: executorSecret(),
        schema: resolveRulebookArtifactDeliveryRequestSchemas[artifactKind],
        execute: async (body) => {
          const resolved = await ctx.runQuery(internal.rulebookEditionArtifactWork.resolve, {
            artifactKind,
            rulebookId: body.rulebookId,
            includeIndexing: request.headers.get(RULEBOOK_INDEXING_HEADER) === '1',
            ...('editionNumber' in body ? { editionNumber: body.editionNumber } : {}),
          });
          return resolved
            ? { ok: true, status: 'found' as const, ...resolved }
            : { ok: true, status: 'missing' as const };
        },
      })
    ),
  });
}

http.route({
  path: '/asset-publishing/render',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const authorization = request.headers.get('Authorization') ?? '';
    const jobId = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const job = jobId ? await ctx.runQuery(internal.publicationJobs.readJobForRender, { jobId }) : null;
    return job
      ? publicationJson(
          publisherCaptureSnapshotSchema.parse({
            ok: true,
            assetType: job.assetType,
            payload: job.payload,
            payloadHash: job.payloadHash,
          })
        )
      : publicationJson({ error: 'Not found' }, 404);
  }),
});

export default http;
