import type { z } from 'zod';

import {
  factionLeaderAssetData,
  factionMemberPublicationId,
  parseFactionMemberPublicationId,
  FACTION_LEADER_ASSET_TYPE,
} from '../../src/shared/asset-publishing/componentPublication';
import {
  FACTION_ALLIANCE_ASSET_TYPE,
  FACTION_TRAITOR_ASSET_TYPE,
  factionAllianceAssetData,
  factionTraitorPublications,
} from '../../src/shared/asset-publishing/factionCardPublication';
import {
  FACTION_TROOP_ASSET_TYPE,
  factionTroopPublications,
} from '../../src/shared/asset-publishing/factionTroopPublication';
import {
  DECK_ASSET_TYPE,
  FACTION_SHEET_ASSET_TYPE,
  factionSheetAssetDataSchema,
  factionTokenAssetDataSchema,
  parsePublicationAssetData,
  CUSTOM_CARD_ASSET_TYPE,
  LEADER_SKILL_ASSET_TYPE,
  NEXUS_CARD_ASSET_TYPE,
  HOMEWORLD_CARD_ASSET_TYPE,
  STORM_CARD_ASSET_TYPE,
  SPICE_CARD_ASSET_TYPE,
  STRONGHOLD_CARD_ASSET_TYPE,
  TREACHERY_CARD_ASSET_TYPE,
} from '../../src/shared/asset-publishing/publication';
import type { FactionSheetAssetData } from '../../src/shared/asset-publishing/publication';
import { publicationFaceId } from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';
import type { CardFrontStyle } from '../../src/shared/assets/cardFrontPresets';
import { CARD_FRONT_PUBLICATION_REVISIONS, cardFrontAssetTypeSchema } from '../../src/shared/assets/cardFrontPresets';
import {
  authoredCardback,
  DeckAsset,
  LeaderTokenAsset,
  SPICE_BOARD_REVISION,
  SPICE_DISCOVERY_REVISION,
  TREACHERY_TEXT_ONLY_REVISION,
  ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  CUSTOM_CARD_LEADER_TOKEN_REVISION,
  CUSTOM_CARD_STYLED_TOKEN_REVISION,
  STORM_CARD_LEADER_TOKEN_REVISION,
  STORM_CARD_STYLED_TOKEN_REVISION,
  TreacheryAsset,
  TokenAsset,
} from '../../src/shared/assets/schema';
import type { TokenFace, CustomCardTokens } from '../../src/shared/assets/schema';
import { BoardAsset } from '../../src/shared/boards/schema';
import { HistoricalFactionPublicationSchema } from '../../src/shared/factions/schema';
import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { resolveBackgrounds } from './backgroundPresets';
import { enqueueBoardSkins } from './boardSkins';
import { resolveCardFrontPreset } from './cardFrontPresets';
import { enqueueCustomSkinsLinkedTo } from './customBoardSkins';
import { customCardTokenIds, customCardPublicationError, resolveCustomCardTokens } from './customCardTokens';
import {
  resolveSpiceCardBoard,
  spiceCardBoardLink,
  spiceCardPublicationError,
  spiceCardTokenIds,
} from './spiceCardBoard';

export type PublicationReadCtx = Pick<QueryCtx, 'db'> | Pick<MutationCtx, 'db'>;

/** Whether the deployed renderer for a type has reached a revision. */
export async function rendererAtLeast(ctx: PublicationReadCtx, assetType: PublicationAssetType, minimum: number) {
  return ((await publicationSettings(ctx))?.renderer_revisions[assetType] ?? 0) >= minimum;
}

export function factionSheetAssetData(
  factionId: Id<'factions'>,
  slug: string,
  faction: unknown
): FactionSheetAssetData {
  return factionSheetAssetDataSchema.parse({
    factionId,
    slug,
    faction,
  });
}

export async function publicationJobsForAsset(ctx: PublicationReadCtx, assetType: string, assetId: string) {
  return await ctx.db
    .query('publication_jobs')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
    .take(4);
}

