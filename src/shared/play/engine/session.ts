import type { z } from 'zod';

import { arrakisBoardCapture } from '../../boards/arrakisPreset';
import { propertyId } from '../../boards/schema';
import type { playGameProvisionSchema } from '../admission';
import { BUG_REPORT_REQUESTED } from '../bugReports';
import type { BugReportBrowser } from '../bugReports';
import { publicFaction } from '../capture';
import type { BoardCapture, CaptureReadiness } from '../capture';
import { emptySnapshot } from '../commands';
import { isRecallConversation, SPECTATOR_READER, TABLE_CONVERSATION } from '../conversations';
import { conversationMembers } from '../conversations';
import type { PlayDirectorySummary } from '../directory';
import type { DraftFaction, DraftState } from '../drafting';
import {
  dealSeats,
  draftedPool,
  draftGates,
  emptyDraft,
  isDraftAction,
  PLAY_DRAFT_CATALOGUE_TTL_MS,
  resolveFactionPool,
} from '../drafting';
import type { StoredSpawnContents } from '../inventory';
import { emptyPublicControls } from '../inventory';
import type { LogTab } from '../log';
import type { PlayNudge } from '../nudges';
import { isSeatAction, seatSubject } from '../participation';
import { composeTurn, lobbyPhaseIndex, recomposedTurn } from '../phases';
import type { PhaseEntry } from '../phases';
import { rosterFactionIds } from '../protocol';
import type { ClientMessage, CommitMessage, GameSnapshot, PieceAction, ServerMessage, Viewer } from '../protocol';
import { GameRejection } from '../rejection';
import { isRemovalAction } from '../removal';
import { isResultAction } from '../result';
import { isReviewAction, reviewCheckpointLimit, reviewableStage, reviewRunning } from '../review';
import type { TableReview } from '../review';
import type { TableRoster } from '../schema';
import { rosterSeat, SPECTATOR_SEAT } from '../schema';
import { dealtTroopKeys } from '../setupSupply';
import type { SpiceTransfer } from '../spiceReserve';
import { stormOrder } from '../stormSector';
import { isSwapAction } from '../swapping';
import { isTableSeatCount } from '../tableSettings';
import { eventId as tableEventId } from '../tableState';
import { treacheryDeckCards } from '../treacheryDeck';
import type { RoomFrame } from '../updates';
import { ActorDirectory } from './actors';
import type { PassProfile } from './actors';
import { expireBattle } from './battle';
import { biddingDeadline, expireBidding } from './bidding';
import { CaptureStore } from './captures';
import { Conversations } from './conversations';
import { DirectoryOutbox } from './directory';
import {
  applyDraftAction,
  dealtSnapshot,
  draftWithCatalogue,
  draftWithSetAside,
  rewrittenDraft,
  unbiased,
} from './drafting';
import type { SetAsideJudgement } from './drafting';
import { hostedFixturePlan } from './fixture';
import type { FixturePlan } from './fixture';
import { hostNow } from './host';
import { logContext, PublicLog } from './log';
import type { SeatPlan } from './participation';
import { ownRequests, Participation } from './participation';
import { revealPlacedPredictions } from './predictionCards';
import { PublicActions } from './publicActions';
import { RemovalVotes } from './removal';
import { applyResult, clocksAfterRecall, settleEnding } from './result';
import { TableReviews } from './review';
import type { ReviewCommand } from './review';
import { Room } from './room';
import type { HistoryRow } from './sessionHistory';
import { SessionHistory } from './sessionHistory';
import { initializeSessionStorage } from './sessionStorage';
import { SetupSupply } from './setup';
import { initialSetup } from './setup-progress';
import { SpiceLedger } from './spiceLedger';
import type { StoredSnapshot } from './state';
import {
  internalAction,
  internalPieceId,
  RoomProjection,
  seatedFaction,
  storedSnapshotSchema,
  validatedSnapshot,
  withKnownCardFaces,
} from './state';
import { Swapping } from './swapping';

/** The opening table records that the creator holds the first seat, so the log starts with the seating and not after it. */
function creatorSeated(snapshot: GameSnapshot, roster: TableRoster): GameSnapshot {
  const events = [
    ...snapshot.table.events,
    {
      id: 'evt-002',
      command: 'seat',
      message: `${seatSubject(CREATOR_SEAT)} is taken by the creator.`,
      status: 'accepted' as const,
    },
  ];
  return {
    ...snapshot,
    roster,
    table: { ...snapshot.table, events, nextEventNumber: snapshot.table.nextEventNumber + 1 },
  };
}

export type Metadata = {
  gameId: string;
  secret: string;
  attemptId: string;
  expiresAt: number;
  confirmed: boolean;
  /* Stations around the rim, fixed when the seating is; a room without metadata reads its fixture plan. */
  seatCount?: TableRoster['seatCount'];
  /* A real game's fixed ruleset, minimum and creator; absent on a fixture. */
  game?: z.infer<typeof playGameProvisionSchema>;
  /* An isolated backend may deal provisional catalogue content; a real game refuses unready factions. */
  provisional?: boolean;
  /* The shorter phase cooldown a synthetic backend provisioned in the isolated local stack; absent means the real one. */
  testPhaseCooldownMs?: number;
  /* The catalogue deck the hosted fixture deals as its treachery cards; absent until the catalogue answers. */
  fixtureDeck?: StoredSpawnContents;
};

type CommandMessage = Extract<ClientMessage, { type: 'command' }>;
type TableMessage =
  | Extract<CommitMessage, { type: 'drop' }>
  | (CommandMessage & { action: Parameters<Room['command']>[1] });

/** What an attempt must find unchanged after its captures: the roster, the lists and the factions set aside, order aside. */
function draftStamp(seated: readonly string[], draft: NonNullable<StoredSnapshot['draft']>): string {
  return JSON.stringify({
    seated: [...seated].sort((a, b) => a.localeCompare(b)),
    picks: draft.picks,
    bans: draft.bans,
    ready: [...draft.ready].sort((a, b) => a.localeCompare(b)),
    setAside: Object.keys(draft.setAside ?? {}).sort((a, b) => a.localeCompare(b)),
  });
}

/** A command's receipt row: one per user and command id, so a retry finds the commit it repeats. */
function receiptKey(viewer: Viewer, message: CommitMessage): string {
  return `${viewer.userId}:${message.commandId}`;
}

/** The seat a real game's creator holds from creation. */
const CREATOR_SEAT = 'seat-1';

/** A capture refused for readiness, carrying its first problem alone for the draft to show beside the faction. */
export class NotReady extends GameRejection {
  constructor(
    subject: string,
    readonly problem: string
  ) {
    super(`This ${subject} is not ready: ${problem}`);
  }
}

/** The first readiness problem, as the draft and a refusal both phrase it; nothing when the capture is ready. */
export function readinessProblem(readiness: CaptureReadiness): string | undefined {
  const problem = readiness.ready ? undefined : readiness.problems[0];
  return problem && `${problem.subject}, ${problem.reason}`;
}

/** What a host that runs a game without the catalogue behind it supplies in its place. */
export type SessionOptions = Readonly<{
  /* The board the table plays on, when the host reads it itself; the captured ruleset's otherwise. */
  board?: () => BoardCapture | undefined;
  /* Trading closes with the game waiting at the table, since building the setup table needs the captured faction content. */
  waitsAtTable?: boolean;
}>;

const WAITS_AT_TABLE: Pick<SetupSupply, 'enter'> = { enter: (snapshot) => snapshot };

