import { fn } from 'storybook/test';

import type { RadialAction } from './RadialMenu';

const FACTIONS = ['Atreides', 'Harkonnen', 'Emperor', 'Spacing Guild', 'Fremen', 'Bene Gesserit'];
export const dealToFremen = fn();
export const closeRing = fn();

export const DECK_ACTIONS: RadialAction[] = [
  { key: 'peek', label: 'Peek at the deck', icon: 'peek', onSelect: fn() },
  { key: 'draw', label: 'Draw a card', icon: 'draw', onSelect: fn() },
  {
    key: 'deal',
    label: 'Deal a card',
    icon: 'deal',
    targetsLabel: 'Deal 1 card to…',
    targets: FACTIONS.map((name) => ({
      key: name,
      label: `Deal 1 to ${name}`,
      name,
      face: name.slice(0, 2),
      onSelect: name === 'Fremen' ? dealToFremen : fn(),
    })),
  },
  { key: 'shuffle', label: 'Shuffle', icon: 'shuffle', shortcut: 'R', onSelect: fn() },
  { key: 'delete', label: 'Hold to delete permanently', icon: 'delete', held: true, onSelect: fn() },
];

/* A loose card's seven actions: one more than the ring's six places, with the return to the game box beside the held delete. */
export const LOOSE_CARD_ACTIONS: RadialAction[] = [
  { key: 'peek', label: 'Peek', icon: 'peek', disabled: true, onSelect: fn() },
  ...DECK_ACTIONS.slice(1, 4),
  { key: 'hand', label: 'Take into hand', icon: 'hand', onSelect: fn() },
  { key: 'box-return', label: 'Return to the game box', icon: 'box', onSelect: fn() },
  DECK_ACTIONS.at(-1)!,
];

/* A traitor deck's ring: the deck's own actions, then the held force collect and the deal of four each, before the return and the held delete. */
export const TRAITOR_DECK_ACTIONS: RadialAction[] = [
  ...DECK_ACTIONS.slice(0, 4),
  {
    key: 'traitors-collect',
    label: "Hold to force collect traitor cards, including from players' hands",
    icon: 'collect',
    held: true,
    holdVerb: 'Collecting',
    onSelect: fn(),
  },
  {
    key: 'traitors-deal',
    label: 'Shuffle and deal traitors, 4 traitor cards per player',
    icon: 'deal-all',
    onSelect: fn(),
  },
  { key: 'box-return', label: 'Return to the game box', icon: 'box', onSelect: fn() },
  DECK_ACTIONS.at(-1)!,
];