/** Whether a publication id has a published file. */
export async function publicationExists(ctx: PublicationReadCtx, assetType: PublicationAssetType, assetId: string) {
  const row = await ctx.db
    .query('publication_assets')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
    .first();
  return row !== null;
}

/**
 * Whether a capture for a publication id is waiting or running, read from the jobs' small listings rather than their full asset copies.
 * A failed job is not live: nothing retries it until the next enqueue.
 */
export async function publicationCaptureLive(
  ctx: PublicationReadCtx,
  assetType: PublicationAssetType,
  assetId: string
) {
  const listings = await ctx.db
    .query('publication_job_listings')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
    .take(4);
  return listings.some((listing) => listing.status !== 'error');
}

/**
 * Removes the pending jobs for one publication id, leaving in-progress and completed work alone.
 * This is how a save that takes a face away stops the pipeline from republishing it («The stored shape of three back modes»);
 * completed publications stay, per #498's replaced-never-deleted rule.
 * The window is wider than the sibling readers' four: those tolerate missing a row, while a pending job this misses republishes a removed face.
 * The lifecycle holds rows per id to single digits (pending coalesces at enqueue, errors purge at enqueue, expired captures become errors at pickup), so the margin is safety rather than budget.
 */
/*
 * A board, and a Spice card that carries its linked board, can each put a board-sized payload in its job (up to 1 MB), read and written again as the job is queued.
 * Scans that queue these types take a few rows per transaction so a page stays well under the 16 MiB limits.
 */
const BOARD_SIZED_ASSET_TYPES: ReadonlySet<string> = new Set([
  'board',
  'board-skin',
  'board-custom-skin',
  SPICE_CARD_ASSET_TYPE,
]);
const BOARD_SIZED_SCAN_BATCH = 3;

/** How many rows of one asset type a publication scan queues per transaction. */
export function publicationScanBatchSize(assetType: string, batchSize: number) {
  return BOARD_SIZED_ASSET_TYPES.has(assetType) ? Math.min(batchSize, BOARD_SIZED_SCAN_BATCH) : batchSize;
}

export async function supersedePendingPublication(ctx: MutationCtx, assetType: string, assetId: string) {
  const jobs = await ctx.db
    .query('publication_jobs')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
    .take(64);
  for (const job of jobs) {
    if (job.status === 'pending') {
      await ctx.db.delete(job._id);
    }
  }
}

/** Only payloads that need a new treatment wait for its supporting renderer. */
async function holdsForRenderer(ctx: MutationCtx, assetType: PublicationAssetType, assetId: string, minimum: number) {
  if (await rendererAtLeast(ctx, assetType, minimum)) {
    return false;
  }
  for (const job of await publicationJobsForAsset(ctx, assetType, assetId)) {
    if (job.status !== 'in_progress') {
      await ctx.db.delete(job._id);
    }
  }
  return true;
}

function hasSymbolStyle(face: z.infer<typeof TokenFace>) {
  return (
    face.symbolFill !== undefined ||
    face.symbolStroke !== undefined ||
    face.symbolStrokeWidth !== undefined ||
    face.symbolShadow !== undefined
  );
}

function hasLeaderTokens(tokens: z.infer<typeof CustomCardTokens> | undefined) {
  return Object.values(tokens ?? {}).some((token) => token?.type === 'token-leader');
}

function hasStyledTokens(tokens: z.infer<typeof CustomCardTokens> | undefined) {
  return Object.values(tokens ?? {}).some((token) => token && 'face' in token && hasSymbolStyle(token.face));
}

/**
 * Uniform save/scan enqueue behavior.
 * Pending work is coalesced, failed work is replaced, and an in-progress job may retain one pending successor.
 */