/** Owns game state and its durable transitions; the host owns connections and delivery. */
export class GameSession {
  private readonly actors: ActorDirectory;
  private readonly log: PublicLog;
  private readonly removal: RemovalVotes;
  private readonly reviews: TableReviews;
  private readonly conversations: Conversations;
  private readonly participation: Participation;
  private readonly swapping: Swapping;
  private readonly spiceLedger: SpiceLedger;
  private readonly directory: DirectoryOutbox;
  private readonly captures: CaptureStore;
  private metadata: Metadata | undefined;
  private room: Room | undefined;
  /* The users connected as spectators, as the room last reconciled its connections; they are named in every view. */
  private watching: string[] = [];
  /* How many signed-out visitors watch, as the room last counted them; they are counted in every view, never named. */
  private guests = 0;
  private motionProjection?: {
    state: StoredSnapshot;
    writes: number;
    watching: readonly string[];
    guests: number;
    snapshots: Map<string, RoomFrame['snapshot']>;
  };
  private readonly history: SessionHistory;
  private readonly publicActions: PublicActions;
  private roomProjection?: RoomProjection;
  private get projection() {
    this.roomProjection ??= new RoomProjection(this.metadata!.secret);
    return this.roomProjection;
  }
  constructor(
    private readonly storage: DurableObjectStorage,
    /* What a fixture room seats and lays out: the hosted fixture's, unless a load entry supplies its own. */
    private readonly fixturePlan: FixturePlan = hostedFixturePlan,
    /* Whether a user is at the seat limit, which the host learns from each admission. */
    atSeatLimit?: (userId: string) => boolean,
    /* What a host without a catalogue behind it supplies instead (the tutorial); a Worker room passes nothing. */
    private readonly options: SessionOptions = {}
  ) {
    this.log = new PublicLog(this.storage, () => (this.room ? logContext(this.room.snapshot) : 'Drafting'));
    this.actors = new ActorDirectory(this.storage, this.log);
    this.spiceLedger = new SpiceLedger(this.storage);
    this.history = new SessionHistory(this.storage, this.actors, this.spiceLedger);
    this.publicActions = new PublicActions(this.storage);
    this.directory = new DirectoryOutbox(this.storage);
    this.captures = new CaptureStore(this.storage);
    const sql = this.storage.sql;
    initializeSessionStorage(sql);
    this.participation = new Participation(this.storage, this.actors, atSeatLimit);
    this.swapping = new Swapping(
      this.storage,
      this.actors,
      options.waitsAtTable ? WAITS_AT_TABLE : new SetupSupply(this.storage, this.captures),
      this.log
    );
    this.actors.participation = this.participation;
    this.removal = new RemovalVotes(this.storage, this.actors, this.log);
    this.reviews = new TableReviews(this.storage, this.actors, this.log, (id) => this.conversations.discardRecall(id));
    this.conversations = new Conversations(this.storage, this.actors);
    const metadata = sql.exec<{ data: string }>('SELECT data FROM metadata WHERE id=1').toArray()[0];
    if (metadata) {
      this.metadata = JSON.parse(metadata.data) as Metadata;
      /* Only a real game keeps a log, and a woken room must keep filing it. */
      this.log.enabled = Boolean(this.metadata.game);
      this.room = this.openRoom(this.withRoster(this.spiceLedger.project(this.storedSnapshot())));
      this.history.restoreBoundary();
      /* A room evicted mid-attempt wakes owing a deal; the gates are judged again without waiting for a command. */
      this.closeDueTrading();
      this.installSetupProgress();
      this.finishSetupCleanup();
    }
  }

  private reloadMetadata() {
    const { data } = this.storage.sql.exec<{ data: string }>('SELECT data FROM metadata WHERE id=1').one();
    this.metadata = JSON.parse(data) as Metadata;
  }

  private seatCount(): TableRoster['seatCount'] {
    const row = this.storage.sql.exec<{ data: string }>('SELECT data FROM metadata WHERE id=1').toArray()[0];
    return (row && (JSON.parse(row.data) as Metadata).seatCount) ?? this.fixturePlan.roster.seatCount;
  }

  /** The stored seating rides on every snapshot the room holds, as the current occupancy already does. */
  private withRoster<Snapshot extends StoredSnapshot>(snapshot: Snapshot): Snapshot {
    const settled = settleEnding(snapshot, () => new Set(this.actors.seated().map((occupant) => occupant.userId)));
    const roster = this.actors.roster(this.seatCount());
    const composed = this.composedTurn(roster, settled.table);
    /*
     * Before play no phase has been played, so the turn takes the order as it stands, and the first turn plays it.
     * A finished game keeps the order it ended in, since it can end mid-turn and continue there.
     */
    const playing = keepsOrder(settled.stage) && (!this.room || keepsOrder(this.room.snapshot.stage));
    const phases = playing
      ? recomposedTurn(settled.phase, this.room?.snapshot.phase, settled.phases, composed)
      : composed;
    return { ...settled, roster, phases };
  }

  /**
   * The turn a real game plays once its factions are captured: the seated factions' declarations around the standard phases, ordered by the marker as it stands (#1138).
   * Recomposed with every snapshot the room accepts, so a storm move reorders the entries after Storm and nothing stores an order.
   * A game whose seated factions declare nothing (a fixture, one still drafting, or plain factions) plays the standard turn and carries no list.
   */
  private composedTurn(roster: TableRoster, table: StoredSnapshot['table']): PhaseEntry[] | undefined {
    const seated = new Set(rosterFactionIds(roster));
    const factions = this.captures
      .phaseDeclarations()
      .filter((entry) => seated.has(entry.factionId) && entry.declarations.length > 0);
    if (!factions.length) {
      return undefined;
    }
    return composeTurn(factions, stormOrder(table.stormSectorIndex, roster, table.pieces));
  }

  /** A drafting roster that outgrew its stations fixes a larger count, inside the caller's transaction. */
  private growStations() {
    const highest = this.actors.roster(this.seatCount()).seats.reduce((top, seat) => Math.max(top, seat.position), -1);
    const needed = highest + 1;
    if (!this.metadata) {
      return;
    }
    if (needed <= this.seatCount()) {
      return;
    }
    if (!isTableSeatCount(needed)) {
      return;
    }
    this.storage.sql.exec("UPDATE metadata SET data=json_set(data, '$.seatCount', ?) WHERE id=1", needed);
  }

  private openRoom(snapshot: StoredSnapshot): Room {
    const room = new Room(
      snapshot,
      () => this.actors.seats(),
      (userId) => this.actors.factionFor(userId),
      this.metadata?.fixtureDeck,
      this.metadata?.testPhaseCooldownMs,
      () => this.board()?.definition
    );
    /* A capture never changes once retained, so each faction's dealt order is read from storage once. */
    const dealt = new Map<string, readonly string[] | undefined>();
    room.dealtTroops = (factionId) => {
      if (!dealt.has(factionId)) {
        const capture = this.captures.faction(factionId);
        dealt.set(factionId, capture && dealtTroopKeys(capture));
      }
      return dealt.get(factionId);
    };
    return room;
  }

  /*
   * The board the table plays on: the one the game captured with its ruleset; a fixture plays on the bundled Arrakis.
   * A host that holds its own board answers for it, and until it has read one the table plays on none.
   */
  private board(): BoardCapture | undefined {
    if (this.options.board) {
      return this.options.board();
    }
    return this.captures.ruleset()?.board ?? arrakisBoardCapture;
  }

  private isHostedFixture(metadata: Metadata) {
    return !metadata.game && this.fixturePlan.hosted;
  }

  /** A real game retains only ready content; the isolated development path may retain provisional content and says so. */
  private requireReady(subject: string, readiness: CaptureReadiness, options: { provisional?: boolean }) {
    if (readiness.ready) {
      return;
    }
    if (options.provisional) {
      return;
    }
    const problem = readinessProblem(readiness);
    if (!problem) {
      return;
    }
    throw new NotReady(subject, problem);
  }

  /**
   * A seated faction's public starting sheet as this game captured it, or nothing otherwise.
   * A deal refused partway can leave captures of factions never seated, and those stay unanswered.
   */
  publicFaction(factionId: string) {
    const seated = this.room && seatedFaction(this.room.snapshot, factionId);
    const capture = seated ? this.captures.faction(factionId) : undefined;
    return capture ? publicFaction(capture) : null;
  }

  /**
   * The captured Treachery deck's cards for the Treachery tracker, answered only to a seat whose faction's captured rules keep it (#150);
   * null to any other viewer, or when the game captured no deck.
   * The deck list itself is public.
   */
  treacheryDeck(viewerSeat: string | null) {
    const factionId =
      viewerSeat && this.room ? rosterSeat(this.room.snapshot.roster, viewerSeat)?.faction?.id : undefined;
    const capture = factionId ? this.captures.faction(factionId) : undefined;
    return capture?.definition.rules.treacheryTracker ? treacheryDeckCards(this.captures.ruleset()) : null;
  }

  retainedCaptures() {
    return { ruleset: this.captures.ruleset() ?? null, factions: this.captures.factions() };
  }

