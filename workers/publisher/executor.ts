import { isComponentAssetType } from '../../src/shared/asset-publishing/componentGeometry';
import { PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';
import { TargetRenderError } from './browser';
import type { CapturedArtifact, PublisherBrowserSession } from './browser';
import { readReusableCapture } from './capture-reuse';
import type { ReusedCapture } from './capture-reuse';
import { putComponentEnvelope } from './component-r2';
import { publicationWorkBudget } from './config';
import type { PublisherConfig } from './config';
import type { AssignedPublicationJob, ConvexPublisherClient } from './convex';
import type { PublicAssetBucket } from './delivery';
import type { JpegEncoder } from './image-encode';
import { ImageInspectionError, jpegProfile, pngDimensions } from './image-inspection';
import { recompressCapturedPdf, RECOMPRESSED_PDF_MAX_BYTES } from './pdf-recompress';
import { putPublishedAsset } from './r2';
import type { AssetBucket } from './r2';
import { PendingImageError } from './table-publication';
import type { StageTableImage } from './table-publication';

type BrowserSession = Pick<PublisherBrowserSession, 'capture' | 'close' | 'sessionId'>;
type PublisherClient = Pick<ConvexPublisherClient, 'complete' | 'fail'>;

export type ItemListDependencies = {
  /** Reading is optional: without it, a job Convex marks as reusable is rendered. */
  bucket: AssetBucket & Partial<Pick<PublicAssetBucket, 'get'>>;
  client: PublisherClient;
  stageImage?: StageTableImage;
  openBrowser: () => Promise<BrowserSession>;
  /**
   * Required rather than optional: an image type cannot publish without it, and a missing encoder should be a compile error rather than a job that fails ten times in production.
   */
  encodeJpeg: JpegEncoder;
  now?: () => number;
};

export type ItemListExecution = {
  assigned: number;
  rendered: number;
  /** Jobs published by copying an identical finished capture rather than rendering (#2922). */
  reused: number;
  completed: number;
  failed: number;
  missing: number;
  unprocessed: number;
  browserOpened: boolean;
  browserClosed: boolean;
  browserSessionId: string | null;
  recompressedImages: number;
  recompressionSavedBytes: number;
  encodedImages: number;
};

function assertPublishedJpeg(bytes: Uint8Array, expected: { widthPx: number; heightPx: number }): void {
  const profile = jpegProfile(bytes);
  if (!profile.progressive) {
    throw new TargetRenderError(`Encoded JPEG is not progressive: start-of-frame ${profile.startOfFrame}`);
  }
  if (profile.widthPx !== expected.widthPx || profile.heightPx !== expected.heightPx) {
    throw new TargetRenderError(
      `Encoded JPEG must be ${expected.widthPx}x${expected.heightPx}, got ${profile.widthPx}x${profile.heightPx}`
    );
  }
}

function assertPublishableSize(label: string, bytes: Uint8Array, maximum: number): void {
  if (bytes.byteLength <= 0 || bytes.byteLength > maximum) {
    throw new TargetRenderError(`${label} must be between 1 and ${maximum} bytes`);
  }
}

/**
 * The capture, turned into the bytes that go to R2.
 *
 * The two paths differ in how they treat failure, and deliberately.
 * Recompression is an optimization on bytes that are already publishable, so a failure logs and publishes the capture untouched.
 * Encoding is not optional: a PNG stored under a `.jpg` route is the wrong file, so a failure fails the job and the retry ladder takes it from there.
 */
async function publishableBytes(
  captured: CapturedArtifact,
  assetType: PublicationAssetType,
  jobId: string,
  config: PublisherConfig,
  dependencies: ItemListDependencies,
  result: ItemListExecution
): Promise<Uint8Array> {
  const { capture: plan } = PUBLICATION_TARGETS[assetType];
  if (captured.output === 'png' && plan.output === 'image') {
    const encoded = await dependencies.encodeJpeg(captured.bytes, assetType);
    const geometry = assetType === 'rulebook-first-page' ? pngDimensions(captured.bytes) : plan;
    assertPublishedJpeg(encoded, geometry);
    assertPublishableSize('Encoded JPEG', encoded, plan.maxBytes);
    result.encodedImages += 1;
    return encoded;
  }
  if (captured.output !== 'pdf' || plan.output !== 'pdf') {
    throw new TargetRenderError(`Capture produced ${captured.output} for ${assetType}, which publishes ${plan.output}`);
  }
  assertPublishableSize('Captured PDF', captured.bytes, config.pdfMaxBytes);

  /*
   * In-place recompression (#257): lossless-downsample the big RGB portrait rasters;
   * everything else byte-untouched. A recompression failure never blocks publishing: the
   * capture is stored as-is.
   */
  try {
    const recompressed = await recompressCapturedPdf(captured.bytes);
    if (recompressed.bytesAfter > RECOMPRESSED_PDF_MAX_BYTES) {
      throw new TargetRenderError(`Recompressed PDF must be at most ${RECOMPRESSED_PDF_MAX_BYTES} bytes`);
    }
    result.recompressedImages += recompressed.swappedImages;
    result.recompressionSavedBytes += recompressed.bytesBefore - recompressed.bytesAfter;
    return recompressed.bytes;
  } catch (error) {
    if (error instanceof TargetRenderError) {
      throw error;
    }
    console.warn(
      JSON.stringify({
        event: 'publisher.recompression_failed',
        jobId,
        message: error instanceof Error ? error.message : String(error),
      })
    );
    return captured.bytes;
  }
}

async function stageCapture(
  dependencies: ItemListDependencies,
  item: AssignedPublicationJob,
  published: ReusedCapture,
  cacheToken: string
) {
  const component = isComponentAssetType(item.assetType);
  const { bytes, payloadHash, componentGeometry } = published;
  if (component && !componentGeometry) {
    throw new TargetRenderError('Component capture has no geometry');
  }
  const staged = await dependencies.stageImage?.(
    { assetType: item.assetType, assetId: item.assetId, cacheToken, payloadHash },
    bytes
  );
  if (component && componentGeometry) {
    try {
      await putComponentEnvelope(
        dependencies.bucket,
        item,
        payloadHash,
        cacheToken,
        staged?.bytes ?? bytes,
        componentGeometry
      );
    } catch (error) {
      /* Completion has not been attempted, so there is no acceptance to recover. */
      await staged?.finish(false);
      throw error;
    }
  }
  if (!staged && item.assetType !== 'faction-leader') {
    await putPublishedAsset(dependencies.bucket, item, payloadHash, cacheToken, bytes);
  }
  return staged;
}

async function publishCapture(
  dependencies: ItemListDependencies,
  item: AssignedPublicationJob,
  published: ReusedCapture,
  requestDeadline: () => number
) {
  const cacheToken = crypto.randomUUID();
  const staged = await stageCapture(dependencies, item, published, cacheToken);
  const completion = isComponentAssetType(item.assetType)
    ? await dependencies.client.complete(
        item.jobId,
        cacheToken,
        requestDeadline(),
        published.payloadHash,
        published.componentGeometry
      )
    : await dependencies.client.complete(item.jobId, cacheToken, requestDeadline());
  await staged?.finish(completion === 'completed');
  return completion;
}

/** Release individual captures. Infrastructure failures stop the batch for lease recovery. */
async function releaseItem(
  client: PublisherClient,
  item: AssignedPublicationJob,
  error: unknown,
  deadline: number
): Promise<'failed' | 'missing' | 'deferred'> {
  if (error instanceof PendingImageError) {
    const status = await client.fail(item.jobId, error, deadline, item.expiresAt);
    return status === 'missing' ? 'missing' : 'deferred';
  }
  if (error instanceof TargetRenderError || error instanceof ImageInspectionError) {
    const status = await client.fail(item.jobId, error, deadline);
    return status === 'missing' ? 'missing' : 'failed';
  }
  throw error;
}

/** Open one browser on the first capture miss. A fully reused batch needs none. */
export async function executeItemList(
  config: PublisherConfig,
  items: AssignedPublicationJob[],
  dependencies: ItemListDependencies
): Promise<ItemListExecution> {
  if (items.length < 1) {
    throw new Error('Assigned Publication job list must not be empty');
  }
  const now = dependencies.now ?? Date.now;
  const budget = publicationWorkBudget(config, now);
  const result: ItemListExecution = {
    assigned: items.length,
    rendered: 0,
    reused: 0,
    completed: 0,
    failed: 0,
    missing: 0,
    unprocessed: items.length,
    browserOpened: false,
    browserClosed: false,
    browserSessionId: null,
    recompressedImages: 0,
    recompressionSavedBytes: 0,
    encodedImages: 0,
  };

  let browser: BrowserSession | undefined;
  let executionError: unknown;
  try {
    for (const item of items) {
      if (now() >= budget.workDeadlineAt) {
        break;
      }
      try {
        let published = await readReusableCapture(dependencies.bucket, item);
        if (published) {
          result.reused += 1;
        } else {
          if (!browser) {
            browser = await dependencies.openBrowser();
            result.browserOpened = true;
            result.browserSessionId = browser.sessionId();
          }
          const artifact = await browser.capture(
            item.jobId,
            item.assetType,
            Math.min(config.browserCaptureTimeoutMs, budget.workDeadlineAt - now())
          );
          result.rendered += 1;
          const bytes = await publishableBytes(artifact, item.assetType, item.jobId, config, dependencies, result);
          published = { ...artifact, bytes };
        }

        const completion = await publishCapture(dependencies, item, published, () => budget.requestDeadline());
        result[completion] += 1;
        result.unprocessed -= 1;
      } catch (error) {
        const outcome = await releaseItem(dependencies.client, item, error, budget.requestDeadline());
        if (outcome !== 'deferred') {
          result[outcome] += 1;
          result.unprocessed -= 1;
        }
      }
    }
  } catch (error) {
    executionError = error;
  } finally {
    if (browser) {
      try {
        await browser.close();
        result.browserClosed = true;
      } catch (error) {
        executionError ??= new Error('Browser cleanup failed', { cause: error });
      }
    }
  }

  if (executionError) {
    throw executionError;
  }
  return result;
}