export async function enqueuePublicationJob(
  ctx: MutationCtx,
  input: {
    assetType: PublicationAssetType;
    assetId: string;
    assetData: unknown;
    now?: number;
    componentVersion?: number;
  }
) {
  const assetData = parsePublicationAssetData(input.assetType, await resolveBackgrounds(ctx, input.assetData));
  const now = input.now ?? Date.now();
  const jobs = await publicationJobsForAsset(ctx, input.assetType, input.assetId);
  const pending = jobs.find((job) => job.status === 'pending');
  const errors = jobs.filter((job) => job.status === 'error');

  for (const job of errors) {
    await ctx.db.delete(job._id);
  }

  if (pending) {
    await ctx.db.patch(pending._id, {
      asset_data: assetData,
      component_version: input.componentVersion,
      attempt_counter: 0,
      expires_at: undefined,
      error: undefined,
      updated_at: now,
    });
    return pending._id;
  }

  return await ctx.db.insert('publication_jobs', {
    asset_type: input.assetType,
    asset_id: input.assetId,
    asset_data: assetData,
    component_version: input.componentVersion,
    status: 'pending',
    attempt_counter: 0,
    created_at: now,
    updated_at: now,
  });
}

/**
 * Queues a publication whose id names exactly what it draws, so its file never changes: nothing is queued once it is published, or while a capture for it waits or runs.
 * Others drawing the same thing share the id, so one of them may already be making it.
 * Answers whether it queued.
 */
export async function enqueueMissingPublication(ctx: MutationCtx, input: Parameters<typeof enqueuePublicationJob>[1]) {
  if (
    (await publicationCaptureLive(ctx, input.assetType, input.assetId)) ||
    (await publicationExists(ctx, input.assetType, input.assetId))
  ) {
    return false;
  }
  await enqueuePublicationJob(ctx, input);
  return true;
}

/**
 * The revision whose Worker and capture page draw the blocked `.back` face.
 * A floor rather than the checked-in number: later revisions keep drawing it.
 */
export const FACTION_TOKEN_BACK_REVISION = 2;

/**
 * Both faces of the reversible faction token read only the emblem and background, so one comparison decides both.
 * The `.back` face waits for the revision that can draw it: deploy moves Convex before the Workers, and activation, which runs after them, is also the backfill.
 */
export async function enqueueFactionTokenPublication(
  ctx: MutationCtx,
  faction: { _id: Id<'factions'>; data: unknown },
  previousData?: unknown
) {
  /* Activation backfills existing factions after the Worker supports token captures. */
  const revision = (await publicationSettings(ctx))?.renderer_revisions['faction-token'];
  if (!revision) {
    return null;
  }
  const payload = factionTokenAssetDataSchema.strip().parse(faction.data);
  if (
    previousData !== undefined &&
    JSON.stringify(payload) === JSON.stringify(factionTokenAssetDataSchema.strip().parse(previousData))
  ) {
    return null;
  }
  const front = await enqueuePublicationJob(ctx, {
    assetType: 'faction-token',
    assetId: faction._id,
    assetData: payload,
  });
  if (revision >= FACTION_TOKEN_BACK_REVISION) {
    await enqueuePublicationJob(ctx, {
      assetType: 'faction-token',
      assetId: publicationFaceId(faction._id, 'back'),
      assetData: { ...payload, blocked: true },
    });
  }
  return front;
}

export async function enqueueFactionSheetPublication(
  ctx: MutationCtx,
  faction: {
    _id: Id<'factions'>;
    slug: string;
    data: unknown;
  },
  now?: number
) {
  return await enqueuePublicationJob(ctx, {
    assetType: FACTION_SHEET_ASSET_TYPE,
    assetId: faction._id,
    assetData: factionSheetAssetData(faction._id, faction.slug, faction.data),
    now,
  });
}

