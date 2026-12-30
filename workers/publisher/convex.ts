import type { ComponentGeometry, ComponentAssetType } from '../../src/shared/asset-publishing/componentGeometry';
import { resolveComponentDeliveryResponseSchema } from '../../src/shared/asset-publishing/componentPublication';
import type { ComponentDeliveryResolution } from '../../src/shared/asset-publishing/componentPublication';
import { parseTakeWorkResponse } from '../../src/shared/asset-publishing/publication';
import type { TakeWorkResult } from '../../src/shared/asset-publishing/publication';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';
import { publisherErrorMessage, publisherFailureFields } from '../../src/shared/asset-publishing/publisher-diagnostics';
import {
  RULEBOOK_ILLUSTRATION_REQUEST_VERSION,
  resolveRulebookAnnotatedIllustrationResponseSchema,
} from '../../src/shared/rulebooks/annotatedIllustration';
import type {
  RulebookAnnotatedIllustrationIdentity,
  RulebookAnnotatedIllustrationResolution,
} from '../../src/shared/rulebooks/annotatedIllustration';
import type { RulebookEditionArtifactKind } from '../../src/shared/rulebooks/editionArtifacts';
import {
  RULEBOOK_INDEXING_HEADER,
  resolveRulebookArtifactDeliveryResponseSchema,
  rulebookArtifactWorkOutcomeSchema,
  takeRulebookArtifactWorkResponseSchemas,
} from '../../src/shared/rulebooks/editionArtifactWork';
import type {
  AssignedRulebookArtifactJob,
  RulebookArtifactDeliveryResolution,
  RulebookArtifactRoute,
} from '../../src/shared/rulebooks/editionArtifactWork';

export type { AssignedPublicationJob, TakeWorkResult } from '../../src/shared/asset-publishing/publication';

type RecordValue = Record<string, unknown>;

function okRecord(value: unknown): RecordValue {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || (value as RecordValue).ok !== true) {
    throw new Error('Convex Publication response is invalid');
  }
  return value as RecordValue;
}
import { DEFAULT_REQUEST_TIMEOUT_MS, PublisherHttpError, postJson } from './http';
import type { PublisherRequestOptions } from './http';
import { boundedPublisherTelemetryEvent } from './telemetry';

function truncatedError(error: unknown): string {
  return publisherErrorMessage(error).slice(0, 2000);
}

export class ConvexPublisherClient {
  constructor(
    private readonly options: {
      executorBaseUrl: string;
      executorToken: string;
      fetcher?: typeof fetch;
      now?: () => number;
    }
  ) {}

  async takeWork(deadlineAt?: number, pendingImages?: string[]): Promise<TakeWorkResult> {
    const body = { schemaVersion: 1, ...(pendingImages?.length ? { pendingImages } : {}) };
    return parseTakeWorkResponse(await this.postExecutor('take-work', body, deadlineAt));
  }

  async complete(
    jobId: string,
    cacheToken: string,
    deadlineAt?: number,
    payloadHash?: string,
    componentGeometry?: ComponentGeometry
  ): Promise<'completed' | 'missing'> {
    const body = okRecord(
      await this.postExecutor(
        'complete-job',
        {
          schemaVersion: 1,
          jobId,
          cacheToken,
          ...(payloadHash ? { payloadHash } : {}),
          ...(componentGeometry ? { componentGeometry } : {}),
        },
        deadlineAt
      )
    );
    if (body.status !== 'completed' && body.status !== 'missing') {
      throw new Error('Convex complete-job response is invalid');
    }
    return body.status;
  }

  async isCurrentPublication(
    assetType: PublicationAssetType,
    assetId: string,
    cacheToken: string,
    deadlineAt?: number
  ): Promise<boolean> {
    const body = okRecord(
      await this.postExecutor(
        'is-current-publication',
        { schemaVersion: 1, assetType, assetId, cacheToken },
        deadlineAt
      )
    );
    if (typeof body.current !== 'boolean') {
      throw new TypeError('Convex is-current-publication response is invalid');
    }
    return body.current;
  }

  async fail(
    jobId: string,
    error: unknown,
    deadlineAt?: number,
    pendingImageLease?: number
  ): Promise<'pending' | 'error' | 'missing'> {
    const body = okRecord(
      await this.postExecutor(
        'fail-job',
        { schemaVersion: 1, jobId, error: truncatedError(error), pendingImageLease },
        deadlineAt
      )
    );
    if (body.status !== 'pending' && body.status !== 'error' && body.status !== 'missing') {
      throw new Error('Convex fail-job response is invalid');
    }
    return body.status;
  }

