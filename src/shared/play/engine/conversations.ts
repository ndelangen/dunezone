import type { BugReportBrowser } from '../bugReports';
import {
  conversationMembers,
  conversationsAvailable,
  TABLE_CONVERSATION,
  isRecallConversation,
  recallConversation,
  SPECTATOR_READER,
} from '../conversations';
import type { ConversationMessage } from '../conversations';
import { rosterFactionIds } from '../protocol';
import type { ClientMessage, Viewer } from '../protocol';
import { GameRejection } from '../rejection';
import {
  censorKnownMessage,
  censorReportConversations,
  redactedMessage,
  reportConversationTexts,
} from '../reportConversations';
import { redactReportData } from '../reportRedaction';
import type { ActorDirectory } from './actors';
import type { StoredSnapshot } from './state';

type Pair = Pick<ConversationRequest<'conversation-send'>, 'factionId' | 'peerId'>;
type ConversationRequest<T extends ClientMessage['type']> = Extract<ClientMessage, { type: T }>;

type MessageRow = {
  sequence: number;
  request_id: string;
  sender_faction: string;
  author: string;
  text: string;
  saved_at: number;
  pair: string;
  whisper_to: string | null;
  erased: number | null;
};
/* The table is stored under its own id, which every faction shares; a faction pair under both ids, sorted. */
const pairKey = ({ factionId, peerId }: Pair) =>
  peerId === TABLE_CONVERSATION || isRecallConversation(peerId)
    ? peerId
    : JSON.stringify([factionId, peerId].sort((a, b) => (a < b ? -1 : Number(a > b))));
const present = (row: MessageRow): ConversationMessage => ({
  sequence: row.sequence,
  requestId: row.request_id,
  senderFactionId: row.sender_faction,
  author: row.author,
  text: row.text,
  savedAt: row.saved_at,
  ...(row.whisper_to ? { whisperTo: row.whisper_to } : {}),
  ...(row.erased ? { erased: true as const } : {}),
});

/* How many messages a page of history holds, whisper notices aside, and how many rows it holds at most, notices included. */
const PAGE_MESSAGES = 50;
const PAGE_ROWS = 300;

