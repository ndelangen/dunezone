import { z } from 'zod';

import { TERRITORY_NAME_LIMIT } from '../boards/schema';
import { tintTerritorySchema } from '../boards/tints';
import { HistoricalFactionPublicationObject, TroopArtwork } from '../factions/schema';
import { battleDialingSchema } from '../rulesets/battleDialing';
import { playStageSchema } from './admission';
import { allianceActionSchema, allianceStateSchema } from './alliances';
import {
  battleActionSchema,
  publicBattleSchema,
  battlePlanSchema,
  battleResultSchema,
  battleFaceSchema,
} from './battle';
import { biddingActionSchema, biddingStateSchema } from './bidding';
import { boardCaptureSchema, publicFactionSchema } from './capture';
import { cardDrawSchema } from './cardDraw';
import {
  conversationMessageSchema,
  conversationPeerSchema,
  conversationReaderSchema,
  conversationSummarySchema,
  conversationTextSchema,
} from './conversations';
import { draftActionSchema, draftStateSchema } from './drafting';
import { publicControlsSchema, publicActionSchema, spawnSelectionSchema, spawnContentsSchema } from './inventory';
import { lastTurnActionSchema, lastTurnSchema } from './lastTurn';
import { logEntrySchema, logTabSchema } from './log';
import type { TableState } from './model';
import { movementActionSchema, movementTurnsSchema } from './movement';
import { seatActionSchema } from './participation';
import { peekActionSchema, peekSchema } from './peeking';
import { TABLE_PHASES } from './phases';
import type { TablePhaseId } from './phases';
import { removalActionSchema, removalVoteSchema } from './removal';
import { gameEndingSchema, gameResultSchema, resultActionSchema } from './result';
import { reviewActionSchema, reviewCheckpointSchema, tableReviewSchema } from './review';
import {
  carryFlipsSchema as carryFlips,
  draftMoveSchema as draftSchema,
  durableTableSchema as tableSchema,
  tableCountSchema as count,
  tableSeatSchema as seat,
  tableIdSchema as id,
  tableOrientationSchema as orientation,
  tablePieceSchema as pieceSchema,
  tablePositionSchema as position,
  tableRosterSchema as roster,
  rosterSeat,
} from './schema';
import { admissionPassSchema, seatPassSchema } from './seatPass';
import { setupActionSchema, setupStateSchema, predictionsSchema } from './setup';
import { SPICE_SPAWN_MAX } from './spiceBank';
import { spiceGiftSchema, spiceReserveActionSchema, spiceReserveSchema, spiceTransferSchema } from './spiceReserve';
import { swapActionSchema, swappingStateSchema } from './swapping';
import { heldTechTokenSchema } from './techToken';
import { territoryTintActionSchema, territoryTintsSchema } from './territoryTints';
import { treacheryDeckSchema } from './treacheryDeck';

const factionArtworkSchema = z.record(
  z.string(),
  HistoricalFactionPublicationObject.pick({ background: true, emblem: true }).extend({
    troops: z.array(TroopArtwork),
  })
);

const phaseEntrySchema = z.object({
  id: z.string().max(400),
  label: z.string().max(160),
  symbol: z.string().max(2048),
  instructions: z.string().max(8000),
  allPlayersMustBeReady: z.boolean(),
  kind: z.enum(['standard', 'faction']),
  factionId: z.string().max(200).optional(),
  before: z.enum(TABLE_PHASES.map((entry) => entry.id) as [TablePhaseId, ...TablePhaseId[]]).optional(),
});

const direction = z.union([z.literal(-1), z.literal(1)]);

