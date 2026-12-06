import type { ConversationMessage } from '@shared/play/conversations';

import { STORYBOOK_NOW } from '../../../db/storybook/protocol';
import { productRoster, SIX } from '../../../routes/_app/play/productRoster.stories.fixture';

export function conversationPair() {
  const { seats } = productRoster();
  return { factionId: seats[1]!.faction.id, peerId: seats[0]!.faction.id };
}

export function conversationMessages(): ConversationMessage[] {
  const { peerId } = conversationPair();
  return Array.from({ length: 55 }, (_, index) => ({
    sequence: index + 1,
    requestId: `saved-${index}`,
    senderFactionId: peerId,
    author: SIX[0]!.name,
    text: index === 54 ? 'Shall we keep the southern route open?' : `Earlier plan ${index + 1}`,
    savedAt: STORYBOOK_NOW - (55 - index) * 60_000,
  }));
}

/* Table talk from several factions, each message by the player in that faction's seat. */
export function tableMessages(): ConversationMessage[] {
  const { seats } = productRoster();
  const lines = [
    [0, 'Who is bidding on this one?'],
    [2, 'Not me, I am saving for shipping.'],
    [3, 'I will take it for 3 if nobody else wants it.'],
    [0, 'Fine by me. Storm moves next, mind Imperial Basin.'],
    [4, 'Thanks for the warning.'],
  ] as const;
  return lines.map(([seat, text], index) => ({
    sequence: index + 1,
    requestId: `table-${index}`,
    senderFactionId: seats[seat]!.faction.id,
    author: SIX[seat]!.name,
    text,
    savedAt: STORYBOOK_NOW - (lines.length - index) * 60_000,
  }));
}
