import { Select, Stack } from '@mantine/core';
import { TABLE_CONVERSATION, isRecallConversation } from '@shared/play/conversations';
import { ControlBlock } from '@ui/control/ControlBlock';
import { useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import type { ConversationView } from '../../../db/tabletop/ConversationSession';
import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { CompassPanelsContext } from '../../compass/compassPanels';
import { tableMentions } from '../../notices/mentions';
import { snapshotFactionToken } from '../../seats/FactionTokenFace';
import type { FactionToken } from '../../seats/FactionTokenFace';
import { seatFaction } from '../../table/tableFactions';
import { ClearChatAction } from './ClearChatAction';
import { ConversationPanel } from './ConversationPanel';

export { tableMentions };

/* Every faction's name at the table, the viewer's own among them, by faction. */
function senderNames(context: ConversationView['context']): Record<string, string> {
  return context
    ? Object.fromEntries([
        [context.factionId, context.factionName],
        ...context.peers.map((peer) => [peer.id, peer.name]),
      ])
    : {};
}

/* Every faction's token at the table, by faction: its face as it lies on the table, or its initial while the table is out of reach. */
function senderTokens(
  context: ConversationView['context'],
  snapshot: TableProjection['snapshot'] | undefined
): Record<string, FactionToken> {
  const names = senderNames(context);
  return Object.fromEntries(Object.keys(names).map((id) => [id, snapshotFactionToken(snapshot, id, names)]));
}

/** A conversation at a live table: the caller selects the faction pair; this loads its history and sends what the viewer writes. */
export function ConnectedConversationPanel({ client, peerId }: Readonly<{ client: TableSession; peerId: string }>) {
  const { conversations: view, table } = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  /* Only at the table or in a recall does every faction write; the tokens follow the table's snapshot, not every clock tick. */
  const shared = peerId === TABLE_CONVERSATION || isRecallConversation(peerId);
  const snapshot = table?.snapshot;
  const senders = useMemo(
    () => (shared ? senderTokens(view.context, snapshot) : null),
    [shared, view.context, snapshot]
  );
  const mentions = useMemo(
    () =>
      senders
        ? tableMentions(
            table,
            senders,
            view.context?.peers.map((peer) => peer.id)
          )
        : [],
    [senders, table, view.context]
  );
  const panels = useContext(CompassPanelsContext);
  const page = view.pages[peerId];
  useEffect(() => {
    if (view.online && !page) {
      client.conversations.load({ peerId });
    }
  }, [client, peerId, page, view.online]);
  const summary = view.summaries.find((entry) => entry.peerId === peerId);
  const latest = page?.entries.at(-1)?.sequence ?? 0;
  return (
    <ConversationPanel
      peerId={peerId}
      factionId={view.context?.factionId}
      online={view.online}
      page={page}
      pending={view.pending.filter((entry) => entry.request.peerId === peerId)}
      senders={senders}
      unread={Boolean(summary?.unread) && latest === summary?.latest}
      drafts={client.conversations.drafts}
      onLoad={(before) => client.conversations.load({ peerId, before })}
      onRead={(through) => client.conversations.read({ peerId, through })}
      onRetry={client.conversations.retry}
      onSubmit={(text) => client.conversations.submit({ peerId, text })}
      spectating={view.context?.spectating === true}
      cleared={client.conversations.clearedThrough(peerId) > 0}
      /* The room decides by its live stage, which the conversations follow even while the viewer looks back at a past step. */
      announced={!shared && view.context?.announced === true}
      mentions={mentions}
      /* Only the table's chat has the seats' panels beside it; a recall shows only the viewer's own, and a spectator has no chat with a seat. */
      onMentionInfo={peerId === TABLE_CONVERSATION ? panels?.factionInfo : undefined}
      onMentionChat={peerId === TABLE_CONVERSATION && !view.context?.spectating ? panels?.chat : undefined}
    />
  );
}

/** The chat with a seat's player, or the table's, while the viewer may talk there. */
export function ConnectedPlayerChat({
  client,
  table,
  seat,
}: Readonly<{ client: TableSession; table: TableProjection; seat: string }>) {
  const { conversations } = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const peerId = seat === TABLE_CONVERSATION ? TABLE_CONVERSATION : seatFaction(table, seat);
  const context = conversations.context;
  if (!context || !peerId || !client.conversations.reaches(peerId)) {
    return null;
  }
  return <ConnectedConversationPanel key={`${context.factionId}:${peerId}`} client={client} peerId={peerId} />;
}

/** The eraser for a seat's chat, or the table's, while it has messages the viewer has not cleared. */
export function ConnectedClearChat({
  client,
  table,
  seat,
}: Readonly<{ client: TableSession; table: TableProjection; seat: string }>) {
  const { conversations } = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  /* A clear that could not go out (the table is resyncing) gives back a fresh eraser, ready for another hold. */
  const [attempt, setAttempt] = useState(0);
  const peerId = seat === TABLE_CONVERSATION ? TABLE_CONVERSATION : seatFaction(table, seat);
  const summary = conversations.summaries.find((entry) => entry.peerId === peerId);
  /* A chat left with only an erase notice has nothing more to erase. */
  const shown = conversations.pages[peerId ?? '']?.entries.some((entry) => !entry.erased);
  if (
    !peerId ||
    !conversations.online ||
    conversations.context?.spectating ||
    !summary ||
    summary.latest <= summary.cleared ||
    shown === false
  ) {
    return null;
  }
  const clear = () => {
    if (client.conversations.clearChat({ peerId }) === undefined) {
      setAttempt((previous) => previous + 1);
    }
  };
  return (
    <ClearChatAction
      key={attempt}
      onClear={clear}
      forBoth={peerId !== TABLE_CONVERSATION && !isRecallConversation(peerId)}
    />
  );
}

/** Every conversation while the table is out of reach, one at a time. */
export function OfflineConversations({ client }: Readonly<{ client: TableSession }>) {
  const { conversations: view } = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const [selected, setSelected] = useState<string | null>(null);
  /* A spectator reads only the table's chat. */
  const peers = view.context
    ? [...(view.context.spectating ? [] : view.context.peers), { id: TABLE_CONVERSATION, name: 'Table' }]
    : [];
  const peerId = peers.find((peer) => peer.id === selected)?.id ?? peers[0]?.id;
  if (!peerId) {
    return null;
  }
  return (
    <Stack gap="sm" w="min(36rem, 90vw)" h="70vh" style={{ overflow: 'hidden' }}>
      <ControlBlock
        title="Conversation"
        input={(fieldProps) => (
          <Select
            {...fieldProps}
            value={peerId}
            onChange={setSelected}
            data={peers.map((peer) => ({ value: peer.id, label: peer.name }))}
          />
        )}
      />
      <ConnectedConversationPanel key={`${view.context?.factionId}:${peerId}`} client={client} peerId={peerId} />
    </Stack>
  );
}
