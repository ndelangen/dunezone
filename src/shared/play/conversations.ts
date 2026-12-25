import { z } from 'zod';

import { tableCountSchema as count, tableIdSchema as id } from './schema';

/* The whole table's conversation; its id holds a character a faction id never does, so it never collides with one. */
export const TABLE_CONVERSATION = '@table';
export const conversationPeerSchema = z.union([
  id,
  z.literal(TABLE_CONVERSATION),
  z.string().regex(/^@recall:[a-zA-Z0-9_-]{1,160}$/),
]);

/*
 * Who reads the table's chat without a faction: every spectator (Norbert, 2026-12-12).
 * It stands where a faction id goes in the messages a spectator's page exchanges, and holds a character a faction id never does, so it never collides with one.
 * Spectators only read: they never write, mark read, or clear, and see no private chat.
 */
export const SPECTATOR_READER = '@spectators';
export const conversationReaderSchema = z.union([id, z.literal(SPECTATOR_READER)]);

/** The conversation belongs to one recall and is discarded when that recall closes. */
export const recallConversation = (reviewId: string) => `@recall:${reviewId}`;
export const isRecallConversation = (peerId: string) => peerId.startsWith('@recall:');

/** A chat between two factions, which either of them erases for both. */
export const isPrivateConversation = (peerId: string) => peerId !== TABLE_CONVERSATION && !isRecallConversation(peerId);

export const conversationTextSchema = z.string().trim().min(1).max(2000);
export const conversationMessageSchema = z.object({
  sequence: count,
  requestId: id,
  senderFactionId: id,
  author: z.string(),
  text: z.string(),
  savedAt: count,
  /*
   * Set on a whisper notice: a table line the room adds when a game announces private messages (playtest feedback, 2026-11-25).
   * It names only who wrote to whom; its text is always empty, and the private message itself stays in its pair.
   */
  whisperTo: id.optional(),
  /*
   * Set on an erase notice: the line a private chat keeps where one side erased it for both (Norbert, 2026-12-01).
   * Its sender is the faction that erased it, its author that faction's name, and its text is always empty.
   */
  erased: z.literal(true).optional(),
});
export type ConversationMessage = z.infer<typeof conversationMessageSchema>;
/* `cleared` is the newest message the viewer's faction cleared from its own view of the conversation; 0 when it never cleared it. */
export const conversationSummarySchema = z.object({
  peerId: conversationPeerSchema,
  latest: count,
  unread: count,
  cleared: count,
});
export type ConversationSummary = z.infer<typeof conversationSummarySchema>;

/** Conversations open once assigned factions enter setup and remain readable after play ends. */
export function conversationsAvailable(stage: string | undefined) {
  return stage === 'setup' || stage === 'play' || stage === 'finished';
}

/**
 * Who a conversation reaches: the pair, or every seated faction for the table.
 * Undefined when `factionId` may not take part in it.
 */
export function conversationMembers(factionId: string, peerId: string, seated: readonly string[]) {
  if (!seated.includes(factionId)) {
    return undefined;
  }
  if (peerId === TABLE_CONVERSATION || isRecallConversation(peerId)) {
    return [...seated];
  }
  return peerId !== factionId && seated.includes(peerId) ? [factionId, peerId] : undefined;
}

/** How `viewer` names a conversation `sender` wrote in: the table is the same for everyone, a pair is named by its other side. */
export function conversationPeerFor(viewer: string, sender: string, peerId: string) {
  if (peerId === TABLE_CONVERSATION || isRecallConversation(peerId) || viewer === sender) {
    return peerId;
  }
  return sender;
}