  /*
   * A fixture opens with its houses and pieces; a real game opens drafting with an empty table, its
   * minimum count of stations and its creator in the first seat, and nothing from any fixture.
   */
  initialize(provisioned: Metadata, factions: DraftFaction[] | null) {
    const game = provisioned.game;
    const roster: TableRoster = game
      ? { seatCount: game.minimumPlayers, seats: [{ id: CREATOR_SEAT, position: 0, faction: null }] }
      : this.fixturePlan.roster;
    const metadata: Metadata = {
      ...provisioned,
      seatCount: roster.seatCount,
    };
    this.log.enabled = Boolean(game);
    const snapshot = game
      ? storedSnapshotSchema.parse({
          ...creatorSeated(emptySnapshot(), roster),
          draft: emptyDraft(game.minimumPlayers, factions ?? [], factions ? hostNow() : 0),
          ...(game.lastTurn === undefined ? {} : { lastTurn: game.lastTurn }),
        })
      : this.fixturePlan.snapshot(roster, metadata.fixtureDeck);
    const data = JSON.stringify(snapshot);
    this.storage.transactionSync(() => {
      this.storage.sql.exec('INSERT INTO metadata VALUES (1, ?)', JSON.stringify(metadata));
      this.storage.sql.exec('INSERT INTO current_state VALUES (1, ?)', data);
      this.history.seed(snapshot);
      this.actors.install(roster);
      if (game) {
        this.actors.seatCreator(game.creator.userId, game.creator.displayName, CREATOR_SEAT, game.creator);
        this.directory.stage(this.directorySummary(snapshot, hostNow(), metadata), hostNow());
      }
    });
    this.metadata = metadata;
    this.room = this.openRoom(snapshot);
    this.history.accept(0, snapshot);
  }

  /**
   * Opens the game at a recorded point instead of at creation: a host that plays from a recording (the tutorial) installs the stored state, the seating and the people at the table as a real game would hold them by then.
   */
  restore(opening: {
    metadata: Metadata;
    snapshot: StoredSnapshot;
    people: readonly (PassProfile & { seat: Viewer['viewerSeat'] })[];
    /* The last public log line the recording holds, so the lines this game adds follow it. */
    logSequence?: number;
  }) {
    if (this.metadata) {
      throw new Error('A session restores only into empty storage.');
    }
    const { metadata, snapshot } = opening;
    this.storage.transactionSync(() => {
      this.storage.sql.exec('INSERT INTO metadata VALUES (1, ?)', JSON.stringify(metadata));
      this.storage.sql.exec('INSERT INTO current_state VALUES (1, ?)', JSON.stringify(snapshot));
      this.history.seed(snapshot);
      if (snapshot.roster) {
        this.actors.install(snapshot.roster);
      }
      for (const { seat, ...profile } of opening.people) {
        this.actors.seatCreator(profile.userId, profile.displayName, seat, profile);
      }
      if (opening.logSequence) {
        this.storage.sql.exec("INSERT INTO sqlite_sequence(name, seq) VALUES('public_log', ?)", opening.logSequence);
      }
    });
    this.metadata = metadata;
    this.log.enabled = Boolean(metadata.game);
    this.room = this.openRoom(this.withRoster(this.spiceLedger.project(snapshot)));
    this.history.accept(0, snapshot);
  }

  private installSetupProgress() {
    const room = this.room;
    if (!room || room.snapshot.stage !== 'setup' || room.snapshot.setup) {
      return;
    }
    const next = {
      ...room.snapshot,
      setup: initialSetup(
        this.captures.factions(),
        room.snapshot.roster,
        room.snapshot.table.stormSectorIndex,
        room.snapshot.table.pieces
      ),
      controls: { ...(room.snapshot.controls ?? emptyPublicControls()), ready: [] },
    };
    this.writeState(next);
    room.accept(next);
  }

  private finishSetupCleanup() {
    const room = this.room;
    const next = room?.finishSetupCleanup();
    if (!room || !next) {
      return false;
    }
    const history = this.history.checkpoint(next);
    this.storage.transactionSync(() => {
      this.writeState(next);
      this.history.write(history);
    });
    room.accept(next);
    this.history.accept(history.step, next);
    return true;
  }

  /** An overdue cutoff runs before a command and on wake, even if the alarm was delayed. */
  private closeDueTrading() {
    const room = this.room;
    if (!room || room.snapshot.stage !== 'swapping') {
      return undefined;
    }
    const swapping = room.snapshot.swapping;
    if (!swapping) {
      return undefined;
    }
    if (swapping.closed) {
      /* A table that waits at the table stays closed and swapping once trading ends; there is no setup table left to build. */
      const filled = room.snapshot.roster?.seats.every((seat) => this.actors.holderOf(seat.id));
      if (!filled || this.options.waitsAtTable) {
        return undefined;
      }
    }
    if (this.tradingDeadline > hostNow()) {
      return undefined;
    }
    const next = this.storage.transactionSync(() => {
      const prior = room.snapshot;
      const result = this.withRoster(
        this.swapping.reconcile(prior, { commandId: `deadline-${swapping.round}`, now: hostNow(), actor: null })
      );
      this.log.recordStage(prior, result);
      this.writeState(result);
      this.stageDirectory(result, hostNow());
      return result;
    });
    room.accept(next);
    return true;
  }

  /*
   * The directory summary a real game owes the lobby: its stage, who holds which seat with any
   * public faction, the phase during play and the time of its last durable change. Fixtures
   * publish nothing; the lobby lists real games only.
   */
  private directorySummary(snapshot: StoredSnapshot, now: number, metadata = this.metadata!): PlayDirectorySummary {
    const stage = snapshot.stage ?? 'play';
    const seatCount = this.metadata ? this.seatCount() : metadata.seatCount!;
    const seats = this.actors.roster(seatCount).seats;
    const factions = new Map(seats.map((seat) => [seat.id, seat.faction]));
    const factionName = (id: string) => seats.find((seat) => seat.faction?.id === id)?.faction?.name ?? id;
    return {
      stage,
      seatCount,
      seats: this.actors.seated().map(({ seat, userId }) => ({ seat, userId, faction: factions.get(seat) ?? null })),
      /* The lobby reads a standard-turn index, so a composed turn reports its turn and the standard phase it is at or before. */
      phase: stage === 'play' ? lobbyPhaseIndex(snapshot.phase, snapshot.phases) : null,
      lastActivityAt: now,
      result:
        stage === 'finished' && snapshot.result
          ? {
              kind: snapshot.result.kind,
              factions: snapshot.result.factionIds.map((id) => ({ id, name: factionName(id) })),
              declaredBy: snapshot.result.by.userId,
              declaredAt: snapshot.result.declaredAt,
            }
          : null,
    };
  }

  /** Stages the summary inside the caller's transaction, so the change and its delivery obligation commit together. */
  private stageDirectory(snapshot: StoredSnapshot, now: number) {
    if (this.metadata?.game) {
      this.directory.stage(this.directorySummary(snapshot, now), now);
    }
  }

  /*
   * A deadline that ran out: a battle reveal or a bidder pass. Each is a playback step between two others,
   * so it stores its change; the outcome after it is the checkpoint.
   */
  private applyDue(expire: (snapshot: StoredSnapshot, now: number) => StoredSnapshot | undefined) {
    if (!this.room) {
      return undefined;
    }
    const next = expire(this.room.snapshot, hostNow());
    if (!next) {
      return undefined;
    }
    const history = this.history.patch(next);
    this.storage.transactionSync(() => {
      this.writeState(next);
      this.history.write(history);
      this.stageDirectory(next, hostNow());
    });
    this.history.accept(history.step, next);
    this.room.accept(next);
    return true;
  }

  private storedSnapshot(): StoredSnapshot {
    const row = this.storage.sql.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1').one();
    return storedSnapshotSchema.parse(JSON.parse(row.data));
  }

  private writeState(next: StoredSnapshot) {
    this.storage.sql.exec('UPDATE current_state SET data=? WHERE id=1', JSON.stringify(next));
  }

  deleteActor(userId: string, eventId?: string) {
    const oldSeat = this.actors.seatFor(userId);
    const occupants = this.actors.seated();
    const committed = this.withReviewCache(() =>
      this.storage.transactionSync(() => {
        const stored = this.room ? this.storedSnapshot() : undefined;
        /* The vacated row and the event it names are written apart; they agree on the id the table hands out next. */
        const vacatedEventId =
          stored?.stage && occupants.some((occupant) => occupant.userId === userId)
            ? tableEventId(stored.table.nextEventNumber)
            : undefined;
        this.removal.scrub(userId);
        this.reviews.scrub(userId);
        this.conversations.scrub(userId);
        this.actors.delete(userId, eventId, vacatedEventId);
        this.spiceLedger.deleteActor(userId);
        if (!stored) {
          return undefined;
        }
        const scrubbed = this.storedSnapshot();
        const departed = this.participation.afterDeletion(userId, oldSeat, {
          snapshot: scrubbed,
          roster: this.actors.roster(this.seatCount()),
          now: hostNow(),
        });
        const settled = this.swapping.settleParticipation({
          before: scrubbed,
          after: departed,
          commandId: eventId ?? `deletion-${departed.revision}`,
          actor: null,
          occupants,
        });
        const voted = this.reconcileVotes(settled, hostNow());
        const next = this.withRoster(
          this.spiceLedger.project({
            ...voted,
            controls: voted.controls && { ...voted.controls, seats: this.actors.seats() },
          })
        );
        this.log.recordStage(scrubbed, next);
        this.writeState(next);
        this.stageDirectory(next, hostNow());
        return { snapshot: next, boundary: this.history.restore(this.history.steps) };
      })
    );
    this.reloadMetadata();
    if (committed) {
      this.room!.accept(committed.snapshot);
      this.history.accept(this.history.steps, committed.boundary);
      this.putBackCarriesForReview();
    }
  }

