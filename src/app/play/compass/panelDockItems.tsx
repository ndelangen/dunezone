import { TopicIcon } from '@ui/content/TopicIcon';
import { BookOpenText, Flag, Hourglass, Rewind } from 'lucide-react';
import type { ReactNode } from 'react';

import { PANEL_INFO } from '../panels/panelInfo';
import type { CompassTable } from './compassTable';
import { tilesOf } from './compassTiles';
import { DOCK_GROUPS } from './PanelDock';
import type { DockGroup, PanelDockItem } from './PanelDock';
import type { CompassPanel } from './panels';

/*
 * Which of the table's Panels stand in the dock, and how: its kind, and a glyph of its own where its topic's glyph is another Panel's too.
 * The table has already left out what the viewer cannot open (a spectator has no hand, most factions no Treachery tracker),
 * so the dock only orders what it is given.
 */

const ICON_SIZE = 18;

/* A Panel that shares its topic with another takes its own glyph here, so no two icons of the dock look alike. */
const OWN_ICON: Readonly<Record<string, ReactNode>> = {
  stage: <Flag size={ICON_SIZE} />,
  [PANEL_INFO.settings.key]: <Hourglass size={ICON_SIZE} />,
  [PANEL_INFO.replay.key]: <Rewind size={ICON_SIZE} />,
  /* The Setup panel wears the open book on its instruction steps, so the Ruleset's book carries its lines. */
  [PANEL_INFO.ruleset.key]: <BookOpenText size={ICON_SIZE} />,
};

const GROUP_OF: Readonly<Record<string, DockGroup>> = {
  [PANEL_INFO.hand.key]: 'yours',
  [PANEL_INFO.sideTable.key]: 'yours',
  [PANEL_INFO.treacheryTracker.key]: 'yours',
  [PANEL_INFO.battlePlan.key]: 'yours',
  'recall-chat': 'players',
  [PANEL_INFO.factionInfo.key]: 'players',
  [PANEL_INFO.seats.key]: 'players',
  [PANEL_INFO.alliances.key]: 'players',
  [PANEL_INFO.logs.key]: 'history',
  [PANEL_INFO.review.key]: 'history',
  'recall-history': 'history',
  [PANEL_INFO.replay.key]: 'history',
};

/*
 * The chats are the chat bar's tokens, the cheat sheet is the bar's key button and ?, and the bug report and the feedback are the game menu's;
 * none is a Panel to discover here.
 */
const ELSEWHERE: ReadonlySet<string> = new Set([
  PANEL_INFO.tableChat.key,
  PANEL_INFO.shortcuts.key,
  PANEL_INFO.feedback.key,
  'report-bug',
]);

function docked(panel: CompassPanel) {
  return !panel.player && !ELSEWHERE.has(panel.key);
}

/* What an icon counts, and what the count is of, which its hover text says. */
type Waiting = Readonly<{ badge?: number; note?: string }>;

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/* Seats & spectators counts what waits on the table there: the spectators asking for a seat, and each removal vote still running. */
function seatsWaiting(table: CompassTable | null): Waiting {
  const requests = table?.seatRequests ?? 0;
  const votes = table?.removalVotes ?? 0;
  const note = [
    requests > 0 && counted(requests, 'seat request', 'seat requests'),
    votes > 0 && counted(votes, 'removal vote running', 'removal votes running'),
  ].filter(Boolean);
  return { badge: requests + votes, note: note.join(', ') };
}

function waitingOf(key: string, table: CompassTable | null, handChanged: number): Waiting {
  switch (key) {
    case PANEL_INFO.hand.key:
      return { badge: handChanged, note: `${handChanged} changed since you last looked` };
    case 'recall-chat':
      return { badge: table?.recall?.chat?.unread };
    case PANEL_INFO.alliances.key: {
      const offers = table?.allianceOffers ?? 0;
      return { badge: offers, note: counted(offers, 'alliance offer for you', 'alliance offers for you') };
    }
    case PANEL_INFO.seats.key:
      return seatsWaiting(table);
    default:
      return {};
  }
}

/**
 * The dock's icons from the Panels the table has right now: grouped by kind, each with its key, its count and whether it is open.
 * `handChanged` is how many pieces of the hand changed since the viewer last had its Panel open (handChanges.ts).
 */
export function dockItemsOf(
  panels: readonly CompassPanel[],
  table: CompassTable | null,
  isOpen: (key: string) => boolean,
  handChanged = 0
): PanelDockItem[] {
  /* A letter opens whatever its compass arm leads to now, so the letters are read from the arms. */
  const letters = new Map<string, string>(
    Object.values(tilesOf(panels, table)).flatMap((tile) =>
      tile.panel && !tile.disabled && !tile.hidden ? [[tile.panel.key, tile.shortcut] as const] : []
    )
  );
  const items = panels.filter(docked).map((panel): PanelDockItem => {
    const shortcut = letters.get(panel.key);
    const { badge, note } = waitingOf(panel.key, table, handChanged);
    return {
      key: panel.key,
      label: panel.label,
      group: GROUP_OF[panel.key] ?? 'table',
      icon: OWN_ICON[panel.key] ?? <TopicIcon topic={panel.topic} size={ICON_SIZE} />,
      ...(shortcut ? { shortcut } : {}),
      ...(badge ? { badge, ...(note ? { note } : {}) } : {}),
      open: isOpen(panel.key),
    };
  });
  /* A stable sort: within a kind the Panels keep the table's own order. */
  return items.sort((a, b) => DOCK_GROUPS.indexOf(a.group) - DOCK_GROUPS.indexOf(b.group));
}
