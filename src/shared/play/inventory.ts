import { z } from 'zod';

import { PLAY_PROFILE_SLUG_MAX_LENGTH } from './admission';
import { CAPTURE_TYPES, SPAWN_TYPES } from './captureTypes';
import { seatRequestSchema } from './participation';
import { storedPieceSchema, tableCountSchema, tableIdSchema, tablePieceSchema, tableSeatSchema } from './schema';

export const spawnSelectionSchema = z.object({ type: z.enum(SPAWN_TYPES), slug: z.string().min(1).max(160) });

/** The key a listed asset is picked by: its type and slug, which is what the table is asked to spawn. */
export function spawnableKey(entry: SpawnSelection): string {
  return `${entry.type}/${entry.slug}`;
}

export const captureSelectionSchema = z.object({ type: z.enum(CAPTURE_TYPES), slug: z.string().min(1).max(160) });
export type CaptureSelection = z.infer<typeof captureSelectionSchema>;

/** How many assets the in-play spawn picker shows at first, and how many more each Load more asks for. */
export const SPAWN_PICKER_STEP = 12;

/** One catalogue asset as the spawn picker lists it: enough to name it and to request it. */
const spawnableAssetSchema = spawnSelectionSchema.extend({
  name: z.string(),
  /* The owner's name, which a search matches as well as the asset's; null for an inactive account. */
  owner: z.string().nullable(),
});
export type SpawnableAsset = z.infer<typeof spawnableAssetSchema>;

/** The catalogue's answer to the spawn picker: the newest spawnable assets, or a search's best matches, up to the limit asked for. */
export const spawnableAssetsSchema = z.object({
  entries: z.array(spawnableAssetSchema),
  /* Whether a larger limit would list more. */
  hasMore: z.boolean(),
  /* Whether the list stopped at its ceiling, so assets past it are reached by searching for them. */
  capped: z.boolean(),
});
export type SpawnableAssets = z.infer<typeof spawnableAssetsSchema>;
export const spawnContentsSchema = z.object({
  assetId: tableIdSchema,
  name: z.string(),
  type: z.enum(CAPTURE_TYPES),
  members: z.array(z.object({ assetId: tableIdSchema, count: tableCountSchema.positive() })),
  definitions: z.array(z.object({ id: tableIdSchema, type: z.string(), data: z.unknown() })),
  pieces: z.array(tablePieceSchema).min(1),
});
export const storedSpawnContentsSchema = spawnContentsSchema.extend({ pieces: z.array(storedPieceSchema).min(1) });
export type SpawnContents = z.infer<typeof spawnContentsSchema>;
export type StoredSpawnContents = z.infer<typeof storedSpawnContentsSchema>;
export type SpawnSelection = z.infer<typeof spawnSelectionSchema>;
/* A request to load an asset, from when another player had to approve it; only tables stored before loading became direct hold any. */
const spawnRequestSchema = z.object({
  id: tableIdSchema,
  /* The requester is named by seat, never by user id: only the viewer's own id leaves the server. */
  requesterSeat: tableSeatSchema,
  requesterName: z.string(),
  contents: spawnContentsSchema,
});
/** One load into the game box: the asset by name, and the seat that loaded it. */
const boxAdditionSchema = z.object({
  id: tableIdSchema,
  seat: tableSeatSchema,
  name: z.string(),
  /* How many of its tokens landed as Discovery tokens, for a load onto the Discovery shelf. */
  discoveries: tableCountSchema.optional(),
});
export type BoxAddition = z.infer<typeof boxAdditionSchema>;

/** What a load put in the game box, as the log and every other player's notice name it. */
export function boxAdditionText({ name, discoveries }: Pick<BoxAddition, 'name' | 'discoveries'>): string {
  if (discoveries === undefined) {
    return name;
  }
  return `${discoveries} Discovery ${discoveries === 1 ? 'token' : 'tokens'} from ${name}`;
}
/** How many loads the table remembers; older ones are long told. */
export const BOX_ADDITIONS_KEPT = 8;
export const publicControlsSchema = z.object({
  seats: z.array(tableSeatSchema),
  ready: z.array(tableSeatSchema),
  phaseChangedAt: tableCountSchema,
  /* Always empty at a live table now: kept so a table stored with requests still reads, and its requesters stay scrubbed. */
  requests: z.array(spawnRequestSchema),
  /*
   * What players loaded into the game box lately, newest last, so every page can tell its player who added what.
   * The loader is named by seat alone; a snapshot from before loads were recorded carries none.
   */
  additions: z.array(boxAdditionSchema).optional(),
  /* Pending seat requests, public to every viewer; a snapshot from before they existed reads as none. */
  seatRequests: z.array(seatRequestSchema).default([]),
  /*
   * Who holds each seat, by public name, avatar and profile slug, stamped at send time; a stored snapshot carries an
   * empty list, and a player from before slugs were carried reads as unlinked.
   */
  players: z
    .array(
      z.object({
        seat: tableSeatSchema,
        name: z.string(),
        avatar: z.string().max(2048).nullable(),
        slug: z.string().min(1).max(PLAY_PROFILE_SLUG_MAX_LENGTH).nullable().default(null),
      })
    )
    .default([]),
  /*
   * Who is watching without a seat, by public name, avatar and profile slug, stamped at send time like the players;
   * a stored snapshot carries none. Signed-out watchers are only counted, never named.
   */
  spectators: z
    .array(
      z.object({
        name: z.string(),
        avatar: z.string().max(2048).nullable(),
        slug: z.string().min(1).max(PLAY_PROFILE_SLUG_MAX_LENGTH).nullable().default(null),
        /* Present on the watcher's own row only. */
        own: z.boolean().optional(),
      })
    )
    .default([]),
  guests: tableCountSchema.default(0),
});
export const storedControlsSchema = publicControlsSchema.extend({
  requests: z.array(spawnRequestSchema.extend({ contents: storedSpawnContentsSchema })),
});
export type PublicControls = z.infer<typeof publicControlsSchema>;
export type StoredControls = z.infer<typeof storedControlsSchema>;
export function emptyPublicControls(): StoredControls {
  return {
    seats: [],
    ready: [],
    phaseChangedAt: 0,
    requests: [],
    additions: [],
    seatRequests: [],
    players: [],
    spectators: [],
    guests: 0,
  };
}
export const publicActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('ready'), ready: z.boolean() }),
  /* Loads the asset into the game box at once; the kind keeps its name from when another player approved it, as retained audit rows carry it. */
  z.strictObject({
    kind: z.literal('spawn-request'),
    ...spawnSelectionSchema.shape,
    /* Loaded onto the Discovery shelf: the asset's disc tokens land as Discovery tokens, face down and shuffled. */
    discovery: z.literal(true).optional(),
  }),
]);
export type PublicAction = z.infer<typeof publicActionSchema>;
const kinds: ReadonlySet<string> = new Set(publicActionSchema.options.map((option) => option.shape.kind.value));
export function isPublicAction(action: { kind: string }): action is PublicAction {
  return kinds.has(action.kind);
}
