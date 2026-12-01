import { TopicIcon } from '@ui/content/TopicIcon';
import { Flag, History, Hourglass, Rewind } from 'lucide-react';
import type { ReactNode } from 'react';

import { PANEL_INFO } from '../panels/panelInfo';
import type { CompassTable } from './compassTable';
import { tilesOf } from './compassTiles';
import { DOCK_GROUPS } from './PanelDock';
import type { DockGroup, PanelDockItem } from './PanelDock';
import { KEYBOARD_SHORTCUTS } from './panels';
import type { CompassPanel } from './panels';
import { SHORTCUTS } from './shortcuts';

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
  [PANEL_INFO.battles.key]: <History size={ICON_SIZE} />,
  [PANEL_INFO.replay.key]: <Rewind size={ICON_SIZE} />,
};

const GROUP_OF: Readonly<Record<string, DockGroup>> = {
  [PANEL_INFO.hand.key]: 'yours',
  [PANEL_INFO.sideTable.key]: 'yours',
  [PANEL_INFO.treacheryTracker.key]: 'yours',
  [PANEL_INFO.battlePlan.key]: 'yours',
  [PANEL_INFO.tableChat.key]: 'players',
  'recall-chat': 'players',
  [PANEL_INFO.factionInfo.key]: 'players',
  [PANEL_INFO.seats.key]: 'players',
  [PANEL_INFO.alliances.key]: 'players',
  [PANEL_INFO.gameLog.key]: 'history',
  [PANEL_INFO.audit.key]: 'history',
  [PANEL_INFO.battles.key]: 'history',
  [PANEL_INFO.transfers.key]: 'history',
  [PANEL_INFO.review.key]: 'history',
  'recall-history': 'history',
  [PANEL_INFO.replay.key]: 'history',
  [PANEL_INFO.shortcuts.key]: 'history',
};

/* A chat with one player is the chat bar's token, and the bug report is the game menu's; neither is a Panel to discover here. */
function docked(panel: CompassPanel) {
  return !panel.player && panel.key !== 'report-bug';
}

function badgeOf(key: string, table: CompassTable | null) {
  switch (key) {
    case PANEL_INFO.hand.key:
      return table?.handCount;
    case PANEL_INFO.tableChat.key:
      return table?.tableChat?.unread;
    case 'recall-chat':
      return table?.recall?.chat?.unread;
    case PANEL_INFO.seats.key:
      return table?.seatRequests;
    default:
      return undefined;
  }
}

/** The dock's icons from the Panels the table has right now: grouped by kind, each with its key, its count and whether it is open. */
export function dockItemsOf(
  panels: readonly CompassPanel[],
  table: CompassTable | null,
  isOpen: (key: string) => boolean
): PanelDockItem[] {
  /* A letter opens whatever its compass arm leads to now, so the letters are read from the arms. */
  const letters = new Map<string, string>(
    Object.values(tilesOf(panels, table)).flatMap((tile) =>
      tile.panel && !tile.disabled && !tile.hidden ? [[tile.panel.key, tile.shortcut] as const] : []
    )
  );
  letters.set(KEYBOARD_SHORTCUTS, SHORTCUTS.help);
  const items = panels.filter(docked).map((panel): PanelDockItem => {
    const shortcut = letters.get(panel.key);
    const badge = badgeOf(panel.key, table);
    return {
      key: panel.key,
      label: panel.label,
      group: GROUP_OF[panel.key] ?? 'table',
      icon: OWN_ICON[panel.key] ?? <TopicIcon topic={panel.topic} size={ICON_SIZE} />,
      ...(shortcut ? { shortcut } : {}),
      ...(badge ? { badge } : {}),
      open: isOpen(panel.key),
    };
  });
  /* A stable sort: within a kind the Panels keep the table's own order. */
  return items.sort((a, b) => DOCK_GROUPS.indexOf(a.group) - DOCK_GROUPS.indexOf(b.group));
}