  /* The open review is cached; a transaction that fails rolls storage back, so the cache is dropped with it. */
  private withReviewCache<T>(run: () => T): T {
    try {
      return run();
    } catch (error) {
      this.reviews.forget();
      throw error;
    }
  }

  /* A review that runs puts every carried piece back, since the table takes no move until it ends. */
  private putBackCarriesForReview() {
    if (this.reviews.running()) {
      this.room?.cancelCarries();
    }
  }

  alreadyCommitted(viewer: Viewer, message: CommitMessage): boolean {
    return this.hasReceipt(receiptKey(viewer, message), message);
  }

  private hasReceipt(key: string, message: CommitMessage): boolean {
    const receipt = this.storage.sql
      .exec<{ payload: string }>('SELECT payload FROM receipts WHERE receipt_key=?', key)
      .toArray()[0];
    if (!receipt) {
      return false;
    }
    if (receipt.payload !== JSON.stringify(message)) {
      throw new GameRejection('That command ID was already used for different input.');
    }
    return true;
  }

  private removeVotedPlayer = (
    snapshot: StoredSnapshot,
    userId: string,
    commandId: string,
    now: number
  ): StoredSnapshot => {
    const occupants = this.actors.seated();
    const after = this.participation.remove(userId, snapshot, now);
    return this.swapping.settleParticipation({ before: snapshot, after, commandId, actor: null, occupants }, () => now);
  };

  private reconcileVotes(snapshot: StoredSnapshot, now: number) {
    const running = this.reviews.running();
    const removed = this.removal.reconcile(snapshot, now, this.removeVotedPlayer);
    return this.resumedAfterReview(running, this.reviews.reconcile(removed, now), now);
  }

  /* A review pauses the table's clocks with it: a timed bid or battle countdown resumes with the time it had left. */
  private resumedAfterReview(running: TableReview | null, next: StoredSnapshot, now: number): StoredSnapshot {
    if (!reviewRunning(running) || this.reviews.running()) {
      return next;
    }
    return clocksAfterRecall(next, now - running.startedAt);
  }

  /*
   * A seat command changes the seating and the snapshot together: the plan's writes, the stored
   * state, the summary the lobby is owed and the receipt commit in one transaction, and the roster
   * is restamped after the seating changed so the snapshot never shows a seat the rows lack.
   */
  private persistSeatCommit(key: string, viewer: Viewer, message: CommitMessage, plan: SeatPlan): StoredSnapshot {
    return this.storage.transactionSync(() => {
      const occupants = this.actors.seated();
      const participated = plan.apply();
      const applied = this.swapping.settleParticipation({
        before: this.room!.snapshot,
        after: participated,
        commandId: message.commandId,
        actor: viewer.userId,
        occupants,
      });
      this.growStations();
      const next = this.withRoster(this.reconcileVotes(applied, hostNow()));
      this.log.recordStage(this.room!.snapshot, next);
      this.writeState(next);
      this.stageDirectory(next, hostNow());
      this.recordReceipt(key, viewer, message, next.revision);
      return next;
    });
  }

  private recordReceipt(key: string, viewer: Viewer, message: CommitMessage, revision: number) {
    this.storage.sql.exec(
      'INSERT INTO receipts VALUES(?,?,?,?)',
      key,
      viewer.userId,
      JSON.stringify(message),
      revision
    );
  }

  private persistCommit(
    commit: {
      key: string;
      viewer: Viewer;
      message: CommitMessage;
      next: StoredSnapshot;
      history?: HistoryRow;
      contents?: StoredSpawnContents;
      transfer?: SpiceTransfer;
    },
    liveState = commit.next
  ) {
    const { key, viewer, message, next, history, contents, transfer } = commit;
    this.storage.transactionSync(() => {
      this.writeState(liveState);
      this.stageDirectory(next, hostNow());
      const result = next.battleResults[0];
      /* A command that changed nothing keeps the revision a just-settled battle's result was already stored under. */
      if (result && result.revision === next.revision && next.revision !== this.room!.snapshot.revision) {
        this.storage.sql.exec('INSERT INTO battle_results VALUES(?,?)', result.revision, JSON.stringify(result));
      }
      if (transfer) {
        this.spiceLedger.record(transfer, viewer.userId);
      }
      this.log.recordCommit({
        before: this.room!.snapshot,
        next,
        message,
        viewer,
        transfer,
        holders: this.actors.occupants(),
      });
      this.recordReceipt(key, viewer, message, next.revision);
      this.publicActions.record({
        key,
        viewer,
        message,
        contents,
        factionId:
          message.type === 'command' && message.action.kind === 'deck-draw'
            ? this.actors.factionFor(viewer.userId)
            : undefined,
      });
      if (history) {
        this.history.write(history);
      }
    });
  }

  /*
   * What a viewer receives on top of the projection: who holds each seat, by name and avatar, read
   * from the directory at send time and never stored; and for the requester alone, which pending
   * request is theirs. Nobody's id travels.
   */
  private forViewer(projected: GameSnapshot, viewer: Viewer, people = this.people(), live = true): GameSnapshot {
    projected = {
      ...projected,
      board: this.board(),
      ...(this.metadata?.game?.announceWhispers === true ? { announceWhispers: true as const } : {}),
    };
    if (!projected.controls) {
      return projected;
    }
    const own = viewer.viewerSeat === SPECTATOR_SEAT ? this.participation.pendingRequestId(viewer.userId) : undefined;
    return {
      ...projected,
      controls: {
        ...projected.controls,
        players: people.players,
        /* Only the watcher's own row is marked, by account; nobody's id travels. */
        spectators: people.spectators.map(({ userId, ...spectator }) =>
          live && userId === viewer.userId ? { ...spectator, own: true } : spectator
        ),
        guests: people.guests,
        seatRequests: ownRequests(projected.controls.seatRequests, own),
      },
    };
  }

  /* Who sits at the table and who watches it, the same for every viewer, so a delivery pass reads them once. */
  private people() {
    return {
      players: this.actors.holders(),
      spectators: this.actors.watchers(this.watching),
      guests: this.guests,
    };
  }

  roomFrame(viewer: Viewer): RoomFrame {
    return this.roomFrames()(viewer);
  }

  /**
   * Frames for one delivery pass over the room's current state.
   * The carries and pointers are built once for the pass, and viewers with the same faction and own seat request share one snapshot, so the delivery compares each shared part once.
   */
  roomFrames(motion = false): (viewer: Viewer) => RoomFrame {
    const room = this.room!;
    const carries = this.projection.carries(room.publicCarries(), room.snapshot);
    const pointers = [...room.pointers.values()];
    const cached = motion && !this.hasCarries ? this.motionSnapshots(room.snapshot) : undefined;
    if (!cached) {
      this.motionProjection = undefined;
    }
    let project: ReturnType<GameSession['projectSnapshots']> | undefined;
    return (viewer) => {
      let snapshot = cached?.get(viewer.userId);
      if (!snapshot) {
        snapshot = (project ??= this.projectSnapshots(room.snapshot))(viewer);
        cached?.set(viewer.userId, snapshot);
      }
      return { epoch: room.epoch, snapshot, carries, pointers };
    };
  }

  /** A motion pass can reuse a projection while its stored and in-memory inputs stand. */
  private motionSnapshots(state: StoredSnapshot) {
    /* The counter also catches SQL changes to access and private projections at the same game revision. */
    const { writes } = this.storage.sql.exec<{ writes: number }>('SELECT total_changes() AS writes').one();
    const previous = this.motionProjection;
    if (
      previous?.state === state &&
      previous.writes === writes &&
      previous.watching === this.watching &&
      previous.guests === this.guests
    ) {
      return previous.snapshots;
    }
    const snapshots = new Map<string, RoomFrame['snapshot']>();
    this.motionProjection = { state, writes, watching: this.watching, guests: this.guests, snapshots };
    return snapshots;
  }

