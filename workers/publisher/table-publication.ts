import { z } from 'zod';

import {
  MAX_PENDING_IMAGES,
  MAX_PENDING_IMAGE_KEY_LENGTH,
  PUBLICATION_JOB_EXPIRY_MS,
} from '../../src/shared/asset-publishing/publication';
import {
  isPublicationAssetType,
  PUBLICATION_TARGETS,
  publishedR2Key,
} from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';
import type { ConvexPublisherClient } from './convex';
import { pieceCapture } from './image-encode';
import { completeJpeg, ImageInspectionError } from './image-inspection';
import { putPublishedAsset } from './r2';
import { storeTableFile } from './table-files';
import { tableImageBytes } from './tts-images';
import type { TtsImages } from './tts-images';

/* Temporary, private captures survive a lost completion reply. No public route
 * serves this prefix. Only an accepted revision can create a public file. */
const PENDING = 'pending-table-images/';
/* Longer than both a publication lease and the executor request deadline. */
const RECOVERY_AGE_MS = PUBLICATION_JOB_EXPIRY_MS + 30_000;
const CLAIM_LENGTH = 36;

export class PendingImageError extends Error {}

export function pendingImageKey(key: string) {
  return PENDING + key;
}

function temporaryKey(image: Image) {
  return pendingImageKey(publishedR2Key(image.assetType, image.assetId));
}

/* One slot per face serializes promotions even across an edit followed by a
 * revert to identical bytes. A new claim changes the temporary ETag even if
 * both publications encode exactly the same JPEG. */
function claimed(bytes: Uint8Array) {
  const data = new Uint8Array(CLAIM_LENGTH + bytes.byteLength);
  data.set(new TextEncoder().encode(crypto.randomUUID()));
  data.set(bytes, CLAIM_LENGTH);
  return data;
}

const identity = z.object({
  assetType: z.custom<PublicationAssetType>((value) => typeof value === 'string' && isPublicationAssetType(value)),
  assetId: z.string().min(1),
  cacheToken: z.uuid(),
  payloadHash: z.string().regex(/^[a-f0-9]{64}$/),
});

type Image = z.infer<typeof identity>;
type Bucket = Pick<R2Bucket, 'put' | 'get' | 'head' | 'delete'>;
type Publication = { bytes: Uint8Array; finish: (accepted: boolean) => Promise<void> };
export type StageTableImage = (image: Image, bytes: Uint8Array) => Promise<Publication | null>;

export function leaderFileKey(assetId: string, revision: string) {
  return `table-leaders/${assetId}/${revision}`;
}

function publicImage(type: PublicationAssetType) {
  return type !== 'rulebook-first-page' && PUBLICATION_TARGETS[type].capture.output === 'image';
}

/* The model uses the board JPEG itself. A reused piece can still have an
 * older colour encoding, so use the same conversion as a legacy download. */
async function prepare(images: TtsImages['IMAGES'], type: PublicationAssetType, bytes: Uint8Array) {
  const capture = pieceCapture(type);
  if (!capture) {
    const plan = PUBLICATION_TARGETS[type].capture;
    if (plan.output !== 'image' || !completeJpeg(bytes, plan)) {
      throw new ImageInspectionError('Expected a complete board JPEG at its published dimensions');
    }
    return bytes;
  }
  const cooked = await tableImageBytes(images, new Response(bytes), { capture, format: 'jpeg', cover: false });
  if (!cooked) {
    throw new ImageInspectionError('Invalid table image dimensions');
  }
  return cooked;
}

type Reservation = { claim: R2Object; started: number };
type ReservedImage = Reservation & { image: Image; bytes: Uint8Array };

async function promote(bucket: Bucket, reservation: ReservedImage, previous: R2Object | null) {
  if (!(await ownsClaim(bucket, reservation))) {
    return;
  }
  const { bytes, image } = reservation;
  const file = await storeTableFile(bucket, bytes, 'jpg');
  /* Archival can outlast the claim even when the previous image has exactly the same bytes. */
  if (!(await ownsClaim(bucket, reservation))) {
    return;
  }
  const { assetType, assetId, cacheToken, payloadHash } = image;
  if (assetType === 'faction-leader') {
    /* Leader images are pinned to immutable component envelopes. */
    await bucket.put(leaderFileKey(assetId, cacheToken), new Uint8Array(), {
      onlyIf: { etagDoesNotMatch: '*' },
      customMetadata: { tableFile: file },
    });
    return;
  }
  await putPublishedAsset(bucket, image, payloadHash, cacheToken, bytes, {
    file,
    onlyIf: previous ? { etagMatches: previous.etag } : { etagDoesNotMatch: '*' },
  });
}

function previousImage(bucket: Bucket, image: Image) {
  if (image.assetType === 'faction-leader') {
    return null;
  }
  return bucket.head(publishedR2Key(image.assetType, image.assetId));
}

/*
 * Recovery can take over a stalled write.
 * The original owner must stop before that window and must never delete a later owner's capture.
 */