/*
 * Schedules an Asset's own publication, if its type has one yet.
 *
 * Every Asset type that can be written now has a branch here, so the `default` is unreachable in practice and stays as the guard for the next type: a type whose editor lands before its publication should save rather than fail.
 * That also means the invariant "a type with no publication saves without scheduling one" is no longer observable through the public API, which is why the test asserting it was removed rather than retargeted for a third time.
 *
 * Known and accepted for cards: `about` lives inside `data` and reaches no face, so an About-only edit schedules a capture that produces byte-identical output and refreshes the client-facing cache buster (wayfinder #521). The delivery cache remains keyed by pathname and revalidated against the current R2 ETag.
 * The fix, if that ever costs enough to matter, is to compare `data` minus `about` here rather than enqueueing unconditionally.
 * Not done now, because each treachery or spice card has one publication and About edits are rare.
 * Decks do not have the problem: their payload is the Cardback alone, so a rename or an About edit still enqueues but cannot change what the capture draws.
 */
export async function enqueueAssetPublication(
  ctx: MutationCtx,
  asset: {
    _id: Id<'assets'>;
    type: string;
    slug: string;
    data: unknown;
  },
  now?: number
) {
  if (
    asset.type === TREACHERY_CARD_ASSET_TYPE &&
    TreacheryAsset.parse(asset.data).bodyLayout === 'text-only' &&
    (await holdsForRenderer(ctx, TREACHERY_CARD_ASSET_TYPE, asset._id, TREACHERY_TEXT_ONLY_REVISION))
  ) {
    return null;
  }
  const frontType = cardFrontAssetTypeSchema.safeParse(asset.type);
  const frontPreset =
    frontType.success &&
    ((await publicationSettings(ctx))?.renderer_revisions[frontType.data] ?? 0) >=
      CARD_FRONT_PUBLICATION_REVISIONS[frontType.data]
      ? await resolveCardFrontPreset(ctx, asset.type, asset.data)
      : undefined;
  switch (asset.type) {
    case 'board': {
      const { board } = BoardAsset.parse(asset.data);
      await enqueueBoardSkins(ctx, board, now);
      await enqueueCustomSkinsLinkedTo(ctx, asset._id);
      return await enqueuePublicationJob(ctx, {
        assetType: 'board',
        assetId: asset._id,
        assetData: { assetId: asset._id, slug: asset.slug, board },
        now,
      });
    }
    case SPICE_CARD_ASSET_TYPE:
      return await enqueueSpiceCardPublication(ctx, asset, now, frontPreset);
    case LEADER_SKILL_ASSET_TYPE:
    case NEXUS_CARD_ASSET_TYPE:
    case HOMEWORLD_CARD_ASSET_TYPE:
    case TREACHERY_CARD_ASSET_TYPE:
    case STRONGHOLD_CARD_ASSET_TYPE:
      return await enqueuePublicationJob(ctx, {
        assetType: asset.type,
        assetId: asset._id,
        assetData: { assetId: asset._id, slug: asset.slug, card: asset.data, ...(frontPreset ? { frontPreset } : {}) },
        now,
      });
    case STORM_CARD_ASSET_TYPE:
    case CUSTOM_CARD_ASSET_TYPE: {
      const ids = customCardTokenIds(asset.data);
      const resolved = ids.length ? await resolveCustomCardTokens(ctx, ids) : undefined;
      const error = resolved ? customCardPublicationError(asset.data, resolved) : null;
      if (error) {
        return await recordCardPublicationError(ctx, asset, error, now);
      }
      const tokens = resolved?.tokens;
      const minimum =
        asset.type === CUSTOM_CARD_ASSET_TYPE ? CUSTOM_CARD_STYLED_TOKEN_REVISION : STORM_CARD_STYLED_TOKEN_REVISION;
      if (hasStyledTokens(tokens) && (await holdsForRenderer(ctx, asset.type, asset._id, minimum))) {
        return null;
      }
      const leaderRevision =
        asset.type === CUSTOM_CARD_ASSET_TYPE ? CUSTOM_CARD_LEADER_TOKEN_REVISION : STORM_CARD_LEADER_TOKEN_REVISION;
      if (hasLeaderTokens(tokens) && (await holdsForRenderer(ctx, asset.type, asset._id, leaderRevision))) {
        return null;
      }
      return await enqueuePublicationJob(ctx, {
        assetType: asset.type,
        assetId: asset._id,
        assetData: {
          assetId: asset._id,
          slug: asset.slug,
          card: asset.data,
          ...(frontPreset ? { frontPreset } : {}),
          ...(tokens ? { tokens } : {}),
        },
        now,
      });
    }
    /*
     * The Cardback is lifted out of the stored deck here rather than carried whole, so the payload is exactly the publication's input.
     * `parseAssetDataForWrite` already validated this row on the way in, so the parse is a total function rather than a guard.
     */
    case DECK_ASSET_TYPE: {
      const cardback = authoredCardback(DeckAsset.parse(asset.data).cardback);
      /*
       * A reference-mode deck publishes nothing of its own: the resolver serves the target's URL.
       * Any job pending for a cardback the author replaced with a reference is superseded here, the
       * same rule a token's back follows below.
       */
      if (!cardback) {
        await supersedePendingPublication(ctx, DECK_ASSET_TYPE, asset._id);
        return null;
      }
      return await enqueuePublicationJob(ctx, {
        assetType: DECK_ASSET_TYPE,
        assetId: asset._id,
        assetData: { assetId: asset._id, slug: asset.slug, cardback },
        now,
      });
    }
    /*
     * Every token has two faces and «Token multi-face publication model» publishes them independently, so a save schedules two jobs rather than one.
     */
    case 'token-disc':
    case 'token-tech':
    case 'token-pointer':
    case 'token-plate':
      return await enqueueTokenFaces(ctx, asset, asset.type, TokenAsset.parse(asset.data), now, (face) =>
        hasSymbolStyle(face) ? ROUND_TOKEN_SYMBOL_STYLE_REVISION : 0
      );
    case 'token-leader': {
      if (await holdsForRenderer(ctx, asset.type, asset._id, 1)) {
        return null;
      }
      const { about: _about, ...leader } = LeaderTokenAsset.parse(asset.data);
      return await enqueuePublicationJob(ctx, {
        assetType: asset.type,
        assetId: asset._id,
        assetData: { assetId: asset._id, slug: asset.slug, leader },
        now,
      });
    }
    /* A skin publishes nothing of its own: each ruleset linking it paints it over that ruleset's board (see customBoardSkins). */
    case 'skin':
      await enqueueCustomSkinsLinkedTo(ctx, asset._id);
      return null;
    default:
      return null;
  }
}

