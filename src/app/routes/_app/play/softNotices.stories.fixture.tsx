import { idleBidding } from '@shared/play/bidding';
import { SPECTATOR_READER, TABLE_CONVERSATION } from '@shared/play/conversations';
import type { ConversationMessage } from '@shared/play/conversations';
import type { Vector3Tuple } from '@shared/play/model';
import { MOVEMENT_PHASE_ID } from '@shared/play/movement';
import { STANDARD_PHASES } from '@shared/play/phases';
import type { GameSnapshot } from '@shared/play/protocol';
import { removalThreshold } from '@shared/play/removal';
import { SPECTATOR_SEAT } from '@shared/play/schema';
import { territoryAtTable } from '@shared/play/territoryPlacement';
import type { Decorator } from '@storybook/tanstack-react';
import { useState } from 'react';
import { within } from 'storybook/test';

import { STORYBOOK_NOW } from '@db/storybook';
import { CameraLookContext, createCameraLook } from '@app/widgets/tabletop/cameraLook';

import { NoticeLifetime } from '../../../play/notices/noticeLifetime';
import { install } from './game.stories.fixture';
import { playingSnapshot, productTransport } from './product.stories.fixture';

/** The seat the soft notification stories watch from. */
const NOTICE_VIEWER = 'seat-2';

/* Who the room delivers table chat to: the viewer's faction, or the spectators. */
let live: { snapshot: GameSnapshot; transport: ReturnType<typeof productTransport>; reader?: string } | null = null;

/** Keeps every notice until the story is done with it, so a slow runner never loses one to its 6 s lifetime. */
export const holdNotices: Decorator = (Story) => (
  <NoticeLifetime value={Number.POSITIVE_INFINITY}>
    <Story />
  </NoticeLifetime>
);

/** A table in play for the viewer, which a story then changes as the room would, to raise a notice. */
export function noticeSetup(start?: (snapshot: GameSnapshot) => void) {
  return install(() => {
    const snapshot = playingSnapshot(NOTICE_VIEWER);
    start?.(snapshot);
    const transport = productTransport(NOTICE_VIEWER, snapshot);
    live = { snapshot, transport };
    return transport;
  });
}

/**
 * The same table in play watched by a spectator, who reads the table's chat (Norbert, 2026-12-12): `messages` are its history so far.
 */
export function spectatorSetup(start?: (snapshot: GameSnapshot) => void, messages: ConversationMessage[] = []) {
  return install(() => {
    const snapshot = playingSnapshot(SPECTATOR_SEAT);
    start?.(snapshot);
    const latest = messages.at(-1)?.sequence ?? 0;
    chatSequence = Math.max(chatSequence, latest);
    const transport = productTransport(SPECTATOR_SEAT, snapshot, {
      conversationMessages: messages,
      conversationSummaries: {
        factionId: SPECTATOR_READER,
        entries: [{ peerId: TABLE_CONVERSATION, latest, unread: 0, cleared: 0 }],
      },
    });
    live = { snapshot, transport, reader: SPECTATOR_READER };
    return transport;
  });
}

/** Waits until a spectator's table is on screen: with no buttons to play, its bar's Table chat token shows it. */
export async function spectatorTableShown(canvasElement: HTMLElement) {
  const page = within(canvasElement.ownerDocument.body);
  await page.findByRole('log', { name: 'Notifications' }, { timeout: 30_000 });
  await page.findByRole('button', { name: /^Table chat/ }, { timeout: 30_000 });
  return page;
}

/** Applies a change to the live table and sends it to the page as the room's next revision. */
export function changeTable(update: (snapshot: GameSnapshot) => void) {
  const { snapshot, transport } = live!;
  snapshot.revision += 1;
  update(snapshot);
  transport.deliver(transport.view(snapshot));
}

/** The viewer's faction at the story table. */
export function ownFaction(snapshot: GameSnapshot) {
  return snapshot.roster!.seats.find((seat) => seat.id === NOTICE_VIEWER)!.faction!;
}

/** Another seat's faction and its player, at the story table. */
export function otherSeat(snapshot: GameSnapshot) {
  const seat = snapshot.roster!.seats.find((entry) => entry.id !== NOTICE_VIEWER && entry.faction)!;
  const player = snapshot.controls!.players.find((entry) => entry.seat === seat.id)!;
  return { faction: seat.faction!, player: player.name };
}

/** A payment of 3 spice to the viewer from another seat's player, as the table records it; returns the giver's faction name. */
export function payViewer(snapshot: GameSnapshot) {
  const other = otherSeat(snapshot);
  snapshot.spiceTransfers = [
    ...(snapshot.spiceTransfers ?? []),
    {
      revision: snapshot.revision,
      kind: 'payment',
      actor: other.player,
      amount: 3,
      source: 'table',
      destination: ownFaction(snapshot).id,
      giver: other.faction.id,
    },
  ];
  return other.faction.name;
}

