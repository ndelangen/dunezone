import type { TablePanel } from '../table/GameTable';
import {
  ALLIANCES_GUIDANCE,
  BATTLE_PLAN_GUIDANCE,
  FACTION_INFO_GUIDANCE,
  AUDIT_LOG_GUIDANCE,
  GAME_LENGTH_GUIDANCE,
  GAME_LOG_GUIDANCE,
  LOGS_GUIDANCE,
  HAND_GUIDANCE,
  HIDDEN_ZONE_GUIDANCE,
  PLAYER_CONVERSATION_GUIDANCE,
  REPLAY_GUIDANCE,
  SEATS_GUIDANCE,
  RESULT_GUIDANCE,
  RULESET_GUIDANCE,
  SHARED_INVENTORY_GUIDANCE,
  SPICE_GUIDANCE,
  TABLE_CONVERSATION_GUIDANCE,
  TINTS_GUIDANCE,
} from './panelGuidance';

/* Mentat recall is one panel whose guidance depends on whether the game is finished. */
const REVIEW_PANEL = { key: 'review', label: 'Mentat recall', topic: 'turn' } as const;

/** What a panel says about itself, apart from its content: its key, name, glyph and guidance. */
export type PanelInfo = Omit<TablePanel, 'content' | 'panels' | 'actions'>;

/*
 * Each panel's entry, once: the table installs it from here, and its stories frame the panel with the same entry.
 * A panel whose guidance depends on the table (Setup, Battle plan) adds that where it installs the panel.
 */
export const PANEL_INFO = {
  alliances: { key: 'alliances', label: 'Alliances', topic: 'alliance', ...ALLIANCES_GUIDANCE },
  seats: {
    key: 'seats',
    label: 'Seats & spectators',
    topic: 'groups',
    keywords: 'spectators observers watching join request seat approve removal vote remove ban',
    ...SEATS_GUIDANCE,
  },
  tints: { key: 'tints', label: 'Territory tints', topic: 'tints', ...TINTS_GUIDANCE },
  settings: { key: 'settings', label: 'Settings', topic: 'controls', ...GAME_LENGTH_GUIDANCE },
  /* The one Panel the four logs below share; each of them is a log it can be opened at, and its own key names it there. */
  logs: {
    key: 'logs',
    label: 'Logs',
    topic: 'log',
    keywords: 'history records',
    ...LOGS_GUIDANCE,
  },
  gameLog: { key: 'game-log', label: 'Game log', topic: 'game', ...GAME_LOG_GUIDANCE },
  audit: { key: 'audit', label: 'Audit', topic: 'audit', ...AUDIT_LOG_GUIDANCE },
  battlePlan: { key: 'battle', label: 'Battle plan', topic: 'battle', ...BATTLE_PLAN_GUIDANCE },
  battles: {
    key: 'battles',
    label: 'Battles',
    topic: 'battle',
    description: 'Agreed battle results and revealed plans.',
  },
  transfers: {
    key: 'transfers',
    label: 'Spice transfers',
    topic: 'spice',
    description: 'Public spice transfers, newest first.',
  },
  result: { key: 'result', label: 'Result', topic: 'result', ...RESULT_GUIDANCE },
  replay: { key: 'replay', label: 'Replay', topic: 'turn', ...REPLAY_GUIDANCE },
  review: {
    ...REVIEW_PANEL,
    description:
      'Ask the table to look back at a recent checkpoint together. It starts when a majority of the players agree; everyone sees the same board and nothing can be moved or peeked at until play resumes.',
  },
  /* Once the game is finished, the same panel starts a recall of any checkpoint without a vote. */
  finishedReview: {
    ...REVIEW_PANEL,
    description:
      'Look back over the finished game together. Any player can start a recall of any checkpoint without a vote; everyone sees the same board.',
  },
  /* The game box was the Shared table inventory; its old name still finds it in the Compass. */
  inventory: {
    key: 'shared',
    label: 'Game box',
    topic: 'assets',
    keywords: 'shared table inventory pieces tokens decks catalogue',
    ...SHARED_INVENTORY_GUIDANCE,
  },
  hand: { key: 'hand', label: 'Hand', topic: 'hand', ...HAND_GUIDANCE },
  sideTable: { key: 'hidden-zone', label: 'Private side-table', topic: 'hiddenZone', ...HIDDEN_ZONE_GUIDANCE },
  spice: { key: 'spice', label: 'Spice', topic: 'spice', ...SPICE_GUIDANCE },
  treacheryTracker: {
    key: 'treachery-tracker',
    label: 'Treachery tracker',
    topic: 'cards',
    description: 'Track the Treachery cards that come up for bid, and who holds them. Only you see it.',
  },
  tableChat: { key: 'table-chat', label: 'Table chat', topic: 'planet', ...TABLE_CONVERSATION_GUIDANCE },
  /* A chat with a player takes that player's name and seat; this is what every one of them shares. */
  playerChat: { key: 'player', label: 'Player', topic: 'factions', ...PLAYER_CONVERSATION_GUIDANCE },
  factionInfo: { key: 'faction-info', label: 'Faction info', topic: 'factions', ...FACTION_INFO_GUIDANCE },
  ruleset: {
    key: 'ruleset',
    label: 'Ruleset',
    topic: 'rulesets',
    /* The rail and the selected stop scroll on their own, so the Panel fills its frame. */
    fill: true,
    keywords: 'rules rulebook reference how to play phases revival dialing starting spice setup',
    ...RULESET_GUIDANCE,
  },
  /* General feedback only: a broken thing goes in the bug report, which the Panel leads to. */
  feedback: {
    key: 'feedback',
    label: 'Feedback to the developer',
    topic: 'feedback',
    tall: true,
    description: 'Ideas, praise and annoyances about Play. A bug goes in Report a bug instead.',
    keywords: 'send idea suggestion wish opinion contact',
  },
  shortcuts: {
    key: 'shortcuts',
    label: 'Keyboard shortcuts',
    topic: 'keyboard',
    description:
      'Every key the table answers to: the keys for right now first, then the whole keyboard, then every key by group. Point at a key for how to remember it. Press ? to show or hide this sheet.',
    keywords: 'keys hotkeys help cheat sheet',
  },
} as const satisfies Record<string, PanelInfo>;