/**
 * A linked card resolves its board and tokens into the payload, so the capture draws exactly what was saved.
 * Before the publisher runs the revision that draws boards, a linked card waits;
 * activating that revision is its backfill.
 */
async function enqueueSpiceCardPublication(
  ctx: MutationCtx,
  asset: { _id: Id<'assets'>; type: string; slug: string; data: unknown },
  now?: number,
  frontPreset?: { style: CardFrontStyle; revision: number }
) {
  const link = spiceCardBoardLink(asset.data);
  if (!link) {
    return await enqueuePublicationJob(ctx, {
      assetType: SPICE_CARD_ASSET_TYPE,
      assetId: asset._id,
      assetData: { assetId: asset._id, slug: asset.slug, card: asset.data, ...(frontPreset ? { frontPreset } : {}) },
      now,
    });
  }
  const minimumRevision =
    link.typeToken || link.look?.style === 'textured-burn' ? SPICE_DISCOVERY_REVISION : SPICE_BOARD_REVISION;
  if (await holdsForRenderer(ctx, SPICE_CARD_ASSET_TYPE, asset._id, minimumRevision)) {
    return null;
  }
  const resolved = await resolveSpiceCardBoard(ctx, link.asset_id, spiceCardTokenIds(asset.data));
  if (
    hasStyledTokens(resolved.tokens) &&
    (await holdsForRenderer(ctx, SPICE_CARD_ASSET_TYPE, asset._id, SPICE_DISCOVERY_REVISION))
  ) {
    return null;
  }
  const error = spiceCardPublicationError(asset.data, resolved);
  if (error) {
    return await recordCardPublicationError(ctx, asset, error, now);
  }
  return await enqueuePublicationJob(ctx, {
    assetType: SPICE_CARD_ASSET_TYPE,
    assetId: asset._id,
    assetData: {
      assetId: asset._id,
      slug: asset.slug,
      card: asset.data,
      ...(frontPreset ? { frontPreset } : {}),
      board: resolved.board,
      tokens: resolved.tokens,
    },
    now,
  });
}

