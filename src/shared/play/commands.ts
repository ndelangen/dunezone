import { isFactionToken } from './factionToken';
import { freshTableState, gestureBlockReason, isFlippablePiece, nearestZone, pieceCount } from './model';
import type { TablePiece, TableState, Vector3Tuple } from './model';
import { publicPieceLabel } from './peeking';
import { phaseAt, STANDARD_PHASES, stepPhase, tableProgressFor } from './phases';
import type { PhaseEntry } from './phases';
import { placementRules, withRidersCarried } from './pointerRiders';
import { ROTATE_STEPS_LIMIT } from './protocol';
import type { DurableTable, GameSnapshot, TableAction, TokenDraw } from './protocol';
import { GameRejection } from './rejection';
import { isSpicePiece } from './spice';
import { createSpiceStack, isSpiceBankPosition } from './spiceBank';
import { placeSpiceBlowInState } from './spiceBlowPlacement';
import { SHARED_ITEM_PLACEMENT_ANCHORS } from './tableFurnitureLayout';
import { planarDistance, restingPositionAt, stackPreviewPositionFor } from './tableGeometry';
import {
  hasRoundFootprint,
  isCollisionFreePosition,
  nearestCollisionFreePosition,
  piecesOverlapAt,
  restingAmongLeaders,
} from './tablePhysics';
import {
  accepted,
  applyDraftToState,
  compatibleStackTarget,
  draftForGesture,
  noRoomMessage,
  settleCarryAtPosition,
  flipPieceInState,
  labelForCount,
  moveStormInState,
  pieceUnits,
} from './tableState';
import { drawableTokens, hideableBoxTokens, TECH_TOKEN_DRAW } from './tokenDraw';
import type { HideableShelf } from './tokenDraw';

export { accepted };

function durableTable(table: TableState): DurableTable {
  const {
    viewerSeat: _viewer,
    viewerFaction: _faction,
    factionNames: _names,
    handCounts: _handCounts,
    selectedPieceId: _selection,
    draftMove: _draft,
    board: _board,
    ...durable
  } = table;
  return durable;
}

export function initialSnapshot(): GameSnapshot {
  const table = durableTable(freshTableState());
  return { revision: 0, table, versions: Object.fromEntries(table.pieces.map((piece) => [piece.id, 0])), phase: 0 };
}

/** A real game's first snapshot: no pieces until setup supplies them, drafting from the first view. */
export function emptySnapshot(): GameSnapshot {
  const table = durableTable({ ...freshTableState(), pieces: [], selectedPieceId: null });
  table.events = [{ id: 'evt-001', command: 'window.open', message: 'Table ready. Drafting.', status: 'accepted' }];
  return { revision: 0, table, versions: {}, phase: 0, stage: 'drafting' };
}

export function nextSnapshot<Snapshot extends GameSnapshot>(
  previous: Snapshot,
  table: TableState,
  phase = previous.phase,
  reset = false
): Snapshot {
  const revision = previous.revision + 1;
  /* Revision stamps keep reused IDs newer than retired versions without retaining tombstones. */
  const versions = Object.fromEntries(
    table.pieces.map((piece) => {
      const before = previous.table.pieces.find((candidate) => candidate.id === piece.id);
      const changed = reset || JSON.stringify(before) !== JSON.stringify(piece);
      return [piece.id, changed ? revision : (previous.versions[piece.id] ?? revision)];
    })
  );
  return { ...previous, revision, table: durableTable(table), versions, phase };
}

export function requireAccepted(before: TableState, after: TableState): TableState {
  if (before === after || before.nextEventNumber === after.nextEventNumber) {
    throw new GameRejection('That action is not available.');
  }
  if (after.events[0]?.status === 'rejected') {
    throw new GameRejection(after.events[0].message);
  }
  return after;
}

