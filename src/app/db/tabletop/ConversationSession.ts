import {
  conversationMembers,
  conversationsAvailable,
  conversationTextSchema,
  isRecallConversation,
  recallConversation,
  SPECTATOR_READER,
  TABLE_CONVERSATION,
} from '@shared/play/conversations';
import type { ConversationMessage, ConversationSummary } from '@shared/play/conversations';
import type { ClientMessage, GameSnapshot, ServerMessage, Viewer } from '@shared/play/protocol';
import { reviewRunning } from '@shared/play/review';
import { rosterSeat } from '@shared/play/schema';

type Request = Extract<
  ClientMessage,
  { type: 'conversation-send' | 'conversation-history' | 'conversation-read' | 'conversation-clear' }
>;
type Context = {
  recallPeer?: string;
  /** Whether a private message now tells the table it went, as the room decides from its live stage: only in a game created to, while it is set up or played. */
  announced?: boolean;
  /** The viewer has no faction and reads the table's chat as a spectator: they never write, mark read, or clear, and see no private chat (Norbert, 2026-12-12). */
  spectating?: true;
  userId: string;
  factionId: string;
  factionName: string;
  peers: { id: string; name: string }[];
};
type Delivery = { state: 'unsent' } | { state: 'sent'; at: number } | { state: 'failed'; error: string };
type Load =
  | { state: 'idle' }
  | { state: 'loading'; requestId: string; at: number; before: number }
  | { state: 'failed'; error: string; before: number };
type Pending = { request: Extract<Request, { type: 'conversation-send' }>; delivery: Delivery };
type Page = { entries: ConversationMessage[]; more: boolean; load: Load };
/* Each `at` is a monotonic reading, so it stays off the view where a component could compare it with a wall clock. */
type Unclocked<State> = State extends unknown ? Omit<State, 'at'> : never;
type PendingView = Omit<Pending, 'delivery'> & { delivery: Unclocked<Delivery> };
type PageView = Omit<Page, 'load'> & { load: Unclocked<Load> };
export type ConversationView = {
  context: Context | null;
  online: boolean;
  summaries: ConversationSummary[];
  pages: Record<string, PageView>;
  pending: PendingView[];
};

/* How many told messages are remembered, so a repeat is told once. */
const HEARD_KEPT = 500;

/** Owns session-only outgoing messages and private history; the caller supplies current authority and transport. */
export class ConversationSession {
  readonly drafts = new Map<string, string>();
  private context: Context | null = null;
  private online = false;
  private generation?: number;
  private summaries: ConversationSummary[] = [];
  private pages: Record<string, Page> = {};
  private pending: Pending[] = [];
  private readonly reads = new Map<string, { peerId: string; through: number }>();
  /* Clears on their way, by request, so a refused one brings its conversation's history back. */
  private readonly clears = new Map<string, { peerId: string; through: number; ownView?: boolean }>();
  /* Clears the room has not taken yet, by conversation: refused while the table resynced, or lost with a connection; sent again until it confirms them. */
  private readonly unsent = new Map<string, { through: number; ownView: boolean }>();
  /* Who hears each message another faction writes as it arrives, and the messages already told, by conversation and sequence, so one is told once whatever order they come in. */
  private readonly messageListeners = new Set<(peerId: string, message: ConversationMessage) => void>();
  private readonly heard = new Set<string>();
  /* What a spectator has read of the table's chat and the messages that came since, kept here because the room keeps no reads for spectators. */
  private spectatorRead = 0;
  private readonly spectatorUnread = new Set<number>();

  constructor(
    private readonly send: (request: Request) => boolean,
    private readonly changed: () => void,
    private readonly monotonicNow: () => number
  ) {}

  /**
   * Each message another faction writes to the viewer's faction as it arrives live, and every whisper notice, the viewer's own included;
   * nothing is replayed, so a listener hears only what comes after it subscribes.
   */
  subscribeMessages = (listener: (peerId: string, message: ConversationMessage) => void) => {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  };

  view(): ConversationView {
    return {
      context: this.context,
      online: this.online,
      summaries: this.summaries,
      pages: this.pages,
      pending: this.pending,
    };
  }

