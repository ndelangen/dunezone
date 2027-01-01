import { describeCardDraw } from '../../src/shared/play/cardDraw';
import type { CardDraw } from '../../src/shared/play/cardDraw';
export { BiddingTable } from './biddingTable';
import './engineHost';
import { biddingTableResponse } from './biddingTable';
export { BugReports } from './bugReports';
import { Buffer } from 'node:buffer';

import { DurableObject } from 'cloudflare:workers';

import { api } from '../../convex/_generated/api';
import {
  PLAY_AUTH_RECOVERY_MS,
  PLAY_PENDING_TIMEOUT_MS,
  playAccountDeletionRequestSchema,
  playSeatLimitResultSchema,
  playExportRequestSchema,
  playSessionCutoffRequestSchema,
} from '../../src/shared/play/admission';
import { bugReportIdSchema, bugReportRequestSchema } from '../../src/shared/play/bugReports';
import type { BugReportBrowser, BugReportRequest } from '../../src/shared/play/bugReports';
import { isDraftAction } from '../../src/shared/play/drafting';
import { SPECTATOR_COLOR } from '../../src/shared/play/engine/actors';
import { hostedFixturePlan } from '../../src/shared/play/engine/fixture';
import type { FixturePlan } from '../../src/shared/play/engine/fixture';
import { CarryHistoryExhausted } from '../../src/shared/play/engine/room';
import type { Metadata } from '../../src/shared/play/engine/session';
import { GameSession } from '../../src/shared/play/engine/session';
import type { StoredSpawnContents } from '../../src/shared/play/inventory';
import { CLIENT_MESSAGE_LIMIT } from '../../src/shared/play/messageLimit';
import type { ClientMessage, CommitMessage, ServerClock, ServerMessage, Viewer } from '../../src/shared/play/protocol';
import {
  ADMISSION_REFUSED_CLOSE_CODE,
  GUESTS_FULL_CLOSE_CODE,
  OUTDATED_PAGE_CLOSE_CODE,
  PLAY_PROTOCOL_VERSION,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  PASS_EXPIRED_CLOSE_CODE,
  RATE_LIMITED_CLOSE_CODE,
  TABLE_PING_INTERVAL_MS,
  clientMessageSchema,
} from '../../src/shared/play/protocol';
import { GameRejection } from '../../src/shared/play/rejection';
import { playRetireFixtureRequestSchema } from '../../src/shared/play/retire';
import { packRoomUpdate } from '../../src/shared/play/roomWire';
import { SPECTATOR_SEAT } from '../../src/shared/play/schema';
import type { SeatPassPayload } from '../../src/shared/play/seatPass';
import { GUEST_PASS, GUEST_USER_ID } from '../../src/shared/play/seatPass';
import { handleAlertWebhook, handleVideoAlert } from './alerts';
import type { AlertEnv } from './alerts';
import { BoardDelivery } from './boardDelivery';
import { bugReportExport } from './bugReportExport';
import { isBugReportRequest } from './bugReportHttp';
import { GameCatalogue } from './catalogue';
import { clientAddress } from './clientAddress';
import {
  CLIENT_PENDING_LIMIT,
  COMMAND_RATE_REFUSAL,
  GUEST_ADDRESS_LIMIT,
  GUEST_LIMIT,
  guestMay,
  isConversationRequest,
  isMovingPointer,
  isPageRead,
  messageId,
  openConnection,
  passProfile,
  PENDING_CONNECTION_LIMIT,
  pingSoundAllowed,
  RATE_BURST,
  refillBuckets,
} from './connection';
import type { Connection, PageRead, RememberedConnection } from './connection';
import { RoomDelivery } from './delivery';
import type { AdmissionRefusal } from './diagnostics';
import { GameDiagnostics } from './diagnostics';
import { DirectoryDelivery } from './directoryDelivery';
import { gameHttpClient } from './gameHttpClient';
import { handleMonitoringTunnel } from './monitoring';
import { publishNudge } from './nudgeDelivery';
import { forwardPrivacyRequest } from './privacyRequests';
import { RoomAlarm } from './roomAlarm';
import { RoomConversations } from './roomConversations';
import { RoomDraft } from './roomDraft';
import { credentialsMatch, gameRequest, isApplicationSocket, json, readRequest, refused } from './roomHttp';
import { RoomMetrics } from './roomMetrics';
import { RoomProvisioning } from './roomProvisioning';
import type { SavedSummary } from './roomSummary';
import { RoomSummary } from './roomSummary';
import type { ConvexCall } from './roomSummary';
import { heldPass, SeatPasses } from './seatPasses';
import { gameServiceResponse } from './serviceHttp';

const SWEEP_MS = 1000;
/* Where a connection's used carry IDs wait out a hibernation; too many to fit its socket attachment. */
const carryHistoryKey = (connectionId: string) => `carry-history:${connectionId}`;

/* Set while the room is quiet with its sweep stopped, the only state it hibernates in; a restart without it lost work in flight. */
const QUIET_KEY = 'quiet';
/* The summary interval a quiet room has not written yet, kept until it wakes. */
const SUMMARY_KEY = 'room-summary';
/* A normal close the page reconnects after, unlike a refusal. */
const SEAT_CHANGED_CLOSE_CODE = 1012;
/* What a signed-out watcher is told when they try what only a signed-in account may do. */
const GUEST_REFUSAL = 'Sign in to take part at the table.';

