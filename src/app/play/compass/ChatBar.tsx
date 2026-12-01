import { Tooltip } from '@mantine/core';
import { Kbd } from '@ui/content/Kbd';
import clsx from 'clsx';
import { Keyboard, MessagesSquare } from 'lucide-react';
import { lazy, memo, Suspense, useContext, useRef } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import { useOwnFactionArrival } from '../seats/OwnFaction';
import { BarCameraContext } from '../table/cameraToggleVariant';
import { OptionalChunkBoundary } from '../table/OptionalChunkBoundary';
import styles from './ChatBar.module.css';
import base from './CompassControls.module.css';
import { CompassTableContext } from './compassTable';
import type { CompassPlayer } from './compassTable';
import { chattable, FACTION_INFO, KEYBOARD_SHORTCUTS } from './panels';
import { PlayerToken } from './PlayerToken';
import { SHORTCUTS } from './shortcuts';
import { useShortcutsButton } from './shortcutsButton';

/* Only a game that announces private messages draws whisper threads, so their code loads only there. */
const WhisperThreads = lazy(() => import('./WhisperThreads').then((module) => ({ default: module.WhisperThreads })));

/*
 * The bar at the bottom of the table: the keyboard shortcuts button, the viewer's own token, the Controls button that opens
 * the compass, and a token for each chat.
 */

type ChatBarProps = Readonly<{
  inert: boolean;
  /** Whether the table has a Hand & spice panel yet, which the own token opens; before it, the token opens the viewer's Faction info. */
  hasHand: boolean;
  /** Shows or hides the keyboard shortcuts cheat sheet; absent when the table has none, and the key button with it. */
  onToggleShortcuts?: (() => void) | undefined;
  /** Whether a panel is open anywhere, so its token shows pressed. */
  isOpen: (key: string, seat?: string) => boolean;
  onOpenCompass: () => void;
  /** Opens a panel, the faction information on the seat given. */
  onShow: (key: string, seat?: string) => void;
}>;

/* The words that name a chat token, joined for its accessible name and its tip. */
function words(...parts: (string | null | false | 0 | undefined)[]) {
  return parts.filter(Boolean);
}

export function ChatBar({ inert, hasHand, onToggleShortcuts, isOpen, onOpenCompass, onShow }: ChatBarProps) {
  const table = useContext(CompassTableContext);
  /* The other players to talk to, and the viewer too while a removal vote stands against them. */
  const recall = table?.recall;
  const others = recall ? [] : (table?.players.filter((player) => !player.own || player.vote) ?? []);
  const tableChat = recall ? recall.chat : table?.tableChat;
  const chatKey = recall ? 'recall-chat' : 'table-chat';
  const chatLabel = recall ? 'Recall chat' : 'Table chat';
  const own = table?.players.find((player) => player.own);
  const shortcutsButton = useShortcutsButton();
  /*
   * The viewer's token stands in the bar from the deal on, pulsing as a faction is dealt to them (#2987).
   * Before there is a hand it opens their Faction info; a recall has no Faction info, so there it waits for the recalled hand as before.
   */
  const { arrival } = useOwnFactionArrival();
  const motion = useMotionAllowed();
  const ownToken = own?.factionName && (hasHand || !recall) ? own : undefined;
  const bar = useRef<HTMLDivElement>(null);
  /* A camera toggle that stands in the bar, at either end (#3045's trial); none unless the table hands one over. */
  const camera = useContext(BarCameraContext);
  return (
    <div ref={bar} className={styles.bar} inert={inert} data-hides-cursor data-compass-bar>
      {table?.whispers && !recall && (
        <OptionalChunkBoundary fallback={null}>
          <Suspense fallback={null}>
            <WhisperThreads bar={bar} players={table.players} subscribe={table.whispers} />
          </Suspense>
        </OptionalChunkBoundary>
      )}
      {camera.start}
      {onToggleShortcuts && shortcutsButton && (
        <ShortcutsButton open={isOpen(KEYBOARD_SHORTCUTS)} onToggle={onToggleShortcuts} />
      )}
      {ownToken && (
        <OwnToken
          player={ownToken}
          label={hasHand ? (recall ? 'Your recalled hand' : 'Hand & spice') : 'Faction info'}
          open={hasHand ? isOpen('hand') : isOpen(FACTION_INFO, ownToken.seat)}
          hasHand={hasHand}
          onShow={onShow}
          pulse={motion ? arrival : 0}
        />
      )}
      <button type="button" className={styles.launcher} data-compass-launcher onClick={onOpenCompass}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className={base.glyph}>
          <circle cx="12" cy="12" r="8" />
          <path d="m12 7 2 5-2 5-2-5z" />
        </svg>
        Controls
        <Kbd>Space</Kbd>
      </button>
      {(tableChat || others.length > 0) && (
        <nav className={styles.chats} aria-label="Chats">
          {tableChat && (
            <GroupChatToken
              label={chatLabel}
              unread={tableChat.unread}
              open={isOpen(chatKey)}
              chatKey={chatKey}
              onShow={onShow}
            />
          )}
          {/* A token opens the chat with its player, or their faction's information when there is no chat to have. */}
          {others.map((player) => (
            <ChatToken
              key={player.seat}
              player={player}
              open={chattable(player) ? isOpen(`player:${player.seat}`) : isOpen(FACTION_INFO, player.seat)}
              onShow={onShow}
            />
          ))}
        </nav>
      )}
      {camera.end}
    </div>
  );
}