/** A failed dependency keeps its diagnostic without replacing an active capture or publishing incomplete artwork. */
async function recordCardPublicationError(
  ctx: MutationCtx,
  asset: { _id: Id<'assets'>; type: string; slug: string; data: unknown },
  error: string,
  now?: number
) {
  const jobs = await publicationJobsForAsset(ctx, asset.type, asset._id);
  for (const job of jobs) {
    if (job.status !== 'in_progress') {
      await ctx.db.delete(job._id);
    }
  }
  const timestamp = now ?? Date.now();
  return await ctx.db.insert('publication_jobs', {
    asset_type: asset.type,
    asset_id: asset._id,
    asset_data: { assetId: asset._id, slug: asset.slug, card: asset.data },
    status: 'error',
    error,
    attempt_counter: 0,
    created_at: timestamp,
    updated_at: timestamp,
  });
}

/** Both token models store their faces the same way, so scheduling them is one function over whatever a face happens to be. */
type TokenFaces<TFace> = {
  front: TFace;
  back: { mode: 'custom'; face: TFace } | { mode: 'same' } | { mode: 'reference'; asset_id?: string };
};

/**
 * Schedules a token's faces.
 *
 * The front takes the bare asset id, so a token's primary URL is the same shape as a card's.
 * An authored back takes `{id}.back`, which the target row declares and the id guard admits only for types that do.
 * A `same` or `reference` back schedules nothing: the resolver serves the front or the target's own back («What does each back mode publish»).
 *
 * A save that leaves `custom` mode also supersedes any `.back` job still pending, so the pipeline never republishes a face the author took away («The stored shape of three back modes»).
 * The completed `.back` object stays, which #498 accepted on the grounds that publications are replaced and never deleted.
 */
async function enqueueTokenFaces<TFace>(
  ctx: MutationCtx,
  asset: { _id: Id<'assets'>; slug: string },
  assetType: PublicationAssetType,
  token: TokenFaces<TFace>,
  now?: number,
  minimumForFace: (face: TFace) => number = () => 0
) {
  const enqueueFace = async (face: TFace, assetId: string) => {
    const minimum = minimumForFace(face);
    if (minimum && (await holdsForRenderer(ctx, assetType, assetId, minimum))) {
      return null;
    }
    return await enqueuePublicationJob(ctx, {
      assetType,
      assetId,
      assetData: { assetId, slug: asset.slug, face },
      now,
    });
  };
  const front = await enqueueFace(token.front, asset._id);
  const backId = publicationFaceId(asset._id, 'back');
  if (token.back.mode === 'custom') {
    await enqueueFace(token.back.face, backId);
  } else {
    await supersedePendingPublication(ctx, assetType, backId);
  }
  return front;
}

export async function publicationSettings(ctx: PublicationReadCtx) {
  const settings = await ctx.db
    .query('admin_settings')
    .withIndex('by_key', (q) => q.eq('key', 'publication'))
    .take(2);
  if (settings.length > 1) {
    throw new Error('Publication invariant violated: duplicate admin settings');
  }
  return settings[0] ?? null;
}

export type FactionFaceAssetType =
  | typeof FACTION_TROOP_ASSET_TYPE
  | typeof FACTION_TRAITOR_ASSET_TYPE
  | typeof FACTION_ALLIANCE_ASSET_TYPE;

