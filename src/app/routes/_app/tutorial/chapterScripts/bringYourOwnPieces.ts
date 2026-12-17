import { spawnableKey } from '@shared/play/inventory';
import type { SpawnSelection } from '@shared/play/inventory';
import type { GameSnapshot } from '@shared/play/protocol';

import type { GuideTask } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript, TablePlayers } from './chapterScript';
import { element, openedPanel, task, panelShown } from './guideChecks';

/*
 * "Bring your own pieces": the game box, where the pieces live that belong to no seat,
 * and its catalogue of decks, bundles and tokens people made in the editor (Norbert, 2026-10-27: really spawn one).
 * The learner adds HMS and the token lands in the game box at once, with nobody's approval (#3052),
 * captured from the catalogue as a real game captures it.
 */

const SHARED = '[data-panel="shared"]';
const SEARCH = `${SHARED} input[name="catalogue-search"]`;
const ADD = 'Add to the game box';

const sharedButton = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(`${SHARED} button`)].find(
    (button) => (button.textContent?.trim() || button.getAttribute('aria-label')) === label
  ) ?? null;
/* The token the chapter asks for, by type and slug: an owner, bundle or deck that merely has HMS in its name is not it. */
const HMS: SpawnSelection = { type: 'token-pointer', slug: 'hms' };
const hmsOption = () => document.querySelector(`${SHARED} [role="option"][data-spawn-asset="${spawnableKey(HMS)}"]`);
/* The row the picker holds as picked; another asset picked instead keeps the chapter waiting for HMS. */
const hmsPicked = () => hmsOption()?.hasAttribute('data-combobox-active') ?? false;
/* Add opens once the table has checked the picked asset. */
const hmsReady = () => {
  const add = sharedButton(ADD);
  return hmsPicked() && add !== null && !add.disabled && add.getAttribute('aria-disabled') !== 'true';
};
/* Where to look next for HMS: its row once the picker lists it, else the search, else the button that opens the catalogue. */
const findHMS = () =>
  hmsOption() ??
  document.querySelector(SEARCH) ??
  document.querySelector(`${SHARED} [aria-label="Add pointer tokens from the catalogue"]`);
/* New lines join the bottom of the panel's list, below what it shows, so the step scrolls its line into view. */
const showInPanel = (selector: string) => document.querySelector(selector)?.scrollIntoView({ block: 'nearest' });

function tasks(snapshot: () => GameSnapshot, players: TablePlayers): GuideTask[] {
  const shared = () =>
    snapshot()
      .table.pieces.filter((piece) => piece.inventory === 'shared')
      .reduce((total, piece) => total + piece.items.length, 0);
  /* HMS's pieces are known by the asset its selection captured, which they carry through loading and placement. */
  const hms = () => players.capturedPieces(HMS);
  return [
    task({
      id: 'open',
      task: 'Open the game box',
      detail:
        "Want to bring your own pieces into a game? Let's start with the game box.\n\nPress {Space}, type Game box and confirm with {Enter}. It holds pieces available to everyone.",
      anchor: { kind: 'page', element: element('[aria-label="Search controls"], [data-compass-launcher]') },
      ...openedPanel(panelShown('shared')),
    }),
    task({
      id: 'take',
      task: 'Put a piece on the table',
      detail: 'Drag Supplies! cache from the game box onto the table. It lands face down and any player can use it.',
      anchor: { kind: 'page', element: element(`${SHARED} [aria-label^="Drag Supplies"]`) },
      begin: shared,
      done: (start) => shared() < start,
    }),
    task({
      id: 'find',
      task: 'Find HMS in the catalogue',
      detail:
        "Let's add something new. Press the + on the Pointer tokens row, search for HMS and select it to preview the piece.\n\nThe catalogue has custom pieces you can bring into a game.",
      anchor: { kind: 'page', element: findHMS },
      begin: () => undefined,
      done: hmsReady,
    }),
    task({
      id: 'add',
      task: 'Add the piece',
      detail:
        'Press Add to the game box. HMS lands in the game box at once.\n\nAny player can add pieces at any time, and every other player is told who added what.',
      anchor: { kind: 'page', element: () => (hmsPicked() ? sharedButton(ADD) : findHMS()) },
      begin: () => undefined,
      done: () => hms().length > 0,
    }),
    task({
      id: 'place',
      task: 'Put HMS on the table',
      detail: 'Drag HMS from the game box onto the table.',
      anchor: { kind: 'page', element: element(`${SHARED} [aria-label^="Drag HMS"]`) },
      begin: () => showInPanel(`${SHARED} [aria-label^="Drag HMS"]`),
      done: () => hms().some((piece) => !piece.inventory),
    }),
  ];
}

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Press {Space}, type Game box and press {Enter} to find the shared pieces',
  'Drag a piece from the box onto the table face down',
  'Use the + on a shelf to browse that kind of piece in the catalogue',
  'Any player can add a piece. Everyone else sees who added what',
];

export const bringYourOwnPieces: ChapterScript = {
  slug: 'bring-your-own-pieces',
  checkpoint: 'turn-1-storm',
  tasks,
  example:
    'Open the game box and click the + beside Pointer tokens. Search for HMS, preview it and press Add to the game box. Drag HMS onto the table so anyone can use it.',
  learned,
};
