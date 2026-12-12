import { emptySnapshot } from '@shared/play/commands';
import { SPECTATOR_READER, TABLE_CONVERSATION } from '@shared/play/conversations';
import type { ConversationMessage } from '@shared/play/conversations';
import { emptyPublicControls } from '@shared/play/inventory';
import { rosterFactionNames } from '@shared/play/protocol';
import type { Decorator } from '@storybook/tanstack-react';
import { fn } from 'storybook/test';

import { STORYBOOK_NOW } from '../../../db/storybook/protocol';
import { productRoster, productTokenFaces, SIX } from '../../../routes/_app/play/productRoster.stories.fixture';
import { snapshotFactionToken } from '../../seats/FactionTokenFace';
import { ServerClockContext } from '../../table/useServerNow';
import { panelMeta, tableOf } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { conversationMessages, conversationPair, tableMessages } from './conversationMessages.stories.fixture';
import { ConversationPanel } from './ConversationPanel';
import type { ConversationPanelProps } from './ConversationPanel';
import { tableMentions } from './useConversationPanel';

/* Saved messages say how long ago they were saved, by the table's clock. */
const serverClock: Decorator = (Story) => (
  <ServerClockContext value={() => STORYBOOK_NOW}>
    <Story />
  </ServerClockContext>
);

/** A page of saved history, newest last, as the table hands it once loaded. */
export function savedPage(entries: ConversationMessage[], more = false): ConversationPanelProps['page'] {
  return { entries, more, load: { state: 'idle' } };
}

/** Seat 2's chat with Central in seat 1: the newest fifty of their messages, with earlier ones still to load. */
export function playerChatArgs(): ConversationPanelProps {
  const { factionId, peerId } = conversationPair();
  return {
    peerId,
    factionId,
    online: true,
    page: savedPage(conversationMessages().slice(-50), true),
    pending: [],
    senders: null,
    unread: false,
    drafts: new Map(),
    onLoad: fn(),
    onRead: fn(),
    onRetry: fn(),
    onSubmit: fn((_text: string) => true),
  };
}

/** The table's chat as seat 2 reads it: several factions talking, each message beside its writer's faction token. */
export function tableChatArgs(): ConversationPanelProps {
  const roster = productRoster();
  const snapshot = { ...emptySnapshot(), roster, controls: { ...emptyPublicControls(), players: SIX } };
  const table = tableOf(snapshot);
  const names = Object.fromEntries(roster.seats.map(({ faction }) => [faction.id, faction.name]));
  const senders = Object.fromEntries(
    Object.keys(names).map((id) => [
      id,
      snapshotFactionToken(snapshot, id, names, new URL(productTokenFaces[id]!, location.origin).href),
    ])
  );
  return {
    ...playerChatArgs(),
    peerId: TABLE_CONVERSATION,
    page: savedPage(tableMessages()),
    senders,
    mentions: tableMentions(table, senders, Object.keys(senders)),
    onMentionInfo: fn(),
    onMentionChat: fn(),
  };
}

/** The table's chat with a reply that names a seat's faction after an @, as the composer completes it. */
export function tableChatNamingArgs(): ConversationPanelProps {
  const args = tableChatArgs();
  const entries = args.page!.entries;
  const named = args.mentions!.find((mention) => !mention.own && mention.detail)!;
  const reply = {
    ...entries.at(-1)!,
    sequence: entries.length + 1,
    requestId: 'table-naming',
    text: `@${named.label} which way does the storm go?`,
    savedAt: entries.at(-1)!.savedAt + 60_000,
  };
  return { ...args, page: savedPage([...entries, reply]) };
}

/**
 * The table's chat in a game that announces private messages: between the messages, quiet lines say who wrote to whom.
 * Three notes in a row from one faction to another read as one line.
 */
export function tableChatWhispersArgs(): ConversationPanelProps {
  const args = tableChatArgs();
  const [first, second, third] = Object.keys(args.senders!);
  const whisper = (from: string, to: string) => ({ senderFactionId: from, author: '', text: '', whisperTo: to });
  const messages = args.page!.entries;
  const lines = [
    ...messages.slice(0, 2),
    whisper(first!, second!),
    ...messages.slice(2),
    whisper(second!, third!),
    whisper(second!, third!),
    whisper(second!, third!),
    whisper(third!, second!),
  ];
  const start = messages[0]!.savedAt;
  return {
    ...args,
    page: savedPage(
      lines.map((line, index) => ({
        requestId: `table-whispers-${index}`,
        ...line,
        sequence: index + 1,
        savedAt: start + index * 30_000,
      }))
    ),
  };
}

/**
 * The table's chat as a spectator reads it, in a game that announces private messages: the same messages and notices, and no composer, as a spectator only reads along (Norbert, 2026-12-12);
 * a seat's name opens its Faction info, never a chat.
 */
export function spectatorTableChatArgs(): ConversationPanelProps {
  return {
    ...tableChatWhispersArgs(),
    factionId: SPECTATOR_READER,
    spectating: true,
    onMentionChat: undefined,
  };
}

/**
 * Seat 2's chat with Central just after one of them erased it for both: every earlier message is gone, and the erase notice, named for the faction that erased it, is the one line left, with a reply after it.
 */
export function erasedChatArgs(by: 'peer' | 'viewer'): ConversationPanelProps {
  const args = playerChatArgs();
  const { factionId, peerId } = conversationPair();
  const messages = conversationMessages();
  const last = messages.at(-1)!;
  const names = rosterFactionNames(productRoster());
  const eraser = by === 'peer' ? peerId : factionId;
  const notice: ConversationMessage = {
    sequence: last.sequence + 1,
    requestId: `erase-${last.sequence}`,
    senderFactionId: eraser,
    author: names[eraser]!,
    text: '',
    savedAt: last.savedAt + 60_000,
    erased: true,
  };
  const reply = messages.find((message) => message.senderFactionId === peerId)!;
  return {
    ...args,
    page: savedPage([
      notice,
      { ...reply, sequence: notice.sequence + 1, requestId: 'after-erase', savedAt: notice.savedAt + 30_000 },
    ]),
    cleared: true,
  };
}

/** A message of the viewer's own on its way, in the given delivery state. */
export function pendingMessage(delivery: ConversationPanelProps['pending'][number]['delivery']) {
  const { factionId, peerId } = conversationPair();
  return {
    request: {
      type: 'conversation-send' as const,
      requestId: 'pending-one',
      factionId,
      peerId,
      text: 'Agreed, I will hold Arrakeen.',
    },
    delivery,
  };
}

/** The chat panel with a player: named by its player in the table, so here by Central. */
const PLAYER_CHAT_PANEL = { ...PANEL_INFO.playerChat, label: 'Central', fill: true };

export const conversationPanelMeta = {
  ...panelMeta(PLAYER_CHAT_PANEL),
  decorators: [serverClock, ...panelMeta(PLAYER_CHAT_PANEL).decorators],
  component: ConversationPanel,
  args: playerChatArgs(),
};