  async resolveRulebookAnnotatedIllustration(
    identity: RulebookAnnotatedIllustrationIdentity
  ): Promise<RulebookAnnotatedIllustrationResolution> {
    return resolveRulebookAnnotatedIllustrationResponseSchema.parse(
      await this.postExecutor('rulebook-illustration/resolve-delivery', {
        schemaVersion: RULEBOOK_ILLUSTRATION_REQUEST_VERSION,
        ...identity,
      })
    );
  }

  async resolveComponentDelivery(
    assetId: string,
    assetType: ComponentAssetType = 'faction-leader'
  ): Promise<ComponentDeliveryResolution> {
    const now = this.options.now ?? Date.now;
    const deadlineAt = now() + DEFAULT_REQUEST_TIMEOUT_MS;
    const body = { schemaVersion: 1, assetId, assetType };
    let response: unknown;
    /* The metadata read shares one deadline across both transport attempts. */
    try {
      response = await this.postExecutor('component/resolve-delivery', body, deadlineAt);
    } catch (error) {
      if (!(error instanceof PublisherHttpError) || !error.transient || now() >= deadlineAt) {
        throw error;
      }
      console.warn(
        JSON.stringify(
          boundedPublisherTelemetryEvent({
            event: 'component_delivery_recovery',
            assetId,
            assetType,
            operation: 'resolve_delivery',
            attempt: 1,
            maxAttempts: 2,
            httpStatus: error.status,
            ...publisherFailureFields(error),
          })
        )
      );
      response = await this.postExecutor('component/resolve-delivery', body, deadlineAt);
    }
    return resolveComponentDeliveryResponseSchema.parse(response);
  }

  async takeRulebookArtifactWork<K extends RulebookEditionArtifactKind>(
    artifactKind: K,
    deadlineAt?: number
  ): Promise<AssignedRulebookArtifactJob<K>[]> {
    const response = await this.postExecutor(`rulebook-${artifactKind}/take-work`, { schemaVersion: 1 }, deadlineAt, {
      maximumResponseBytes: 8_000_000,
    });
    return takeRulebookArtifactWorkResponseSchemas[artifactKind].parse(response).items;
  }

  async completeRulebookArtifact(
    artifactKind: RulebookEditionArtifactKind,
    artifactId: string,
    deadlineAt?: number
  ): Promise<'ready' | 'failed' | 'missing'> {
    const response = await this.postExecutor(
      `rulebook-${artifactKind}/complete-work`,
      { schemaVersion: 1, artifactId },
      deadlineAt
    );
    return rulebookArtifactWorkOutcomeSchema.parse(response).status;
  }

  async failRulebookArtifact(
    artifactKind: RulebookEditionArtifactKind,
    artifactId: string,
    error: unknown,
    deadlineAt?: number
  ): Promise<'ready' | 'failed' | 'missing'> {
    const response = await this.postExecutor(
      `rulebook-${artifactKind}/fail-work`,
      { schemaVersion: 1, artifactId, error: truncatedError(error) },
      deadlineAt
    );
    return rulebookArtifactWorkOutcomeSchema.parse(response).status;
  }

  async resolveRulebookArtifactDelivery<K extends RulebookEditionArtifactKind>(
    artifactKind: K,
    route: RulebookArtifactRoute<K>
  ): Promise<RulebookArtifactDeliveryResolution> {
    const fetcher = this.options.fetcher ?? fetch;
    const withIndexing: typeof fetch = (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set(RULEBOOK_INDEXING_HEADER, '1');
      return fetcher(input, { ...init, headers });
    };
    const response = await this.postExecutor(
      `rulebook-${artifactKind}/resolve-delivery`,
      { schemaVersion: 1, ...route },
      undefined,
      'editionNumber' in route ? undefined : { fetcher: withIndexing }
    );
    return resolveRulebookArtifactDeliveryResponseSchema.parse(response);
  }

  private async postExecutor(
    operation: string,
    body: unknown,
    deadlineAt?: number,
    options?: Pick<PublisherRequestOptions, 'fetcher' | 'maximumResponseBytes'>
  ): Promise<unknown> {
    return await postJson(`${this.options.executorBaseUrl}/${operation}`, this.options.executorToken, body, {
      deadlineAt,
      fetcher: this.options.fetcher,
      ...options,
      now: this.options.now,
    });
  }
}