/** Faction faces that publish as plain images, each keyed by a publication id that starts with its faction id. */
const FACTION_FACE_PUBLICATIONS: Record<
  FactionFaceAssetType,
  (factionId: string, data: unknown) => Map<string, unknown>
> = {
  [FACTION_TROOP_ASSET_TYPE]: factionTroopPublications,
  [FACTION_TRAITOR_ASSET_TYPE]: factionTraitorPublications,
  [FACTION_ALLIANCE_ASSET_TYPE]: (factionId, data) => {
    const alliance = factionAllianceAssetData(data);
    return new Map(alliance ? [[factionId, alliance]] : []);
  },
};
const FACTION_FACE_ASSET_TYPES = Object.keys(FACTION_FACE_PUBLICATIONS) as FactionFaceAssetType[];

export function isFactionFaceAssetType(assetType: string): assetType is FactionFaceAssetType {
  return Object.hasOwn(FACTION_FACE_PUBLICATIONS, assetType);
}

/** Enqueues each face whose drawn data changed, and removes pending work for faces the faction no longer draws, such as a deleted troop or leader. */
async function enqueueChangedFaces(
  ctx: MutationCtx,
  assetType: FactionFaceAssetType,
  faction: { _id: Id<'factions'>; data: unknown },
  previousData?: unknown
): Promise<number> {
  const current = FACTION_FACE_PUBLICATIONS[assetType](faction._id, faction.data);
  const previous = FACTION_FACE_PUBLICATIONS[assetType](faction._id, previousData);
  const changed = [...current].filter(
    ([assetId, assetData]) => JSON.stringify(previous.get(assetId)) !== JSON.stringify(assetData)
  );
  const frontPreset =
    (assetType === 'faction-traitor' || assetType === 'faction-alliance') &&
    ((await publicationSettings(ctx))?.renderer_revisions[assetType] ?? 0) >= 3
      ? await resolveCardFrontPreset(ctx, assetType, {})
      : undefined;
  await Promise.all(
    changed.map(([assetId, assetData]) =>
      enqueuePublicationJob(ctx, {
        assetType,
        assetId,
        assetData:
          frontPreset && assetData && typeof assetData === 'object'
            ? { ...assetData, frontStyle: frontPreset.style }
            : assetData,
      })
    )
  );
  for (const assetId of [...previous.keys()].filter((assetId) => !current.has(assetId))) {
    await supersedePendingPublication(ctx, assetType, assetId);
  }
  return changed.length;
}

/**
 * One face type's changed faces, once its revision is active.
 * Waits for activation like the token, since the publisher that draws the type deploys after Convex.
 * Activation's scan is the backfill.
 */
export async function enqueueFactionFacePublications(
  ctx: MutationCtx,
  assetType: FactionFaceAssetType,
  faction: { _id: Id<'factions'>; data: unknown }
): Promise<number> {
  return (await publicationSettings(ctx))?.renderer_revisions[assetType]
    ? enqueueChangedFaces(ctx, assetType, faction)
    : 0;
}

/** Every active plain face type, enqueued after a faction is created or saved; the settings are read once. */
export async function enqueueFactionFaces(
  ctx: MutationCtx,
  faction: { _id: Id<'factions'>; data: unknown },
  previousData?: unknown
) {
  const revisions = (await publicationSettings(ctx))?.renderer_revisions ?? {};
  for (const assetType of FACTION_FACE_ASSET_TYPES.filter((assetType) => revisions[assetType])) {
    await enqueueChangedFaces(ctx, assetType, faction, previousData);
  }
}

