import type { GuideTask } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript } from './chapterScript';
import { cameraLooksDown, element as first, openedPanel, task, viaCompass, panelShown } from './guideChecks';

/*
 * "Panels": Space opens a compass over the table, a panel opens in the middle,
 * and it can be pinned to the bottom-left or bottom-right slot to stay open while the player plays.
 * Each panel also has a letter of its own, which the compass shows beside it, so the chapter ends on one.
 * Every task is read from the screen, so it moves on only once the player has done it with the controls.
 */

const COMPASS = 'dialog[aria-label="Controls compass"]';
const compassOpen = () => document.querySelector(COMPASS) !== null;
/*
 * Inside the open compass only: with the hand pinned bottom left, an arrow to the Controls button would run across it,
 * so these tasks say which keys to press and the arrow comes once the compass is open.
 */
const inCompass = (selector: string) => () => document.querySelector(`${COMPASS} ${selector}`);
/* Where a panel shows: in the middle of the table or in one of the two slots. */
const panelAt = (where: 'centre' | 'left' | 'right', key: string) =>
  document.querySelector(`[data-side="${where}"][data-panel="${key}"]`) !== null;
const slotHeight = (side: 'left' | 'right') =>
  document.querySelector(`[data-side="${side}"]`)?.getBoundingClientRect().height ?? 0;
const RESIZE_GRIP = '[data-side="right"] button[aria-label^="Resize"]';
/*
 * Resizing counts only once the player took hold of the grip, and once the chat grew or ran into the overlay above it:
 * on a short window the chat may already be as tall as it can be, and the bounce tells the player so.
 */
const resizedTaller = () => ({
  begin: () => {
    const watch = { grabbed: false, from: slotHeight('right'), stop: new AbortController() };
    const grab = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(RESIZE_GRIP)) {
        watch.grabbed = true;
      }
    };
    for (const type of ['pointerdown', 'keydown']) {
      document.addEventListener(type, grab, { capture: true, signal: watch.stop.signal });
    }
    return watch;
  },
  done: (watch: { grabbed: boolean; from: number }) =>
    watch.grabbed &&
    (slotHeight('right') >= watch.from + 40 || document.querySelector('[data-side="right"][data-bounce]') !== null),
  finish: (watch: { stop: AbortController }) => watch.stop.abort(),
});
const nothing = () => undefined;
/*
 * A panel's (?) explains it on hover or focus. The task counts once the player has pointed at one or tabbed onto it
 * and then moved away again, so it does not tick over while they are still reading (Norbert, 2026-10-25).
 */
const HELP = '[data-panel] [aria-label="Help"]';
const readHelp = () => ({
  begin: () => {
    const watch = { reading: false, read: false, stop: new AbortController() };
    const onHelp = (event: Event) => event.target instanceof Element && event.target.closest(HELP) !== null;
    const look = (event: Event) => {
      watch.reading ||= onHelp(event);
    };
    const leave = (event: Event) => {
      const next = (event as FocusEvent | PointerEvent).relatedTarget;
      if (watch.reading && onHelp(event) && !(next instanceof Element && next.closest(HELP))) {
        watch.read = true;
      }
    };
    for (const type of ['pointerover', 'focusin']) {
      document.addEventListener(type, look, { capture: true, signal: watch.stop.signal });
    }
    for (const type of ['pointerout', 'focusout']) {
      document.addEventListener(type, leave, { capture: true, signal: watch.stop.signal });
    }
    return watch;
  },
  done: (watch: { read: boolean }) => watch.read,
  finish: (watch: { stop: AbortController }) => watch.stop.abort(),
});

