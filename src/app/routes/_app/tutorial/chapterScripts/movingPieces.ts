import { factionTokenOf } from '@shared/play/factionToken';
import type { GameSnapshot } from '@shared/play/protocol';

import type { GuideTask } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript, TablePlayers } from './chapterScript';
import { at, grownCarryLanded, holdsAll, onBoard, task } from './guideChecks';
import type { Piece } from './guideChecks';

/* Moving one troop comes first, then holding a stack, splitting it and combining pieces. */

/*
 * A piece changed where it lies, by id: turning and flipping leave a piece in place under the same id.
 * A stack that joins another during the task goes on under the other's id, so a piece first seen then is taken as it is, to compare against from there.
 */
const changedInPlace = (stacks: () => Piece[], changed: (before: Piece, now: Piece) => boolean) => ({
  begin: () => new Map(stacks().map((piece) => [piece.id, piece])),
  done: (start: Map<string, Piece>) =>
    stacks().some((piece) => {
      const before = start.get(piece.id);
      if (before === undefined) {
        start.set(piece.id, piece);
        return false;
      }
      return changed(before, piece);
    }),
});

const biggest = (stacks: Piece[]) => stacks.toSorted((a, b) => b.items.length - a.items.length)[0];

/* Where the player's troops are: in their reserves on the rim, or on the board. */
function troops(snapshot: () => GameSnapshot) {
  const mine = () =>
    snapshot().table.pieces.filter(
      (piece) => !piece.inventory && piece.stackKey?.startsWith(`troops:${snapshot().spiceReserve?.factionId}:`)
    );
  return { reserves: () => mine().filter((piece) => !onBoard(piece)), onTheBoard: () => mine().filter(onBoard) };
}

/*
 * The three carried onto the board, followed by their troops: the table hands troops out under their own ids, which a move
 * or a join keeps, so the stack holding them is the player's wherever it goes, and a troop of theirs already on the board never is.
 */
function carriedStack(onTheBoard: () => Piece[]) {
  const landed = { troops: new Set<string>() };
  const carried = () =>
    landed.troops.size
      ? onTheBoard().find((piece) => piece.items.some((item) => landed.troops.has(item.id)))
      : biggest(onTheBoard());
  return {
    carried,
    only: () => onTheBoard().filter((piece) => piece === carried()),
    land: (stack: Piece) => {
      landed.troops = new Set(stack.items.map((item) => item.id));
    },
  };
}