/** A promise the room resolves by hand, once, for handlers that wait on an event. */
export class GameRoom extends DurableObject<GameEnv> {
  private readonly directory: DirectoryDelivery;
  private readonly draft: RoomDraft;
  protected readonly diagnostics: GameDiagnostics;
  private readonly provisioning: RoomProvisioning;
  private readonly connections = new Map<WebSocket, Connection>();
  private readonly conversations: RoomConversations;
  private readonly delivery = new RoomDelivery();
  private readonly boardDelivery = new BoardDelivery();
  private readonly sentHistorySteps = new WeakMap<WebSocket, number>();
  /* What each socket's attachment last held, so a handler that changed nothing writes none. */
  private readonly remembered = new WeakMap<WebSocket, string>();
  /* How many carry IDs each connection had when its history was last saved. */
  private readonly savedCarryHistory = new Map<string, number>();
  private activityTimer: ReturnType<typeof setTimeout> | undefined;
  private sweepTimer: ReturnType<typeof setInterval> | undefined;
  private readonly storedAlarm: RoomAlarm;
  private readonly metrics = new RoomMetrics();
  /* What this room did each interval, for measuring live sessions; see roomSummary.ts. */
  private readonly summary = new RoomSummary(() => ({
    roomId: this.ctx.id.toString(),
    gitSha: this.env.GIT_SHA,
    workerVersionId: this.env.CF_VERSION_METADATA.id,
  }));
  private readonly observeConvex = (call: ConvexCall) => {
    this.summary.convexCall(call);
    /* A call that outlived the sweep settles in a quiet room, so the summary it saved is saved again with this call. */
    if (!this.sweepTimer) {
      if (this.resaveSummary === undefined) {
        this.resaveSummary = setTimeout(() => {
          this.resaveSummary = undefined;
          if (!this.sweepTimer && !this.closed) {
            this.ctx.storage.kv.put(SUMMARY_KEY, this.summary.save(this.metrics.counters()));
          }
        });
      }
    }
  };
  /* Waits until the work the call settled has run, so what it sent is saved too. */
  private resaveSummary: ReturnType<typeof setTimeout> | undefined;
  private passes: SeatPasses | undefined;
  private readonly session!: GameSession;
  /*
   * Set when the stored game no longer loads, or once the room is retired.
   * Such a room answers only a retirement, so no handler reaches the session it could not open.
   */
  private closed = false;
  private loadFailure: unknown;
  private retired = false;
  private get metadata() {
    return this.session.info;
  }
  private convex() {
    return gameHttpClient(this.env.CONVEX_URL, this.observeConvex);
  }
  constructor(
    ctx: DurableObjectState,
    env: GameEnv,
    /* The production Worker provisions only the hosted fixture; a load entry passes the load fixture's plan. */
    private readonly fixturePlan: FixturePlan = hostedFixturePlan
  ) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(KEEPALIVE_PING, KEEPALIVE_PONG));
    this.diagnostics = new GameDiagnostics(ctx.id.toString(), env.GIT_SHA, () => ({
      roomClass: 'GameRoom',
      workerVersionId: env.CF_VERSION_METADATA.id,
      revision: this.session?.ready ? this.session.revision : undefined,
      connections: this.connections.size,
    }));
    try {
      /* A start that fails keeps none of its writes, as a throwing constructor's would not. */
      this.session = ctx.storage.transactionSync(
        () => new GameSession(ctx.storage, fixturePlan, (userId) => this.atSeatLimit(userId))
      );
    } catch (error) {
      this.diagnostics.report('load', error);
      /* SQLite can remain usable after this failure; discard the failed room so the next request can reload it. */
      if (error instanceof Error && error.message === 'out of memory: SQLITE_NOMEM') {
        throw error;
      }
      this.closed = true;
      this.loadFailure = error;
    }
    /* A room that did not load never reaches its directory or draft, so it may hold no session. */
    this.storedAlarm = new RoomAlarm(ctx.storage);
    this.directory = new DirectoryDelivery({
      session: this.session,
      diagnostics: this.diagnostics,
      convex: () => this.convex(),
      scheduleAlarm: () => this.scheduleAlarm(),
      waitUntil: (work) => this.ctx.waitUntil(work),
    });
    this.draft = new RoomDraft({
      session: this.session,
      diagnostics: this.diagnostics,
      catalogue: () => this.catalogue(),
      rulesetId: () => this.metadata?.game?.rulesetId,
      provisional: () => this.metadata?.provisional === true,
      retainFaction: (factionId) =>
        this.retainFactionCapture(factionId, { provisional: this.metadata?.provisional === true }),
      refreshViews: () => this.refreshViews(),
      dealt: () => this.directory.soon(),
      waitUntil: (work) => this.ctx.waitUntil(work),
    });
    this.provisioning = new RoomProvisioning({
      session: this.session,
      diagnostics: this.diagnostics,
      draft: this.draft,
      alarm: this.storedAlarm,
      fixturePlan,
      env: this.env,
      convex: () => this.convex(),
      catalogue: () => this.catalogue(),
      retainRulesetCapture: (rulesetId, options) => this.retainRulesetCapture(rulesetId, options),
      advanceDeadlines: () => this.advanceDeadlines(),
      directoryChanged: () => this.directory.soon(),
    });
    this.conversations = new RoomConversations({
      session: this.session,
      connections: this.connections,
      authorized: (socket) => this.authorized(socket),
      send: (socket, message) => this.send(socket, message),
      announceGameLog: () => this.announceGameLog(),
      directoryChanged: () => this.directory.soon(),
    });
    if (!this.closed && this.metadata) {
      if (this.metadata.confirmed && this.session.pendingDirectory()) {
        this.directory.soon();
      }
      if (this.session.needsFixtureDeck) {
        this.ctx.waitUntil(
          this.provisioning.adoptFixtureDeck().catch((error) => this.diagnostics.report('fixture-deck', error))
        );
      }
      this.draft.changed();
    }
    try {
      this.restoreConnections();
    } catch (error) {
      this.diagnostics.report('load', error);
      this.connections.clear();
      for (const socket of this.ctx.getWebSockets()) {
        socket.close(1012, 'Reconnect to the table.');
      }
    }
  }

  /*
   * A room that wakes from hibernation finds its players' sockets still open, each with what its connection remembered.
   * A socket with nothing remembered (its attachment failed, or the room can no longer serve it) closes, so the page reconnects.
   * One still being admitted never meets a wake: its admission keeps the sweep running, which keeps the room awake.
   * A restart while the sweep ran (a deploy or a crash) lost the carries and pointers in flight, so every socket closes
   * and its page reconnects into a new epoch, which drops what it was holding.
   * The delivery baselines are gone, so each connection's next frame is a full view.
   */
  private rememberedConnection(socket: WebSocket, canRestore: boolean): RememberedConnection | null {
    const remembered = canRestore ? (socket.deserializeAttachment() as RememberedConnection | null) : null;
    if (!remembered) {
      socket.close(1012, 'Reconnect to the table.');
      return null;
    }
    if (remembered.protocol === PLAY_PROTOCOL_VERSION) {
      return remembered;
    }
    this.refuseProtocol(socket, remembered.protocol ?? 0);
    return null;
  }

  private restoreConnections() {
    const quiet = this.ctx.storage.kv.get(QUIET_KEY) === true;
    const saved = this.ctx.storage.kv.get<SavedSummary>(SUMMARY_KEY);
    if (saved) {
      this.summary.restore(saved);
    }
    const behind = new Set<WebSocket>();
    const canRestore = quiet && !this.closed && this.metadata?.confirmed === true;
    for (const socket of this.ctx.getWebSockets()) {
      const remembered = this.rememberedConnection(socket, canRestore);
      if (!remembered) {
        continue;
      }
      const { epoch, revision, pointer, ...rememberedConnection } = remembered;
      const connection = openConnection({ ...rememberedConnection, everAuthorized: true });
      this.connections.set(socket, connection);
      this.restorePointer(socket, connection, pointer);
      if (this.session.ready && epoch) {
        this.session.resumeEpoch(epoch);
      }
      if (!this.session.ready || revision !== this.session.revision) {
        behind.add(socket);
      }
    }
    if (!this.connections.size) {
      return;
    }
    this.summary.connections(this.connections.size);
    this.restoreCarryHistory();
    this.reconcileViewers();
    /* Waking can move the game on by itself, as a trading deadline that passed while the room slept does. */
    const frameFor = this.framePass();
    for (const socket of behind) {
      this.sendView(socket, this.connections.get(socket)!, { frameFor });
    }
  }

  /** Restores the hand only while its socket still holds the player's seat. */
  private restorePointer(socket: WebSocket, connection: Connection, pointer: RememberedConnection['pointer']) {
    if (!pointer || !this.session.ready) {
      return;
    }
    if (connection.announced !== 'authorized' || !this.authorized(socket)) {
      return;
    }
    const viewer = connection.viewer!;
    if (viewer.viewerSeat !== SPECTATOR_SEAT) {
      this.session.pointer(viewer, pointer.position, pointer.updatedAt, connection.pointerSeq);
    }
  }

  /* A woken room goes on refusing the carry IDs its connections used; history of a connection no longer here is dropped. */
  private restoreCarryHistory() {
    if (!this.session.ready) {
      return;
    }
    const live = new Set([...this.connections.values()].map((connection) => connection.connectionId));
    for (const [key, carryIds] of this.ctx.storage.kv.list<string[]>({ prefix: carryHistoryKey('') })) {
      const connectionId = key.slice(carryHistoryKey('').length);
      if (live.has(connectionId)) {
        this.session.restoreCarryHistory(connectionId, carryIds);
        this.savedCarryHistory.set(connectionId, carryIds.length);
      } else {
        this.ctx.storage.kv.delete(key);
      }
    }
  }

  /* Saves each connection's carry history that grew, as the room goes quiet and may hibernate. */
  private saveCarryHistory() {
    if (!this.session.ready) {
      return;
    }
    for (const { connectionId } of this.connections.values()) {
      const carryIds = this.session.carryHistory(connectionId);
      if (carryIds.length !== (this.savedCarryHistory.get(connectionId) ?? 0)) {
        this.ctx.storage.kv.put(carryHistoryKey(connectionId), carryIds);
        this.savedCarryHistory.set(connectionId, carryIds.length);
      }
    }
  }

  /** Samples the pointer when the room can sleep. Admission updates can reuse the attachment during motion. */
  private connectionAttachment(connection: Connection, includePointers: boolean): RememberedConnection {
    const pointer = includePointers ? this.session.pointerFor(connection.connectionId) : undefined;
    return {
      connectionId: connection.connectionId,
      openedAt: connection.openedAt,
      protocol: connection.protocol,
      /* A long avatar address would outgrow the attachment. The actor directory keeps it. */
      viewer: connection.viewer && { ...connection.viewer, avatarUrl: undefined },
      ...(connection.guest && { guest: true as const, ...(connection.client && { client: connection.client }) }),
      seatLimitReached: connection.seatLimitReached,
      pass: connection.pass,
      expiryAnnounced: connection.expiryAnnounced,
      sessionId: connection.sessionId,
      announced: connection.announced,
      suspensions: connection.suspensions,
      ...(includePointers && { pointerSeq: connection.pointerSeq }),
      pointer: pointer && { position: pointer.position, updatedAt: pointer.updatedAt },
      ...(this.session.ready ? { epoch: this.session.epoch, revision: this.session.revision } : {}),
    };
  }

  /* Writes each admitted connection's attachment when what it remembers changed. */
  private remember(includePointers = !this.sweepTimer) {
    for (const [socket, connection] of this.connections) {
      if (!connection.everAuthorized) {
        continue;
      }
      const remembered = this.connectionAttachment(connection, includePointers);
      const written = JSON.stringify(remembered);
      if (this.remembered.get(socket) === written) {
        continue;
      }
      this.remembered.set(socket, written);
      try {
        socket.serializeAttachment(remembered);
      } catch (error) {
        /* Such a connection still plays; only a wake from hibernation closes it for a reconnect. */
        socket.serializeAttachment(null);
        this.diagnostics.report('socket-attachment', error);
      }
    }
  }

  /*
   * The catalogue captures a game retains: the ruleset once at creation, each faction once at
   * public assignment.
   * A record already retained is read back without touching the catalogue, so a retry, a source
   * edit or a deletion changes nothing.
   * They are protected so the native fixture can also drive them directly.
   */
  protected async retainRulesetCapture(
    rulesetId: string,
    { spiceExtras, ...options }: { provisional?: boolean; spiceExtras?: readonly string[] } = {}
  ) {
    const existing = this.session.retainedRuleset(rulesetId);
    if (existing) {
      return existing;
    }
    const capture = await this.catalogue().captureRuleset(rulesetId, { spiceExtras });
    return this.session.retainRuleset(capture, options);
  }

  protected async retainFactionCapture(factionId: string, options: { provisional?: boolean } = {}) {
    const existing = this.session.retainedFaction(factionId);
    if (existing) {
      return existing;
    }
    const capture = await this.catalogue().captureFaction(factionId);
    return this.session.retainFaction(capture, options);
  }

  override async fetch(request: Request): Promise<Response> {
    const route = gameRequest(request, this.env.APPLICATION_ORIGIN);
    if (!route) {
      return refused();
    }
    const { gameId, operation } = route;
    if (operation === 'retire') {
      return this.retire(request, gameId);
    }
    if (this.closed) {
      return refused();
    }
    if (operation === 'provision') {
      return this.provisioning.provision(request, gameId);
    }
    if (this.metadata?.gameId !== gameId) {
      return refused();
    }
    const metadata = this.metadata;
    const handlers: Record<string, () => Promise<Response>> = {
      'account-deletion': () => this.receiveAccountDeletion(request, metadata),
      'session-cutoff': () => this.receiveSessionCutoff(request, metadata),
      export: () => this.receiveExport(request, metadata),
      reports: () => this.receiveBugReport(request, gameId!),
    };
    const handle = handlers[operation!];
    if (handle) {
      return handle();
    }
    return this.openSocket(request);
  }

  private async receiveBugReport(request: Request, gameId: string): Promise<Response> {
    if (!isBugReportRequest(request, this.env.APPLICATION_ORIGIN)) {
      return refused();
    }
    if (this.closed || !this.session.ready) {
      return refused();
    }
    if (this.metadata?.gameId !== gameId) {
      return refused();
    }
    const input = await readRequest(request, bugReportRequestSchema, 2 * 1024 * 1024);
    if (!input) {
      return json({ error: 'Describe the problem and keep the report under 2 MB.' }, 400);
    }
    try {
      const authorized = await this.authorizeBugReport(gameId, input.pass);
      if (!authorized) {
        return refused();
      }
      return await this.dispatchBugReport(gameId, authorized.slug, input, authorized.pass);
    } catch {
      return json({ error: 'Bug reporting is temporarily unavailable. Try again.' }, 503);
    }
  }

  private async authorizeBugReport(
    gameId: string,
    raw: string
  ): Promise<{ pass: SeatPassPayload; slug: string } | null> {
    const secret = this.metadata!.secret;
    const verified = await this.seatPasses().check(secret, gameId, raw);
    if (!verified.ok) {
      return null;
    }
    const authorization = await this.convex().query(api.playBugReports.authorize, { gameId, secret, pass: raw });
    if (!authorization) {
      return null;
    }
    return Date.now() < authorization.authExpiresAt ? { pass: verified.pass, slug: authorization.slug } : null;
  }

  private async dispatchBugReport(gameId: string, gameSlug: string, input: BugReportRequest, pass: SeatPassPayload) {
    const reports = this.env.BUG_REPORTS.getByName(pass.principalId);
    if (input.operation === 'status') {
      const progress = await reports.progress(input.requestId, gameId);
      return progress ? json(progress) : json({ error: 'This report was not found.' }, 404);
    }
    const result = await reports.submit({
      requestId: input.requestId,
      description: input.description,
      browser: input.browser,
      gameId,
      gameSlug,
      actorId: pass.actorId,
      displayName: pass.displayName,
    });
    return json(result.progress ?? { error: result.error }, result.status);
  }

  /** Only the Worker's report coordinator can invoke this RPC; no public route accepts an export request. */
  captureBugReport(requestId: string, actorId: string, displayName: string, browser: BugReportBrowser) {
    if (this.closed) {
      throw new Error('The game state is unavailable.');
    }
    if (!this.session.ready || !this.metadata?.confirmed) {
      throw new Error('The game state is unavailable.');
    }
    bugReportIdSchema.parse(requestId);
    this.session.recordBugReport(requestId, actorId, displayName);
    this.announceGameLog();
    return JSON.stringify({
      server: bugReportExport(this.session, {
        gameId: this.metadata.gameId,
        gitSha: this.env.GIT_SHA,
        versionId: this.env.CF_VERSION_METADATA.id,
      }),
      browser: this.session.bugReportBrowser(browser),
    });
  }

  finishBugReport(requestId: string, actorId: string, displayName: string, issueUrl: string) {
    if (this.closed || !this.session.ready) {
      throw new Error('The game is unavailable.');
    }
    bugReportIdSchema.parse(requestId);
    if (!/^https:\/\/github\.com\/ndelangen\/dunezone\/issues\/\d+$/u.test(issueUrl)) {
      throw new Error('Invalid report issue.');
    }
    this.session.recordBugReport(requestId, actorId, displayName, issueUrl);
    this.announceGameLog();
  }

  /** The newest page of the Game log to every connection, after an entry no table command brought. */
  private announceGameLog() {
    for (const [socket] of this.connections) {
      this.send(socket, {
        type: 'log-history',
        tab: 'game',
        before: Number.MAX_SAFE_INTEGER,
        ...this.session.logPage('game', Number.MAX_SAFE_INTEGER),
      });
    }
  }

  protected retainedCaptures() {
    return this.session.retainedCaptures();
  }
  /** Settles seat changes, then sends every connection its view of the result. */
  private refreshViews() {
    this.reconcileViewers();
    const frameFor = this.framePass();
    for (const [socket, connection] of this.connections) {
      this.sendView(socket, connection, { frameFor });
    }
  }
  private advanceDeadlines() {
    if (this.session.advanceDeadlines()) {
      this.directory.soon();
      this.refreshViews();
    }
  }
  private deleteActor(userId: string, eventId?: string) {
    this.session.deleteActor(userId, eventId);
    this.directory.soon();
    for (const [socket, connection] of this.connections) {
      if (connection.viewer?.userId === userId) {
        this.deny(socket, false);
      }
    }
    this.refreshViews();
  }

  /*
   * Read straight from storage, not through the session, so a room whose game no longer loads can still authenticate.
   * Only a room without a metadata table or row reads as empty; unreadable metadata throws.
   */
  private storedMetadata(): Metadata | undefined {
    const sql = this.ctx.storage.sql;
    if (!sql.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='metadata'").toArray().length) {
      return undefined;
    }
    const row = sql.exec<{ data: string }>('SELECT data FROM metadata WHERE id=1').toArray()[0];
    return row ? (JSON.parse(row.data) as Metadata) : undefined;
  }

  /*
   * Deletes everything in a retired room and disconnects its players.
   * A confirmed real game requires an explicit account-ban request authenticated with its stored secret.
   * An empty room has nothing left to retire, so a repeated request succeeds.
   */
  private async retire(request: Request, gameId: string): Promise<Response> {
    const args = await readRequest(request, playRetireFixtureRequestSchema);
    if (args?.gameId !== gameId) {
      return refused();
    }
    let metadata: Metadata | undefined;
    try {
      metadata = this.storedMetadata();
    } catch (error) {
      this.diagnostics.report('retire', error);
      return refused();
    }
    if (!metadata) {
      return json({ ok: true });
    }
    if (!this.retiresAs(metadata, gameId, args.secret, args.banOperationId)) {
      return refused();
    }
    try {
      if (!this.closed) {
        for (const socket of this.connections.keys()) {
          this.disconnect(socket, false);
        }
        this.stopTimers();
      }
      this.closed = true;
      this.retired = true;
      for (const socket of this.ctx.getWebSockets()) {
        socket.close(1000, 'This table is closed.');
      }
      await this.storedAlarm.clear();
      await this.ctx.storage.deleteAll();
      return json({ ok: true });
    } catch (error) {
      this.diagnostics.report('retire', error);
      return refused();
    }
  }

  /**
   * A ban retires a real game regardless of players;
   * ordinary requests retire only the hosted fixture or an unconfirmed room.
   * Convex asks an unconfirmed room only once its game expired, when no confirmation can succeed any more.
   */
  private retiresAs(metadata: Metadata, gameId: string, secret: string, banOperationId?: string) {
    return (
      metadata.gameId === gameId &&
      credentialsMatch(secret, metadata.secret) &&
      (!metadata.confirmed ||
        (!metadata.game && this.fixturePlan.hosted) ||
        (metadata.game && banOperationId !== undefined))
    );
  }

  private async receiveAccountDeletion(request: Request, metadata: Metadata): Promise<Response> {
    const args = await readRequest(request, playAccountDeletionRequestSchema);
    if (!args) {
      return refused();
    }
    try {
      if (args.gameId !== metadata.gameId || !credentialsMatch(args.secret, metadata.secret)) {
        return refused();
      }
      this.deleteActor(args.userId, args.eventId);
      const raw: unknown = await this.convex().mutation(api.playAdmission.ackAccountDeletion, {
        gameId: metadata.gameId,
        secret: metadata.secret,
        eventId: args.eventId,
      });
      return raw === null ? json({ ok: true }) : refused();
    } catch (error) {
      this.diagnostics.report('account-deletion', error);
      return refused();
    }
  }

  private seatPasses() {
    this.passes ??= new SeatPasses(this.ctx.storage.sql);
    return this.passes;
  }

  /**
   * An operator's read of the whole game, as a bug report saves it: state, both logs and conversations, with credentials and contact details scrubbed.
   * Only Convex holds the game's credential, and it asks only for an operator (playAdmin.exportGame).
   * It changes nothing in the room.
   */
  private async receiveExport(request: Request, metadata: Metadata): Promise<Response> {
    const args = await readRequest(request, playExportRequestSchema);
    if (!args || !this.session.ready) {
      return refused();
    }
    if (args.gameId !== metadata.gameId || !credentialsMatch(args.secret, metadata.secret)) {
      return refused();
    }
    try {
      return json(
        bugReportExport(this.session, {
          gameId: metadata.gameId,
          gitSha: this.env.GIT_SHA,
          versionId: this.env.CF_VERSION_METADATA.id,
        })
      );
    } catch (error) {
      this.diagnostics.report('export', error);
      return refused();
    }
  }

  /** Stores the cutoff, ends every connection it revokes, then acknowledges the cutoff now held, so a lost answer is retried, never lost. */
  private async receiveSessionCutoff(request: Request, metadata: Metadata): Promise<Response> {
    const args = await readRequest(request, playSessionCutoffRequestSchema);
    if (!args) {
      return refused();
    }
    try {
      if (args.gameId !== metadata.gameId || !credentialsMatch(args.secret, metadata.secret)) {
        return refused();
      }
      const through = this.seatPasses().raise(args.principalId, args.through);
      this.authorizationChanged();
      const raw: unknown = await this.convex().mutation(api.playSessionCutoffs.ackSessionCutoff, {
        gameId: metadata.gameId,
        secret: metadata.secret,
        eventId: args.eventId,
        through,
      });
      return raw === null ? json({ ok: true }) : refused();
    } catch (error) {
      this.diagnostics.report('session-cutoff', error);
      return refused();
    }
  }

  /** Whether a new connection may wait for admission: the room has a waiting place left, and the visitor has not taken their share. */
  private hasWaitingPlace(address: string | undefined) {
    const waiting = [...this.connections.values()].filter((connection) => !connection.viewer);
    if (waiting.length >= PENDING_CONNECTION_LIMIT) {
      return false;
    }
    return !address || waiting.filter((connection) => connection.client === address).length < CLIENT_PENDING_LIMIT;
  }

  private openSocket(request: Request): Response {
    if (!this.metadata!.confirmed || !isApplicationSocket(request, this.env.APPLICATION_ORIGIN)) {
      return refused();
    }
    const address = clientAddress(request, this.env);
    if (this.connections.size >= 128 || !this.hasWaitingPlace(address)) {
      return refused();
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.connections.set(
      server,
      openConnection({
        connectionId: crypto.randomUUID(),
        openedAt: Date.now(),
        ...(address ? { client: address } : {}),
      })
    );
    this.summary.connections(this.connections.size);
    this.ensureSweep();
    return new Response(null, { status: 101, webSocket: client });
  }

  override async alarm() {
    this.storedAlarm.fired();
    if (this.loadFailure !== undefined && !this.retired) {
      /* A failed alarm is retried a few times, so a deadline outlives a brief load failure. */
      throw this.loadFailure;
    }
    if (this.closed) {
      return;
    }
    if (this.metadata?.confirmed) {
      this.advanceDeadlines();
      if (this.connections.size) {
        this.authorizationChanged();
      }
      this.remember();
      await this.directory.deliver();
      /* What the wake sent and called waits in the summary, which a running sweep writes; a quiet room saves it again. */
      if (!this.sweepTimer && this.summary.pending(this.metrics.counters())) {
        this.rest();
      }
    } else {
      await this.provisioning.confirm();
    }
  }

  /*
   * One alarm serves the battle deadline, delivery retries and, while the sweep is stopped, the next
   * seat pass to expire: whichever is due first. A pass whose session ended cannot be renewed, so the
   * alarm wakes a sleeping room to pause that table, as the sweep does in a busy one.
   * Only a change reaches storage, so a command that leaves the deadlines alone writes no alarm.
   */
  private scheduleAlarm() {
    if (this.closed) {
      return Promise.resolve();
    }
    const due = [this.session.nextDeadline(), this.sweepTimer ? undefined : this.nextPassExpiry()].filter(
      (time) => time !== undefined
    );
    return this.storedAlarm.schedule(due.length ? Math.min(...due) : null);
  }

  private nextPassExpiry() {
    const now = Date.now();
    let next: number | undefined;
    for (const connection of this.connections.values()) {
      const exp = connection.pass?.exp;
      if (exp !== undefined && exp > now && (next === undefined || exp < next)) {
        next = exp;
      }
    }
    return next;
  }

  /** Whether any admitted connection of this user reported them at the seat limit; a user with no connection here is not. */
  private atSeatLimit(userId: string) {
    for (const connection of this.connections.values()) {
      if (connection.viewer?.userId === userId && connection.seatLimitReached) {
        return true;
      }
    }
    return false;
  }

  private pendingConnection(socket: WebSocket, connection: Connection) {
    return this.connections.get(socket) === connection && Date.now() < connection.openedAt + PLAY_PENDING_TIMEOUT_MS;
  }

  private canAdmit(socket: WebSocket, connection: Connection) {
    if (connection.admitting || connection.viewer) {
      this.refuseAdmission(socket, 'duplicate');
      return false;
    }
    return true;
  }

  private async admit(socket: WebSocket, connection: Connection, request: Extract<ClientMessage, { type: 'admit' }>) {
    if (!this.canAdmit(socket, connection)) {
      return;
    }
    if (request.protocol !== PLAY_PROTOCOL_VERSION) {
      this.refuseProtocol(socket, request.protocol ?? 0);
      return;
    }
    connection.protocol = request.protocol;
    connection.admitting = true;
    connection.replaces = request.replaces;
    connection.knownBoardHash = request.boardHash;
    await this.admitWithPass(socket, connection, request.pass);
  }

  /*
   * A page on another protocol never sees the table. An older one, a tab opened before a deploy, is told to refresh and stops.
   * A newer one meets a Worker that is not updated yet, so it closes as a restart does and the page tries again.
   */
  private refuseProtocol(socket: WebSocket, protocol: number) {
    this.disconnect(socket);
    if (protocol < PLAY_PROTOCOL_VERSION) {
      socket.close(OUTDATED_PAGE_CLOSE_CODE, 'Refresh the page to continue.');
      return;
    }
    socket.close(1012, 'The table is being updated.');
  }

  /*
   * A pass is checked by the room alone: its signature against the game's secret, its deadline against the room's clock, and its session against the cutoffs Convex pushed.
   * An expired pass closes without a refusal, so the page fetches a fresh one and reconnects.
   */
  private async admitWithPass(socket: WebSocket, connection: Connection, raw: string) {
    if (raw === GUEST_PASS) {
      this.admitGuest(socket, connection);
      return;
    }
    const metadata = this.metadata!;
    const checked = await this.seatPasses().check(metadata.secret, metadata.gameId, raw);
    if (!this.pendingConnection(socket, connection)) {
      this.expirePending(socket);
      return;
    }
    if (!checked.ok) {
      if (checked.reason === 'expired') {
        this.disconnect(socket);
        socket.close(PASS_EXPIRED_CLOSE_CODE, 'Seat pass expired.');
        return;
      }
      this.refuseAdmission(socket, 'pass');
      return;
    }
    const { pass } = checked;
    connection.profile = passProfile(pass);
    connection.viewer = {
      connectionId: connection.connectionId,
      userId: pass.actorId,
      viewerSeat: SPECTATOR_SEAT,
      displayName: connection.profile.displayName,
      color: SPECTATOR_COLOR,
    };
    connection.sessionId = pass.sessionId;
    connection.pass = heldPass(pass);
    /* Unknown reads as at the limit, so a seat request waits for the answer rather than slipping past it. */
    connection.seatLimitReached = true;
    void this.readSeatLimit(connection);
    this.authorizationChanged();
  }

  /*
   * A signed-out visitor watches as a spectator with no account: every one of them reads the table as the same guest, so they share one view, and the room keeps no row of them.
   * A room already holding its share of guests, in all or from this address, closes the socket for the page to try later.
   */
  private admitGuest(socket: WebSocket, connection: Connection) {
    const guests = [...this.connections.values()].filter((other) => other !== connection && other.guest);
    const fromAddress = connection.client ? guests.filter((other) => other.client === connection.client) : [];
    if (guests.length >= GUEST_LIMIT || fromAddress.length >= GUEST_ADDRESS_LIMIT) {
      this.disconnect(socket);
      socket.close(GUESTS_FULL_CLOSE_CODE, 'The table has no room for more signed-out watchers.');
      return;
    }
    connection.guest = true;
    connection.viewer = {
      connectionId: connection.connectionId,
      userId: GUEST_USER_ID,
      viewerSeat: SPECTATOR_SEAT,
      displayName: 'Guest',
      color: SPECTATOR_COLOR,
    };
    this.authorizationChanged();
  }

  /** A fresher pass for an admitted connection: it must name the same game, account and actor, and may arrive after the old one expired. */
  private async renewPass(socket: WebSocket, connection: Connection, raw: string) {
    const metadata = this.metadata!;
    const checked = await this.seatPasses().check(metadata.secret, metadata.gameId, raw);
    const held = connection.pass;
    if (!held || this.connections.get(socket) !== connection) {
      return;
    }
    if (!checked.ok || checked.pass.principalId !== held.principalId) {
      /* An expired renewal is ignored; the page fetches another. Anything else is a page this room no longer trusts. */
      if (checked.ok || checked.reason !== 'expired') {
        this.refuseAdmission(socket, 'pass');
      }
      return;
    }
    if (checked.pass.actorId !== held.actorId) {
      /* The same account now plays as another actor, as after a merge: the page reconnects with the new pass and takes that actor's seat. */
      this.disconnect(socket);
      socket.close(SEAT_CHANGED_CLOSE_CODE, 'Seat changed.');
      return;
    }
    this.holdRenewedPass(connection, checked.pass);
  }

  /** The connection holds the renewed pass and the profile it carries, and every view shows the player as that profile has them. */
  private holdRenewedPass(connection: Connection, pass: SeatPassPayload) {
    connection.pass = heldPass(pass);
    connection.sessionId = pass.sessionId;
    connection.profile = passProfile(pass);
    connection.viewer!.displayName = connection.profile.displayName;
    /* A rename reaches a page that stays connected through its next pass, not only through a reconnection; a paused tab's reaches the directory as it resumes. */
    const renamed = connection.announced === 'authorized' && this.session.renewProfile(connection.profile);
    this.authorizationChanged();
    if (renamed) {
      this.refreshViews();
    }
  }

  /* Asked once per admission; a failed read retries a few times and otherwise keeps the connection at the limit. */
  private async readSeatLimit(connection: Connection, attempt = 0) {
    const metadata = this.metadata!;
    try {
      const raw: unknown = await this.convex().query(api.playAdmission.seatLimitReached, {
        gameId: metadata.gameId,
        secret: metadata.secret,
        userId: connection.viewer!.userId,
      });
      const result = playSeatLimitResultSchema.parse(raw);
      if (result.ok) {
        connection.seatLimitReached = result.reached;
        this.remember();
        return;
      }
    } catch (error) {
      this.diagnostics.report('seat-limit', error);
    }
    if (attempt < 4 && [...this.connections.values()].includes(connection)) {
      setTimeout(() => void this.readSeatLimit(connection, attempt + 1), PLAY_AUTH_RECOVERY_MS * 4 ** attempt);
    }
  }

  private refuseAdmission(socket: WebSocket, reason: AdmissionRefusal) {
    this.diagnostics.refused(reason);
    this.deny(socket);
  }

  /** Whether the connection's pass stands and, once admitted, it still holds the seat it was given. */
  private authorized(socket: WebSocket, confirmedSeats?: ReadonlySet<Connection>): boolean {
    const connection = this.connections.get(socket);
    if (!connection?.viewer) {
      return false;
    }
    if (connection.guest) {
      return true;
    }
    if (!connection.pass) {
      return false;
    }
    if (!this.seatPasses().current(connection.pass)) {
      return false;
    }
    if (!connection.everAuthorized) {
      return true;
    }
    if (confirmedSeats) {
      return confirmedSeats.has(connection);
    }
    return this.session.seatFor(connection.viewer.userId) === connection.viewer.viewerSeat;
  }

  /** Settles seat changes and released carries before any connection receives the resulting state. */
  private reconcileViewers(confirmedSeats?: Set<Connection>) {
    if (!this.session.ready) {
      return false;
    }
    const revision = this.session.revision;
    const admitted = [...this.connections.values()].filter(
      (connection): connection is Connection & { viewer: Viewer } => !!connection.viewer && connection.everAuthorized
    );
    /* Guests hold no seat to settle; they are only counted. */
    const guestsChanged = this.session.guestsWatching(admitted.filter((connection) => connection.guest).length);
    const connections = admitted.filter((connection) => !connection.guest);
    const viewers = this.session.refreshViewers(connections.map((connection) => connection.viewer));
    connections.forEach((connection, index) => {
      const viewer = viewers[index];
      if (viewer?.viewerSeat !== connection.viewer.viewerSeat) {
        connection.deferredPointer = undefined;
      }
      if (viewer) {
        connection.viewer = viewer;
        confirmedSeats?.add(connection);
      }
    });
    return guestsChanged || this.session.revision !== revision;
  }

  private authorizationChanged() {
    const revision = this.session.revision;
    this.reconcileViewers();
    const admitted = new Set<WebSocket>();
    let activityChanged = false;
    for (const [socket, connection] of this.connections) {
      /* A guest holds no pass to check: it is announced once and stays as it is. */
      const change = connection.guest
        ? this.announceGuest(connection)
        : this.updateConnectionAuthorization(socket, connection);
      if (change === 'admitted') {
        admitted.add(socket);
      }
      activityChanged ||= change === 'activity';
    }
    this.reconcileViewers();
    if (admitted.size) {
      this.sendAfterAdmission(admitted);
    } else if (activityChanged || this.session.revision !== revision) {
      this.broadcastActivity();
    }
    this.remember();
  }

  /** A newly admitted connection receives a full view, and every other one the update its seating made. */
  private sendAfterAdmission(admitted: ReadonlySet<WebSocket>) {
    const frameFor = this.framePass();
    for (const [socket, connection] of this.connections) {
      if (!connection.viewer || !this.authorized(socket)) {
        continue;
      }
      if (admitted.has(socket)) {
        /* A resumed connection leaves suspension only after receiving a full view. */
        this.sendView(socket, connection, { frameFor, knownBoardHash: connection.knownBoardHash });
        connection.knownBoardHash = undefined;
      } else {
        this.send(socket, this.delivery.update(socket, connection.viewer, frameFor(connection.viewer)));
      }
    }
  }

  /* A revoked pass ends the connection; an expired one holds it until the page sends a fresh pass. */
  private updateConnectionAuthorization(socket: WebSocket, connection: Connection) {
    const pass = connection.pass;
    if (!pass) {
      return undefined;
    }
    if (this.seatPasses().revoked(pass)) {
      this.deny(socket, false);
      return 'activity';
    }
    if (this.authorized(socket)) {
      return connection.announced === 'authorized' ? undefined : this.announceAuthorized(socket, connection);
    }
    if (this.seatPasses().current(pass)) {
      return this.suspend(socket, connection, 'suspended');
    }
    /* A connection already suspended for its seat still hears once that its pass ran out, so the page renews it. */
    if (connection.announced === 'suspended' && connection.expiryAnnounced !== pass.exp) {
      this.sendAdmission(socket, 'pass-expired');
    }
    connection.expiryAnnounced = pass.exp;
    return this.suspend(socket, connection, 'pass-expired');
  }

  private suspend(socket: WebSocket, connection: Connection, status: 'suspended' | 'pass-expired') {
    if (connection.announced !== 'suspended') {
      connection.announced = 'suspended';
      connection.suspensions++;
      connection.deferredPointer = undefined;
      this.session.clearActivity(connection.connectionId);
      this.sendAdmission(socket, status);
      return connection.everAuthorized ? 'activity' : undefined;
    }
    return undefined;
  }

  /** A guest is announced once, as a spectator with nothing to take; afterwards nothing about it changes. */
  private announceGuest(connection: Connection) {
    if (connection.announced === 'authorized') {
      return undefined;
    }
    connection.announced = 'authorized';
    connection.everAuthorized = true;
    this.retireReplaced(connection);
    return 'admitted' as const;
  }

  /** An authorized connection not yet announced as such takes its seat; one the room can no longer seat is denied. */
  private announceAuthorized(socket: WebSocket, connection: Connection) {
    try {
      connection.viewer = this.session.viewer(connection.connectionId, connection.profile!, {
        seatNewcomers: !this.metadata?.game,
      });
    } catch {
      this.deny(socket, false);
      return 'activity';
    }
    connection.announced = 'authorized';
    connection.everAuthorized = true;
    this.retireReplaced(connection);
    return 'admitted';
  }

  /*
   * A network that died without a close frame can leave the old pointer visible until the socket closes or is replaced.
   * The reconnected page would see its own piece held by another player, so the old connection of the same user closes as soon as the new one is admitted.
   * Only the connection the page names is closed, so another live tab of the same player keeps its carry.
   * The admission that calls this sends every other viewer a frame, which carries the removed activity.
   */
  private retireReplaced(connection: Connection) {
    const replaces = connection.replaces;
    connection.replaces = undefined;
    if (!replaces || replaces === connection.connectionId) {
      return;
    }
    for (const [socket, previous] of this.connections) {
      if (previous.connectionId === replaces && this.sameVisitor(previous, connection)) {
        this.disconnect(socket, false);
        socket.close(1000, 'Replaced by a newer connection.');
        return;
      }
    }
  }

  /*
   * Whether the replaced connection was this page's: the same account, or for a guest, who all share one, also the same address.
   * Without an address to compare, one guest never retires another, so no guest can close another's table by naming it.
   */
  private sameVisitor(previous: Connection, connection: Connection) {
    if (previous.viewer?.userId !== connection.viewer!.userId) {
      return false;
    }
    return !connection.guest || (connection.client !== undefined && previous.client === connection.client);
  }

  override async webSocketMessage(socket: WebSocket, input: string | ArrayBuffer) {
    try {
      await this.receive(socket, input);
    } finally {
      this.remember();
    }
  }

  private async receive(socket: WebSocket, input: string | ArrayBuffer) {
    if (this.closed) {
      socket.close(1000, 'This table is closed.');
      return;
    }
    const connection = this.connections.get(socket);
    if (!connection) {
      return;
    }
    this.summary.message();
    this.ensureSweep();
    const received = this.readMessage(socket, connection, input);
    const message = received && (await this.receiveIdentity(socket, connection, received));
    if (!message) {
      return;
    }
    if (this.receiveUnsaved(socket, connection, message)) {
      return;
    }
    if (this.reconcileViewers()) {
      this.broadcastActivity();
    }
    const suspensions = connection.suspensions;
    if (!this.mayAct(socket, connection, suspensions)) {
      this.authorizationChanged();
      return;
    }
    this.sweepActivity();
    try {
      this.advanceDeadlines();
      if (message.type === 'catalogue') {
        await this.capture(connection, () => this.readCatalogue(socket, connection, message, suspensions));
      } else if (message.type === 'command' && message.action.kind === 'spawn-request') {
        await this.capture(connection, () => this.requestSpawn(socket, connection, message, suspensions));
      } else {
        this.dispatch(socket, connection, message);
      }
    } catch (error) {
      this.rejectMessage(socket, connection, message, error);
      if (error instanceof CarryHistoryExhausted) {
        /* A connection that used every carry ID the room remembers can pick nothing up again, so the browser is sent to reconnect, as after a restart. */
        this.disconnect(socket);
        socket.close(1012, 'Reconnect to the table.');
      }
    }
  }

  /* Who the connection is comes first: its admission, a guest's limits, and a fresher pass; the message is returned when it was none of them. */
  private async receiveIdentity(socket: WebSocket, connection: Connection, message: ClientMessage) {
    if (message.type === 'admit') {
      await this.admit(socket, connection, message);
      return null;
    }
    if (connection.guest && !guestMay(message)) {
      this.refuseGuest(socket, message);
      return null;
    }
    if (message.type === 'pass') {
      await this.renewPass(socket, connection, message.pass);
      return null;
    }
    return message;
  }

  /*
   * A guest who signed in hands over their new pass: the page reconnects with it, as after a change of seat, and comes back as themselves.
   * Motion from a guest has nothing to move and is dropped; anything else is refused, as it needs an account.
   */
  private refuseGuest(socket: WebSocket, message: ClientMessage) {
    if (message.type === 'pass') {
      this.disconnect(socket);
      socket.close(SEAT_CHANGED_CLOSE_CODE, 'Signed in.');
      return;
    }
    if (message.type === 'pointer' || message.type === 'pose') {
      return;
    }
    this.send(socket, { type: 'rejected', requestId: messageId(message), message: GUEST_REFUSAL });
  }

  /* Motion and telemetry are never saved, so they skip every upkeep a command needs; true when the message was one of them. */
  private receiveUnsaved(
    socket: WebSocket,
    connection: Connection,
    message: ClientMessage
  ): message is Extract<ClientMessage, { type: 'telemetry' | 'pointer' | 'pose' }> {
    if (message.type === 'telemetry') {
      this.receiveTelemetry(connection, message);
      return true;
    }
    if (message.type === 'pointer' || message.type === 'pose') {
      if (this.receiveMotion(socket, connection, message)) {
        this.metrics.motionReceived++;
      }
      return true;
    }
    return false;
  }

  /* A browser's account of how the table felt is only logged. */
  private receiveTelemetry(connection: Connection, message: Extract<ClientMessage, { type: 'telemetry' }>) {
    if (connection.viewer) {
      this.summary.client(connection.connectionId, message);
    }
  }

  /*
   * Motion arrives at up to 40 frames a second per mover, so it skips the per-message upkeep a command needs.
   * Seats, expired carries and deadlines are settled by the 50 ms activity pass and the one-second sweep, and a frame from a held or refused connection is dropped, since the next one supersedes it.
   */
  private receiveMotion(
    socket: WebSocket,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'pointer' | 'pose' }>
  ) {
    if (!this.session.ready || !this.authorized(socket)) {
      return false;
    }
    try {
      this.moveActivity(connection, message);
    } catch (error) {
      this.rejectMessage(socket, connection, message, error);
    }
    return true;
  }

  /*
   * A ping goes straight out to every other connection at the table and is kept nowhere, so a reconnecting page never sees an old one.
   * A spectator has no cursor to ping from, and a ping sooner than the interval after the last is dropped, as a page that keeps to it never sends one.
   */
  private relayPing(socket: WebSocket, connection: Connection, message: Extract<ClientMessage, { type: 'ping' }>) {
    const viewer = connection.viewer!;
    const now = Date.now();
    if (viewer.viewerSeat === SPECTATOR_SEAT || now - connection.pingedAt < TABLE_PING_INTERVAL_MS) {
      return;
    }
    connection.pingedAt = now;
    const sound = pingSoundAllowed(connection, message.sound, now);
    const { connectionId, viewerSeat, displayName, color } = viewer;
    const ping = {
      connectionId,
      viewerSeat,
      displayName,
      color,
      position: message.position,
      ...(sound && { sound }),
    };
    for (const [peer, other] of this.connections) {
      if (peer !== socket && other.viewer) {
        this.send(peer, { type: 'ping', ping });
      }
    }
  }

  /*
   * Whether the connection may still act on a message that arrived after `suspensions` pauses, checked again after any catalogue read.
   * A pause since then drops the message, even when the connection was admitted again, because the page discarded its unanswered requests on the pause.
   */
  private mayAct(socket: WebSocket, connection: Connection, suspensions: number) {
    return this.authorized(socket) && connection.suspensions === suspensions;
  }

  /** Only a seated player may drive catalogue reads, and only one at a time per connection. */
  private async capture(connection: Connection, read: () => Promise<void>) {
    if (connection.viewer!.viewerSeat === SPECTATOR_SEAT) {
      throw new GameRejection('Only seated players may browse the catalogue.');
    }
    if (connection.capturing) {
      throw new GameRejection('A catalogue request is already in flight.');
    }
    connection.capturing = true;
    try {
      await read();
    } finally {
      connection.capturing = false;
    }
  }

  private async readCatalogue(
    socket: WebSocket,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'catalogue' }>,
    suspensions: number
  ) {
    const catalogue = this.catalogue();
    try {
      const contents = this.session.projectContents(await catalogue.capture(message.selection));
      if (this.mayAct(socket, connection, suspensions)) {
        this.send(socket, { type: 'catalogue', requestId: message.requestId, contents });
      }
    } catch (error) {
      if (!(error instanceof GameRejection)) {
        throw error;
      }
      if (this.mayAct(socket, connection, suspensions)) {
        this.send(socket, { type: 'catalogue', requestId: message.requestId, contents: null, error: error.message });
      }
    }
  }

  private async requestSpawn(
    socket: WebSocket,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'command' }>,
    suspensions: number
  ) {
    if (message.action.kind !== 'spawn-request') {
      return;
    }
    if (this.session.alreadyCommitted(connection.viewer!, message)) {
      this.sendView(socket, connection, { completedCommandId: message.commandId });
      return;
    }
    const contents = await this.catalogue().capture(message.action);
    /* Catalogue I/O yields, so the request is checked again like a new message. Commit rechecks authorization, the roster and the receipt afterward. */
    if (this.mayAct(socket, connection, suspensions)) {
      this.commit(socket, connection, message, contents);
    }
  }

  private readMessage(
    socket: WebSocket,
    connection: Connection,
    input: string | ArrayBuffer
  ): ClientMessage | undefined {
    if (typeof input !== 'string' || input.length > CLIENT_MESSAGE_LIMIT) {
      this.deny(socket);
      return undefined;
    }
    let message: ClientMessage;
    try {
      message = clientMessageSchema.parse(JSON.parse(input));
    } catch {
      this.deny(socket);
      return undefined;
    }
    refillBuckets(connection, Date.now());
    if (isMovingPointer(message) || message.type === 'pose') {
      return this.withinMotionBudget(socket, connection, message);
    }
    if (connection.tokens >= 1) {
      connection.tokens--;
      return this.withinCommandBudget(socket, connection, message);
    }
    this.refuseRate(socket);
    return undefined;
  }

  /*
   * The room's clock can bunch steady motion into a burst.
   * Only a second bucket's worth of rate-limited motion closes the socket.
   */
  private withinMotionBudget(
    socket: WebSocket,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'pointer' | 'pose' }>
  ) {
    connection.motionTokens--;
    if (connection.motionTokens >= 0) {
      return message;
    }
    if (connection.motionTokens <= -RATE_BURST) {
      this.refuseRate(socket);
      return undefined;
    }
    this.metrics.motionDropped++;
    if (connection.announced !== 'authorized' || !this.authorized(socket)) {
      return undefined;
    }
    /* Keep the latest deferred cursor so a hand that stops still parks at its final position. */
    if (message.type === 'pointer' && message.seq > (connection.deferredPointer?.seq ?? connection.pointerSeq)) {
      connection.deferredPointer = message;
    }
    return undefined;
  }

  /* Commands and nudges over budget are refused individually; the socket stays open. */
  private withinCommandBudget(socket: WebSocket, connection: Connection, message: ClientMessage) {
    if (message.type !== 'command' && message.type !== 'nudge') {
      return message;
    }
    if (connection.commandTokens < 1) {
      this.send(socket, { type: 'rejected', requestId: messageId(message), message: COMMAND_RATE_REFUSAL });
      return undefined;
    }
    connection.commandTokens--;
    return message;
  }

  private refuseRate(socket: WebSocket) {
    this.disconnect(socket);
    socket.close(RATE_LIMITED_CLOSE_CODE, 'Too many requests.');
  }

  /* Reads that answer from the room's records alone, whatever the reader may do at the table. */
  private sendPage(socket: WebSocket, message: PageRead, connection: Connection) {
    switch (message.type) {
      case 'history':
        this.sendHistory(socket, message);
        return;
      case 'log-history':
        this.send(socket, {
          type: 'log-history',
          tab: message.tab,
          before: message.before,
          ...this.session.logPage(message.tab, message.before),
        });
        return;
      case 'spice-history':
        this.send(socket, { type: 'spice-history', before: message.before, ...this.session.spicePage(message.before) });
        return;
      case 'faction':
        this.send(socket, {
          type: 'faction',
          factionId: message.factionId,
          faction: this.session.publicFaction(message.factionId),
        });
        return;
      case 'treachery-deck':
        this.send(socket, {
          type: 'treachery-deck',
          cards: this.session.treacheryDeck(connection.viewer?.viewerSeat ?? null),
        });
        return;
    }
  }

  private dispatch(
    socket: WebSocket,
    connection: Connection,
    message: Exclude<ClientMessage, { type: 'admit' | 'pass' | 'catalogue' | 'pointer' | 'pose' | 'telemetry' }>
  ) {
    if (isPageRead(message)) {
      this.sendPage(socket, message, connection);
      return;
    }
    if (isConversationRequest(message)) {
      this.conversations.handle(socket, connection.viewer!, message);
      return;
    }
    switch (message.type) {
      case 'sync':
        this.sendView(socket, connection);
        return;
      case 'metrics':
        this.sendMetrics(socket);
        return;
      case 'nudge':
        publishNudge(
          {
            session: this.session,
            diagnostics: this.diagnostics,
            convex: () => this.convex(),
            waitUntil: (work) => this.ctx.waitUntil(work),
          },
          this.session.nudge(connection.viewer!, message.toSeat)
        );
        return;
      case 'command':
      case 'drop':
        this.commit(socket, connection, message);
        return;
      default:
        this.publishActivity(socket, connection, message);
    }
  }
  private sendHistory(socket: WebSocket, request: Extract<ClientMessage, { type: 'history' }>) {
    const { step, requestId, boardHash } = request;
    this.send(
      socket,
      {
        ...this.session.historyFor(this.connections.get(socket)!.viewer!, step),
        ...(requestId ? { requestId } : {}),
      },
      { knownBoardHash: boardHash }
    );
  }

  private sendMetrics(socket: WebSocket) {
    const userId = this.connections.get(socket)?.viewer?.userId;
    this.send(socket, {
      type: 'metrics',
      revision: this.session.revision,
      historySteps: this.session.historySteps,
      receiptCount: this.session.receiptCount,
      ...this.metrics.report(userId),
    });
  }
  private publishActivity(
    socket: WebSocket,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'ping' | 'begin' | 'take' | 'flip' | 'renew' | 'cancel' }>
  ) {
    if (message.type === 'ping') {
      this.relayPing(socket, connection, message);
      return;
    }
    const revision = this.session.revision;
    const result = this.session.activity(connection.viewer!, message);
    this.reconcileViewers();
    if (result) {
      this.send(socket, result);
    }
    const committed = this.session.revision !== revision;
    /* A renew moves only the carry's expiresAt, which no page acts on, so no frame goes out for it. */
    if (message.type !== 'renew' || committed) {
      this.broadcastActivity();
    }
  }

  private moveActivity(connection: Connection, message: Extract<ClientMessage, { type: 'pointer' | 'pose' }>) {
    const viewer = connection.viewer!;
    if (message.type === 'pointer') {
      if (message.seq <= connection.pointerSeq) {
        return;
      }
      connection.pointerSeq = message.seq;
      if (!this.session.pointer(viewer, message.position, Date.now(), message.seq)) {
        return;
      }
    } else if (!this.session.pose(viewer, message)) {
      return;
    }
    this.metrics.motionForwarded++;
    this.activityTimer ??= setTimeout(() => {
      const confirmedSeats = new Set<Connection>();
      this.reconcileViewers(confirmedSeats);
      this.broadcastActivity(confirmedSeats);
    }, 50);
  }

  private rejectMessage(socket: WebSocket, connection: Connection, message: ClientMessage, error: unknown) {
    if (!(error instanceof GameRejection)) {
      this.diagnostics.report('message', error, { messageType: message.type });
    }
    if (
      message.type === 'drop' &&
      error instanceof GameRejection &&
      this.session.cancelRejectedDrop(connection.viewer!, message.carryId)
    ) {
      this.reconcileViewers();
      this.broadcastActivity();
    }
    this.send(socket, {
      type: 'rejected',
      requestId: messageId(message),
      message: error instanceof GameRejection ? error.message : 'Unable to process the command.',
    });
  }
  private commit(socket: WebSocket, connection: Connection, message: CommitMessage, contents?: StoredSpawnContents) {
    const timing = this.metrics.command(connection.viewer!.userId, message.commandId, Date.now());
    if (this.reconcileViewers()) {
      this.broadcastActivity();
    }
    if (!this.authorized(socket)) {
      return;
    }
    this.advanceDeadlines();
    if (!this.authorized(socket)) {
      return;
    }
    const draw = this.describeDraw(connection, message);
    try {
      if (!this.session.execute(connection.viewer!, message, contents)) {
        this.sendView(socket, connection, { completedCommandId: message.commandId });
        return;
      }
    } finally {
      if (message.type === 'command' && isDraftAction(message.action)) {
        this.draft.changed();
      }
    }
    this.directory.soon();
    this.ctx.waitUntil(this.scheduleAlarm().catch((error) => this.diagnostics.report('battle-alarm', error)));
    this.reconcileViewers();
    this.broadcastCommittedView(connection, message, draw);
    /* Frames sent after a write leave the room once the write is durable, so the confirmation's arrival bounds how long they were held. */
    this.ctx.waitUntil(
      this.ctx.storage
        .sync()
        .then(() => {
          timing.durableAt = Date.now();
          this.summary.command(timing.durableAt - timing.handledAt);
        })
        .catch((error) => this.diagnostics.report('storage-sync', error))
    );
  }

  /** The catalogue this deployment reads factions, rulesets and decks from. */
  private catalogue() {
    return new GameCatalogue(this.env.CONVEX_URL, this.env.APPLICATION_ORIGIN, this.observeConvex);
  }

  private describeDraw(connection: Connection, message: CommitMessage) {
    if (message.type !== 'command' || message.action.kind !== 'deck-draw') {
      return undefined;
    }
    const viewer = connection.viewer!;
    return describeCardDraw(
      this.session.roomFrame(viewer).snapshot,
      message.action,
      this.session.factionFor(viewer.userId)
    );
  }

  private broadcastCommittedView(
    connection: Connection,
    message: CommitMessage,
    draw?: ReturnType<typeof describeCardDraw>
  ) {
    this.clearActivityTimer();
    const frameFor = this.framePass();
    const cardDraw: CardDraw | undefined = draw && {
      ...draw,
      epoch: this.session.epoch,
      revision: this.session.currentSnapshot().revision,
    };
    for (const [peer, identity] of this.connections) {
      if (identity.viewer && this.authorized(peer)) {
        const frame = this.delivery.update(
          peer,
          identity.viewer,
          frameFor(identity.viewer),
          identity.connectionId === connection.connectionId ? message.commandId : undefined
        );
        /* Optional envelope metadata leaves older open pages able to read the committed frame. */
        this.send(peer, { ...frame, ...(cardDraw && { cardDraw }) });
      }
    }
  }

  private send(
    socket: WebSocket,
    message: Exclude<ServerMessage, { type: 'admission' }>,
    { confirmedSeats, knownBoardHash }: { confirmedSeats?: ReadonlySet<Connection>; knownBoardHash?: string } = {}
  ) {
    if (!this.authorized(socket, confirmedSeats) || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    try {
      const clock: ServerClock = { serverNow: Date.now() };
      if (message.type === 'view' || message.type === 'update') {
        this.sendLiveFrame(socket, message, clock, knownBoardHash);
        return;
      }
      const data = JSON.stringify(this.boardDelivery.pack({ ...message, ...clock }, knownBoardHash));
      socket.send(data);
      this.metrics.sent(Buffer.byteLength(data), false);
    } catch (error) {
      this.diagnostics.report('socket-send', error);
      this.ctx.waitUntil(Promise.resolve().then(() => this.disconnect(socket)));
    }
  }

  private sendLiveFrame(
    socket: WebSocket,
    message: Extract<ServerMessage, { type: 'view' | 'update' }>,
    clock: ServerClock,
    knownBoardHash?: string
  ) {
    const frame = this.liveFrame(socket, message, clock);
    const data = JSON.stringify(
      frame.type === 'update' ? packRoomUpdate(frame) : this.boardDelivery.pack(frame, knownBoardHash)
    );
    socket.send(data);
    if (frame.historySteps !== undefined) {
      this.sentHistorySteps.set(socket, frame.historySteps);
    }
    const activityOnly = frame.type === 'update' && !frame.snapshot;
    if (!activityOnly) {
      this.conversations.sendSummaries(socket, this.connections.get(socket)!.viewer!, frame.type === 'update');
    }
    this.metrics.sent(Buffer.byteLength(data), activityOnly);
  }

  private liveFrame(
    socket: WebSocket,
    message: Extract<ServerMessage, { type: 'view' | 'update' }>,
    clock: ServerClock
  ) {
    const phaseCooldownMs = Math.max(0, this.session.phaseCooldownEndsAt - clock.serverNow);
    const battleCountdownMs = Math.max(0, this.session.battleDeadline - clock.serverNow);
    const historySteps = this.session.historySteps;
    const includeHistory = message.type === 'view' || this.sentHistorySteps.get(socket) !== historySteps;
    return {
      ...message,
      ...(phaseCooldownMs ? { phaseCooldownMs } : {}),
      ...(battleCountdownMs ? { battleCountdownMs } : {}),
      ...(includeHistory ? { historySteps } : {}),
      ...clock,
    };
  }

  private sendAdmission(socket: WebSocket, status: 'suspended' | 'denied' | 'pass-expired') {
    this.conversations.forget(socket);
    if (socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'admission', status } satisfies ServerMessage));
      } catch {
        /* No game data accompanies a refusal. */
      }
    }
  }

  private sendView(
    socket: WebSocket,
    connection: Connection,
    {
      completedCommandId,
      frameFor,
      knownBoardHash,
    }: { completedCommandId?: string; frameFor?: ReturnType<GameSession['roomFrames']>; knownBoardHash?: string } = {}
  ) {
    const viewer = connection.viewer;
    if (viewer && this.session.ready && this.authorized(socket)) {
      const frame = frameFor ? frameFor(viewer) : this.session.roomFrame(viewer);
      this.send(socket, this.delivery.view(socket, viewer, frame, completedCommandId), { knownBoardHash });
    }
  }

  private clearActivityTimer() {
    clearTimeout(this.activityTimer);
    this.activityTimer = undefined;
  }

  private broadcastActivity(confirmedSeats?: ReadonlySet<Connection>) {
    this.clearActivityTimer();
    if (!this.session.ready || !this.connections.size) {
      return;
    }
    const frameFor = this.framePass(Boolean(confirmedSeats));
    /* The timer just read the current seats. Expiry and revocation are checked again at send time. */
    for (const [socket, connection] of this.connections) {
      if (connection.viewer && this.authorized(socket, confirmedSeats)) {
        this.send(socket, this.delivery.update(socket, connection.viewer, frameFor(connection.viewer)), {
          confirmedSeats,
        });
      }
    }
  }

  /** One pass's frames, built on first use so a pass that sends nothing reads no room state. */
  private framePass(motion = false) {
    let frames: ReturnType<GameSession['roomFrames']> | undefined;
    return (viewer: Viewer) => (frames ??= this.session.roomFrames(motion))(viewer);
  }

  private deny(socket: WebSocket, broadcast = true) {
    this.sendAdmission(socket, 'denied');
    this.disconnect(socket, broadcast);
    socket.close(ADMISSION_REFUSED_CLOSE_CODE, 'Admission refused.');
  }

  private disconnect(socket: WebSocket, broadcast = true) {
    const connection = this.connections.get(socket);
    if (!connection) {
      return;
    }
    this.connections.delete(socket);
    this.session.disconnect(connection.connectionId);
    if (this.savedCarryHistory.delete(connection.connectionId)) {
      this.ctx.storage.kv.delete(carryHistoryKey(connection.connectionId));
    }
    if (!this.connections.size) {
      this.stopTimers();
      this.flushSummary('empty');
    }
    if (broadcast) {
      this.reconcileViewers();
      this.broadcastActivity();
    }
  }

  private stopTimers() {
    this.clearActivityTimer();
    this.stopSweep();
  }

  private stopSweep() {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
    }
    this.sweepTimer = undefined;
    this.metrics.sweepStopped();
    /* The alarm takes over the pass expiries the sweep was watching. */
    this.ctx.waitUntil(this.scheduleAlarm().catch((error) => this.diagnostics.report('battle-alarm', error)));
  }

  /** Stops the room's timers before disconnecting it for teardown. */
  protected stopConnections() {
    this.stopTimers();
    for (const socket of this.ctx.getWebSockets()) {
      this.webSocketClose(socket);
    }
  }

  /*
   * The sweep runs only while an admission or a carry can expire.
   * A quiet room stops it, and the alarm covers the deadlines, so the room can hibernate while its
   * players think. Every message starts it again.
   */
  private ensureSweep() {
    if (this.sweepTimer) {
      return;
    }
    this.ctx.storage.kv.delete(QUIET_KEY);
    this.sweepTimer = setInterval(() => {
      this.noteStall();
      this.sweepConnections();
      if (this.summary.due(Date.now())) {
        this.flushSummary('interval');
      }
      if (this.activityTimer !== undefined || this.needsSweep()) {
        return;
      }
      this.rest();
    }, SWEEP_MS);
  }

  /* Saves what a hibernation would lose, then stops the sweep so the room may sleep. */
  private rest() {
    this.saveCarryHistory();
    this.remember(true);
    if (this.summary.pending(this.metrics.counters())) {
      this.ctx.storage.kv.put(SUMMARY_KEY, this.summary.save(this.metrics.counters()));
    }
    this.ctx.storage.kv.put(QUIET_KEY, true);
    this.stopSweep();
  }

  /* The native fixture reads this to prove a quiet room stops its sweep. */
  protected get sweeping() {
    return this.sweepTimer !== undefined;
  }

  /* The native fixture reads this to tell a directory retry from a pass expiry, since one alarm serves both. */
  protected get directoryRetryAt() {
    return this.session.pendingDirectory()?.retryAt ?? null;
  }

  private needsSweep() {
    return this.session.hasCarries || [...this.connections.values()].some((connection) => !connection.everAuthorized);
  }

  private flushSummary(reason: 'interval' | 'empty') {
    this.summary.flush(this.metrics.counters(), this.connections.size, reason);
    this.ctx.storage.kv.delete(SUMMARY_KEY);
  }

  private noteStall() {
    const lateMs = this.metrics.swept(Date.now(), SWEEP_MS);
    if (lateMs !== undefined) {
      this.summary.stall(lateMs);
    }
  }

  private expirePendingConnections() {
    for (const [socket, connection] of this.connections) {
      if (!connection.everAuthorized && Date.now() >= connection.openedAt + PLAY_PENDING_TIMEOUT_MS) {
        this.expirePending(socket);
      }
    }
  }

  private expirePending(socket: WebSocket) {
    this.disconnect(socket);
    socket.close(4408, 'Admission timed out.');
  }

  private sweepActivity() {
    if (!this.session.ready) {
      return;
    }
    const swept = this.session.sweep();
    const reconciled = this.reconcileViewers();
    if (swept || reconciled) {
      this.broadcastActivity();
    }
  }

  private sweepConnections() {
    this.advanceDeadlines();
    this.expirePendingConnections();
    this.authorizationChanged();
    this.sweepActivity();
    for (const [socket, connection] of this.connections) {
      const pointer = connection.deferredPointer;
      if (pointer) {
        connection.deferredPointer = undefined;
        this.receiveMotion(socket, connection, pointer);
      }
    }
  }

  override webSocketClose(socket: WebSocket) {
    if (!this.closed) {
      this.disconnect(socket);
    }
    socket.close(1000, 'Connection closed.');
  }
  override webSocketError(socket: WebSocket, error: unknown) {
    this.diagnostics.report('socket-error', error);
    if (!this.closed) {
      this.disconnect(socket);
    }
    socket.close(1011, 'Connection error.');
  }
}