export const gameSnapshotSchema = z.object({
  /* Immutable retained content; absent while a host that holds its own board has not read it yet. */
  board: boardCaptureSchema.optional(),
  revision: count,
  table: tableSchema,
  versions: z.record(z.string(), count),
  phase: count,
  /*
   * The turn as composed from the seated factions' declarations (#1138), in the order the storm marker gives now.
   * Absent on fixtures, whose turn is the standard nine phases.
   */
  phases: z.array(phaseEntrySchema).optional(),
  /* Absent on the local demo and on snapshots a room stored before it fixed its seating. */
  roster: roster.optional(),
  /* Absent on fixtures, which have no lifecycle; a real game carries its stage from creation. */
  stage: playStageSchema.optional(),
  /* The public draft while a real game drafts; gone once seats are dealt. */
  draft: draftStateSchema.optional(),
  swapping: swappingStateSchema.optional(),
  setup: setupStateSchema.optional(),
  predictions: predictionsSchema.optional(),
  removalVotes: z.array(removalVoteSchema).optional(),
  /* The table review being voted on or showing now; absent before setup. */
  review: tableReviewSchema.nullable().optional(),
  /* The checkpoints a review can show, newest last: the recent ones, or all once finished; absent before setup. */
  reviewCheckpoints: z.array(reviewCheckpointSchema).optional(),
  /* Who is determining the winner during Mentat Pause, then the declared result once finished. */
  ending: gameEndingSchema.nullable().optional(),
  result: gameResultSchema.nullable().optional(),
  controls: publicControlsSchema.optional(),
  /* The viewer's own faction's spice reserve. */
  spiceReserve: spiceReserveSchema.optional(),
  /* The bidder during the Bidding phase; absent until a game first reaches it. */
  bidding: biddingStateSchema.optional(),
  /* Who is allied with whom and the offers waiting on an answer; absent until a faction first offers one. */
  alliances: allianceStateSchema.optional(),
  /* The turn the table agreed the game ends after; absent means the standard ten. */
  lastTurn: lastTurnSchema.optional(),
  /* Set in a game created to announce private messages: the table chat says who writes privately to whom (playtest feedback, 2026-11-25). */
  announceWhispers: z.literal(true).optional(),
  /* The factions that have finished this Shipment and Movement; absent outside that phase. */
  movement: movementTurnsSchema.optional(),
  /* Tints the table laid over territories, for everyone to see; absent until a faction makes one. */
  tints: territoryTintsSchema.optional(),
  battle: publicBattleSchema.nullable().optional(),
  battlePlan: battlePlanSchema.nullable().optional(),
  hand: z.array(pieceSchema).optional(),
  /* The viewer's own order of its hand and planned pieces, by piece id; pieces it does not name follow in the hand's order. */
  handOrder: z.array(z.string()).optional(),
  /* How many Treachery cards each seated faction holds, by faction id: public, as the rules make the count of a hand public. */
  handCounts: z.record(z.string(), count).optional(),
  /* The tech tokens each seated faction holds, by faction id: public, so everyone sees who holds which. A faction holding none is left out. */
  techTokens: z.record(z.string(), z.array(heldTechTokenSchema)).optional(),
  /* The piece the viewer's faction is peeking at, faces showing; no other viewer's frame carries it. */
  peek: peekSchema.nullable().optional(),
  factionArtwork: factionArtworkSchema.optional(),
  /* Every card face in the game, for the page to load before any is shown; sorted, so it ties no face to a card. */
  cardFaces: z.array(z.string().url()).optional(),
  battleFaces: z.record(z.string(), z.array(battleFaceSchema)).optional(),
  /* How the game's ruleset counts battle dials, the same for every viewer; absent before setup fixes it, and on frames from a host that does not send it. */
  battleDialing: battleDialingSchema.optional(),
  battleResults: z.array(battleResultSchema).optional(),
  spiceTransfers: z.array(spiceTransferSchema).optional(),
});
export type DurableTable = z.infer<typeof tableSchema>;
export type GameSnapshot = z.infer<typeof gameSnapshotSchema>;

const publicIdentitySchema = z.object({
  connectionId: id,
  viewerSeat: seat,
  displayName: z.string().max(160),
  avatarUrl: z.string().max(2048).nullable().optional(),
  color: z.string(),
});
const viewerSchema = publicIdentitySchema.extend({ userId: id });
export type Viewer = z.infer<typeof viewerSchema>;
const carrySchema = publicIdentitySchema.extend({
  id,
  held: pieceSchema,
  withdrawnCounts: z.record(z.string(), count),
  reservedIds: z.array(id),
  /* What rode a carried plate when it was picked up; a piece set down where the plate lay since stays behind on the drop. */
  riderIds: z.array(id).optional(),
  expiresAt: count,
  sourceSeq: z.number().int().min(-1).optional(),
});
const pointerSchema = publicIdentitySchema.extend({ position, updatedAt: count, sourceSeq: count.optional() });
export type PublicCarry = z.infer<typeof carrySchema>;
export type PublicPointer = z.infer<typeof pointerSchema>;
/* A ping with no sound plays the usual tone; an easter egg can ask for another. */
const pingSound = z.enum(['fart']);
export type PingSound = z.infer<typeof pingSound>;
/* A ping a player sent from their cursor: shown and heard once by everyone at the table, then gone. Never stored or logged. */
const pingSchema = publicIdentitySchema.omit({ avatarUrl: true }).extend({ position, sound: pingSound.optional() });
export type TablePing = z.infer<typeof pingSchema>;
/** A connection pings at most this often; the Worker drops a ping that comes sooner, and the page does not send one. */
export const TABLE_PING_INTERVAL_MS = 400;