/* The player's own troops: split off the reserves, carried whole onto the board, joined, turned and flipped. */
function stackTasks(snapshot: () => GameSnapshot, players: TablePlayers): GuideTask[] {
  const { reserves, onTheBoard } = troops(snapshot);
  const { carried, only: carriedOnly, land } = carriedStack(onTheBoard);
  /*
   * The biggest of the player's reserve stacks, where a split comes from, and the three split off it: a stack of exactly three,
   * so a pair split off first is never taken for them, or the smallest of two or more while there is none.
   */
  const biggestReserve = () => biggest(reserves());
  const splitStack = () =>
    reserves().find((piece) => piece.items.length === 3) ??
    reserves()
      .filter((piece) => piece.items.length > 1)
      .toSorted((a, b) => a.items.length - b.items.length)[0];
  return [
    task({
      id: 'move-one',
      task: 'Move a troop',
      detail:
        "Let's move some pieces! Drag a troop from your reserves onto the board. Start dragging straight away to pick up just the top piece.",
      anchor: { kind: 'table', point: () => at(biggestReserve()) },
      begin: () => ({
        seen: players.landings().length,
        ids: new Set(reserves().flatMap((piece) => piece.items.map((item) => item.id))),
      }),
      done: ({ seen, ids }) =>
        players
          .landings()
          .slice(seen)
          .some(
            (landing) =>
              landing.itemIds.length === 1 &&
              ids.has(landing.itemIds[0]!) &&
              onTheBoard().some((piece) => holdsAll(piece, new Set(landing.itemIds)))
          ),
    }),
    task({
      id: 'carry-reserves',
      task: 'Move a whole stack',
      detail:
        'Need the whole stack instead? Press and hold your reserves briefly before dragging.\n\nDrop the stack beside your seat for the next step.',
      anchor: { kind: 'table', point: () => at(biggestReserve()) },
      begin: () => ({
        seen: players.landings().length,
        ids: new Set(biggestReserve()?.items.map((item) => item.id)),
        position: biggestReserve()?.position.join(),
      }),
      done: ({ seen, ids, position }) =>
        ids.size > 1 &&
        players
          .landings()
          .slice(seen)
          .some((landing) => [...ids].every((id) => landing.itemIds.includes(id))) &&
        reserves().some((piece) => holdsAll(piece, ids) && piece.position.join() !== position),
    }),
    task({
      id: 'split',
      task: 'Split off three troops',
      detail:
        "You don't have to move the whole stack. Hover over your reserves and hold {3} for a second to split off three troops.\n\nThree is just an example. Any number key works, and {0} means ten troops.",
      anchor: { kind: 'table', point: () => at(biggestReserve()) },
      begin: () => reserves().filter((piece) => piece.items.length === 3).length,
      done: (start) => reserves().filter((piece) => piece.items.length === 3).length > start,
    }),
    task({
      id: 'carry-stack',
      task: 'Carry all three at once',
      detail: 'Press and hold the new stack, then drag all three troops onto a territory.',
      anchor: { kind: 'table', point: () => at(splitStack()) },
      /*
       * The three keep their ids on the move: the step is done once one carry set all three down together and a stack on the board
       * holds them. A single troop dragged off the top never does, nor the three dropped one by one, nor the whole reserves carried
       * instead; a troop or two taken along with {T} still counts.
       */
      begin: () => ({ three: new Set(splitStack()?.items.map((item) => item.id)), seen: players.landings().length }),
      done: ({ three, seen }) => {
        const together = players
          .landings()
          .slice(seen)
          .some((landing) => three.size > 0 && [...three].every((id) => landing.itemIds.includes(id)));
        const stack = together ? onTheBoard().find((piece) => holdsAll(piece, three)) : undefined;
        if (stack) {
          land(stack);
        }
        return stack !== undefined;
      },
    }),
    task({
      id: 'take-more',
      task: 'Pick up a few more',
      detail:
        "You can add pieces while you're carrying them. Pick up one reserve troop and keep holding it over the stack.\n\nPress {T} or right-click to add another. Try it a few times, then drop them on the board.",
      anchor: { kind: 'table', point: () => at(biggestReserve()) },
      ...grownCarryLanded(players.landings, onTheBoard),
    }),
    task({
      id: 'join',
      task: 'Combine stacks',
      detail: 'Drag one reserve troop onto the stack of three. It joins the stack when you let go.',
      anchor: { kind: 'table', point: () => at(carried()) },
      begin: () => carried()?.items.length ?? 0,
      done: (start) => (carried()?.items.length ?? 0) > start,
    }),
    task({
      id: 'turn',
      task: 'Turn your stack',
      detail: 'Hover over your troops and press {Q} or {E} to rotate the stack.',
      anchor: { kind: 'table', point: () => at(carried()) },
      ...changedInPlace(carriedOnly, (before, now) => before.orientation !== now.orientation),
    }),
    task({
      id: 'flip',
      task: 'Flip the whole stack',
      detail: 'Hover over the stack and press {F} to flip every troop in it.',
      anchor: { kind: 'table', point: () => at(carried()) },
      ...changedInPlace(carriedOnly, (before, now) => (now.flipRevision ?? 0) > (before.flipRevision ?? 0)),
    }),
  ];
}

/* The player's faction token on the ring: carried to another sector, then flipped face down. */
function tokenTasks(snapshot: () => GameSnapshot): GuideTask[] {
  const token = () => factionTokenOf(snapshot().table.pieces, snapshot().spiceReserve?.factionId ?? '');
  return [
    task({
      id: 'token-move',
      task: 'Move your faction token',
      detail:
        'Your faction token marks your place in storm order.\n\nDrag it along the rim and release it over another sector.',
      anchor: { kind: 'table', point: () => at(token()) },
      begin: () => token()?.position.join(),
      done: (start) => token() !== undefined && token()!.position.join() !== start,
    }),
    task({
      id: 'token-flip',
      task: 'Flip your faction token',
      detail:
        "A face-down faction token can show you're passing, for example during bidding.\n\nHover over yours and press {F} to flip it.",
      anchor: { kind: 'table', point: () => at(token()) },
      begin: () => token()?.flipRevision ?? 0,
      done: (start) => (token()?.flipRevision ?? 0) > start,
    }),
  ];
}

const tasks = (snapshot: () => GameSnapshot, players: TablePlayers) => [
  ...stackTasks(snapshot, players),
  ...tokenTasks(snapshot),
];

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Drag straight away to move the top piece',
  'Press and hold before dragging to carry a whole stack',
  'Hold a number key over a stack to split off that many pieces, or {0} for ten',
  'Press {T} or right-click over the stack while carrying a piece to take one more',
  'Drop matching pieces together to combine them',
  'Press {Q} or {E} to rotate a stack and {F} to flip it',
  'Drag your faction token along the rim or press {F} over it to sit out',
];

export const movingPieces: ChapterScript = {
  slug: 'moving-pieces',
  checkpoint: 'turn-1-storm',
  tasks,
  example:
    'Hold {3} over your reserves to split off three troops. Press and hold the new stack, then drag it onto a territory. Drop one more reserve troop on top to make a stack of four.',
  learned,
};