  authority(snapshot: GameSnapshot, viewer: Viewer) {
    const factionId = currentFaction(snapshot, viewer);
    if (!factionId) {
      this.spectate(snapshot, viewer);
      return;
    }
    if (this.context?.factionId !== factionId || this.context.userId !== viewer.userId) {
      this.clear();
    }
    const recallPeer = reviewRunning(snapshot.review) ? recallConversation(snapshot.review.id) : undefined;
    const previousRecall = this.context?.recallPeer;
    if (previousRecall && previousRecall !== recallPeer) {
      const pages = { ...this.pages };
      delete pages[previousRecall];
      this.pages = pages;
      this.pending = this.pending.filter((entry) => entry.request.peerId !== previousRecall);
      this.summaries = this.summaries.filter((entry) => entry.peerId !== previousRecall);
      this.forgetRead(previousRecall);
      for (const key of this.drafts.keys()) {
        if (key.endsWith(`:${previousRecall}`)) {
          this.drafts.delete(key);
        }
      }
    }
    this.context = stableContext(this.context, {
      userId: viewer.userId,
      factionId,
      factionName: factionName(snapshot, factionId),
      peers: otherFactions(snapshot, factionId),
      ...(recallPeer ? { recallPeer } : {}),
      ...(announcesWhispers(snapshot) ? { announced: true } : {}),
    });
    this.online = true;
    this.flush();
  }

  /* A viewer without a faction reads the table's chat as a spectator, while it is open at all. */
  private spectate(snapshot: GameSnapshot, viewer: Viewer) {
    if (!conversationsAvailable(snapshot.stage) || !snapshot.roster) {
      this.clear();
      return;
    }
    if (this.context?.factionId !== SPECTATOR_READER || this.context.userId !== viewer.userId) {
      this.clear();
    }
    this.context = stableContext(this.context, {
      userId: viewer.userId,
      factionId: SPECTATOR_READER,
      factionName: 'Spectators',
      peers: otherFactions(snapshot, SPECTATOR_READER),
      spectating: true,
      ...(announcesWhispers(snapshot) ? { announced: true } : {}),
    });
    this.online = true;
  }

  /**
   * Picks up where a reloaded tab left off: the faction and peers from its stored table, offline, with the messages it had not confirmed.
   * The first live view's `authority` keeps them when the faction is the same and sends them;
   * the room saves each request id once.
   */
  resume(snapshot: GameSnapshot, viewer: Viewer, pending: Extract<Request, { type: 'conversation-send' }>[]) {
    const factionId = currentFaction(snapshot, viewer);
    if (!factionId) {
      return;
    }
    this.context = {
      userId: viewer.userId,
      factionId,
      factionName: factionName(snapshot, factionId),
      peers: otherFactions(snapshot, factionId),
    };
    this.pending = pending
      .filter((request) => request.factionId === factionId && !isRecallConversation(request.peerId))
      .map((request) => ({ request, delivery: { state: 'unsent' } }));
  }

  /** The messages the room has not confirmed, which a reload should keep; one the room rejected stays behind, as across a reconnect. */
  unconfirmed(): Extract<Request, { type: 'conversation-send' }>[] {
    return this.pending
      .filter((entry) => entry.delivery.state !== 'failed' && !isRecallConversation(entry.request.peerId))
      .map((entry) => entry.request);
  }

  disconnected(denied: boolean) {
    this.online = false;
    this.pages = {};
    this.summaries = [];
    this.reads.clear();
    for (const { peerId, through, ownView } of this.clears.values()) {
      this.keepUnsent(peerId, through, ownView);
    }
    this.clears.clear();
    this.pending = this.pending.map((entry): Pending =>
      entry.delivery.state === 'sent' ? { ...entry, delivery: { state: 'unsent' } } : entry
    );
    if (denied) {
      this.clear();
    }
  }

  private clear() {
    this.drafts.clear();
    this.context = null;
    this.online = false;
    this.generation = undefined;
    this.summaries = [];
    this.pages = {};
    this.pending = [];
    this.reads.clear();
    this.clears.clear();
    this.unsent.clear();
    this.heard.clear();
    this.spectatorRead = 0;
    this.spectatorUnread.clear();
  }

  receive(message: ServerMessage): boolean {
    if (message.type === 'rejected') {
      return this.receiveRejection(message);
    }
    switch (message.type) {
      case 'conversations':
      case 'conversation-history':
      case 'conversation-message':
        if (!this.online || message.factionId !== this.context?.factionId) {
          return true;
        }
        if (message.type !== 'conversations' && isRecallConversation(message.peerId) && !this.reaches(message.peerId)) {
          return true;
        }
        this.receivePrivate(message);
        this.changed();
        return true;
      default:
        return false;
    }
  }