/** A rotate command turns at most half a turn, in 15° steps; a longer hold the other way round is shorter. */
export const ROTATE_STEPS_LIMIT = 12;

/** What a random draw takes from: every tech token in the game box, or the Discovery tokens there that share one back. */
const tokenDrawSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('token-tech') }),
  z.strictObject({ type: z.literal('discovery'), back: z.string().url().max(2000) }),
]);
export type TokenDraw = z.infer<typeof tokenDrawSchema>;

const tableActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('split'), pieceId: id, count: z.number().int().min(1).max(100) }),
  z.strictObject({ kind: z.literal('stack'), pieceId: id }),
  z.strictObject({ kind: z.literal('flip'), pieceId: id }),
  z.strictObject({ kind: z.literal('lock'), pieceId: id }),
  /* A held Q or E sends its whole turn as one command, in 15° steps; a single step leaves `steps` out. */
  z.strictObject({
    kind: z.literal('rotate'),
    pieceId: id,
    direction,
    steps: z.number().int().min(2).max(ROTATE_STEPS_LIMIT).optional(),
  }),
  /* Takes a card, token or stack out of the game; the game log can bring it back. */
  z.strictObject({ kind: z.literal('delete'), pieceId: id }),
  /* Puts a card, token or stack back into the game box, where any player can take it out again. */
  z.strictObject({ kind: z.literal('box-return'), pieceId: id }),
  z.strictObject({ kind: z.literal('storm'), direction }),
  z.strictObject({ kind: z.literal('phase'), direction: direction.optional() }),
  z.strictObject({
    kind: z.literal('spice-spawn'),
    count: z.number().int().min(1).max(SPICE_SPAWN_MAX),
    /* Spice dragged out of the Spice Bank lands where it was let go; without a position it appears at the Spice Bank. */
    position: position.optional(),
  }),
  /* Places a revealed spice card's spice in its territory; the page finds the spot, since the table keeps no territory shapes (#2678). */
  z.strictObject({
    kind: z.literal('spice-blow'),
    pieceId: id,
    territory: tintTerritorySchema,
    name: z.string().trim().min(1).max(TERRITORY_NAME_LIMIT),
    position,
  }),
  /* Takes one token at random out of the game box: a tech token, set down face up, or a Discovery token from the pile its back names, set down face down. */
  z.strictObject({ kind: z.literal('token-draw'), from: tokenDrawSchema }),
  /* Turns every tech token, or every Discovery token, in the game box face down, shuffled under new ids, so nobody can tell which ones a draw took; `hidden: false` turns them face up again. */
  z.strictObject({ kind: z.literal('box-hide'), type: z.enum(['token-tech', 'discovery']), hidden: z.boolean() }),
  z.strictObject({ kind: z.literal('reset') }),
]);
export type TableAction = z.infer<typeof tableActionSchema>;
const deckActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('deck-draw'),
    pieceId: id,
    recipient: id.optional(),
    count: z.literal([1, 4]).optional(),
  }),
  z.strictObject({ kind: z.literal('deck-shuffle'), pieceId: id }),
]);
export type DeckAction = z.infer<typeof deckActionSchema>;
/* Brings a deleted piece back onto the table, face down, named by the deletion its game log entry offers to restore (#2132). */
const restoreActionSchema = z.strictObject({ kind: z.literal('restore'), deletionId: id });
export type RestoreAction = z.infer<typeof restoreActionSchema>;
const pieceActionSchema = z.discriminatedUnion('kind', [
  ...battleActionSchema.options,
  ...biddingActionSchema.options,
  ...allianceActionSchema.options,
  lastTurnActionSchema,
  movementActionSchema,
  ...territoryTintActionSchema.options,
  ...spiceReserveActionSchema.options,
  ...publicActionSchema.options,
  ...seatActionSchema.options,
  ...removalActionSchema.options,
  ...reviewActionSchema.options,
  ...resultActionSchema.options,
  ...draftActionSchema.options,
  ...swapActionSchema.options,
  ...setupActionSchema.options,
  ...tableActionSchema.options,
  ...deckActionSchema.options,
  ...peekActionSchema.options,
  restoreActionSchema,
]);
export type PieceAction = z.infer<typeof pieceActionSchema>;
export const boardHashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('conversation-history'),
    requestId: id,
    factionId: conversationReaderSchema,
    peerId: conversationPeerSchema,
    before: count,
  }),
  z.strictObject({
    type: z.literal('conversation-send'),
    requestId: id,
    factionId: id,
    peerId: conversationPeerSchema,
    text: conversationTextSchema,
  }),
  z.strictObject({
    type: z.literal('conversation-read'),
    requestId: id,
    factionId: id,
    peerId: conversationPeerSchema,
    through: count,
  }),
  /*
   * Clears the conversation through `through`: from the faction's own view for the table, and for both sides of a private chat.
   * `ownView` keeps a private chat's clear to the faction's own view too, as the automatic clear at each turn does.
   */
  z.strictObject({
    type: z.literal('conversation-clear'),
    requestId: id,
    factionId: id,
    peerId: conversationPeerSchema,
    through: count,
    ownView: z.literal(true).optional(),
  }),
  z.strictObject({
    type: z.literal('admit'),
    /* The protocol the page speaks, `PLAY_PROTOCOL_VERSION` when it was built; the Worker admits only its own, and a page built before versioning sends none. */
    protocol: count.optional(),
    /* A page proves who it is with its seat pass for this game; a signed-out page watches with `GUEST_PASS`. */
    pass: admissionPassSchema,
    /* The connection this page held before it reconnected, which the Worker retires once this one is admitted. */
    replaces: id.optional(),
    boardHash: boardHashSchema.optional(),
  }),
  /* A fresher pass for an admitted connection, so it never has to reconnect when the one it entered with ends. */
  z.strictObject({ type: z.literal('pass'), pass: seatPassSchema }),
  z.strictObject({
    type: z.literal('begin'),
    carryId: id,
    sourcePieceId: id,
    expectedVersion: count,
    pickup: z.enum(['top', 'whole']),
  }),
  z.strictObject({
    type: z.literal('pose'),
    carryId: id,
    seq: count,
    position,
    orientation,
  }),
  z.strictObject({ type: z.literal('pointer'), seq: count, position: position.nullable() }),
  z.strictObject({ type: z.literal('ping'), position, sound: pingSound.optional() }),
  z.strictObject({ type: z.literal('nudge'), requestId: id, toSeat: id }),
  z.strictObject({ type: z.literal('take'), requestId: id, carryId: id, donorPieceId: id }),
  /* The carrier turned the held piece over in hand, for the count-th time this carry. */
  z.strictObject({ type: z.literal('flip'), carryId: id, flips: carryFlips }),
  z.strictObject({
    type: z.literal('drop'),
    commandId: id,
    carryId: id,
    position,
    orientation,
    flips: carryFlips.optional(),
    /* Spice let go over a faction's token, the placer's own included, goes to that faction, as the placer chose: a bribe or a payment. */
    give: spiceGiftSchema.optional(),
  }),
  z.strictObject({ type: z.literal('cancel'), carryId: id }),
  z.strictObject({ type: z.literal('renew'), carryId: id }),
  z.strictObject({ type: z.literal('command'), commandId: id, action: pieceActionSchema, expectedRevision: count }),
  z.strictObject({ type: z.literal('catalogue'), requestId: id, selection: spawnSelectionSchema }),
  z.strictObject({
    type: z.literal('history'),
    step: count,
    requestId: id.optional(),
    boardHash: boardHashSchema.optional(),
  }),
  z.strictObject({ type: z.literal('spice-history'), before: count }),
  z.strictObject({ type: z.literal('log-history'), tab: logTabSchema, before: count }),
  /* A seated faction's starting sheet as the game captured it; nothing when the game holds no capture of it. */
  z.strictObject({ type: z.literal('faction'), factionId: id }),
  /* The game's Treachery deck as the tracker reads it; only a faction whose rules allow the tracker asks. */
  z.strictObject({ type: z.literal('treachery-deck') }),
  z.strictObject({ type: z.literal('metrics') }),
  z.strictObject({ type: z.literal('sync') }),
  /* A browser's periodic account of how the table felt, in whole milliseconds; the room only logs it. */
  z.strictObject({
    type: z.literal('telemetry'),
    actions: z.strictObject({ count, p50Ms: count, p95Ms: count, maxMs: count }),
    longTasks: z.strictObject({ count, worstMs: count }),
  }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;
/** A message that changes the table: a command or a drop, each answered with a receipt. */
export type CommitMessage = Extract<ClientMessage, { type: 'command' | 'drop' }>;
/* The keys a change carries whole; revision, phase, table and versions have change fields of their own. */
const snapshotStateSchema = gameSnapshotSchema.omit({ revision: true, phase: true, table: true, versions: true });
export const snapshotStateKeys = snapshotStateSchema.keyof().options;
type SnapshotStateShape = typeof snapshotStateSchema.shape;
/* Absent means unchanged; null means the key has no value in the next frame. */
const stateChangeShape = Object.fromEntries(
  snapshotStateKeys.map((key) => [key, snapshotStateSchema.shape[key].nullable().optional()])
) as { [Key in keyof SnapshotStateShape]: z.ZodOptional<z.ZodNullable<SnapshotStateShape[Key]>> };
const snapshotChangeSchema = z.object({
  baseRevision: count,
  revision: count,
  phase: count,
  ...stateChangeShape,
  table: tableSchema.omit({ pieces: true }).partial(),
  pieces: z.array(pieceSchema),
  pieceMoves: z
    .array(
      pieceSchema
        .pick({ id: true, position: true, orientation: true, zoneId: true })
        .extend({ flipRevision: count.nullable() })
    )
    .optional(),
  removedPieces: z.array(id),
  pieceOrder: z.array(id).optional(),
  versions: z.record(z.string(), count),
  removedVersions: z.array(id),
});
const activityChangeSchema = z.object({
  carries: z.array(carrySchema),
  carryMoves: z.array(
    z.object({ id, position, orientation, expiresAt: count, sourceSeq: z.number().int().min(-1).optional() })
  ),
  removedCarries: z.array(id),
  pointers: z.array(pointerSchema),
  pointerMoves: z.array(z.object({ connectionId: id, position, updatedAt: count, sourceSeq: count.optional() })),
  removedPointers: z.array(id),
});
export type SnapshotChange = z.infer<typeof snapshotChangeSchema>;
export type ActivityChange = z.infer<typeof activityChangeSchema>;
export const serverMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('conversations'),
    generation: count,
    factionId: conversationReaderSchema,
    entries: z.array(conversationSummarySchema),
  }),
  z.object({
    type: z.literal('conversation-message'),
    factionId: conversationReaderSchema,
    peerId: conversationPeerSchema,
    message: conversationMessageSchema,
  }),
  z.object({
    type: z.literal('conversation-history'),
    requestId: id,
    factionId: conversationReaderSchema,
    peerId: conversationPeerSchema,
    before: count,
    entries: z.array(conversationMessageSchema),
    more: z.boolean(),
  }),
  z.object({
    type: z.literal('log-history'),
    tab: logTabSchema,
    before: count,
    entries: z.array(logEntrySchema),
    more: z.boolean(),
  }),
  z.object({
    type: z.literal('spice-history'),
    before: count,
    entries: z.array(spiceTransferSchema),
    more: z.boolean(),
  }),
  z.object({ type: z.literal('faction'), factionId: id, faction: publicFactionSchema.nullable() }),
  z.object({ type: z.literal('treachery-deck'), cards: treacheryDeckSchema.nullable() }),
  z.object({
    type: z.literal('catalogue'),
    requestId: id,
    contents: spawnContentsSchema.nullable().optional(),
    error: z.string().optional(),
  }),
  /* `pass-expired` holds the table until the page sends a fresh seat pass. */
  z.object({ type: z.literal('admission'), status: z.enum(['suspended', 'denied', 'pass-expired']) }),
  /* `held` is the carried piece as the carrier now sees it, sent after a flip so a face turned up in hand shows at once. */
  z.object({ type: z.literal('carry'), carryId: id, draft: draftSchema, held: pieceSchema.optional() }),
  z.object({ type: z.literal('ping'), ping: pingSchema }),
  z.object({
    type: z.literal('view'),
    boardHash: boardHashSchema.optional(),
    cardDraw: cardDrawSchema.optional(),
    phaseCooldownMs: count.optional(),
    battleCountdownMs: count.optional(),
    /* The room's newest history step, so playback offers the steps saved while a viewer looks back. */
    historySteps: count.optional(),
    sequence: count.optional(),
    viewer: viewerSchema,
    epoch: id,
    snapshot: gameSnapshotSchema,
    carries: z.array(carrySchema),
    pointers: z.array(pointerSchema),
    completedCommandId: id.optional(),
  }),
  z.object({
    type: z.literal('update'),
    cardDraw: cardDrawSchema.optional(),
    phaseCooldownMs: count.optional(),
    battleCountdownMs: count.optional(),
    historySteps: count.optional(),
    epoch: id,
    baseSequence: count,
    sequence: count,
    snapshot: snapshotChangeSchema.optional(),
    activity: activityChangeSchema,
    completedCommandId: id.optional(),
  }),
  z.object({ type: z.literal('rejected'), requestId: id, message: z.string() }),
  z.object({
    type: z.literal('history'),
    boardHash: boardHashSchema.optional(),
    requestId: id.optional(),
    step: count,
    lastStep: count,
    recordedAt: count.optional(),
    snapshot: gameSnapshotSchema,
  }),
  z.object({
    type: z.literal('metrics'),
    revision: count,
    historySteps: count,
    receiptCount: count,
    motionReceived: count,
    motionForwarded: count,
    /* Pointer and pose frames dropped because their sender's motion bucket was empty. */
    motionDropped: count.optional(),
    activityDeliveries: count.optional(),
    messagesSent: count,
    bytesSent: count,
    /*
     * The requester's own recent saved commands, with when the room began handling each by its clock
     * and when the storage write it made was confirmed durable.
     */
    commands: z.array(z.object({ commandId: id, handledAt: count, durableAt: count.optional() })).optional(),
    /* Recent moments the room's one-second sweep ran late, by the room's clock. */
    stalls: z.array(z.object({ at: count, lateMs: count })).optional(),
  }),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;