async function ownsClaim(bucket: Bucket, { claim, started }: Reservation) {
  const live = await bucket.head(claim.key);
  return (
    live?.etag === claim.etag &&
    live.customMetadata?.cacheToken === claim.customMetadata?.cacheToken &&
    Date.now() - started < PUBLICATION_JOB_EXPIRY_MS
  );
}

async function release(bucket: Bucket, reservation: Reservation) {
  if (await ownsClaim(bucket, reservation)) {
    await bucket.delete(reservation.claim.key);
    return true;
  }
  return false;
}

export function stageTableImage(bucket: Bucket, images: TtsImages['IMAGES']): StageTableImage {
  return async (image, input) => {
    if (!publicImage(image.assetType)) {
      return null;
    }
    const meta = identity.parse(image);
    const bytes = await prepare(images, meta.assetType, input);
    const key = temporaryKey(meta);
    const started = Date.now();
    const saved = await bucket.put(key, claimed(bytes), { customMetadata: meta, onlyIf: { etagDoesNotMatch: '*' } });
    if (!saved) {
      throw new PendingImageError('Could not stage table image while a previous publication is pending');
    }
    const reservation = { image: meta, bytes, claim: saved, started };
    let previous: R2Object | null;
    try {
      previous = await previousImage(bucket, meta);
    } catch (error) {
      await release(bucket, reservation);
      throw error;
    }
    return {
      bytes,
      async finish(accepted) {
        if (accepted) {
          await promote(bucket, reservation, previous);
        }
        await release(bucket, reservation);
      },
    };
  };
}

type Confirmation = Pick<ConvexPublisherClient, 'isCurrentPublication'>;

async function recover(bucket: Bucket, client: Confirmation, pending: R2Object, deadline: number) {
  const staged = await bucket.get(pending.key);
  if (!staged) {
    return true;
  }
  if (staged.etag !== pending.etag) {
    await staged.body.cancel();
    return undefined;
  }
  const image = identity.parse(staged.customMetadata);
  const { assetType, assetId, cacheToken } = image;
  if (!publicImage(assetType) || pending.key !== temporaryKey(image)) {
    throw new Error('Unexpected pending image');
  }
  const bytes = (await new Response(staged.body).bytes()).subarray(CLAIM_LENGTH);
  const current = await client.isCurrentPublication(assetType, assetId, cacheToken, deadline);
  /* A second recovery may have finished, allowing another job to take this slot. */
  const started = Date.now();
  const claim = await bucket.put(pending.key, claimed(bytes), {
    onlyIf: { etagMatches: pending.etag },
    customMetadata: image,
  });
  if (!claim) {
    return undefined;
  }
  const reservation = { image, bytes, claim, started };
  if (current) {
    await promote(bucket, reservation, await previousImage(bucket, image));
  }
  return release(bucket, reservation);
}

/* The executor accepts 16 KiB per request. R2 keys here are generated from
 * asset ids, so 64 ordinary ASCII keys fit with room for the JSON envelope. */
function waitingFaces(pending: Set<string>) {
  if (pending.size > MAX_PENDING_IMAGES) {
    throw new PendingImageError('Deferring new captures until outstanding images fit the pickup request');
  }
  return [...pending].map((key) => {
    const face = key.slice(PENDING.length);
    if (face.length > MAX_PENDING_IMAGE_KEY_LENGTH || !/^[a-zA-Z0-9._/-]+$/.test(face)) {
      throw new PendingImageError('Unexpected pending image key');
    }
    return face;
  });
}

async function pendingInventory(bucket: Pick<R2Bucket, 'list'>, deadline: number) {
  const objects: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: PENDING, limit: 1000, cursor });
    objects.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && Date.now() < deadline);
  if (cursor) {
    throw new PendingImageError('Deferring new captures because the pending image inventory timed out');
  }
  return objects;
}

/** A bounded time window keeps the ordinary queue moving if Convex is down. */
export async function recoverTableImages(bucket: Bucket & Pick<R2Bucket, 'list'>, client: Confirmation) {
  const start = Date.now();
  const deadline = start + 8000;
  const listed = await pendingInventory(bucket, deadline);
  const pending = new Set(listed.map(({ key }) => key));
  const ready = listed.filter((object) => object.uploaded.getTime() <= start - RECOVERY_AGE_MS);
  /*
   * Each five-minute run starts one slot later in the ordered listing.
   * If the first request consumes the whole budget, a different image goes first next time.
   */
  const offset = Math.floor(start / 300_000) % Math.max(ready.length, 1);
  for (const object of [...ready.slice(offset), ...ready.slice(0, offset)].slice(0, 20)) {
    if (Date.now() >= deadline) {
      break;
    }
    const released = await recover(bucket, client, object, deadline).catch((error: unknown) =>
      console.error('Could not recover a staged table image', error)
    );
    if (released) {
      pending.delete(object.key);
    }
  }
  return waitingFaces(pending);
}
