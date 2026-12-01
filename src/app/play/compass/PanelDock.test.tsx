// @vitest-environment jsdom

import { MantineProvider } from '@mantine/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { stubMatchMedia } from '@ui/jsdom.test.fixture';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import type { CompassPlayer, CompassTable } from './compassTable';
import { dockTip, PanelDock } from './PanelDock';
import type { PanelDockItem } from './PanelDock';
import { dockItemsOf } from './panelDockItems';
import type { CompassPanel } from './panels';

beforeEach(stubMatchMedia);
afterEach(cleanup);

const panel = (key: string, extra: Partial<CompassPanel> = {}): CompassPanel => ({
  key,
  label: key,
  group: 'Game',
  topic: 'game',
  content: null,
  layout: 'stack',
  ...extra,
});
const player: CompassPlayer = {
  seat: 'seat-4',
  name: 'Ridwan',
  factionName: 'Fremen',
  token: null,
  unread: 0,
  own: false,
  canConverse: true,
  attention: false,
  ally: true,
};
const table = (extra: Partial<CompassTable> = {}): CompassTable => ({
  players: [player],
  tableChat: { unread: 3 },
  chat: () => null,
  factionInfo: () => null,
  nextPhase: null,
  token: null,
  ...extra,
});
const closed = () => false;

test('orders the Panels by kind, keeping the table’s order within a kind', () => {
  const items = dockItemsOf(
    [panel('logs'), panel('phase'), panel('seats'), panel('hand'), panel('shared'), panel('hidden-zone')],
    table(),
    closed
  );
  expect(items.map((item) => [item.key, item.group])).toEqual([
    ['hand', 'yours'],
    ['hidden-zone', 'yours'],
    ['phase', 'table'],
    ['shared', 'table'],
    ['seats', 'players'],
    ['logs', 'history'],
  ]);
});

test('leaves the chats to the chat bar, the cheat sheet to its key, and the bug report to the game menu', () => {
  const items = dockItemsOf(
    [panel('hand'), panel('table-chat'), panel('player:seat-4', { player }), panel('shortcuts'), panel('report-bug')],
    table(),
    closed
  );
  expect(items.map((item) => item.key)).toEqual(['hand']);
});

test('names the key of each Panel a compass arm opens', () => {
  const items = dockItemsOf([panel('hand'), panel('hidden-zone'), panel('battle'), panel('logs')], table(), closed);
  expect(Object.fromEntries(items.map((item) => [item.key, item.shortcut]))).toEqual({
    hand: 'H',
    'hidden-zone': 'J',
    battle: 'B',
    logs: undefined,
  });
});

test('while a spectator asks for a seat, B belongs to Seats & spectators, as on the compass', () => {
  const items = dockItemsOf([panel('battle'), panel('seats')], table({ seatRequests: 2 }), closed);
  expect(items.find((item) => item.key === 'seats')).toMatchObject({ shortcut: 'B', badge: 2 });
  expect(items.find((item) => item.key === 'battle')?.shortcut).toBeUndefined();
});

test('counts the hand and the seat requests, and marks what is open', () => {
  const items = dockItemsOf(
    [panel('hand'), panel('seats')],
    table({ handCount: 5, seatRequests: 2 }),
    (key) => key === 'hand'
  );
  expect(items.map((item) => [item.key, item.badge, item.open])).toEqual([
    ['hand', 5, true],
    ['seats', 2, false],
  ]);
});

test('an icon’s hover text names the Panel and its key, where it has one', () => {
  expect(dockTip({ label: 'Hand & spice', shortcut: 'H' })).toBe('Hand & spice (H)');
  expect(dockTip({ label: 'Logs' })).toBe('Logs');
});

const ITEMS: PanelDockItem[] = [
  { key: 'hand', label: 'Hand & spice', group: 'yours', icon: null, shortcut: 'H', badge: 4, open: true },
  { key: 'logs', label: 'Logs', group: 'history', icon: null, open: false },
];

test('shows every Panel, the open one pressed and counted, and reports a press', () => {
  const onToggle = vi.fn();
  render(
    <MantineProvider>
      <PanelDock items={ITEMS} onToggle={onToggle} />
    </MantineProvider>
  );
  const hand = screen.getByRole('button', { name: 'Show Hand & spice, 4' });
  const logs = screen.getByRole('button', { name: 'Show Logs' });
  expect(hand.getAttribute('aria-pressed')).toBe('true');
  expect(logs.getAttribute('aria-pressed')).not.toBe('true');
  fireEvent.click(logs);
  expect(onToggle).toHaveBeenCalledWith('logs');
});

test('a divider stands between two kinds of Panel, and none within a kind', () => {
  render(
    <MantineProvider>
      <PanelDock
        items={[...ITEMS, { key: 'review', label: 'Mentat recall', group: 'history', icon: null, open: false }]}
        onToggle={() => {}}
      />
    </MantineProvider>
  );
  expect(screen.getAllByRole('separator')).toHaveLength(1);
});

test('a table with no Panels has no dock', () => {
  render(
    <MantineProvider>
      <PanelDock items={[]} onToggle={() => {}} />
    </MantineProvider>
  );
  expect(screen.queryByRole('navigation', { name: 'Panels' })).toBeNull();
});