function applyTableAction(
  state: TableState,
  action: Exclude<TableAction, { pieceId: string }>,
  phase: number,
  actorName: string,
  phases: readonly PhaseEntry[]
): TableState {
  switch (action.kind) {
    case 'reset':
      return freshTableState();
    case 'storm':
      /*
       * This guard is what keeps faction phase ordering stable within a turn (#1138): storm order is read live from the marker,
       * so the marker may move only in Storm, and every phase after it that turn sees the new order.
       */
      if (phaseAt(phase, phases).id !== 'storm') {
        throw new GameRejection('The storm moves only during the Storm phase.');
      }
      return requireAccepted(state, moveStormInState(state, action.direction));
    case 'phase': {
      const next = stepPhase(phase, action.direction);
      const current = phaseAt(next, phases);
      return accepted(
        state,
        action.direction === -1 ? 'phase.previous' : 'phase.advance',
        `Turn ${tableProgressFor(next, phases).turn}: ${current.label}.`
      );
    }
    case 'spice-spawn':
      return action.position
        ? spawnSpiceAtInState(state, action.count, action.position, actorName)
        : spawnSpiceInState(state, action.count, actorName);
    case 'tech-token-draw':
      return drawTokenInState(state, TECH_TOKEN_DRAW, actorName);
    case 'token-draw':
      return drawTokenInState(state, action.from, actorName);
    case 'box-hide':
      return hideBoxTokensInState(state, action.type, action.hidden, actorName);
  }
}

function actionablePiece(state: TableState, action: Extract<TableAction, { pieceId: string }>): TablePiece {
  const piece = state.pieces.find((candidate) => candidate.id === action.pieceId);
  if (!piece || pieceCount(piece) === 0) {
    throw new GameRejection('That piece is no longer available.');
  }
  const blocked = action.kind === 'lock' ? null : gestureBlockReason(piece);
  if (blocked) {
    throw new GameRejection(blocked);
  }
  return piece;
}

export function applyPieceAction(
  state: TableState,
  action: TableAction,
  phase: number,
  actorName = 'A player',
  phases: readonly PhaseEntry[] = STANDARD_PHASES
): TableState {
  if (!('pieceId' in action)) {
    return applyTableAction(state, action, phase, actorName, phases);
  }
  const piece = actionablePiece(state, action);
  switch (action.kind) {
    case 'flip':
      return requireAccepted(state, flipPieceInState(state, piece.id));
    case 'lock':
      return lockPiece(state, piece);
    case 'rotate':
      return rotatePiece(state, piece, action.direction, action.steps);
    case 'stack':
      return stackPiece(state, piece);
    case 'split':
      return splitPiece(state, piece, action.count);
    case 'delete':
      return deletePiece(state, piece, actorName);
    case 'box-return':
      return returnPieceToBox(state, piece, actorName);
    case 'spice-blow':
      return placeSpiceBlowInState(state, piece, action, actorName);
  }
}

/** Whether a piece may be taken out of the game: markers, faction tokens and pieces in a battle or the game box stay. */
export function deletablePiece(piece: TablePiece): boolean {
  return piece.kind !== 'marker' && !isFactionToken(piece) && !piece.inventory && !piece.battleOverlay;
}

/** A face-up single card is named by its face, which everyone sees; anything else by its label, which never names a hidden face. */
export function deletedName(piece: TablePiece): string {
  const [item] = piece.items;
  const name = piece.kind === 'card' && piece.items.length === 1 && item?.faceUp ? item.artwork?.name : undefined;
  return name ? `${name} card` : publicPieceLabel(piece);
}

function deletePiece(state: TableState, piece: TablePiece, actorName: string): TableState {
  if (!deletablePiece(piece)) {
    throw new GameRejection(`${publicPieceLabel(piece)} cannot be removed from the game.`);
  }
  return accepted(
    {
      ...state,
      pieces: state.pieces.filter((candidate) => candidate.id !== piece.id),
      selectedPieceId: state.selectedPieceId === piece.id ? null : state.selectedPieceId,
    },
    'piece.delete',
    `${actorName} deleted ${deletedName(piece)} from the game.`
  );
}

/**
 * Whether a piece may go back into the game box: whatever may be deleted, since the box can hold any piece a player could take out of the game.
 * Markers, faction tokens and pieces in a battle stay on the table, and a piece already in the box is there.
 */
export function returnablePiece(piece: TablePiece): boolean {
  return deletablePiece(piece);
}

/*
 * The piece back in the game box, whole: cards face down, as the box keeps them, and tokens as they lay.
 * A face-down token stays face down, so returning a secret draw, such as a discovery token, never reveals it.
 * It stays a piece of its own there, so taking it out again brings back exactly what went in.
 */
