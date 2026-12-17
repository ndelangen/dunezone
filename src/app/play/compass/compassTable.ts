import { createContext } from 'react';
import type { ReactNode } from 'react';

import type { TablePanel } from '../table/GameTable';
import type { HandFace } from './handChanges';

/** One player as the compass's chat bar, tiles, chat panels and faction information see them. */
export type CompassPlayer = Readonly<{
  seat: string;
  name: string;
  factionName: string | null;
  token: string | null;
  /** The faction's colour, which a whisper thread from this seat is drawn in; absent before a faction is dealt. */
  color?: string;
  unread: number;
  own: boolean;
  canConverse: boolean;
  attention: boolean;
  ally: boolean;
  /** The removal vote standing against them, if any. */
  vote?: string;
}>;

/** One whisper notice: the seat whose player wrote a private message, and the seat whose player it went to; `key` tells notices apart. */
export type Whisper = Readonly<{ key: number; from: string; to: string }>;

/** What the hosted table hands the compass: the players, the table's chat, a chat with one player, one seat's faction, and the phase step. */
export type CompassTable = Readonly<{
  /** The shared recall's panels, separate from the normal personal layout. */
  recall?: Readonly<{
    id: string;
    context: string;
    loading: boolean;
    /** Whether the loading checkpoint follows one already shown, which stays drawn meanwhile. */
    stepping?: boolean;
    /** Whether the viewer holds a seat, so recall holds their actions; an observer has none to hold. */
    seated: boolean;
    panels: readonly TablePanel[];
    chat?: Readonly<{ unread: number }>;
  }>;

  players: readonly CompassPlayer[];
  tableChat: Readonly<{ unread: number }> | null;
  /** The viewer's hand at the live table, piece by piece, so the Panel dock can count what changed in it; absent without a hand, and while a past table shows. */
  hand?: readonly HandFace[];
  /** How many alliance offers wait on the viewer's answer. */
  allianceOffers?: number;
  /** How many removal votes are running at the table. */
  removalVotes?: number;
  /** The chat with a seat's player, or the table's. */
  chat: (seat: string) => ReactNode;
  /** A seat's faction information, with any vote against its player and any request for the seat. */
  factionInfo: (seat: string) => ReactNode;
  /** The eraser in the title bar of a seat's chat, or the table's; null while it has nothing to clear. */
  clearChat?: (seat: string) => ReactNode;
  /** Clears every chat: the table's from the viewer's own view, each private chat for both players; null while none has a message to clear. */
  clearChats?: (() => void) | null;
  /** Explicit Discord mentions for the occupied seats the viewer may nudge. */
  nudge?: Readonly<{ targets: readonly CompassPlayer[]; send: (seat: string) => void }> | null;
  /** Steps to the next phase; null while the header's Next phase button would be disabled, or the stage has none. */
  nextPhase: (() => void) | null;
  /** The Spice blow command: every face-up spice card on the table places its spice; null while there is none or the viewer cannot act. */
  spiceBlow?: (() => void) | null;
  /** The viewer's own faction token on the table: which side shows, turning it over, and whether the Bidding phase is on; null without a seat or a token. */
  token: Readonly<{ faceUp: boolean; flip: () => void; inBidding?: boolean }> | null;
  /** The bidder's raise by one, lowering (null unless the viewer raised this turn) and pass, while it points at the viewer. */
  bidding?: Readonly<{ raise: () => void; lower: (() => void) | null; pass: () => void }> | null;
  /** How many spectators' requests for a seat wait on the viewer's approval; while any do, the compass's top arm leads to Seats & spectators. */
  seatRequests?: number;
  /**
   * Hears each whisper notice as it arrives, by seat, in a game that announces private messages;
   * the bar draws a thread from the writer's token to the reader's.
   * Absent where the table has none to hear.
   */
  whispers?: (listener: (whisper: Whisper) => void) => () => void;
  /** The viewer's own faction while the live table deals, trades and sets up factions (Trading and Setup), when it is news (#2987); null otherwise. */
  dealt?: string | null;
}>;

export const CompassTableContext = createContext<CompassTable | null>(null);