/** Enqueues changed complete Leaders and removes pending work for members removed from the roster. */
export async function enqueueFactionLeaderPublications(
  ctx: MutationCtx,
  faction: { _id: Id<'factions'>; data: unknown },
  previousData?: unknown
): Promise<number> {
  const parsed = HistoricalFactionPublicationSchema.parse(faction.data);
  const members = [parsed.factionLeader, ...parsed.leaders];
  let enqueued = 0;
  for (const member of members) {
    if (!member.memberId) {
      continue;
    }
    const assetId = factionMemberPublicationId(faction._id, member.memberId);
    const assetData = factionLeaderAssetData(faction._id, faction.data, member.memberId);
    const previous =
      previousData === undefined ? null : factionLeaderAssetData(faction._id, previousData, member.memberId);
    const jobs = await publicationJobsForAsset(ctx, FACTION_LEADER_ASSET_TYPE, assetId);
    const publication = await ctx.db
      .query('publication_assets')
      .withIndex('by_asset_type_and_asset_id', (q) =>
        q.eq('asset_type', FACTION_LEADER_ASSET_TYPE).eq('asset_id', assetId)
      )
      .unique();
    /* An unchanged Leader is skipped only while it has an image or live work for one; one whose capture was lost or failed is queued again on the next save. */
    if (
      previous &&
      JSON.stringify(previous) === JSON.stringify(assetData) &&
      (publication || jobs.some((job) => job.status !== 'error'))
    ) {
      continue;
    }
    const componentVersion =
      Math.max(publication?.component_version ?? 0, ...jobs.map((job) => job.component_version ?? 0)) + 1;
    await enqueuePublicationJob(ctx, { assetType: FACTION_LEADER_ASSET_TYPE, assetId, assetData, componentVersion });
    enqueued += 1;
  }
  const previous = HistoricalFactionPublicationSchema.safeParse(previousData);
  if (previous.success) {
    const currentIds = new Set(members.map((member) => member.memberId));
    for (const member of [previous.data.factionLeader, ...previous.data.leaders]) {
      if (member.memberId && !currentIds.has(member.memberId)) {
        await supersedePendingPublication(
          ctx,
          FACTION_LEADER_ASSET_TYPE,
          factionMemberPublicationId(faction._id, member.memberId)
        );
      }
    }
  }
  return enqueued;
}

/** Public faction members are readable while their faction and exact member identity still exist. */
export async function currentFactionLeaderData(ctx: PublicationReadCtx, assetId: string) {
  const identity = parseFactionMemberPublicationId(assetId);
  if (!identity) {
    return null;
  }
  const factionId = ctx.db.normalizeId('factions', identity.factionId);
  const faction = factionId ? await ctx.db.get(factionId) : null;
  if (!faction || faction.is_deleted) {
    return null;
  }
  return await resolveBackgrounds(ctx, factionLeaderAssetData(faction._id, faction.data, identity.memberId));
}

/** A plain faction face is readable while its faction is live and still draws that face. */
async function currentFactionFaceData(ctx: PublicationReadCtx, assetType: FactionFaceAssetType, assetId: string) {
  const factionId = ctx.db.normalizeId('factions', assetId.split('.')[0] ?? '');
  const faction = factionId ? await ctx.db.get(factionId) : null;
  if (!faction || faction.is_deleted) {
    return null;
  }
  const data = FACTION_FACE_PUBLICATIONS[assetType](faction._id, faction.data).get(assetId) ?? null;
  const frontPreset =
    data &&
    (assetType === 'faction-traitor' || assetType === 'faction-alliance') &&
    ((await publicationSettings(ctx))?.renderer_revisions[assetType] ?? 0) >= 3
      ? await resolveCardFrontPreset(ctx, assetType, data)
      : undefined;
  return await resolveBackgrounds(
    ctx,
    frontPreset && data && typeof data === 'object' ? { ...data, frontStyle: frontPreset.style } : data
  );
}

/** The current payload for a face that follows a faction's roster, or `undefined` for types whose publication does not. */
export async function currentFactionComponentData(ctx: PublicationReadCtx, assetType: string, assetId: string) {
  if (assetType === FACTION_LEADER_ASSET_TYPE) {
    return currentFactionLeaderData(ctx, assetId);
  }
  if (isFactionFaceAssetType(assetType)) {
    return currentFactionFaceData(ctx, assetType, assetId);
  }
  return undefined;
}