  private receivePrivate(
    message: Extract<ServerMessage, { type: 'conversations' | 'conversation-history' | 'conversation-message' }>
  ) {
    switch (message.type) {
      case 'conversations':
        this.receiveSummaries(message);
        break;
      case 'conversation-history':
        this.receiveHistory(message);
        break;
      case 'conversation-message':
        this.receiveSaved(message);
        break;
    }
  }

  private receiveRejection(message: Extract<ServerMessage, { type: 'rejected' }>) {
    const outgoing = this.pending.some((entry) => entry.request.requestId === message.requestId);
    const page = Object.entries(this.pages).find(
      ([, { load }]) => load.state === 'loading' && load.requestId === message.requestId
    );
    const read = this.reads.delete(message.requestId);
    const cleared = this.clears.get(message.requestId)?.peerId;
    this.clears.delete(message.requestId);
    const matched = outgoing || page || read || cleared;
    if (!matched) {
      return false;
    }
    this.pending = this.pending.map((entry): Pending =>
      entry.request.requestId === message.requestId
        ? { ...entry, delivery: { state: 'failed', error: message.message } }
        : entry
    );
    if (cleared) {
      /* The conversation loads again as the room still has it. */
      const pages = { ...this.pages };
      delete pages[cleared];
      this.pages = pages;
    }
    if (page && page[1].load.state === 'loading') {
      this.pages = {
        ...this.pages,
        [page[0]]: {
          ...page[1],
          load: { state: 'failed', error: message.message, before: page[1].load.before },
        },
      };
    }
    this.changed();
    return true;
  }

  private receiveSummaries(message: Extract<ServerMessage, { type: 'conversations' }>) {
    if (this.generation !== undefined && this.generation !== message.generation) {
      this.pages = {};
      this.reads.clear();
      this.clears.clear();
      this.unsent.clear();
      this.heard.clear();
    }
    this.generation = message.generation;
    this.summaries = this.withSpectatorUnread(
      message.entries.filter((entry) => !isRecallConversation(entry.peerId) || this.reaches(entry.peerId))
    );
    /* A clear from this faction's other tab reaches this one with its summaries; one of this tab's is done once they cover it. */
    for (const { peerId, cleared } of this.summaries) {
      this.dropCleared(peerId, cleared);
      for (const [requestId, clear] of this.clears) {
        if (clear.peerId === peerId && clear.through <= cleared) {
          this.clears.delete(requestId);
        }
      }
    }
    this.sendUnsent();
  }

  private dropCleared(peerId: string, through: number) {
    const page = this.pages[peerId];
    if (!page?.entries.some((entry) => entry.sequence <= through)) {
      return;
    }
    /* Everything before a cleared message was cleared with it, so there is nothing earlier to load. */
    this.pages = {
      ...this.pages,
      [peerId]: { ...page, entries: page.entries.filter((entry) => entry.sequence > through), more: false },
    };
  }

  private receiveHistory(message: Extract<ServerMessage, { type: 'conversation-history' }>) {
    const page = this.pages[message.peerId];
    if (page?.load.state !== 'loading' || page.load.requestId !== message.requestId) {
      return;
    }
    this.pages = {
      ...this.pages,
      [message.peerId]: {
        entries: merge(page.entries, this.uncleared(message.peerId, message.entries)),
        /* A page that was all cleared means everything before it was cleared too. */
        more: message.more && this.uncleared(message.peerId, message.entries).length > 0,
        load: { state: 'idle' },
      },
    };
  }