/**
 * The code the Worker closes a socket with when the seat pass it was admitted with had already expired.
 * Unlike a refusal it is not final: the browser renews its pass and reconnects.
 */
export const PASS_EXPIRED_CLOSE_CODE = 4410;
export { PLAY_PROTOCOL_VERSION } from './protocolVersion';
/** The code the Worker closes a socket with when the page speaks an older protocol; final, the page asks to be refreshed. */
export const OUTDATED_PAGE_CLOSE_CODE = 4426;
/** The code the Worker closes a socket with when admission was refused; final, so the browser does not reconnect. */
export const ADMISSION_REFUSED_CLOSE_CODE = 4401;
/**
 * The code the Worker closes a socket with when the table already has as many signed-out watchers as it takes, in all or from one address.
 * Not final: the browser waits and tries again, as a watcher leaving frees a place.
 */
export const GUESTS_FULL_CLOSE_CODE = 4429;
/** The code the Worker closes a socket with when it sent too many messages; the browser waits longer before reconnecting. */
export const RATE_LIMITED_CLOSE_CODE = 4413;
/*
 * Cloudflare closes a WebSocket that carries nothing for 100 seconds, so every client sends this frame while its socket is open.
 * The room answers it without waking, and a client ignores the answer.
 */
export const KEEPALIVE_PING = 'ping';
export const KEEPALIVE_PONG = 'pong';
export const KEEPALIVE_INTERVAL_MS = 30_000;
/**
 * The Worker's wall clock at send, stamped on every frame but `admission`.
 * It sits beside the message rather than in it: an update copies its base view, so a stamp inside the view would go stale.
 */