/** Owns private faction-pair history and read positions; callers own authentication and transactions. */
export class Conversations {
  constructor(
    private readonly storage: DurableObjectStorage,
    private readonly actors: ActorDirectory
  ) {
    /*
     * `whisper_to` names the faction a whisper notice's private message went to;
     * `erased` marks where one side of a private chat erased it for both.
     */
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS conversation_messages (sequence INTEGER PRIMARY KEY AUTOINCREMENT, pair TEXT NOT NULL, sender_id TEXT, request_id TEXT NOT NULL, sender_faction TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL, saved_at INTEGER NOT NULL, whisper_to TEXT, erased INTEGER, UNIQUE(sender_id, request_id))'
    );
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS conversation_metadata (id INTEGER PRIMARY KEY, generation INTEGER NOT NULL)'
    );
    storage.sql.exec('INSERT OR IGNORE INTO conversation_metadata VALUES(1,0)');
    storage.sql.exec('CREATE INDEX IF NOT EXISTS conversation_pair_sequence ON conversation_messages(pair, sequence)');
    /* A page counts only the messages that are not whisper notices, so however many notices pile up, finding where it reaches stays quick. */
    storage.sql.exec(
      'CREATE INDEX IF NOT EXISTS conversation_pair_talk ON conversation_messages(pair, sequence) WHERE whisper_to IS NULL'
    );
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS conversation_reads (pair TEXT NOT NULL, faction TEXT NOT NULL, through INTEGER NOT NULL, PRIMARY KEY(pair, faction))'
    );
    /* How far each faction cleared a conversation from its own view; the messages stay for the other side and for reports. */
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS conversation_clears (pair TEXT NOT NULL, faction TEXT NOT NULL, through INTEGER NOT NULL, PRIMARY KEY(pair, faction))'
    );
  }

  faction(snapshot: StoredSnapshot, viewer: Viewer) {
    return conversationsAvailable(snapshot.stage) ? this.actors.factionFor(viewer.userId) : undefined;
  }

  /** Who the viewer reads conversations as: their faction, or the spectators', who read the table's chat while a seated faction may talk there. */
  reader(snapshot: StoredSnapshot, viewer: Viewer) {
    if (!conversationsAvailable(snapshot.stage)) {
      return undefined;
    }
    return this.actors.factionFor(viewer.userId) ?? SPECTATOR_READER;
  }

  /** Whether the viewer may load a page of the conversation: a faction its own, a spectator only the table's chat. */
  authorizeRead(snapshot: StoredSnapshot, viewer: Viewer, pair: Pair, runningRecall?: string) {
    if (this.reader(snapshot, viewer) !== SPECTATOR_READER) {
      this.authorize(snapshot, viewer, pair, runningRecall);
      return;
    }
    if (pair.factionId !== SPECTATOR_READER || pair.peerId !== TABLE_CONVERSATION) {
      throw new GameRejection('This conversation is not available.');
    }
  }

  /** The table's chat as spectators see it: everything in it, as they never clear it, and nothing unread, as the room keeps no reads for them. */
  spectatorSummary() {
    const { latest } = this.storage.sql
      .exec<{ latest: number }>(
        'SELECT COALESCE((SELECT sequence FROM conversation_messages WHERE pair=? ORDER BY sequence DESC LIMIT 1),0) AS latest',
        TABLE_CONVERSATION
      )
      .one();
    return { peerId: TABLE_CONVERSATION, latest, unread: 0, cleared: 0 };
  }

  authorize(snapshot: StoredSnapshot, viewer: Viewer, pair: Pair, runningRecall?: string) {
    if (isRecallConversation(pair.peerId) && pair.peerId !== (runningRecall && recallConversation(runningRecall))) {
      throw new GameRejection('That Mentat recall has ended.');
    }
    const own = this.faction(snapshot, viewer);
    if (!own || own !== pair.factionId || !conversationMembers(own, pair.peerId, rosterFactionIds(snapshot.roster))) {
      throw new GameRejection('This conversation is not available.');
    }
    return own;
  }

  save(viewer: Viewer, request: ConversationRequest<'conversation-send'>, now: number) {
    const { factionId: faction, requestId, text } = request;
    const pair = pairKey(request);
    const previous = this.storage.sql
      .exec<MessageRow>(
        'SELECT * FROM conversation_messages WHERE sender_id=? AND request_id=?',
        viewer.userId,
        requestId
      )
      .toArray()[0];
    if (previous) {
      const sameSender = previous.pair === pair && previous.sender_faction === faction;
      if (!sameSender || previous.text !== text) {
        throw new GameRejection('This message ID was already used.');
      }
      return { message: present(previous), inserted: false };
    }
    const row = this.storage.sql
      .exec<MessageRow>(
        'INSERT INTO conversation_messages(pair,sender_id,request_id,sender_faction,author,text,saved_at) VALUES(?,?,?,?,?,?,?) RETURNING *',
        pair,
        viewer.userId,
        requestId,
        faction,
        viewer.displayName,
        text,
        now
      )
      .one();
    return { message: present(row), inserted: true };
  }

  /**
   * A whisper notice in the table chat: `faction` wrote privately to `to`, as the private message `of` says.
   * It holds no words and no account, so a reader learns only who wrote to whom, and deleting an account leaves nothing of it to scrub.
   */
  saveWhisper(of: ConversationMessage, to: string) {
    const row = this.storage.sql
      .exec<MessageRow>(
        "INSERT INTO conversation_messages(pair,sender_id,request_id,sender_faction,author,text,saved_at,whisper_to) VALUES(?,NULL,?,?,'','',?,?) RETURNING *",
        TABLE_CONVERSATION,
        `whisper-${of.sequence}`,
        of.senderFactionId,
        of.savedAt,
        to
      )
      .one();
    return present(row);
  }

  /**
   * The faction's page of a conversation, without what it cleared: its 50 newest messages before `before`, with the whisper notices among them.
   * Notices do not count towards the 50, so a run of private messages elsewhere never pushes the table's own talk off its first page;
   * a page still holds at most 300 rows, however long a run of notices is.
   */
  page(request: ConversationRequest<'conversation-history'>) {
    const pair = pairKey(request);
    const cleared = this.cleared(pair, request.factionId);
    const span = 'pair=? AND sequence<? AND sequence>?';
    /* The oldest message the page reaches: the 50th newest that is not a notice, or the very first when there are fewer. */
    const reach =
      this.storage.sql
        .exec<{ sequence: number }>(
          `SELECT sequence FROM conversation_messages WHERE ${span} AND whisper_to IS NULL ORDER BY sequence DESC LIMIT 1 OFFSET ${PAGE_MESSAGES - 1}`,
          pair,
          request.before,
          cleared
        )
        .toArray()[0]?.sequence ?? 0;
    const rows = this.storage.sql
      .exec<MessageRow>(
        `SELECT * FROM conversation_messages WHERE ${span} AND sequence>=? ORDER BY sequence DESC LIMIT ${PAGE_ROWS}`,
        pair,
        request.before,
        cleared,
        reach
      )
      .toArray();
    const oldest = rows.at(-1)?.sequence;
    const more =
      oldest !== undefined &&
      this.storage.sql
        .exec(`SELECT sequence FROM conversation_messages WHERE ${span} LIMIT 1`, pair, oldest, cleared)
        .toArray().length > 0;
    return { entries: rows.reverse().map(present), more };
  }

  /** The faction's pairs, then the table; a whisper notice is never unread, so it neither counts on the table's token nor chimes. */
  summaries(faction: string, peers: string[], recallId?: string) {
    return [
      ...peers.filter((peer) => peer !== faction),
      TABLE_CONVERSATION,
      ...(recallId ? [recallConversation(recallId)] : []),
    ].map((peerId) => {
      const pair = pairKey({ factionId: faction, peerId });
      const row = this.storage.sql
        .exec<{ latest: number; unread: number; cleared: number }>(
          'SELECT COALESCE((SELECT sequence FROM conversation_messages WHERE pair=? ORDER BY sequence DESC LIMIT 1),0) AS latest, (SELECT COUNT(*) FROM conversation_messages WHERE pair=? AND sequence>COALESCE((SELECT through FROM conversation_reads WHERE pair=? AND faction=?),0) AND sender_faction<>? AND whisper_to IS NULL) AS unread, COALESCE((SELECT through FROM conversation_clears WHERE pair=? AND faction=?),0) AS cleared',
          pair,
          pair,
          pair,
          faction,
          faction,
          pair,
          faction
        )
        .one();
      return { peerId, ...row };
    });
  }

  read(request: ConversationRequest<'conversation-read'>) {
    this.mustExist(request);
    this.advance('conversation_reads', request);
  }

  /**
   * Clears the conversation through a message the faction saw, which also reads it;
   * a message saved since stays.
   * The table and a recall clear from the faction's own view only, as every faction shares them.
   * A private chat is erased for both sides (Norbert, 2026-12-01): both views clear through the same message, and an erase notice after it, named for the faction that erased it, tells the other side where the messages went.
   * Only a chat that still held talk beyond earlier notices is erased for both, so clearing a lone notice adds none.
   * A clear asked for the faction's own view only, as the automatic clear at each turn is, leaves the other side's copy alone.
   * `cleared` is true when this cleared messages the faction still saw;
   * a clear already covered changes nothing.
   */
  clear(request: ConversationRequest<'conversation-clear'>, factionName: string, now: number) {
    this.mustExist(request);
    const pair = pairKey(request);
    const before = this.cleared(pair, request.factionId);
    const shared = !request.ownView && pair !== request.peerId && this.talkBetween(pair, before, request.through);
    this.advance('conversation_reads', request);
    this.advance('conversation_clears', request);
    if (!shared) {
      return { cleared: request.through > before };
    }
    const other = { ...request, factionId: request.peerId, peerId: request.factionId };
    this.advance('conversation_reads', other);
    this.advance('conversation_clears', other);
    /* The notice holds no account, only the faction's name, so deleting an account leaves nothing of it to scrub. */
    const notice = this.storage.sql
      .exec<MessageRow>(
        "INSERT INTO conversation_messages(pair,sender_id,request_id,sender_faction,author,text,saved_at,erased) VALUES(?,NULL,?,?,?,'',?,1) RETURNING *",
        pair,
        `erase-${request.through}`,
        request.factionId,
        factionName,
        now
      )
      .one();
    return { cleared: true, notice: present(notice) };
  }

  /* Whether the pair holds a message after `after`, through `through`, that is not an erase notice. */
  private talkBetween(pair: string, after: number, through: number) {
    return (
      this.storage.sql
        .exec(
          'SELECT sequence FROM conversation_messages WHERE pair=? AND sequence>? AND sequence<=? AND erased IS NULL LIMIT 1',
          pair,
          after,
          through
        )
        .toArray().length > 0
    );
  }

  private mustExist(request: ConversationRequest<'conversation-read' | 'conversation-clear'>) {
    const exists =
      this.storage.sql
        .exec(
          'SELECT sequence FROM conversation_messages WHERE pair=? AND sequence=?',
          pairKey(request),
          request.through
        )
        .toArray().length > 0;
    if (!exists) {
      throw new GameRejection('This message is not available.');
    }
  }

  private advance(
    table: 'conversation_reads' | 'conversation_clears',
    request: ConversationRequest<'conversation-read' | 'conversation-clear'>
  ) {
    const { factionId: faction, through } = request;
    const pair = pairKey(request);
    this.storage.sql.exec(
      `INSERT INTO ${table}(pair,faction,through) VALUES(?,?,?) ON CONFLICT(pair,faction) DO UPDATE SET through=MAX(through,excluded.through)`,
      pair,
      faction,
      through
    );
  }

  private cleared(pair: string, faction: string) {
    return (
      this.storage.sql
        .exec<{ through: number }>('SELECT through FROM conversation_clears WHERE pair=? AND faction=?', pair, faction)
        .toArray()[0]?.through ?? 0
    );
  }

  /** No recall text or read positions survive closing the recall, including retried message IDs. */
  discardRecall(reviewId: string) {
    const pair = recallConversation(reviewId);
    this.storage.sql.exec('DELETE FROM conversation_messages WHERE pair=?', pair);
    this.storage.sql.exec('DELETE FROM conversation_reads WHERE pair=?', pair);
    this.storage.sql.exec('DELETE FROM conversation_clears WHERE pair=?', pair);
  }

  generation() {
    return this.storage.sql
      .exec<{ generation: number }>('SELECT generation FROM conversation_metadata WHERE id=1')
      .one().generation;
  }

  report() {
    const rows = this.storage.sql
      .exec<{
        sequence: number;
        pair: string;
        request_id: string;
        sender_faction: string;
        saved_at: number;
        original_length: number;
      }>(
        'SELECT sequence,pair,request_id,sender_faction,saved_at,length(text) AS original_length FROM conversation_messages ORDER BY sequence DESC LIMIT 10001'
      )
      .toArray();
    const total = this.storage.sql
      .exec<{ count: number }>('SELECT COUNT(*) AS count FROM conversation_messages')
      .one().count;
    return {
      generation: this.generation(),
      totalMessages: total,
      omittedMessages: Math.max(0, total - 10_000),
      messages: rows
        .slice(0, 10_000)
        .reverse()
        .map(({ original_length, ...row }) => ({ ...row, text: redactedMessage(original_length) })),
      reads: this.storage.sql
        .exec<{ pair: string; faction: string; through: number }>('SELECT pair,faction,through FROM conversation_reads')
        .toArray(),
    };
  }

  reportBrowser(browser: BugReportBrowser) {
    let logs = browser.logs;
    /* Message bodies never leave the room; only their replacements enter the exported log strings. */
    const messages = new Set(reportConversationTexts(browser.conversations));
    for (const row of this.storage.sql.exec<{ text: string }>(
      "SELECT DISTINCT text FROM conversation_messages WHERE text<>''"
    )) {
      messages.add(row.text);
    }
    /* Compare the complete set longest first, before any shorter match can split a message. */
    for (const message of [...messages].filter(Boolean).sort((left, right) => right.length - left.length)) {
      logs = logs.map((entry) => ({ ...entry, text: censorKnownMessage(entry.text, message) }));
    }
    return redactReportData({ ...browser, conversations: censorReportConversations(browser.conversations), logs });
  }

  scrub(userId: string) {
    this.storage.sql.exec('UPDATE conversation_metadata SET generation=generation+1 WHERE id=1');
    this.storage.sql.exec(
      "UPDATE conversation_messages SET sender_id=NULL, author='[deleted user]' WHERE sender_id=?",
      userId
    );
  }
}
