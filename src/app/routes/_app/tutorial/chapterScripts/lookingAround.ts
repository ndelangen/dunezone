import type { GameSnapshot } from '@shared/play/protocol';
import type { Vector3 } from 'three';

import { setCameraTilt } from '@app/widgets/tabletop/cameraTilt';
import { CAMERA_TILTED } from '@app/widgets/tabletop/playView';
import type { GuideTask, GuideView } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript, TablePlayers } from './chapterScript';
import { at, cameraToggleTask, closeUpShown, scrolled, tableDeck, task } from './guideChecks';

/*
 * "Looking around": the same table as chapter 5, seen through the camera.
 * In close with the wheel, along the board with the keys, back out, straight down and back with the camera toggle, a ping for the others,
 * and a card read up close with Alt.
 * Tilting is left out: on a desktop the table has no tilt of its own, only a trackpad's two fingers.
 */

/* The keys that slide the view, as the table names them. */
const PAN_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);

/*
 * Sliding counts the player pressing a pan key from the moment the task starts, and the camera then moving sideways
 * by a twentieth of its distance from the table's middle, so a glide left from the zoom does not do it for them.
 */
const slid = () => ({
  begin: ({ camera }: GuideView) => {
    const watch = { pressed: false, from: camera?.position.clone() ?? null, stop: new AbortController() };
    const press = (event: KeyboardEvent) => {
      if (PAN_KEYS.has(event.key.toLowerCase())) {
        watch.pressed = true;
      }
    };
    window.addEventListener('keydown', press, { capture: true, signal: watch.stop.signal });
    return watch;
  },
  done: (watch: { pressed: boolean; from: Vector3 | null }, { camera }: GuideView) =>
    watch.pressed &&
    watch.from !== null &&
    camera !== null &&
    camera.position.distanceTo(watch.from) > camera.position.length() * 0.05,
  finish: (watch: { stop: AbortController }) => watch.stop.abort(),
});

/* A ping is counted when the table receives it, so focus navigation and repeated keys never count. */
export const pingedTwice = (pings: () => readonly number[]) => ({
  begin: () => pings().length,
  done: (start: number) => {
    const second = pings()[start + 1];
    return second !== undefined && Date.now() - second >= 1000;
  },
});

/*
 * The tilt is kept per browser, so a camera left top-down in an earlier game would finish "Look straight down" by itself.
 * The chapter's first task puts it back to the table's tilted angle, before the camera tasks ask for U.
 */
function startsTilted<W>(check: { begin: (view: GuideView) => W; done: (watch: W, view: GuideView) => boolean }) {
  return {
    ...check,
    begin: (view: GuideView) => {
      setCameraTilt(CAMERA_TILTED);
      return check.begin(view);
    },
  };
}

function tasks(snapshot: () => GameSnapshot, players: TablePlayers): GuideTask[] {
  /* The Spice deck lies on the right of the table, where the table lays it out. */
  const spiceDeck = () => tableDeck(snapshot, 'right');
  return [
    task({
      id: 'zoom-in',
      task: 'Look closer at Arrakis',
      detail: "Let's take a closer look! Scroll up over the board to move toward the spot under your pointer.",
      anchor: { kind: 'table', point: () => [0, 0, 0] },
      ...startsTilted(scrolled('in')),
    }),
    task({
      id: 'slide',
      task: 'Move across the board',
      detail: 'You can explore from here. Hold an arrow key or {W}, {A}, {S} or {D} to move the view.',
      anchor: { kind: 'table', point: () => [0, 0, 0] },
      ...slid(),
    }),
    task({
      id: 'zoom-out',
      task: 'Step back',
      detail: 'Scroll down over the board to move the camera back out.',
      anchor: { kind: 'table', point: () => [0, 0, 0] },
      ...scrolled('out'),
    }),
    cameraToggleTask(
      'look-down',
      true,
      'Look straight down',
      'Press {U} to look straight down on the table. The camera stays over the spot it was over.'
    ),
    cameraToggleTask(
      'look-tilted',
      false,
      'Tilt the view back',
      'Press {U} again to go back to the tilted view.\n\nFor any angle in between, click the camera button in the top right, or hold {Shift} and scroll over the table.'
    ),
    task({
      id: 'close-up',
      task: 'Read a card up close',
      detail:
        'Hover over the Spice deck and hold {Alt} to see its top card up close.\n\nRelease {Alt} when you have finished reading.',
      anchor: { kind: 'table', point: () => at(spiceDeck()) },
      ...closeUpShown(),
    }),
    task({
      id: 'ping',
      task: 'Point something out',
      detail:
        "Want everyone to look at the same place? Hover over a territory and press {Tab} to send a ping. They'll see a ripple in your colour and hear it too.\n\nSend two pings to practise. Each press sends one.",
      anchor: { kind: 'table', point: () => [0, 0, 0] },
      ...pingedTwice(players.pings),
    }),
  ];
}

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Scroll up over the board to zoom in or down to zoom out',
  'Move the view with the arrow keys or {W}, {A}, {S} and {D}',
  'Click the camera button or press {U} to switch between top-down and tilted views',
  'Hold {Alt} over a card to read it up close',
  'Press {Tab} over the table to ping a spot for everyone',
];

export const lookingAround: ChapterScript = {
  slug: 'looking-around',
  checkpoint: 'turn-1-storm',
  tasks,
  example:
    'A friend asks where Arrakeen is. Scroll up over the city to check the location, then press {Tab} with the pointer over it. Everyone sees a ripple in your colour and hears the ping.',
  learned,
};