  private receiveSaved(message: Extract<ServerMessage, { type: 'conversation-message' }>) {
    const page = this.pages[message.peerId];
    /* A retried send can bring back a message this faction has since cleared; it still settles the send. */
    if (page && message.message.sequence > this.clearedThrough(message.peerId)) {
      this.pages = {
        ...this.pages,
        [message.peerId]: { ...page, entries: merge(page.entries, [message.message]) },
      };
    }
    /* A whisper notice of the viewer's own is heard too: the bar shows everyone, the writer included, what the table saw. */
    if (message.message.senderFactionId === this.context!.factionId && !message.message.whisperTo) {
      this.pending = this.pending.filter((entry) => entry.request.requestId !== message.message.requestId);
      return;
    }
    /* An erase notice is a line in the chat, not something said, so it is never told as a new message. */
    if (message.message.erased) {
      return;
    }
    this.spectatorHeard(message.message);
    const key = `${message.peerId}:${message.message.sequence}`;
    if (!this.heard.has(key)) {
      /* Only the newest are kept: a message told long ago is never sent again. */
      this.heard.add(key);
      if (this.heard.size > HEARD_KEPT) {
        this.heard.delete(this.heard.values().next().value!);
      }
      for (const listener of this.messageListeners) {
        listener(message.peerId, message.message);
      }
    }
  }

  load = ({ peerId, before }: { peerId: string; before?: number }) => {
    if (!this.context || !this.online || !this.reaches(peerId)) {
      return;
    }
    const previous = this.pages[peerId]?.load;
    if (previous?.state === 'loading') {
      return;
    }
    /* Retry the page that failed, including an earlier page; a new conversation still starts at its newest messages. */
    const cursor = before ?? (previous?.state === 'failed' ? previous.before : Number.MAX_SAFE_INTEGER);
    const requestId = crypto.randomUUID();
    this.pages = {
      ...this.pages,
      [peerId]: {
        entries: this.pages[peerId]?.entries ?? [],
        more: false,
        load: { state: 'loading', requestId, at: this.monotonicNow(), before: cursor },
      },
    };
    if (
      !this.send({ type: 'conversation-history', requestId, factionId: this.context.factionId, peerId, before: cursor })
    ) {
      this.pages = {
        ...this.pages,
        [peerId]: {
          ...this.pages[peerId]!,
          load: { state: 'failed', error: 'History could not load. Try again.', before: cursor },
        },
      };
    }
    this.changed();
  };

  /* A spectator's unread table messages: those said since they last read it, whisper notices aside, as a faction's are. */
  private spectatorHeard(message: ConversationMessage) {
    if (!this.context?.spectating || message.whisperTo || message.sequence <= this.spectatorRead) {
      return;
    }
    this.spectatorUnread.add(message.sequence);
    this.summaries = this.withSpectatorUnread(this.summaries);
  }

  private withSpectatorUnread(summaries: ConversationSummary[]) {
    if (!this.context?.spectating) {
      return summaries;
    }
    const unread = this.spectatorUnread.size;
    return summaries.map((entry) =>
      entry.peerId === TABLE_CONVERSATION && entry.unread !== unread ? { ...entry, unread } : entry
    );
  }

  submit = ({ peerId, text }: Pick<Extract<Request, { type: 'conversation-send' }>, 'peerId' | 'text'>) => {
    const parsed = conversationTextSchema.safeParse(text);
    if (!parsed.success) {
      return false;
    }
    if (
      !this.context ||
      this.context.spectating ||
      !this.reaches(peerId) ||
      (this.context.recallPeer && peerId !== this.context.recallPeer)
    ) {
      return false;
    }
    this.pending = [
      ...this.pending,
      {
        request: {
          type: 'conversation-send',
          requestId: crypto.randomUUID(),
          factionId: this.context.factionId,
          peerId,
          text: parsed.data,
        },
        delivery: { state: 'unsent' },
      },
    ];
    this.flush();
    this.changed();
    return true;
  };

  /** Whether this faction may write to `peerId`: another seated faction, or the table; a spectator only reads the table. */
  reaches(peerId: string) {
    if (this.context?.spectating) {
      return peerId === TABLE_CONVERSATION;
    }
    if (isRecallConversation(peerId)) {
      return peerId === this.context?.recallPeer;
    }
    const { factionId, peers } = this.context ?? { factionId: '', peers: [] };
    return Boolean(conversationMembers(factionId, peerId, [factionId, ...peers.map((peer) => peer.id)]));
  }

  retry = (requestId: string) => {
    this.pending = this.pending.map((entry): Pending =>
      entry.request.requestId === requestId ? { ...entry, delivery: { state: 'unsent' } } : entry
    );
    this.flush();
    this.changed();
  };

