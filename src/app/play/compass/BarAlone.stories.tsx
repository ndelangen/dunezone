import preview from '@sb/preview';
import { seededTokenFixture } from '@sb/seededFactionTokens';
import type { Decorator } from '@storybook/tanstack-react';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { expect, fn } from 'storybook/test';

import { ChatBar } from './ChatBar';
import compass from './CompassControls.module.css';
import type { CompassPlayer, CompassTable } from './compassTable';
import { CompassTableContext } from './compassTable';
import { KEYBOARD_SHORTCUTS } from './panels';
import '../table/dune-play.css';

/*
 * The bar at the bottom of the table on its own: the keyboard shortcuts button, the viewer's token, the Controls button and the chats, on the table's dark ground.
 * Every button on it is one component, and each story's test holds the bar to that: no button here may be anything else.
 */

const player = (seat: string, name: string, slug: string, more: Partial<CompassPlayer> = {}): CompassPlayer => ({
  seat,
  name,
  factionName: name,
  token: seededTokenFixture(slug),
  unread: 0,
  own: false,
  canConverse: true,
  attention: false,
  ally: false,
  ...more,
});

const OWN = player('seat-1', 'Atreides', 'house-atreides', { own: true });
const OTHERS = [
  player('seat-2', 'Harkonnen', 'house-harkonnen', { unread: 2 }),
  player('seat-3', 'Emperor', 'emperor'),
  player('seat-4', 'Spacing Guild', 'spacing-guild', { ally: true }),
  player('seat-5', 'Fremen', 'fremen', { attention: true }),
  player('seat-6', 'Bene Gesserit', 'bene-gesserit'),
];

const TABLE: CompassTable = {
  players: [],
  tableChat: null,
  chat: () => null,
  factionInfo: () => null,
  nextPhase: null,
  token: null,
};

type BarStory = Readonly<{ table: Partial<CompassTable>; open: readonly string[] }>;

const ground: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div className="dune-play-shell" style={{ height: '100vh' }}>
      <div className={compass.root}>
        <Story />
      </div>
    </div>
  </DarkSchemeIsland>
);

/*
 * Every button on the bar is the one component, which is what holds them to one answer under the pointer (ChromeButton's own stories put the pointer on it).
 * A round one is a circle, and every button and well stands as tall as the others.
 */
async function everyButtonIsAChromeButton(canvasElement: HTMLElement) {
  const buttons = [...canvasElement.querySelectorAll<HTMLElement>('[data-compass-bar] button')];
  await expect(buttons.length).toBeGreaterThan(1);
  const heights = new Set<number>();
  for (const button of buttons) {
    await expect(button).toHaveAttribute('data-chrome-button');
    const { width, height } = button.getBoundingClientRect();
    if (button.dataset.chromeButton === 'round') {
      await expect(Math.abs(width - height)).toBeLessThan(0.01);
    }
    if (button.dataset.chromeButton !== 'token') {
      heights.add(Math.round(height * 100));
    }
  }
  const well = canvasElement.querySelector('[data-compass-bar] nav');
  if (well && getComputedStyle(well).display !== 'contents') {
    heights.add(Math.round(well.getBoundingClientRect().height * 100));
  }
  await expect([...heights]).toHaveLength(1);
}

const meta = preview.meta({
  title: 'Play/Table bar alone',
  decorators: [ground],
  parameters: { layout: 'fullscreen' },
  globals: { motion: 'on' },
  args: { table: {}, open: [] } satisfies BarStory,
  render: ({ table, open }: BarStory) => (
    <CompassTableContext value={{ ...TABLE, ...table }}>
      <ChatBar
        inert={false}
        hasHand
        onToggleShortcuts={fn()}
        isOpen={(key) => open.includes(key)}
        onOpenCompass={fn()}
        onShow={fn()}
      />
    </CompassTableContext>
  ),
  play: async ({ canvasElement }) => {
    await everyButtonIsAChromeButton(canvasElement);
  },
});

/** A spectator at a table with one player: the shortcuts button, the Controls button and that player's chat, three buttons that answer the pointer alike. */
export const ThreeButtons = meta.story({
  args: { table: { players: [OTHERS[2]!] } },
});

/** A seated player at a full table: their own token stands left of the Controls button, and the chats share one well. */
export const FullTable = meta.story({
  args: { table: { players: [OWN, ...OTHERS], tableChat: { unread: 3 } } },
});

/** The keyboard shortcuts sheet and a chat are open: an open button keeps the brand edge, and an open token in the group wears a sand ring. */
export const Open = meta.story({
  args: {
    table: { players: [OWN, ...OTHERS], tableChat: { unread: 0 } },
    open: [KEYBOARD_SHORTCUTS, 'player:seat-3'],
  },
});

/** Only the table's chat, with messages waiting: one chat alone is a round button with its count. */
export const TableChatAlone = meta.story({
  args: { table: { players: [OWN], tableChat: { unread: 4 } } },
});