/** Opens the Bidding phase with the bidder pointing at the viewer's faction. */
export function biddingReachesViewer(snapshot: GameSnapshot) {
  snapshot.phase = (snapshot.phases ?? STANDARD_PHASES).findIndex((entry) => entry.id === 'bidding');
  snapshot.bidding = { ...idleBidding(), started: true, stage: 'open', round: 1, turn: ownFaction(snapshot).id };
}

/** Waits until the table is on screen, so the change a story makes next arrives as a change. */
export async function tableShown(canvasElement: HTMLElement) {
  const page = within(canvasElement.ownerDocument.body);
  await page.findByRole('log', { name: 'Notifications' }, { timeout: 30_000 });
  await page.findByRole('button', { name: 'Next phase' }, { timeout: 30_000 });
  return page;
}

/** The notification area, and whether the screen's edge glows for the viewer's turn. */
export function noticeLog(page: ReturnType<typeof within>) {
  const log = page.getByRole('log', { name: 'Notifications' });
  return {
    log: within(log),
    glowing: () => Boolean(log.querySelector('[data-glow]')),
    glow: () => log.querySelector('[data-glow]') as HTMLElement | null,
  };
}

/* Holds the edge glow at the height of its pulse, where it is fully lit, so a capture or a check sees it rather than a moment of its fade. */
export function holdGlowLit(glow: HTMLElement) {
  for (const animation of glow.getAnimations()) {
    animation.pause();
    animation.currentTime = 1000;
  }
}

let chatSequence = 0;

/**
 * Another faction writes in a conversation the viewer's faction is part of, as the room delivers it live: the table chat when `peerId` is '@table', else a private chat (named by its writer, as the viewer sees it).
 */
export async function writeToViewer(senderFactionId: string, text: string, peerId = TABLE_CONVERSATION) {
  const { snapshot, transport } = live!;
  await noticesListening();
  chatSequence += 1;
  transport.deliver({
    type: 'conversation-message',
    factionId: live!.reader ?? ownFaction(snapshot).id,
    peerId: peerId === TABLE_CONVERSATION ? peerId : senderFactionId,
    message: {
      sequence: chatSequence,
      requestId: `story-chat-${chatSequence}`,
      senderFactionId,
      author: 'Story player',
      text,
      savedAt: STORYBOOK_NOW,
    },
  });
}

/**
 * A whisper notice at the table, as the room delivers it live in a game that announces private messages: the faction `from` wrote privately to the faction `to`, and the table hears only that.
 */
export async function whisperAtTable(from: string, to: string) {
  const { snapshot, transport } = live!;
  await noticesListening();
  chatSequence += 1;
  transport.deliver({
    type: 'conversation-message',
    factionId: live!.reader ?? ownFaction(snapshot).id,
    peerId: TABLE_CONVERSATION,
    message: {
      sequence: chatSequence,
      requestId: `story-whisper-${chatSequence}`,
      senderFactionId: from,
      author: '',
      text: '',
      savedAt: STORYBOOK_NOW,
      whisperTo: to,
    },
  });
}

/** Every other seat's faction at the story table. */
export function otherFactions(snapshot: GameSnapshot) {
  return snapshot
    .roster!.seats.filter((seat) => seat.id !== NOTICE_VIEWER && seat.faction)
    .map((seat) => seat.faction!);
}

/** A favour asked in the table chat, naming the viewer's faction after an @. */
export function askViewer(snapshot: GameSnapshot) {
  return `@${ownFaction(snapshot).name} can you spare 3 spice for my shipment to Arrakeen? I will pay you back next turn.`;
}

/** The live story table, for a story that reads it after setup. */
export function liveSnapshot() {
  return live!.snapshot;
}

/** A spot on the board where the viewer's own pieces lie, in a territory where there is one. */
export function ownPiecesSpot(snapshot: GameSnapshot): Vector3Tuple {
  const own = ownFaction(snapshot).id;
  const pieces = snapshot.table.pieces.filter((piece) => piece.owner === own);
  const piece = pieces.find((candidate) => candidate.zoneId) ?? pieces[0];
  if (!piece) {
    throw new Error('The viewer has no pieces on the story table.');
  }
  return piece.position;
}