  read = ({ peerId, through }: Pick<Extract<Request, { type: 'conversation-read' }>, 'peerId' | 'through'>) => {
    if (!this.context || !this.online) {
      return;
    }
    if (!through || this.alreadyRead(peerId, through)) {
      return;
    }
    if (this.context.spectating) {
      this.readAsSpectator(through);
      return;
    }
    const requestId = crypto.randomUUID();
    this.forgetRead(peerId);
    this.reads.set(requestId, { peerId, through });
    if (!this.send({ type: 'conversation-read', requestId, factionId: this.context.factionId, peerId, through })) {
      this.reads.delete(requestId);
    }
  };

  private readAsSpectator(through: number) {
    if (through <= this.spectatorRead) {
      return;
    }
    this.spectatorRead = through;
    for (const sequence of this.spectatorUnread) {
      if (sequence <= through) {
        this.spectatorUnread.delete(sequence);
      }
    }
    this.summaries = this.withSpectatorUnread(this.summaries);
    this.changed();
  }

  /**
   * Clears the chat through `through` (default: newest known).
   * The table's clears from this faction's view only;
   * the room erases a private chat for both sides, and its erase notice and summaries bring that back here, unless `ownView` keeps it to this faction's view.
   * Returns what it asked for, if sent.
   */
  clearChat = ({ peerId, through: asked, ownView }: { peerId: string; through?: number; ownView?: boolean }) => {
    const through = this.clearTarget(peerId, asked);
    if (!this.context || this.context.spectating || !this.online || through === undefined) {
      return undefined;
    }
    if (!this.sendClear(peerId, through, ownView)) {
      this.keepUnsent(peerId, through, ownView);
    }
    this.dropCleared(peerId, through);
    this.changed();
    return through;
  };

  private sendClear(peerId: string, through: number, ownView?: boolean) {
    const requestId = crypto.randomUUID();
    const factionId = this.context?.factionId;
    /* Sent only when set, so a room built before it still takes every other clear. */
    const only = ownView ? { ownView: true as const } : {};
    if (!factionId || !this.send({ type: 'conversation-clear', requestId, factionId, peerId, through, ...only })) {
      return false;
    }
    this.clears.set(requestId, { peerId, through, ownView });
    return true;
  }

  private keepUnsent(peerId: string, through: number, ownView?: boolean) {
    const kept = this.unsent.get(peerId);
    /* A clear for both sides kept beside one for this view alone still erases for both. */
    this.unsent.set(peerId, {
      through: Math.max(kept?.through ?? 0, through),
      ownView: (kept?.ownView ?? true) && ownView === true,
    });
  }

  /* Sends each clear the room has not taken, once its summaries are back; one they already cover is done. */
  private sendUnsent() {
    for (const [peerId, { through, ownView }] of this.unsent) {
      const summary = this.summaries.find((entry) => entry.peerId === peerId);
      if (!summary) {
        continue;
      }
      if (summary.cleared >= through || this.sendClear(peerId, through, ownView)) {
        this.unsent.delete(peerId);
      }
    }
  }

  /** Clears every conversation this faction has, as the compass command does, or from its own view only with `ownView`; returns the position meant for each one, sent or not. */
  clearAllChats = ({ ownView }: { ownView?: boolean } = {}) => {
    const meant: Record<string, number> = {};
    for (const { peerId } of this.summaries) {
      const through = this.clearTarget(peerId);
      if (through !== undefined) {
        meant[peerId] = through;
        this.clearChat({ peerId, through, ownView });
      }
    }
    return meant;
  };

  /* Where a clear of the conversation would reach: `asked`, or the newest message known; undefined when that is already cleared, or for a spectator, who never clears. */
  private clearTarget(peerId: string, asked?: number) {
    if (this.context?.spectating) {
      return undefined;
    }
    const summary = this.summaries.find((entry) => entry.peerId === peerId);
    const through = asked ?? Math.max(summary?.latest ?? 0, this.pages[peerId]?.entries.at(-1)?.sequence ?? 0);
    return this.reaches(peerId) && through > this.clearedThrough(peerId) ? through : undefined;
  }

  /** How far this faction's view of the conversation is cleared, counting clears still on their way. */
  clearedThrough(peerId: string) {
    const summary = this.summaries.find((entry) => entry.peerId === peerId)?.cleared ?? 0;
    const sent = [...this.clears.values()].filter((entry) => entry.peerId === peerId).map((entry) => entry.through);
    return Math.max(summary, this.unsent.get(peerId)?.through ?? 0, ...sent);
  }