function returnPieceToBox(state: TableState, piece: TablePiece, actorName: string): TableState {
  if (!returnablePiece(piece)) {
    throw new GameRejection(`${publicPieceLabel(piece)} cannot be returned to the game box.`);
  }
  const boxed: TablePiece = {
    ...piece,
    inventory: 'shared',
    items: piece.kind === 'card' ? piece.items.map((item) => ({ ...item, faceUp: false })) : piece.items,
  };
  return accepted(
    {
      ...state,
      pieces: state.pieces.map((candidate) => (candidate.id === piece.id ? boxed : candidate)),
      selectedPieceId: state.selectedPieceId === piece.id ? null : state.selectedPieceId,
    },
    'piece.box-return',
    `${actorName} returned ${deletedName(piece)} to the game box.`
  );
}

/** The spice already resting on the spot a new stack would spawn at, if any. */
function spiceAt(state: TableState, piece: TablePiece): TablePiece | undefined {
  return state.pieces.find(
    (candidate) => isSpicePiece(candidate) && planarDistance(candidate.position, piece.position) < 0.000001
  );
}

/** The table with new spice added to the stack already on the spot, or set down as its own stack. */
function withSpawnedSpice(state: TableState, piece: TablePiece, existing: TablePiece | undefined): TablePiece[] {
  return existing
    ? state.pieces.map((candidate) =>
        candidate === existing ? { ...existing, items: [...existing.items, ...piece.items] } : candidate
      )
    : [...state.pieces, piece];
}

export function spawnSpiceInState(state: TableState, count: number, actorName = 'A player'): TableState {
  const piece = createSpiceStack(state.nextEventNumber, count);
  const existing = spiceAt(state, piece);
  if (existing?.locked) {
    throw new GameRejection('The spice at the Spice Bank is locked or being moved.');
  }
  if (
    !isCollisionFreePosition(
      piece,
      piece.position,
      state.pieces.filter((candidate) => candidate !== existing)
    )
  ) {
    throw new GameRejection('Move the piece blocking the Spice Bank spawn point first.');
  }
  piece.zoneId = nearestZone(piece.position)?.id ?? null;
  const pieces = withSpawnedSpice(state, piece, existing);
  return accepted(
    { ...state, pieces, selectedPieceId: existing?.id ?? piece.id },
    'spice.spawn',
    `${actorName} spawned ${count} spice.`
  );
}

/**
 * Spice dragged out of the Spice Bank and let go at `position` lands there as a carried stack would: on a spice stack it joins it, and in a territory it packs in with the stacks already there.
 */
export function spawnSpiceAtInState(
  state: TableState,
  count: number,
  position: Vector3Tuple,
  actorName = 'A player'
): TableState {
  /* Let go over the Spice Bank, the spice would only go back into it, so nothing is taken. */
  if (isSpiceBankPosition(position)) {
    throw new GameRejection('Let go of the spice away from the Spice Bank to take it out.');
  }
  const piece = createSpiceStack(state.nextEventNumber, count);
  const held = { ...state, pieces: [...state.pieces, piece] };
  const draft = draftForGesture(piece, 'whole')!;
  const settled = settleCarryAtPosition(held, draft, position);
  if (!settled) {
    throw new GameRejection(noRoomMessage(held, draft, position));
  }
  const placed = requireAccepted(held, applyDraftToState(held, settled, actorName));
  const [latest, ...earlier] = placed.events;
  return {
    ...placed,
    events: [
      { ...latest!, command: 'spice.spawn', message: `${actorName} took ${count} spice from the Spice Bank.` },
      ...earlier,
    ],
  };
}

/* Web Crypto is in the Worker, the browser and Node alike; rejection sampling keeps every index equally likely. */
function randomIndex(count: number): number {
  const limit = Math.floor(2 ** 32 / count) * count;
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return value! < limit ? value! % count : randomIndex(count);
}

/** The free spot nearest `near`; without one, the first free shared item spot on the shelf, else the free spot nearest it. */
function drawnTokenPosition(piece: TablePiece, obstacles: TablePiece[], near?: Vector3Tuple): Vector3Tuple | null {
  if (near) {
    return nearestCollisionFreePosition(piece, restingPositionAt(near, piece), obstacles);
  }
  const free = SHARED_ITEM_PLACEMENT_ANCHORS.map((anchor) => restingPositionAt(anchor.position, piece)).find(
    (position) => isCollisionFreePosition(piece, position, obstacles)
  );
  return free ?? nearestCollisionFreePosition(piece, SHARED_ITEM_PLACEMENT_ANCHORS[0]!.position, obstacles);
}