function gameRoomResponse(request: Request, env: GameEnv): Promise<Response> | Response {
  const route = gameRequest(request, env.APPLICATION_ORIGIN);
  if (!route) {
    return refused();
  }
  if (route.operation === 'socket' && !isApplicationSocket(request, env.APPLICATION_ORIGIN)) {
    return refused();
  }
  return env.GAME_ROOMS.getByName(route.gameId).fetch(request);
}

export default {
  async email(message, env): Promise<void> {
    await forwardPrivacyRequest(message, env);
  },
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.origin !== env.APPLICATION_ORIGIN || url.search) {
      return refused();
    }
    /* The Node globals in this tsconfig shadow the Workers `caches`, which has `default` at runtime. */
    const markers = (caches as unknown as { default: Cache }).default;
    const alert = await handleAlertWebhook(request, url.pathname, env, { markers });
    if (alert) {
      return alert;
    }
    const videoAlert = await handleVideoAlert(request, url.pathname, env, { markers });
    if (videoAlert) {
      return videoAlert;
    }
    const monitoring = await handleMonitoringTunnel(request, url.pathname);
    if (monitoring) {
      return monitoring;
    }
    const service = await gameServiceResponse(request, env);
    if (service) {
      return service;
    }
    const bidding = await biddingTableResponse(request, env);
    if (bidding) {
      return bidding;
    }
    return gameRoomResponse(request, env);
  },
} satisfies ExportedHandler<GameEnv & Pick<AlertEnv, 'ALERT_EMAIL_TO' | 'VIDEO_ALERT_SECRET_SHA256'>>;