/* The notices hear chat messages and pings from the frame after they show; one sent before that is one nobody was there to hear. */
export function noticesListening() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/** Another seat's player pings the table at `position`, as the room relays a ping to everyone. */
export async function pingFromOtherSeat(position: Vector3Tuple) {
  const { snapshot, transport } = live!;
  await noticesListening();
  const seat = snapshot.roster!.seats.find((entry) => entry.id !== NOTICE_VIEWER && entry.faction)!;
  transport.deliver({
    type: 'ping',
    ping: {
      connectionId: 'story-pinger',
      viewerSeat: seat.id,
      displayName: 'Story pinger',
      color: '#5fa8d3',
      position,
    },
  });
  return seat.faction!.name;
}

/** Opens Shipment and Movement with the viewer's faction first to move. */
export function movementReachesViewer(snapshot: GameSnapshot) {
  const own = ownFaction(snapshot).id;
  snapshot.phase = (snapshot.phases ?? STANDARD_PHASES).findIndex((entry) => entry.id === MOVEMENT_PHASE_ID);
  snapshot.movement = { done: [], order: [own, ...otherFactions(snapshot).map((faction) => faction.id)] };
}

/* Where the stories' table was asked to look, newest last. */
let looks: Vector3Tuple[] = [];

/** Stands in for the table's camera look, so a story can see where a notice asked it to look; the table's own camera still follows. */
export const recordLooks: Decorator = (Story) => {
  const [look] = useState(() => {
    const own = createCameraLook();
    looks = [];
    return {
      lookAt: (spot: Vector3Tuple) => {
        looks.push(spot);
        own.lookAt(spot);
      },
      subscribe: own.subscribe,
    };
  });
  return (
    <CameraLookContext value={look}>
      <Story />
    </CameraLookContext>
  );
};

/** Where the stories' table was last asked to look. */
export const lastLook = () => looks.at(-1);

/** The territory the viewer's pieces lie in on the story table, as a ping there names it. */
export function ownPiecesTerritory(snapshot: GameSnapshot) {
  const name = territoryAtTable({ board: snapshot.board?.definition }, ownPiecesSpot(snapshot))?.name;
  if (!name) {
    throw new Error("The viewer's pieces lie in no territory on the story table.");
  }
  return name;
}

/** A toast's accessible name: its line, then the words quoted under it, matched whole. */
export function toastName(line: string, quote?: string) {
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escape(line)}${quote === undefined ? '' : `\\s*${escape(quote)}`}$`);
}

/** Another seat, by its id, its faction's name and its player's. */
export function otherSeatAt(snapshot: GameSnapshot, index = 0) {
  const seat = snapshot.roster!.seats.filter((entry) => entry.id !== NOTICE_VIEWER && entry.faction)[index]!;
  const player = snapshot.controls!.players.find((entry) => entry.seat === seat.id)!;
  return { seat: seat.id, faction: seat.faction!.name, player: player.name };
}

/** The table notes that `seat` loaded `name` into the game box, as it does when a player adds from the catalogue. */
export function loadIntoBox(snapshot: GameSnapshot, seat: string, name: string) {
  const controls = snapshot.controls!;
  controls.additions = [...controls.additions, { id: `spawn-${snapshot.revision}`, seat, name }];
}

/** The viewer's seat. */
export const noticeViewerSeat = NOTICE_VIEWER;

/** Gives up a seat, so a spectator has one to ask for; returns the seat. */
export function vacateSeat(snapshot: GameSnapshot) {
  const { seat } = otherSeatAt(snapshot, 1);
  const controls = snapshot.controls!;
  controls.seats = controls.seats.filter((entry) => entry !== seat);
  controls.players = controls.players.filter((entry) => entry.seat !== seat);
  return seat;
}

/** A spectator asks for the seat nobody holds. */
export function requestOpenSeat(snapshot: GameSnapshot, requesterName: string) {
  const controls = snapshot.controls!;
  const seat = snapshot.roster!.seats.find((entry) => !controls.seats.includes(entry.id))!.id;
  controls.seatRequests = [...controls.seatRequests, { id: `seat-request-${snapshot.revision}`, requesterName, seat }];
}

/** `starter` starts a vote to remove the player at `target`: their own Remove is cast with it, and nobody else has voted. Returns that player's name. */
export function startRemovalVote(snapshot: GameSnapshot, target: string, starter: string) {
  const players = snapshot.controls!.players;
  const removed = players.find((player) => player.seat === target)!;
  snapshot.removalVotes = [
    {
      id: `removal-vote-${snapshot.revision}`,
      target: { name: removed.name, seat: target },
      openedAt: STORYBOOK_NOW,
      threshold: removalThreshold(players.length),
      ballots: players
        .filter((player) => player.seat !== target)
        .map((player) => ({ name: player.name, seat: player.seat, choice: player.seat === starter ? 'remove' : null })),
    },
  ];
  return removed.name;
}