/* How each kind of draw reads: a tech token is drawn face up and named; a Discovery token face down and unnamed. */
const TOKEN_DRAWS = {
  'token-tech': {
    faceUp: true,
    id: 'tech',
    command: 'tech-token.draw',
    empty: 'There are no tech tokens left in the game box.',
    crowded: 'Make room on the table before drawing a tech token.',
    drew: (actorName: string, name: string) => `${actorName} drew ${name} from the tech tokens.`,
  },
  discovery: {
    faceUp: false,
    id: 'drawn',
    command: 'token.draw',
    empty: 'There are no Discovery tokens with that back left in the game box.',
    crowded: 'Make room on the table before drawing a Discovery token.',
    drew: (actorName: string) => `${actorName} drew a Discovery token at random from the game box, face down.`,
  },
} as const;

/**
 * One token, picked at random from those the draw names in the game box, set down near `near`, or on the table shelf when there is none.
 * Each token is as likely as any other, however they are stacked;
 * one drawn off a stack leaves the rest in the game box.
 * A tech token lands face up and keeps its piece's id when it was the last of it.
 * A Discovery token lands face down under a new id and an unnamed log line, so neither says which one it is.
 */
export function drawTokenInState(
  state: TableState,
  from: TokenDraw,
  actorName = 'A player',
  near?: Vector3Tuple,
  pick = randomIndex
): TableState {
  const draw = TOKEN_DRAWS[from.type];
  const tokens = drawableTokens(state.pieces, from);
  if (!tokens.length) {
    throw new GameRejection(draw.empty);
  }
  const { piece: source, item } = tokens[pick(tokens.length)]!;
  const rest = source.items.filter((candidate) => candidate !== item);
  const id = rest.length || !draw.faceUp ? `${draw.id}-${state.nextEventNumber}` : source.id;
  /*
   * A face-down draw also leaves behind the item id and stack key it had in the game box, where everyone saw it face up:
   * either would name it on the table, so it takes a new item id and a stack key of its back alone.
   */
  const drawn: TablePiece = draw.faceUp
    ? { ...source, id, inventory: undefined, items: [{ ...item, faceUp: true }] }
    : {
        ...source,
        id,
        inventory: undefined,
        stackKey: `token:back:${item.artwork?.back ?? ''}`,
        items: [{ ...item, id: `${id}-token`, faceUp: false }],
      };
  /* A tech token keeps its name on the table and in the game box, where a counted label would only say "Shared tokens". */
  const pieces = state.pieces.flatMap((candidate) =>
    candidate !== source ? [candidate] : rest.length ? [{ ...source, items: rest }] : []
  );
  const position = drawnTokenPosition(drawn, pieces, near);
  if (!position) {
    throw new GameRejection(draw.crowded);
  }
  drawn.position = restingPositionAt(position, drawn);
  drawn.zoneId = nearestZone(position)?.id ?? null;
  return accepted(
    { ...state, pieces: [...pieces, drawn], selectedPieceId: drawn.id },
    draw.command,
    draw.drew(actorName, item.artwork?.name ?? drawn.label)
  );
}

/** One tech token drawn at random from the game box, face up: the draw the older `tech-token-draw` command asks for. */
export function drawTechTokenInState(
  state: TableState,
  actorName = 'A player',
  near?: Vector3Tuple,
  pick = randomIndex
): TableState {
  return drawTokenInState(state, TECH_TOKEN_DRAW, actorName, near, pick);
}

/* What each shelf whose tokens can be hidden is called in the log. */
const HIDDEN_SHELVES: Record<HideableShelf, string> = { 'token-tech': 'tech tokens', discovery: 'Discovery tokens' };

/**
 * The tokens a game box shelf's Hide covers turned face down, or face up again: every tech token there, or every Discovery token.
 * Hiding also lays every token alone, shuffles them and gives each a new id and a stack key of its back alone, so neither their order, their stacks nor their ids say which one a later draw took.
 * A token somebody is carrying out is left as it is.
 */