/* The compass and the hand it opens, what the panel is for, and pinning it into a slot. */
const panelTasks = (): GuideTask[] => [
  task({
    id: 'open-compass',
    task: 'Find your controls',
    detail: "There's more to the table than the board. Press {Space} to open the controls and see what's available.",
    anchor: { kind: 'page', element: first('[data-compass-launcher]') },
    begin: nothing,
    done: compassOpen,
  }),
  task({
    id: 'hand',
    task: 'Open your hand',
    detail: 'Your hand is on the left. Press {←}, then {Space} to open it.',
    anchor: { kind: 'page', element: viaCompass('hand') },
    begin: nothing,
    done: () => panelAt('centre', 'hand'),
  }),
  task({
    id: 'help',
    task: 'Read a panel hint',
    detail:
      "Not sure what a panel does? Hover over the question mark beside its title to read its help text. Move the pointer away when you're done.",
    anchor: { kind: 'page', element: first(HELP) },
    ...readHelp(),
  }),
  task({
    id: 'pin-hand',
    task: 'Keep your hand open',
    detail:
      'Want your hand close by? Use the left pin beside the panel title to keep it open in the bottom left.\n\nUnpinned panels close when you click the table.',
    anchor: { kind: 'page', element: first('[aria-label="Pin to the bottom left"]') },
    begin: nothing,
    done: () => panelAt('left', 'hand'),
  }),
];

/* The chat pinned on the right and made taller, then the search, unpinning, and the chat back with its letter. */
const slotTasks = (): GuideTask[] => [
  task({
    id: 'table-chat',
    task: 'Open the table chat',
    detail: 'Press {Space}, {→}, then {Space} to open table chat.\n\nEveryone at the table can read these messages.',
    anchor: { kind: 'page', element: inCompass('[data-spot="table"]') },
    begin: nothing,
    done: () => panelAt('centre', 'table-chat'),
  }),
  task({
    id: 'pin-chat',
    task: 'Pin the chat to the bottom right',
    detail:
      'Use the right pin beside the chat title.\n\nThe bottom left and bottom right can each hold 1 panel, so pinning a new one there replaces the old one.',
    anchor: { kind: 'page', element: first('[aria-label="Pin to the bottom right"]') },
    begin: nothing,
    done: () => panelAt('right', 'table-chat'),
  }),
  task({
    id: 'resize',
    task: 'Make the chat taller',
    detail:
      'Drag the grip above the pinned chat upward to make it taller.\n\nDouble-click the grip to restore its original height.',
    anchor: { kind: 'page', element: first(RESIZE_GRIP) },
    ...resizedTaller(),
  }),
  task({
    id: 'search',
    task: 'Search the controls',
    detail: 'Press {Space}, type "top-down" and confirm with {Enter} to turn the camera straight down.',
    anchor: { kind: 'page', element: inCompass('[aria-label="Search controls"]') },
    begin: nothing,
    done: cameraLooksDown,
  }),
  task({
    id: 'unpin',
    task: 'Unpin table chat',
    detail: 'Press the crossed-out pin in the chat title to close the pinned panel.',
    anchor: { kind: 'page', element: first('[data-side="right"] [aria-label="Unpin"]') },
    begin: nothing,
    /* Whatever ended up pinned bottom right, the slot is empty once it is unpinned. */
    done: () => document.querySelector('[data-side="right"]') === null,
  }),
  task({
    id: 'letter',
    task: 'Open chat with a shortcut',
    detail:
      "Here's a quicker way back to chat. Click the table, then press {G}.\n\nEach panel has a shortcut shown in the controls. You can also hold {Space}, tap a direction and release it to open a panel.",
    anchor: { kind: 'page', element: first('[data-compass-launcher]') },
    ...openedPanel(panelShown('table-chat')),
  }),
];

const tasks = () => [...panelTasks(), ...slotTasks()];

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Press {Space} to open the compass',
  'Go left for your hand or twice left for your private side-table',
  'Go right for table chat or twice right for your ally',
  'Go up for your battle plan or down for search',
  'Hover over the question mark beside a panel title for help',
  'Pin a panel to the bottom left or right to keep it open',
  'Drag the top edge of a pinned panel to change its height',
  'Type on the compass to search for a control',
  'Use {H} for your hand, {J} for the side-table, {G} for chat, {F} for your ally and {B} for battle',
];

export const windows: ChapterScript = {
  slug: 'windows',
  checkpoint: 'turn-1-storm',
  tasks,
  example:
    'Keep an eye on table chat while sorting your cards. Open your hand with {H} and pin it on the left. Press {G} and pin chat on the right so both stay open when you click the board.',
  learned,
};
