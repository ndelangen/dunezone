import preview from '@sb/preview';
import type { Decorator } from '@storybook/tanstack-react';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { expect, fn } from 'storybook/test';

import { PANEL_INFO } from '../panels/panelInfo';
import type { PanelInfo } from '../panels/panelInfo';
import compass from './CompassControls.module.css';
import type { CompassTable } from './compassTable';
import { PanelDock } from './PanelDock';
import { dockItemsOf } from './panelDockItems';
import type { CompassPanel } from './panels';
import '../table/dune-play.css';

/*
 * The Panel dock on its own (#3051): the pill on the table's dark ground, without the table, the chat bar or any Panel.
 * Each story shows one thing an icon can say: a count of what waits behind it, or that its Panel is open.
 * The icons are the ones a seated player has mid-play, built as the table builds them.
 */

const entry = (info: PanelInfo, label = info.label): CompassPanel => ({
  ...info,
  label,
  group: '',
  content: null,
  layout: 'stack',
});

/* A seated player's Panels mid-play; the Hand's Panel is named for the spice it also holds, as at the table. */
const PANELS = [
  entry(PANEL_INFO.hand, 'Hand & spice'),
  entry(PANEL_INFO.sideTable),
  entry(PANEL_INFO.inventory),
  entry(PANEL_INFO.tints),
  entry(PANEL_INFO.ruleset),
  entry(PANEL_INFO.factionInfo),
  entry(PANEL_INFO.seats),
  entry(PANEL_INFO.alliances),
  entry(PANEL_INFO.logs),
  entry(PANEL_INFO.review),
];

const TABLE: CompassTable = {
  players: [],
  tableChat: null,
  chat: () => null,
  factionInfo: () => null,
  nextPhase: null,
  token: null,
};

/* The dock's icons for a table, with any Panel that is open and the hand's changes not yet seen. */
function items(table: Partial<CompassTable> = {}, open: string | null = null, handChanged = 0) {
  return dockItemsOf(PANELS, { ...TABLE, ...table }, (key) => key === open, handChanged);
}

const ground: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div className="dune-play-shell" style={{ height: '100vh' }}>
      <div className={compass.root}>
        <Story />
      </div>
    </div>
  </DarkSchemeIsland>
);

const meta = preview.meta({
  title: 'Play/Panel dock alone',
  component: PanelDock,
  decorators: [ground],
  parameters: { layout: 'fullscreen' },
  args: { items: items(), onToggle: fn() },
});

/** Nothing waits and nothing is open: every glyph is dim, and none carries a count. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Hand & spice' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Show Seats & spectators' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Show Ruleset' })).toBeVisible();
  },
});

/** Three pieces of the hand changed while its Panel was shut: the Hand's icon counts them until the Panel is opened. */
export const HandChanged = meta.story({
  args: { items: items({}, null, 3) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Hand & spice, 3' })).toBeVisible();
  },
});

/** Two factions offer the viewer an alliance: the Alliances icon counts the offers waiting on an answer. */
export const AllianceOffers = meta.story({
  args: { items: items({ allianceOffers: 2 }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Alliances, 2' })).toBeVisible();
  },
});

/** A spectator asks for a seat: the Seats & spectators icon counts the request. */
export const SeatRequested = meta.story({
  args: { items: items({ seatRequests: 1 }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Seats & spectators, 1' })).toBeVisible();
  },
});

/** A removal vote is running: the Seats & spectators icon counts it while it runs, and its hover text says so. */
export const RemovalVoteRunning = meta.story({
  args: { items: items({ removalVotes: 1 }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Seats & spectators, 1' })).toBeVisible();
  },
});

/** The Logs Panel is open: its glyph turns sand, with no tile around it, and the icons beside it stay dim. */
export const OpenIcon = meta.story({
  args: { items: items({}, PANEL_INFO.logs.key) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show Logs' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('button', { name: 'Show Alliances' })).toHaveAttribute('aria-pressed', 'false');
  },
});