export function hideBoxTokensInState(
  state: TableState,
  type: HideableShelf,
  hidden: boolean,
  actorName = 'A player',
  pick = randomIndex
): TableState {
  const covered = new Set(hideableBoxTokens(state.pieces, type));
  const onShelf = (piece: TablePiece) => covered.has(piece);
  const shelf = state.pieces.filter(onShelf);
  if (!shelf.length) {
    throw new GameRejection(`There are no ${HIDDEN_SHELVES[type]} in the game box.`);
  }
  /* Hidden, every token lies alone, since a stack's size would tell its tokens apart from the rest. */
  const placed = hidden
    ? shuffled(
        shelf.flatMap((piece) => piece.items.map((item) => ({ ...piece, items: [{ ...item, faceUp: false }] }))),
        pick
      ).map((piece, index) => renamedFaceDown(piece, state, index))
    : shelf.map((piece) => ({ ...piece, items: piece.items.map((item) => ({ ...item, faceUp: true })) }));
  const first = state.pieces.findIndex(onShelf);
  const others = state.pieces.filter((piece) => !onShelf(piece));
  const pieces = [...others.slice(0, first), ...placed, ...others.slice(first)];
  return accepted(
    { ...state, pieces },
    hidden ? 'box.hide' : 'box.show',
    `${actorName} turned the ${HIDDEN_SHELVES[type]} in the game box ${hidden ? 'face down' : 'face up'}.`
  );
}

/* A uniformly shuffled copy. */
function shuffled<Item>(items: readonly Item[], pick: (count: number) => number): Item[] {
  const rest = [...items];
  return items.map(() => rest.splice(pick(rest.length), 1)[0]!);
}

/* A face-down token under ids and a stack key that name nothing but its back. */
function renamedFaceDown(piece: TablePiece, state: TableState, index: number): TablePiece {
  const id = `boxed-${state.nextEventNumber}-${index + 1}`;
  return {
    ...piece,
    id,
    stackKey: `token:back:${piece.items[0]?.artwork?.back ?? ''}`,
    items: piece.items.map((item) => ({ ...item, id: `${id}-token` })),
  };
}

function lockPiece(state: TableState, piece: TablePiece): TableState {
  const locked = !piece.locked;
  return accepted(
    {
      ...state,
      pieces: state.pieces.map((candidate) => (candidate.id === piece.id ? { ...piece, locked } : candidate)),
    },
    'piece.lock',
    `${publicPieceLabel(piece)} ${locked ? 'locked' : 'unlocked'}.`
  );
}

/** One press of Q or E turns a piece this far. */
const ROTATE_STEP = Math.PI / 12;

/** The net turn of a held rotation in 15° steps, clockwise positive, folded into half a turn either way. */
export function foldedTurns(turns: number): number {
  const folded = ((turns % 24) + 24) % 24;
  return folded > ROTATE_STEPS_LIMIT ? folded - 24 : folded;
}

/** The piece turned by `turns` 15° steps, clockwise positive, resting where it lands; null when it would overlap another piece, or for a faction token, which always faces the board. */
export function rotatedPiece(state: TableState, piece: TablePiece, turns: number): TablePiece | null {
  if (isFactionToken(piece)) {
    return null;
  }
  const orientation = piece.orientation - turns * ROTATE_STEP;
  const rules = placementRules(
    state.pieces,
    piece,
    state.pieces.filter((candidate) => candidate.id !== piece.id)
  );
  /* A leader turning in a pile keeps its place in it: still above the discs it lay on, still below the ones on it. */
  const beneath = rules.obstacles.filter((other) => other.position[1] < piece.position[1]);
  /* A round stack resting over part of another in a crowded sector turns in place: its footprint stays the same, so that overlap is no collision, and it keeps its lift. */
  const overlapped = hasRoundFootprint(piece)
    ? rules.obstacles.filter((other) => piecesOverlapAt(piece, piece.position, other))
    : [];
  const resting = restingAmongLeaders(piece, restingPositionAt(piece.position, { ...piece, orientation }), beneath);
  const rotated = {
    ...piece,
    orientation,
    position: (overlapped.length > 0
      ? [resting[0], Math.max(resting[1], piece.position[1]), resting[2]]
      : resting) as Vector3Tuple,
  };
  const obstacles = rules.obstacles.filter((other) => !overlapped.includes(other));
  return isCollisionFreePosition(rotated, rotated.position, obstacles) && rules.fits(rotated.position, orientation)
    ? rotated
    : null;
}