export const serverClockSchema = z.object({ serverNow: count });
export type ServerClock = z.infer<typeof serverClockSchema>;
/** The id of each seated faction, in seat order. */
export function rosterFactionIds(roster: GameSnapshot['roster']): string[] {
  return roster?.seats.flatMap(({ faction }) => (faction ? [faction.id] : [])) ?? [];
}
/** Each seated faction's display name by its id, as the roster fixed it. */
export function rosterFactionNames(roster: GameSnapshot['roster']): TableState['factionNames'] {
  return Object.fromEntries(
    roster?.seats.flatMap(({ faction }) => (faction ? [[faction.id, faction.name]] : [])) ?? []
  );
}
export function tableForViewer(snapshot: GameSnapshot, viewerSeat: Viewer['viewerSeat']): TableState {
  return {
    ...snapshot.table,
    viewerSeat,
    viewerFaction: rosterSeat(snapshot.roster, viewerSeat)?.faction?.id ?? null,
    factionNames: rosterFactionNames(snapshot.roster),
    ...(snapshot.handCounts ? { handCounts: snapshot.handCounts } : {}),
    ...(snapshot.board ? { board: snapshot.board.definition } : {}),
    selectedPieceId: null,
    draftMove: null,
  };
}
export function carryPieceId(carryId: string): string {
  return `carry-${carryId}`;
}