/* The viewer's own faction, which opens their Hand & spice as H does; a spectator has no seat and no token. */
const OwnToken = memo(function OwnToken({
  player,
  label,
  open,
  hasHand,
  onShow,
  pulse = 0,
}: Readonly<{
  player: CompassPlayer;
  label: string;
  open: boolean;
  /** Whether it opens the Hand & spice; before there is a hand, it opens the viewer's Faction info. */
  hasHand: boolean;
  onShow: ChatBarProps['onShow'];
  /** Which faction arrival the ring pulses for; 0 for none. A new one restarts the ring, never the button, so focus stays. */
  pulse?: number;
}>) {
  const onOpen = () => (hasHand ? onShow('hand') : onShow(FACTION_INFO, player.seat));
  return (
    <Tooltip label={`You are playing as ${player.factionName}`} events={{ hover: true, focus: true, touch: false }}>
      <button
        type="button"
        className={clsx(styles.chat, styles.own)}
        aria-pressed={open}
        aria-label={`${label}, you are playing as ${player.factionName}`}
        data-own-token
        data-whisper-seat={player.seat}
        onClick={onOpen}
      >
        <PlayerToken player={player} size={34} />
        {pulse > 0 && <span key={pulse} className={styles.pulse} data-own-pulse aria-hidden />}
      </button>
    </Tooltip>
  );
});

/* The keyboard shortcuts cheat sheet, shown and hidden as ? does; the game menu takes the button off the bar. */
function ShortcutsButton({ open, onToggle }: Readonly<{ open: boolean; onToggle: () => void }>) {
  return (
    <Tooltip label={`Keyboard shortcuts · ${SHORTCUTS.help}`} events={{ hover: true, focus: true, touch: false }}>
      <button
        type="button"
        className={clsx(styles.chat, styles.own, styles.keys)}
        aria-pressed={open}
        aria-label="Keyboard shortcuts"
        aria-keyshortcuts={SHORTCUTS.help}
        data-shortcuts-button
        onClick={onToggle}
      >
        <Keyboard size={20} aria-hidden />
      </button>
    </Tooltip>
  );
}

const GroupChatToken = memo(function GroupChatToken({
  label,
  unread,
  open,
  chatKey,
  onShow,
}: Readonly<{ label: string; unread: number; open: boolean; chatKey: string; onShow: ChatBarProps['onShow'] }>) {
  const onOpen = () => onShow(chatKey);
  return (
    <Tooltip label={`${label} · Space →`} events={{ hover: true, focus: true, touch: false }}>
      <button
        type="button"
        className={styles.chat}
        aria-pressed={open}
        aria-label={words(label, unread && `${unread} unread`).join(', ')}
        onClick={onOpen}
      >
        <span className={clsx(styles.token, styles.planet)}>
          <MessagesSquare size={17} />
        </span>
        {unread > 0 && <span className={styles.badge}>{unread}</span>}
      </button>
    </Tooltip>
  );
});

/* What waits on a player, said with their name: a vote to remove them, or a request for their empty seat. */
function waiting(player: CompassPlayer) {
  if (player.vote) {
    return 'removal vote';
  }
  return player.attention ? 'seat request' : null;
}

/* The bar re-renders with every table update; a token whose player, state and opener stay the same skips it. */
const ChatToken = memo(function ChatToken({
  player,
  open,
  onShow,
}: Readonly<{ player: CompassPlayer; open: boolean; onShow: ChatBarProps['onShow'] }>) {
  const reason = waiting(player);
  const onOpen = () => (chattable(player) ? onShow(`player:${player.seat}`) : onShow(FACTION_INFO, player.seat));
  return (
    <Tooltip
      label={words(player.name, player.factionName, reason, player.ally && 'ally · Space → →').join(' · ')}
      events={{ hover: true, focus: true, touch: false }}
    >
      <button
        type="button"
        className={styles.chat}
        aria-pressed={open}
        aria-label={words(player.name, player.factionName, reason, player.unread && `${player.unread} unread`).join(
          ', '
        )}
        data-ally={player.ally || undefined}
        data-whisper-seat={player.seat}
        onClick={onOpen}
      >
        <PlayerToken player={player} />
        {player.unread > 0 && <span className={styles.badge}>{player.unread}</span>}
        {player.attention && <span className={styles.attention} data-attention aria-hidden="true" />}
      </button>
    </Tooltip>
  );
});