function rotatePiece(state: TableState, piece: TablePiece, direction: -1 | 1, steps = 1): TableState {
  if (isFactionToken(piece)) {
    throw new GameRejection(`${publicPieceLabel(piece)} always faces the board.`);
  }
  const rotated = rotatedPiece(state, piece, direction * steps);
  if (!rotated) {
    throw new GameRejection(`There is no room to rotate ${publicPieceLabel(piece)} here.`);
  }
  return accepted(
    {
      ...state,
      pieces: withRidersCarried(state.pieces, rotated).map((candidate) =>
        candidate.id === piece.id ? rotated : candidate
      ),
    },
    'piece.rotate',
    `${publicPieceLabel(piece)} rotated ${direction > 0 ? 'clockwise' : 'counterclockwise'} by ${steps * 15} degrees.`
  );
}

function stackPiece(state: TableState, piece: TablePiece): TableState {
  const target = compatibleStackTarget(state, piece, piece.position, { includeNearby: true });
  if (!target) {
    throw new GameRejection('There is no compatible stack nearby.');
  }
  return requireAccepted(
    state,
    applyDraftToState(state, {
      operation: 'merge',
      pieceId: piece.id,
      sourcePieceId: piece.id,
      pickedUpItemIds: piece.items.map((item) => item.id),
      withdrawals: [],
      origin: [...piece.position],
      originOrientation: piece.orientation,
      position: stackPreviewPositionFor(target),
      orientation: piece.orientation,
      targetZoneId: target.zoneId,
      targetPieceId: target.id,
    })
  );
}

function remainingPieces(state: TableState, piece: TablePiece, remaining: TablePiece['items']): TablePiece[] {
  return state.pieces.flatMap((candidate) => {
    if (candidate.id !== piece.id) {
      return [candidate];
    }
    if (!remaining.length) {
      return [];
    }
    return [{ ...candidate, items: remaining, label: labelForCount(candidate, remaining.length, state.factionNames) }];
  });
}

function splitPlacement(state: TableState, piece: TablePiece, count: number) {
  const remaining = piece.items.slice(0, -count);
  const [offsetX, offsetZ] = piece.kind === 'card' ? [1, 0.25] : [0.325, 0.125];
  const split: TablePiece = {
    ...piece,
    id: `split-${state.nextEventNumber}`,
    label: labelForCount(piece, count, state.factionNames, true),
    items: piece.items.slice(-count),
    position: [piece.position[0] + offsetX, piece.position[1], piece.position[2] + offsetZ],
  };
  const pieces = remainingPieces(state, piece, remaining);
  const position = nearestCollisionFreePosition(split, split.position, pieces);
  if (!position) {
    throw new GameRejection(`There is no clear space beside ${publicPieceLabel(piece)}.`);
  }
  split.position = restingPositionAt(position, split);
  split.zoneId = nearestZone(position)?.id ?? null;
  return [...pieces, split];
}

function splitDescription(piece: TablePiece, count: number) {
  const [one, many] = pieceUnits(piece);
  return `${count} ${count === 1 ? one : many} taken from ${publicPieceLabel(piece)}.`;
}

/* Only a stack or deck of two or more splits. */
const canSplit = (piece: TablePiece) => pieceCount(piece) > 1;

/**
 * Whether the room takes up a flip, turn or split of this piece, by the same checks it runs before working out where the result goes: the piece is there and unlocked, a flip needs a card or force, and a split needs two or more.
 * The keyboard shortcuts window asks it which piece keys are live.
 */
export function offersPieceAction(piece: TablePiece | undefined, kind: 'flip' | 'rotate' | 'split'): boolean {
  if (!piece || pieceCount(piece) === 0 || gestureBlockReason(piece)) {
    return false;
  }
  if (kind === 'flip') {
    return isFlippablePiece(piece);
  }
  return kind === 'split' ? canSplit(piece) : true;
}

function splitPiece(state: TableState, piece: TablePiece, requestedCount: number): TableState {
  if (!canSplit(piece)) {
    throw new GameRejection('That piece cannot be split.');
  }
  const count = Math.min(requestedCount, pieceCount(piece));
  return accepted(
    { ...state, pieces: splitPlacement(state, piece, count) },
    piece.kind === 'card' ? 'deck.draw' : 'stack.split',
    splitDescription(piece, count)
  );
}