  private projectSnapshots(state: StoredSnapshot): (viewer: Viewer) => RoomFrame['snapshot'] {
    const snapshots = new Map<string, RoomFrame['snapshot']>();
    let people: ReturnType<GameSession['people']> | undefined;
    let removalVotes: ReturnType<RemovalVotes['current']> | undefined;
    const review = reviewableStage(state.stage)
      ? {
          review: this.reviews.current(),
          reviewCheckpoints: this.history.recent(reviewCheckpointLimit(state.stage)),
        }
      : {};
    return (viewer) => {
      const factionId = this.actors.factionFor(viewer.userId);
      const own = viewer.viewerSeat === SPECTATOR_SEAT ? this.participation.pendingRequestId(viewer.userId) : undefined;
      /* A spectator's view marks their own row, so each spectator watching is an audience of their own. */
      const watching = viewer.viewerSeat === SPECTATOR_SEAT ? viewer.userId : null;
      const audience = JSON.stringify([factionId ?? null, own ?? null, watching]);
      let snapshot = snapshots.get(audience);
      if (!snapshot) {
        snapshot = {
          ...this.forViewer(this.projection.snapshot(state, factionId), viewer, (people ??= this.people())),
          ...(state.stage ? { removalVotes: (removalVotes ??= this.removal.current()) } : {}),
          ...review,
        };
        snapshots.set(audience, snapshot);
      }
      return snapshot;
    };
  }
  private applyCommand(key: string, viewer: Viewer, message: CommitMessage, contents?: StoredSpawnContents) {
    if (this.reviews.running() && !(message.type === 'command' && isReviewAction(message.action))) {
      throw new GameRejection(REVIEW_PAUSE);
    }
    if (message.type === 'drop') {
      return this.commitTable(key, viewer, message);
    }
    const { action } = message;
    if (isReviewAction(action)) {
      return this.commitReview(key, viewer, { ...message, action });
    }
    if (isSwapAction(action)) {
      return this.commitSwap(key, viewer, { ...message, action });
    }
    if (isDraftAction(action)) {
      return this.commitDraft(key, viewer, { ...message, action });
    }
    if (isRemovalAction(action)) {
      return this.commitRemoval(key, viewer, { ...message, action });
    }
    if (isResultAction(action)) {
      return this.commitResult(key, viewer, { ...message, action });
    }
    if (isSeatAction(action)) {
      return this.commitSeat(key, viewer, { ...message, action });
    }
    return this.commitTable(key, viewer, { ...message, action }, contents);
  }
  private commitSwap(
    key: string,
    viewer: Viewer,
    message: CommandMessage & { action: Parameters<Swapping['apply']>[0]['action'] }
  ) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision);
    const action = message.action;
    const next = this.storage.transactionSync(() => {
      const swapped = this.withRoster(
        this.swapping.apply({
          snapshot: room.snapshot,
          viewer,
          action,
          commandId: message.commandId,
          now: hostNow(),
        })
      );
      const applied = this.reconcileVotes(swapped, hostNow());
      this.persistCommit({ key, viewer, message, next: applied });
      return applied;
    });
    room.accept(next);
  }

  private commitDraft(
    key: string,
    viewer: Viewer,
    message: CommandMessage & { action: Parameters<typeof applyDraftAction>[2] }
  ) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision, 'The draft changed. Try the action again.');
    const applied = applyDraftAction(
      room.snapshot,
      viewer,
      message.action,
      this.actors.seats(),
      this.metadata?.game?.minimumPlayers ?? 2
    );
    const next = this.withRoster(applied);
    this.persistCommit({ key, viewer, message, next });
    room.accept(next);
  }

  private commitRemoval(
    key: string,
    viewer: Viewer,
    message: CommandMessage & { action: Parameters<RemovalVotes['apply']>[2] }
  ) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision);
    const action = message.action;
    const next = this.storage.transactionSync(() => {
      const applied = this.removal.apply(room.snapshot, viewer, action, hostNow());
      const settled = this.withRoster(this.reconcileVotes(applied, hostNow()));
      this.persistCommit({ key, viewer, message, next: settled });
      return settled;
    });
    this.reloadMetadata();
    room.accept(next);
  }

  private commitReview(key: string, viewer: Viewer, message: CommandMessage & { action: ReviewCommand['action'] }) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision);
    const action = message.action;
    const next = this.storage.transactionSync(() => {
      const now = hostNow();
      const running = this.reviews.running();
      const applied = this.reviews.apply({
        snapshot: room.snapshot,
        viewer,
        action,
        now,
        checkpoint: (step) => this.reviewable(step),
      });
      const settled = this.resumedAfterReview(running, this.reviews.reconcile(applied, now), now);
      this.persistCommit({ key, viewer, message, next: settled });
      return settled;
    });
    room.accept(next);
  }

  /* A review shows one of the recent checkpoints, or any once the game is finished, named as the log names it. */
  private reviewable(step: number) {
    return this.history.checkpointContext(step, reviewCheckpointLimit(this.room?.snapshot.stage));
  }

  /* Determine winner, its declaration and Continue playing commit with their log rows and the summary the lobby is owed. */
  private commitResult(
    key: string,
    viewer: Viewer,
    message: CommandMessage & { action: Parameters<typeof applyResult>[2] }
  ) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision);
    const action = message.action;
    const { next, history } = this.storage.transactionSync(() => {
      const now = hostNow();
      const settled = this.withRoster(
        this.reconcileVotes(
          applyResult(room.snapshot, viewer, action, now, () => this.actors.seats()),
          now
        )
      );
      const entry = this.history.entry(message, room.snapshot, settled);
      this.persistCommit({ key, viewer, message, next: settled, history: entry });
      return { next: settled, history: entry };
    });
    room.accept(next);
    if (history) {
      this.history.accept(history.step, next);
    }
  }

  private commitSeat(
    key: string,
    viewer: Viewer,
    message: CommandMessage & { action: Parameters<Participation['plan']>[0] }
  ) {
    const room = this.room!;
    room.assertRevision(message.action, message.expectedRevision);
    const plan = this.participation.plan(message.action, {
      viewer,
      snapshot: room.snapshot,
      roster: this.actors.roster(this.seatCount()),
      now: hostNow(),
    });
    const next = this.persistSeatCommit(key, viewer, message, plan);
    this.reloadMetadata();
    room.accept(next);
  }
  private nextTableSnapshot(viewer: Viewer, message: TableMessage, contents?: StoredSpawnContents) {
    const room = this.room!;
    if (message.type === 'drop') {
      return room.drop(viewer, message.carryId, message);
    }
    if (message.action.kind === 'spawn-request') {
      return room.publicCommand(viewer, message.action, contents);
    }
    return room.command(
      viewer,
      this.namedOnBoard(internalAction(room.snapshot, message.action)),
      message.expectedRevision
    );
  }
  /* A spice blow's territory takes its name from the captured board, never from the page, so the log says where the spice went. */
  private namedOnBoard<Action extends PieceAction>(action: Action): Action {
    const board = action.kind === 'spice-blow' ? this.board()?.definition : undefined;
    if (action.kind !== 'spice-blow' || !board) {
      return action;
    }
    const property = Object.values(board.properties).find((entry) => propertyId(entry) === action.territory);
    if (!property) {
      throw new GameRejection('This board has no such territory.');
    }
    return { ...action, name: property.name };
  }
  private commitTable(key: string, viewer: Viewer, message: TableMessage, contents?: StoredSpawnContents) {
    const room = this.room!;
    const next = withKnownCardFaces(
      room.snapshot,
      revealPlacedPredictions(
        this.withRoster(validatedSnapshot(room.snapshot, this.nextTableSnapshot(viewer, message, contents))),
        hostNow()
      )
    );
    const transfer = this.spiceLedger.describe(
      room.snapshot,
      next,
      message,
      viewer,
      this.actors.factionFor(viewer.userId),
      message.type === 'drop' ? (room.heldFor(message.carryId)?.items.length ?? 0) : 0
    );
    if (transfer) {
      next.spiceTransfers = [transfer, ...(room.snapshot.spiceTransfers ?? [])].slice(0, 20);
    }
    const history = this.history.entry(message, room.snapshot, next);
    const completedCarryId = message.type === 'drop' ? message.carryId : undefined;
    const clearAll = message.type === 'command' && message.action.kind === 'reset';
    const cleaned = room.finishSetupCleanup(next, completedCarryId, clearAll);
    const cleanupHistory = cleaned ? this.history.checkpoint(cleaned, history) : undefined;
    this.storage.transactionSync(() => {
      /* The drop and its automatic cleanup keep their own history, but only the final state becomes live. */
      this.persistCommit({ key, viewer, message, next, history, contents, transfer }, cleaned ?? next);
      if (cleanupHistory) {
        this.history.write(cleanupHistory);
      }
    });
    room.accept(cleaned ?? next, completedCarryId, clearAll);
    const finalHistory = cleanupHistory ?? history;
    if (finalHistory) {
      this.history.accept(finalHistory.step, cleaned ?? next);
    }
  }

  /** A change to the stored draft outside any command: the catalogue read again, or a failed attempt's reason. */
  private rewriteDraft(rewrite: (draft: NonNullable<StoredSnapshot['draft']>) => NonNullable<StoredSnapshot['draft']>) {
    const room = this.room;
    if (!room?.snapshot.draft || room.snapshot.stage !== 'drafting') {
      return;
    }
    const next = rewrittenDraft(room.snapshot, rewrite(room.snapshot.draft));
    this.storage.transactionSync(() => {
      this.writeState(next);
    });
    room.accept(next);
  }

  /** Installs the dealt stations without colliding with the unique seat-position constraint. */
  private installDeal(deal: ReturnType<typeof dealSeats>, current: DraftState) {
    /* Stations are unique per row, so every seat parks on a negative station before taking its dealt one. */
    for (const [index, entry] of deal.entries()) {
      this.storage.sql.exec('UPDATE seats SET position=? WHERE seat=?', -(index + 1), entry.seat);
    }
    for (const entry of deal) {
      const faction = current.factions.find((candidate) => candidate.id === entry.factionId)!;
      this.storage.sql.exec(
        'UPDATE seats SET position=?, faction_id=?, faction_name=?, faction_color=? WHERE seat=?',
        entry.position,
        faction.id,
        faction.name,
        faction.color,
        entry.seat
      );
    }
  }

  private assignmentTokens(deal: ReturnType<typeof dealSeats>) {
    return Object.fromEntries(
      deal.flatMap((entry) => {
        const token = this.captures.faction(entry.factionId)?.components.token.front;
        return token ? [[entry.seat, token]] : [];
      })
    );
  }

  /** Records the public assignment and forms the opening swapping state inside the deal's transaction. */
  private recordAssignment(
    stored: StoredSnapshot,
    current: DraftState,
    deal: ReturnType<typeof dealSeats>,
    tokens: Readonly<Record<string, string>> = {}
  ) {
    return this.withRoster(
      dealtSnapshot(stored, current, deal, {
        seats: this.actors.seats(),
        tokens: { ...this.assignmentTokens(deal), ...tokens },
        closeRosterRequests: (controls, now) => this.participation.closeRosterRequests(controls, now),
        now: hostNow(),
      })
    );
  }

  /**
   * Deals the drafted factions to the seats at random.
   * A host replaying a recording (the tutorial) passes its own deal, with the faction tokens it recorded in place of the captures a game reads them from.
   */
  completeAssignment(
    prepared: NonNullable<ReturnType<GameSession['prepareAssignment']>>,
    recorded?: Readonly<{ deal: ReturnType<typeof dealSeats>; tokens: Readonly<Record<string, string>> }>
  ) {
    const { seated, factions, stamp } = prepared;
    const room = this.room!;
    const deal = recorded?.deal ?? dealSeats(seated, factions, unbiased);
    const committed = this.storage.transactionSync(() => {
      const stored = this.storedSnapshot();
      const current = stored.draft;
      const still = stored.stage === 'drafting' && current && draftStamp(this.actors.seats(), current) === stamp;
      if (!still) {
        return null;
      }
      this.installDeal(deal, current);
      this.storage.sql.exec("UPDATE metadata SET data=json_set(data, '$.seatCount', ?) WHERE id=1", seated.length);
      const next = this.recordAssignment(stored, current, deal, recorded?.tokens);
      const history = this.history.checkpoint(next);
      this.log.recordStage(stored, next);
      this.writeState(next);
      this.history.write(history);
      this.stageDirectory(next, hostNow());
      return { next, history };
    });
    this.reloadMetadata();
    if (!committed) {
      return undefined;
    }
    this.history.accept(committed.history.step, committed.next);
    room.accept(committed.next);
    return true;
  }

  /** The live table, for a host that runs the session in the page and reads its state directly (the tutorial). */
  get liveRoom(): Room | undefined {
    return this.room;
  }

  /** Logs a chat clear for a host that keeps its conversations itself (the tutorial's scripted chat); true when it added a line. */
  recordChatClear(clear: Readonly<{ factionId: string; peerId: string; through: number }>) {
    return this.log.recordChatClear({ snapshot: this.room!.snapshot, holders: this.actors.occupants(), ...clear });
  }

  get info(): Readonly<Metadata> | undefined {
    return this.metadata;
  }
  get ready() {
    return this.room !== undefined;
  }
  get needsFixtureDeck() {
    return this.metadata && this.isHostedFixture(this.metadata) && !this.metadata.fixtureDeck;
  }
  get revision() {
    return this.room!.snapshot.revision;
  }
  get epoch() {
    return this.room!.epoch;
  }
  resumeEpoch(epoch: string) {
    this.room!.epoch = epoch;
  }
  get historySteps() {
    return this.history.steps;
  }
  get receiptCount() {
    return this.storage.sql.exec<{ count: number }>('SELECT COUNT(*) AS count FROM receipts').one().count;
  }
  get phaseCooldownEndsAt() {
    return this.room?.phaseCooldownEndsAt ?? 0;
  }
  get battleDeadline() {
    /* A finished game holds its battle countdown, as it holds a bid's. */
    const snapshot = this.room?.snapshot;
    return snapshot?.stage === 'finished' ? 0 : (snapshot?.battleState?.deadline ?? 0);
  }

  confirm() {
    const next = { ...this.metadata!, confirmed: true };
    this.storage.sql.exec('UPDATE metadata SET data=? WHERE id=1', JSON.stringify(next));
    this.metadata = next;
  }
  adoptFixtureDeck(deck: StoredSpawnContents) {
    if (!this.metadata || this.metadata.fixtureDeck) {
      return;
    }
    const next = { ...this.metadata, fixtureDeck: deck };
    this.storage.sql.exec('UPDATE metadata SET data=? WHERE id=1', JSON.stringify(next));
    this.metadata = next;
    if (this.room) {
      this.room.fixtureDeck = deck;
    }
  }
  retainedRuleset(id: string) {
    return this.captures.expectRuleset(id);
  }
  retainedFaction(id: string) {
    return this.captures.faction(id);
  }
  retainRuleset(capture: Parameters<CaptureStore['retainRuleset']>[0], options: { provisional?: boolean }) {
    this.requireReady('ruleset', capture.readiness, options);
    return this.storage.transactionSync(() => this.captures.retainRuleset(capture));
  }
  retainFaction(capture: Parameters<CaptureStore['retainFaction']>[0], options: { provisional?: boolean }) {
    this.requireReady(`faction ${capture.faction.name}`, capture.readiness, options);
    return this.storage.transactionSync(() => this.captures.retainFaction(capture));
  }
  pendingDirectory() {
    return this.directory.pending();
  }
  acknowledgeDirectory(sequence: number) {
    this.directory.acknowledge(sequence);
  }
  advanceDirectory(sequence: number) {
    this.directory.advance(sequence);
  }
  deferDirectory(sequence: number, retryAt: number) {
    this.directory.defer(sequence, retryAt);
  }
  private get tradingDeadline() {
    const snapshot = this.room?.snapshot;
    if (snapshot?.stage !== 'swapping') {
      return 0;
    }
    if (snapshot.swapping?.closed) {
      return 0;
    }
    return snapshot.swapping?.deadline ?? 0;
  }
  get biddingDeadline() {
    return this.room ? biddingDeadline(this.room.snapshot) : 0;
  }
  nextDeadline() {
    /* A running review holds the table's clocks; they resume, with the time they had left, when it ends. */
    const paused = this.reviews.running() !== null;
    const deadlines = [
      paused ? 0 : this.battleDeadline,
      paused ? 0 : this.biddingDeadline,
      this.directory.pending()?.retryAt,
      this.tradingDeadline,
    ].filter((deadline): deadline is number => Boolean(deadline));
    return deadlines.length ? Math.min(...deadlines) : undefined;
  }
  advanceDeadlines() {
    const paused = this.reviews.running() !== null;
    const battle = !paused && this.applyDue(expireBattle);
    const bidding = !paused && this.applyDue(expireBidding);
    const trading = this.closeDueTrading();
    return Boolean(battle || bidding || trading);
  }
  execute(viewer: Viewer, message: CommitMessage, contents?: StoredSpawnContents) {
    const key = receiptKey(viewer, message);
    if (this.hasReceipt(key, message)) {
      return false;
    }
    this.withReviewCache(() =>
      this.room!.commit(message.type === 'command' ? message.action.kind : undefined, () =>
        this.applyCommand(key, viewer, message, contents)
      )
    );
    this.putBackCarriesForReview();
    this.reloadMetadata();
    return true;
  }
  seatFor(userId: string) {
    return this.actors.seatFor(userId);
  }
  /** Every seat a player sits in now. */
  seats() {
    return this.actors.seats();
  }
  /** Who holds a seat now, if anyone. */
  holderOf(seat: string) {
    return this.actors.holderOf(seat);
  }
  /** The identity the provisioning replay commands as (#1594): the creator at their seat, or a placeholder the room admits as a spectator. */
  provisionViewer(userId: string, displayName: string): Viewer {
    return this.actors.viewer(`provision:${userId}`, { userId, displayName, issuedAt: 0 }, { seatNewcomers: false });
  }
  /** The room's current snapshot, for a caller that judges its next command by the stage and revision. */
  currentSnapshot(): StoredSnapshot {
    return this.room!.snapshot;
  }
  bugReportActivity() {
    return { carries: [...this.room!.carries.values()], pointers: [...this.room!.pointers.values()] };
  }
  bugReportConversations() {
    return this.conversations.report();
  }
  bugReportBrowser(browser: BugReportBrowser) {
    return this.conversations.reportBrowser(browser);
  }
  recordBugReport(requestId: string, userId: string, name: string, issueUrl?: string) {
    /* The requester's faction rides on the key, the one place a row keeps more than its words; the log page reads it back. */
    const faction = issueUrl ? undefined : this.actors.factionFor(userId);
    /*
     * The request id comes from the reporting page, so two accounts could send the same one.
     * The key also names what the server vouches for, the requester or the issue, so neither report's row hides the other's.
     */
    const owner = issueUrl ? (/\/issues\/(\d+)$/u.exec(issueUrl)?.[1] ?? issueUrl) : userId;
    this.log.record({
      key: `bug-report:${requestId}.${owner}:${issueUrl ? 'complete' : 'requested'}${faction ? `:${faction}` : ''}`,
      class: 'bug-report',
      template: issueUrl
        ? `Bug report ${requestId} published the full game state, including hidden information: ${issueUrl}`
        : `{0}${BUG_REPORT_REQUESTED} Report ${requestId}.`,
      people: issueUrl ? [] : [{ userId, name }],
    });
  }
  /** The seat request a spectator has open, if any. */
  pendingSeatRequest(userId: string) {
    return this.participation.pendingRequestId(userId);
  }
  factionFor(userId: string) {
    return this.actors.factionFor(userId);
  }
  viewer(...args: Parameters<ActorDirectory['viewer']>) {
    const viewer = this.actors.viewer(...args);
    this.restampSeats(this.room!);
    return viewer;
  }
  /** A renewed pass's profile reaches the player's row and the seats shown; whether anything shown changed. */
  renewProfile(profile: PassProfile): boolean {
    const changed = this.actors.renewProfile(profile);
    if (changed) {
      this.restampSeats(this.room!);
    }
    return changed;
  }
  /** The snapshot's seats and roster are read again from the seat rows. */
  private restampSeats(room: Room) {
    const controls = room.snapshot.controls ?? emptyPublicControls();
    room.snapshot = this.withRoster({ ...room.snapshot, controls: { ...controls, seats: this.actors.seats() } });
  }
  /** How many signed-out visitors the room admitted to watch; whether the count changed. */
  guestsWatching(count: number) {
    const changed = count !== this.guests;
    this.guests = count;
    return changed;
  }
  /** A connection whose seat changed loses its activity, and the roster is read again; the connected spectators are noted for every view. */
  refreshViewers(viewers: readonly Viewer[]) {
    const current = this.actors.currentViewers(viewers);
    const watching = current.flatMap((viewer) => (viewer?.viewerSeat === SPECTATOR_SEAT ? [viewer.userId] : []));
    if (watching.length !== this.watching.length || watching.some((userId, index) => userId !== this.watching[index])) {
      this.watching = watching;
    }
    viewers.forEach((viewer, index) => {
      const refreshed = current[index];
      if (refreshed?.viewerSeat === viewer.viewerSeat) {
        this.room?.refreshPointerIdentity(refreshed);
        return;
      }
      this.clearActivity(viewer.connectionId);
      if (this.room) {
        this.restampSeats(this.room);
      }
    });
    return current;
  }
  /** A page of the public log, each deletion the game still keeps offering to restore its piece. */
  logPage(tab: LogTab, before: number) {
    return this.log.page(tab, before, new Set(this.room?.snapshot.deletedPieces.map((entry) => entry.id)));
  }
  spicePage(...args: Parameters<SpiceLedger['page']>) {
    return this.spiceLedger.page(...args);
  }
  projectContents(contents: StoredSpawnContents) {
    return this.projection.contents(contents);
  }
  historyFor(viewer: Viewer, step: number): Extract<ServerMessage, { type: 'history' }> {
    const stage = this.room!.snapshot.stage;
    /*
     * Players may not keep notes, so during a game everyone sees only the one checkpoint a running table review shows.
     * A finished game keeps no secrets: its players recall it together, and observers, who cannot start a recall, may replay it alone.
     */
    if (stage !== undefined && stage !== 'finished' && this.reviews.running()?.step !== step) {
      throw new GameRejection('Replay opens once the game is finished.');
    }
    if (!Number.isInteger(step) || step < 0 || step > this.history.steps) {
      throw new GameRejection('Unknown history step.');
    }
    /*
     * Every checkpoint uses the live game's complete face list, so comparing old checkpoints cannot reveal a hidden card's departure.
     * Ordinary replay remains public.
     * A collective recall separately includes only the current seat's frozen historical inventory, including a predecessor's contents at that seat.
     */
    const restored = this.history.restore(step);
    const past = this.projection.snapshot(
      restored,
      this.room!.snapshot.stage === undefined ? this.actors.factionFor(viewer.userId) : undefined,
      this.room!.snapshot
    );
    const seat = this.actors.seatFor(viewer.userId);
    const faction =
      this.reviews.running()?.step === step && seat && seat !== SPECTATOR_SEAT
        ? restored.roster?.seats.find((entry) => entry.id === seat)?.faction?.id
        : undefined;
    const recalled = faction ? { ...past, ...this.projection.frozenInventory(restored, faction) } : past;

    return {
      type: 'history',
      step,
      lastStep: this.history.steps,
      recordedAt: this.history.recordedAt(step),
      /* A replay shows the same table to everyone who looks back, so no spectator row is marked as the viewer's. */
      snapshot: this.forViewer(recalled, viewer, this.people(), false),
    };
  }
  /** Who the viewer reads conversations as: their faction, or `SPECTATOR_READER` for a spectator, who reads the table's chat only. */
  conversationReader(viewer: Viewer) {
    return this.conversations.reader(this.room!.snapshot, viewer);
  }
  conversationPage(viewer: Viewer, request: Extract<ClientMessage, { type: 'conversation-history' }>) {
    this.conversations.authorizeRead(this.room!.snapshot, viewer, request, this.reviews.running()?.id);
    return { ...request, ...this.conversations.page(request) };
  }
  markConversationRead(viewer: Viewer, request: Extract<ClientMessage, { type: 'conversation-read' }>) {
    const faction = this.conversations.authorize(this.room!.snapshot, viewer, request, this.reviews.running()?.id);
    this.conversations.read(request);
    return faction;
  }
  clearConversation(viewer: Viewer, request: Extract<ClientMessage, { type: 'conversation-clear' }>) {
    if (this.reviews.running() && !isRecallConversation(request.peerId)) {
      throw new GameRejection('Only recall chat is available during Mentat recall.');
    }
    const faction = this.conversations.authorize(this.room!.snapshot, viewer, request, this.reviews.running()?.id);
    const snapshot = this.room!.snapshot;
    const name = snapshot.roster?.seats.find((seat) => seat.faction?.id === faction)?.faction?.name ?? faction;
    return this.storage.transactionSync(() => {
      const { cleared, notice } = this.conversations.clear(request, name, hostNow());
      const logged =
        cleared &&
        this.log.recordChatClear({
          snapshot,
          holders: this.actors.occupants(),
          factionId: faction,
          peerId: request.peerId,
          through: request.through,
        });
      return { faction, logged, ...(notice ? { notice } : {}) };
    });
  }
  sendConversation(viewer: Viewer, request: Extract<ClientMessage, { type: 'conversation-send' }>) {
    if (this.reviews.running() && !isRecallConversation(request.peerId)) {
      throw new GameRejection('Only recall chat is available during Mentat recall.');
    }
    this.conversations.authorize(this.room!.snapshot, viewer, request, this.reviews.running()?.id);
    const saved = this.storage.transactionSync(() => {
      const now = hostNow();
      const saved = this.conversations.save(viewer, request, now);
      if (!saved.inserted) {
        return saved;
      }
      this.stageDirectory(this.room!.snapshot, now);
      return this.announcesWhisper(request.peerId)
        ? { ...saved, whisper: this.conversations.saveWhisper(saved.message, request.peerId) }
        : saved;
    });
    return saved;
  }
  /*
   * Whether a new message to `peerId` adds a whisper notice to the table chat: only a private message between two factions,
   * in a game created to announce them, while it is set up or played. A finished game's talk is its players' own.
   */
  private announcesWhisper(peerId: string) {
    const stage = this.room!.snapshot.stage;
    return (
      this.metadata?.game?.announceWhispers === true &&
      (stage === 'setup' || stage === 'play') &&
      peerId !== TABLE_CONVERSATION &&
      !isRecallConversation(peerId)
    );
  }

  /** The request names a seat; current room records supply both account identities. */
  nudge(viewer: Viewer, toSeat: string): PlayNudge {
    const snapshot = this.room!.snapshot;
    if (this.metadata?.game?.discordVoice !== true || (snapshot.stage !== 'setup' && snapshot.stage !== 'play')) {
      throw new GameRejection('Discord nudges are available only during setup or play in a game with Discord voice.');
    }
    if (this.reviews.running()) {
      throw new GameRejection('Discord nudges are unavailable during Mentat recall.');
    }
    const occupants = this.actors.occupants();
    const from = occupants.find((occupant) => occupant.userId === viewer.userId);
    const faction = snapshot.roster?.seats.find((seat) => seat.id === from?.seat)?.faction;
    if (!from || !faction) {
      throw new GameRejection('Only a seated player with a faction can send a Discord nudge.');
    }
    const target = occupants.find((occupant) => occupant.seat === toSeat);
    if (!target || target.userId === viewer.userId || !snapshot.roster?.seats.some((seat) => seat.id === toSeat)) {
      throw new GameRejection('Choose another occupied seat to nudge.');
    }
    return {
      fromSeat: from.seat,
      fromUserId: viewer.userId,
      fromFactionId: faction.id,
      toSeat: target.seat,
      toUserId: target.userId,
    };
  }

  conversationMembers(request: Pick<Extract<ClientMessage, { type: 'conversation-send' }>, 'factionId' | 'peerId'>) {
    return conversationMembers(request.factionId, request.peerId, rosterFactionIds(this.room!.snapshot.roster)) ?? [];
  }
  conversationSummaries(viewer: Viewer): Extract<ServerMessage, { type: 'conversations' }> | undefined {
    const factionId = this.conversationReader(viewer);
    if (!factionId) {
      return undefined;
    }
    if (factionId === SPECTATOR_READER) {
      return {
        type: 'conversations',
        factionId,
        generation: this.conversations.generation(),
        entries: [this.conversations.spectatorSummary()],
      };
    }
    const peers = rosterFactionIds(this.room!.snapshot.roster);
    return {
      type: 'conversations',
      factionId,
      generation: this.conversations.generation(),
      entries: this.conversations.summaries(factionId, peers, this.reviews.running()?.id),
    };
  }
  draftWork() {
    const draft = this.room?.snapshot.draft;
    if (!this.metadata?.game || this.room?.snapshot.stage !== 'drafting' || !draft) {
      return undefined;
    }
    return { refresh: hostNow() - draft.catalogueAt >= PLAY_DRAFT_CATALOGUE_TTL_MS };
  }
  updateDraftCatalogue(factions: DraftFaction[], setAside?: SetAsideJudgement) {
    this.rewriteDraft((draft) => draftWithCatalogue(draft, factions, hostNow(), setAside));
  }
  /** The factions set aside now, for a catalogue refresh to judge again. */
  draftSetAside(): Readonly<Record<string, string>> {
    return this.room?.snapshot.draft?.setAside ?? {};
  }
  setFactionsAside(refused: Readonly<Record<string, string>>, options?: { atDeal?: boolean }) {
    this.rewriteDraft((draft) => draftWithSetAside(draft, refused, options));
  }
  /** The drafted pool as it stands, for a judgement of its picks ahead of the deal. */
  draftedPicks(): string[] {
    const draft = this.room?.snapshot.stage === 'drafting' ? this.room.snapshot.draft : undefined;
    return draft ? draftedPool(draft) : [];
  }
  assignmentFailed(reason: string) {
    this.rewriteDraft((draft) => ({ ...draft, failure: reason }));
  }
  private assignmentEligible(draft: DraftState, seated: readonly string[], minimum: number) {
    const gates = draftGates(draft, seated, minimum);
    return gates.minimumMet && gates.allReady && gates.enoughFactions;
  }

  prepareAssignment() {
    const room = this.room;
    const game = this.metadata?.game;
    if (!room || !game) {
      return undefined;
    }
    const draft = room.snapshot.draft;
    if (room.snapshot.stage !== 'drafting' || !draft) {
      return undefined;
    }
    const seated = this.actors.seats();
    if (!this.assignmentEligible(draft, seated, game.minimumPlayers)) {
      return undefined;
    }
    const factions = resolveFactionPool(draft, seated.length, unbiased);
    if (!factions) {
      return undefined;
    }
    return { seated, factions, stamp: draftStamp(seated, draft) };
  }
  activity(
    viewer: Viewer,
    message: Extract<ClientMessage, { type: 'begin' | 'take' | 'flip' | 'renew' | 'cancel' }>
  ): Extract<ServerMessage, { type: 'carry' }> | undefined {
    const room = this.room!;
    if (this.reviews.running() && (message.type === 'begin' || message.type === 'take' || message.type === 'flip')) {
      throw new GameRejection(REVIEW_PAUSE);
    }
    let draft;
    switch (message.type) {
      case 'begin':
        draft = room.begin(viewer, {
          ...message,
          sourcePieceId: internalPieceId(room.snapshot, message.sourcePieceId),
        });
        break;
      case 'take':
        draft = room.take(viewer, { ...message, donorPieceId: internalPieceId(room.snapshot, message.donorPieceId) });
        break;
      case 'flip':
        return this.flippedCarry(viewer, message);
      case 'renew':
        room.renew(viewer, message.carryId);
        break;
      case 'cancel':
        room.cancel(viewer, message.carryId);
        break;
    }
    this.finishSetupCleanup();
    return draft
      ? { type: 'carry', carryId: message.carryId, draft: this.projection.draft(draft, room.snapshot) }
      : undefined;
  }
  /* A flip answers with the held piece too, so a face turned up in hand reaches the carrier with the reply rather than with the next frame. */
  private flippedCarry(
    viewer: Viewer,
    message: Extract<ClientMessage, { type: 'flip' }>
  ): Extract<ServerMessage, { type: 'carry' }> {
    const room = this.room!;
    const draft = room.flip(viewer, message);
    const [carry] = this.projection.carries(
      room.publicCarries().filter((candidate) => candidate.id === message.carryId),
      room.snapshot
    );
    return {
      type: 'carry',
      carryId: message.carryId,
      draft: this.projection.draft(draft, room.snapshot),
      ...(carry ? { held: carry.held } : {}),
    };
  }
  carryHistory(connectionId: string) {
    return this.room?.carryHistory(connectionId) ?? [];
  }
  restoreCarryHistory(connectionId: string, carryIds: readonly string[]) {
    this.room?.restoreCarryHistory(connectionId, carryIds);
  }
  pointer(...args: Parameters<Room['pointer']>) {
    return this.room!.pointer(...args);
  }
  pointerFor(connectionId: string) {
    return this.room?.pointers.get(connectionId);
  }
  pose(...args: Parameters<Room['pose']>) {
    return this.room!.pose(...args);
  }
  clearActivity(connectionId: string) {
    this.room?.clearActivity(connectionId);
    this.finishSetupCleanup();
  }
  disconnect(connectionId: string) {
    this.room?.disconnect(connectionId);
    this.finishSetupCleanup();
  }
  get hasCarries() {
    return Boolean(this.room?.carries.size);
  }
  sweep() {
    const swept = this.room?.sweepCarries();
    const cleaned = this.finishSetupCleanup();
    return Boolean(swept || cleaned);
  }

  cancelRejectedDrop(viewer: Viewer, carryId: string) {
    if (this.room?.carries.get(carryId)?.connectionId !== viewer.connectionId) {
      return false;
    }
    this.room.cancel(viewer, carryId);
    this.finishSetupCleanup();
    return true;
  }
}

const REVIEW_PAUSE = 'The table is paused for a review.';

/* A fixture carries no stage and plays its phases from the start. */
function inPlay(stage: StoredSnapshot['stage']) {
  return stage === undefined || stage === 'play';
}

/* Whether a turn's phase order is already being played: in play, or finished and able to continue. */
function keepsOrder(stage: StoredSnapshot['stage']) {
  return inPlay(stage) || stage === 'finished';
}
