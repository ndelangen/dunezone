import type { GameSnapshot } from '@shared/play/protocol';

import type { GuideTask } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript, TablePlayers } from './chapterScript';
import { closeGameMenu, element, gameMenuButton, task } from './guideChecks';

/*
 * "Take a seat": the learner opens the link of a game that is already drafting, as a spectator.
 * They ask for a seat, a player at the table approves it, and then they give the place up again from the gear,
 * so the chapter ends where it began: watching.
 */

/* The player who approves the learner's request, after a moment, as someone at a real table would. */
const APPROVER = 'seat-1';
const APPROVE_AFTER_MS = 7000;

/* The game menu's hold-to-leave item, while the menu is open. */
const leaveItem = () =>
  [...document.querySelectorAll('[role="menu"] button')].find((button) =>
    (button.textContent ?? '').startsWith('Hold to give up')
  ) ?? null;

const seatCount = (snapshot: () => GameSnapshot) => snapshot().roster?.seats.length ?? 0;
const requested = (snapshot: () => GameSnapshot) =>
  snapshot().controls?.seatRequests.some((request) => request.own) ?? false;

/*
 * The approver answers each request a moment after it is made, as someone at a real table would:
 * a request withdrawn and made again is answered too, since the guide stays on the waiting task.
 */
function approveEachRequest(players: TablePlayers) {
  let answering: { id: string; timer: ReturnType<typeof setTimeout> } | null = null;
  const watch = setInterval(() => {
    const request = players.viewOf(APPROVER).controls?.seatRequests[0];
    if (!request || answering?.id === request.id) {
      return;
    }
    if (answering) {
      clearTimeout(answering.timer);
    }
    answering = {
      id: request.id,
      timer: setTimeout(() => players.act(APPROVER, { kind: 'seat-approve', requestId: request.id }), APPROVE_AFTER_MS),
    };
  }, 250);
  return () => {
    clearInterval(watch);
    if (answering) {
      clearTimeout(answering.timer);
    }
  };
}

function tasks(snapshot: () => GameSnapshot, players: TablePlayers): GuideTask[] {
  return [
    task({
      id: 'ask',
      task: "Let's get you a seat",
      detail:
        "You've joined a game! Congrats! You're a spectator for now, but you're here to play, so let's ask for a seat.\n\nClick the + button below the players.",
      anchor: { kind: 'page', element: element('[aria-label="Take a seat"]') },
      begin: () => undefined,
      done: () => requested(snapshot),
    }),
    task({
      id: 'approved',
      task: 'A little patience',
      waitingForPlayers: true,
      detail: "The seated players can see your request. I'm sure they'll let you in right away!",
      anchor: { kind: 'page', element: element('[aria-label="Your seat request"]') },
      begin: () => ({ stop: approveEachRequest(players), start: seatCount(snapshot) }),
      done: (watch: { start: number; stop: () => void }) => seatCount(snapshot) > watch.start,
      finish: (watch: { start: number; stop: () => void }) => watch.stop(),
    }),
    task({
      id: 'menu',
      task: 'Room for one more?',
      detail:
        "You have a seat! A table can hold up to 18 players, though that can be quite a crowd.\n\nYou can give up your seat at any time. During drafting, this removes the player slot. After drafting, the slot stays so someone else can take over.\n\nLet's try it. Open the gear menu in the top right.",
      anchor: { kind: 'page', element: gameMenuButton },
      begin: () => undefined,
      done: () => leaveItem() !== null,
    }),
    task({
      id: 'leave',
      task: 'Give up your seat',
      detail:
        'Click and hold Give up your place until the timer runs out.\n\nYou can stay and watch, or ask for a seat again later.',
      anchor: { kind: 'page', element: leaveItem },
      begin: () => ({ start: seatCount(snapshot) }),
      done: (watch: { start: number }) => seatCount(snapshot) < watch.start,
      finish: closeGameMenu,
    }),
  ];
}

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Follow a game link to watch as a spectator',
  'Click the + below the players to ask for a seat during drafting',
  'Any seated player can approve your request',
  'To leave your seat and keep watching, open the gear menu and hold Give up your place',
];

export const takeASeat: ChapterScript = {
  slug: 'take-a-seat',
  checkpoint: 'drafting',
  watch: true,
  tasks,
  example:
    'You arrive while the table is drafting factions. Click the + below the players and wait for someone to approve your request. Once you have a seat, you can join the draft.',
  learned,
};