  private uncleared(peerId: string, entries: ConversationMessage[]) {
    const through = this.clearedThrough(peerId);
    return entries.filter((entry) => entry.sequence > through);
  }

  /** Whether any conversation still shows a message to clear. */
  clearable() {
    return !this.context?.spectating && this.summaries.some((entry) => entry.latest > entry.cleared);
  }

  private alreadyRead(peerId: string, through: number) {
    return [...this.reads.values()].some((read) => read.peerId === peerId && read.through >= through);
  }

  private forgetRead(peerId: string) {
    for (const [id, read] of this.reads) {
      if (read.peerId === peerId) {
        this.reads.delete(id);
      }
    }
  }

  tick() {
    for (const [peerId, page] of Object.entries(this.pages)) {
      if (page.load.state === 'loading' && this.expired(page.load.at)) {
        this.pages = {
          ...this.pages,
          [peerId]: {
            ...page,
            load: { state: 'failed', error: 'History could not load. Try again.', before: page.load.before },
          },
        };
        this.changed();
      }
    }
    this.expirePending();
    if (this.online) {
      this.sendUnsent();
    }
  }

  private expirePending() {
    const overdue = ({ delivery }: Pending) => delivery.state === 'sent' && this.expired(delivery.at);
    if (this.pending.some(overdue)) {
      this.pending = this.pending.map((entry): Pending =>
        overdue(entry)
          ? { ...entry, delivery: { state: 'failed', error: 'No save confirmation received. Retry safely.' } }
          : entry
      );
      this.changed();
    }
  }

  private expired(at: number) {
    return this.monotonicNow() - at >= 15_000;
  }

  /* Messages with nothing left to send keep the list they are in, so a snapshot that sends nothing leaves the view as it was. */
  private flush() {
    if (!this.online || !this.pending.some((entry) => entry.delivery.state === 'unsent')) {
      return;
    }
    this.pending = this.pending.map((entry) => this.sendPending(entry));
  }
  private sendPending(entry: Pending): Pending {
    if (this.context?.recallPeer && !isRecallConversation(entry.request.peerId)) {
      return entry;
    }
    if (entry.delivery.state !== 'unsent') {
      return entry;
    }
    return this.send(entry.request) ? { ...entry, delivery: { state: 'sent', at: this.monotonicNow() } } : entry;
  }
}

/* The context as it was when every field and peer reads the same, so each snapshot that changes none of them keeps the view's context. */
/* Whether the room adds a whisper notice to the table chat for a private message, by the stage it is live at. */
function announcesWhispers(snapshot: GameSnapshot) {
  return snapshot.announceWhispers === true && (snapshot.stage === 'setup' || snapshot.stage === 'play');
}

function stableContext(previous: Context | null, next: Context): Context {
  if (
    !previous ||
    previous.userId !== next.userId ||
    previous.factionId !== next.factionId ||
    previous.factionName !== next.factionName ||
    previous.recallPeer !== next.recallPeer ||
    previous.announced !== next.announced ||
    previous.spectating !== next.spectating ||
    previous.peers.length !== next.peers.length ||
    previous.peers.some((peer, index) => peer.id !== next.peers[index]!.id || peer.name !== next.peers[index]!.name)
  ) {
    return next;
  }
  return previous;
}

function merge(previous: ConversationMessage[], incoming: ConversationMessage[]) {
  const messages = new Map(previous.map((message) => [message.sequence, message]));
  for (const message of incoming) {
    messages.set(message.sequence, message);
  }
  return [...messages.values()].sort((a, b) => a.sequence - b.sequence);
}

function currentFaction(snapshot: GameSnapshot, viewer: Viewer) {
  return conversationsAvailable(snapshot.stage)
    ? rosterSeat(snapshot.roster, viewer.viewerSeat)?.faction?.id
    : undefined;
}

function otherFactions(snapshot: GameSnapshot, factionId: string) {
  return snapshot.roster!.seats.flatMap((seat) =>
    seat.faction && seat.faction.id !== factionId ? [seat.faction] : []
  );
}

function factionName(snapshot: GameSnapshot, factionId: string) {
  return snapshot.roster!.seats.find((seat) => seat.faction?.id === factionId)?.faction?.name ?? factionId;
}
