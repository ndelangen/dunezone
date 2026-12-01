import {
  factionTokenInSector,
  factionTokenRingAngle,
  factionTokenRingPose,
  factionTokenSectorPose,
  isFactionToken,
  sectorIndexAt,
} from './factionToken';
import { gestureBlockReason, isFlippablePiece, nearestZone, pieceCount, zoneById } from './model';
import type { DraftMove, TableEvent, TableItem, TablePiece, TableState, Vector3Tuple } from './model';
import { publicPieceLabel } from './peeking';
import { placementRules, withRidersCarried } from './pointerRiders';
import { isSpicePiece } from './spice';
import { isSpiceBankPosition } from './spiceBank';
import type { SpiceGift } from './spiceReserve';
import { moveStormCounterclockwise } from './stormSector';
import { placementAnchorAtPosition } from './tableFurnitureLayout';
import type { PlacementAnchor } from './tableFurnitureLayout';
import {
  BOARD_RIM_RADIUS,
  nearestBy,
  planarDistance,
  restingPositionAt,
  stackPreviewPositionFor,
} from './tableGeometry';
import {
  clampPositionToTable,
  isOverlapFreePosition,
  isOnRoundTable,
  TABLE_PLAY_RADIUS,
  restingAmongLeaders,
  nearestCollisionFreePosition,
  piecesCanStack,
  piecesTouchForStack,
} from './tablePhysics';
import {
  keepsInsideTerritory,
  packsInTerritory,
  territoryAtTable,
  territoryLanding,
  withNudges,
} from './territoryPlacement';
import { isTroopStack } from './troop';
import type { TroopReserveSpot } from './troopReserves';

export function eventId(number: number): string {
  return `evt-${String(number).padStart(3, '0')}`;
}

/*
 * Hand-built card stacks without artwork (the local demo, a supply whose back is unpublished) stack only by key,
 * so the key is the one name they carry that no merge, split or deal can change.
 */
const CARD_STACK_NAMES: Readonly<Record<string, string>> = {
  'cards:treachery': 'Treachery',
  'cards:traitor': 'Traitor',
};

/*
 * The stable name of a card stack, if it has one: the word printed on its back, or for a stack without artwork, its key's name.
 * A blank back word names nothing. Cards with artwork stack by their back, not their key, so their key is never read.
 */
function cardStackName(piece: TablePiece): string | undefined {
  const artwork = piece.items[0]?.artwork;
  if (artwork) {
    return artwork.backName?.trim() ? artwork.backName : undefined;
  }
  return piece.stackKey ? CARD_STACK_NAMES[piece.stackKey] : undefined;
}

/**
 * The name a stack takes when its own items change.
 * A card stack is its stable name with the noun for its count: card, cards while held, deck otherwise;
 * without a stable name it reads as plain Card, Cards or Deck, never as its own earlier label.
 * A troop or token stack is named by its owner: the faction's display name, or Shared for a piece no faction owns.
 */
export function labelForCount(
  piece: TablePiece,
  count: number,
  factionNames: TableState['factionNames'],
  held = false
): string {
  if (isSpicePiece(piece)) {
    return 'Spice';
  }
  if (piece.kind === 'card') {
    return cardStackLabel(piece, count, held);
  }
  if (piece.kind === 'force') {
    return forceStackLabel(piece, count, factionNames);
  }
  return piece.label;
}

function cardStackLabel(piece: TablePiece, count: number, held: boolean): string {
  const noun = count === 1 ? 'card' : held ? 'cards' : 'deck';
  const name = cardStackName(piece);
  return name ? `${name} ${noun}` : capitalized(noun);
}

function forceStackLabel(piece: TablePiece, count: number, factionNames: TableState['factionNames']): string {
  const owner = piece.owner === 'shared' ? 'Shared' : factionNames[piece.owner];
  const [unit, units] = pieceUnits(piece);
  /* Every faction that owns a piece has a seat, so a missing name reads as plain troops or tokens rather than an id. */
  const [one, many] = owner ? [`${owner} ${unit}`, `${owner} ${units}`] : [capitalized(unit), capitalized(units)];
  return count === 1 ? one : many;
}

/** What one and several of a stack's units are called in a table event: cards, spice, troops or tokens. */
export function pieceUnits(piece: TablePiece): readonly [one: string, many: string] {
  if (piece.kind === 'card') {
    return ['card', 'cards'];
  }
  if (isSpicePiece(piece)) {
    return ['spice', 'spice'];
  }
  return isTroopStack(piece) ? ['troop', 'troops'] : ['token', 'tokens'];
}

function capitalized(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function withdrawnIdsFor(draft: DraftMove, sourcePieceId: string): Set<string> {
  return new Set(
    draft.withdrawals
      .filter((withdrawal) => withdrawal.sourcePieceId === sourcePieceId)
      .map((withdrawal) => withdrawal.itemId)
  );
}

function remainingItemsFor(piece: TablePiece, draft: DraftMove): TableItem[] {
  const withdrawnIds = withdrawnIdsFor(draft, piece.id);
  return withdrawnIds.size ? piece.items.filter((item) => !withdrawnIds.has(item.id)) : piece.items;
}

function hasExactItemOrder(piece: TablePiece, itemIds: string[]): boolean {
  return piece.items.length === itemIds.length && piece.items.every((item, index) => item.id === itemIds[index]);
}

function canonicalHeldMatchesDraft(piece: TablePiece | undefined, draft: DraftMove): boolean {
  if (!piece) {
    return true;
  }
  return piece.id === draft.sourcePieceId && hasExactItemOrder(piece, draft.pickedUpItemIds);
}

function initialWithdrawalsMatchDraft(canonicalHeld: TablePiece | undefined, draft: DraftMove): boolean {
  if (canonicalHeld) {
    return true;
  }
  const itemIds = draft.withdrawals.slice(0, draft.pickedUpItemIds.length).map((withdrawal) => withdrawal.itemId);
  return (
    itemIds.length === draft.pickedUpItemIds.length && itemIds.every((id, index) => id === draft.pickedUpItemIds[index])
  );
}

function withdrawnItemsFor(state: TableState, draft: DraftMove): TableItem[] {
  return [...draft.withdrawals].reverse().flatMap((withdrawal) => {
    const source = state.pieces.find((piece) => piece.id === withdrawal.sourcePieceId);
    const item = source?.items.find((candidate) => candidate.id === withdrawal.itemId);
    return item ? [item] : [];
  });
}

function canonicalHeldAtPose(piece: TablePiece | undefined, draft: DraftMove): TablePiece | null {
  return piece
    ? {
        ...piece,
        inventory: undefined,
        battleOverlay: undefined,
        position: [...draft.position],
        orientation: draft.orientation,
      }
    : null;
}

/** The piece a carry holds, as it would land: turned over once for every flip made in hand. */
export function heldPieceFor(state: TableState, draft: DraftMove): TablePiece | null {
  const held = pieceAsPickedUp(state, draft);
  const flips = draft.flips ?? 0;
  if (!held || flips === 0 || !isFlippablePiece(held)) {
    return held;
  }
  return {
    ...held,
    items: flips % 2 === 1 ? turnedOver(held.items) : held.items,
    flipRevision: (held.flipRevision ?? 0) + flips,
  };
}

function pieceAsPickedUp(state: TableState, draft: DraftMove): TablePiece | null {
  const canonicalHeld = state.pieces.find((piece) => piece.id === draft.pieceId);
  if (!canonicalHeldMatchesDraft(canonicalHeld, draft)) {
    return null;
  }
  if (draft.withdrawals.length === 0) {
    const held = canonicalHeldAtPose(canonicalHeld, draft);
    return held && canonicalHeld?.inventory
      ? { ...held, items: held.items.map((item) => ({ ...item, faceUp: false })) }
      : held;
  }
  return withdrawalsAsPickedUp(state, draft, canonicalHeld);
}

/* A carry that took items off stacks holds them on top of whatever it already held, dressed as its source. */
function withdrawalsAsPickedUp(
  state: TableState,
  draft: DraftMove,
  canonicalHeld: TablePiece | undefined
): TablePiece | null {
  const source = state.pieces.find((piece) => piece.id === draft.sourcePieceId);
  if (!source) {
    return null;
  }
  if (!initialWithdrawalsMatchDraft(canonicalHeld, draft)) {
    return null;
  }
  const withdrawnItems = withdrawnItemsFor(state, draft);
  if (withdrawnItems.length !== draft.withdrawals.length) {
    return null;
  }
  const baseItems = canonicalHeld ? remainingItemsFor(canonicalHeld, draft) : [];
  const items = [...withdrawnItems, ...baseItems];
  return {
    ...source,
    id: draft.pieceId,
    inventory: undefined,
    battleOverlay: undefined,
    label: labelForCount(source, items.length, state.factionNames, true),
    items: source.inventory ? items.map((item) => ({ ...item, faceUp: false })) : items,
    position: [...draft.position],
    orientation: draft.orientation,
    zoneId: source.zoneId,
    locked: source.locked,
  };
}

function remainingRenderedPiece(
  state: TableState,
  piece: TablePiece,
  draft: DraftMove,
  heldPiece: TablePiece
): TablePiece[] {
  if (piece.id === draft.pieceId) {
    return [heldPiece];
  }
  const remaining = pieceWithoutWithdrawals(state, piece, draft);
  if (remaining.length) {
    return remaining;
  }
  return withdrawnIdsFor(draft, piece.id).size > 0 ? [{ ...piece, items: [] }] : [];
}

/** A piece with the draft's withdrawals taken off, renamed only if it lost items; nothing once it has none left. */
function pieceWithoutWithdrawals(state: TableState, piece: TablePiece, draft: DraftMove): TablePiece[] {
  const withdrawn = withdrawnIdsFor(draft, piece.id).size > 0;
  const items = remainingItemsFor(piece, draft);
  if (!items.length) {
    return [];
  }
  return [withdrawn ? { ...piece, label: labelForCount(piece, items.length, state.factionNames), items } : piece];
}

/* A whole piece in hand shows each flip made while it is held. */
function withHeldTurnedOver(state: TableState, draft: DraftMove | null | undefined) {
  if (!draft?.flips) {
    return state.pieces;
  }
  const held = heldPieceFor(state, draft);
  return held ? state.pieces.map((piece) => (piece.id === held.id ? held : piece)) : state.pieces;
}

export function renderedPiecesFor(state: TableState): TablePiece[] {
  const draft = state.draftMove;
  const isShown = (piece: TablePiece) => !piece.inventory || piece.id === draft?.pieceId;
  if (!draft || draft.withdrawals.length === 0) {
    return withHeldTurnedOver(state, draft).filter(isShown);
  }
  const heldPiece = heldPieceFor(state, draft);
  if (!heldPiece) {
    return state.pieces.filter(isShown);
  }
  const canonicalHeld = state.pieces.some((piece) => piece.id === draft.pieceId);
  const remainingPieces = state.pieces.flatMap((piece) => remainingRenderedPiece(state, piece, draft, heldPiece));
  return (canonicalHeld ? remainingPieces : [...remainingPieces, heldPiece]).filter(isShown);
}

function appendEvent(state: TableState, event: TableEvent): Pick<TableState, 'events' | 'nextEventNumber'> {
  return {
    events: [event, ...state.events].slice(0, 8),
    nextEventNumber: state.nextEventNumber + 1,
  };
}

function logged(state: TableState, command: string, message: string, status: TableEvent['status']): TableState {
  return {
    ...state,
    ...appendEvent(state, { id: eventId(state.nextEventNumber), command, message, status, publicCopyVersion: 1 }),
  };
}

/** The table with one accepted event appended, numbered from the table's own event counter. */
export function accepted(state: TableState, command: string, message: string): TableState {
  return logged(state, command, message, 'accepted');
}

function rejection(state: TableState, command: string, message: string): TableState {
  return logged(state, command, message, 'rejected');
}

type StackTargetOptions = { draft?: DraftMove | null; includeNearby?: boolean };

function stackCandidateIsAvailable(source: TablePiece, candidate: TablePiece): boolean {
  if (candidate.id === source.id || candidate.locked) {
    return false;
  }
  return candidate.items.length > 0 && piecesCanStack(source, candidate);
}

function stackCandidateIsNear(
  source: TablePiece,
  position: Vector3Tuple,
  candidate: TablePiece,
  includeNearby: boolean
): boolean {
  if (piecesTouchForStack(source, position, candidate)) {
    return true;
  }
  const nearbyRange = source.kind === 'card' ? 1.3 : 0.575;
  return includeNearby && planarDistance(position, candidate.position) <= nearbyRange;
}

function availableStackCandidates(state: TableState, source: TablePiece, draft: DraftMove | null): TablePiece[] {
  return state.pieces
    .map((candidate) => ({
      ...candidate,
      items: draft ? remainingItemsFor(candidate, draft) : candidate.items,
    }))
    .filter((candidate) => !candidate.inventory && stackCandidateIsAvailable(source, candidate));
}

export function compatibleStackTarget(
  state: TableState,
  source: TablePiece,
  position: Vector3Tuple,
  { draft = null, includeNearby = false }: StackTargetOptions = {}
): TablePiece | null {
  return nearestBy(availableStackCandidates(state, source, draft), (candidate) =>
    stackCandidateIsNear(source, position, candidate, includeNearby)
      ? planarDistance(position, candidate.position)
      : null
  );
}

function placementObstaclesFor(state: TableState, draft: DraftMove): TablePiece[] {
  return renderedPiecesFor({ ...state, draftMove: draft }).filter(
    (piece) => piece.id !== draft.pieceId && pieceCount(piece) > 0
  );
}

/** The draft as a plain move to a position, landing in a zone or none, onto no stack. */
/* A draft before it is settled: the nudges of an earlier settlement no longer hold once it moves. */
function unsettled({ nudges: _settled, ...draft }: DraftMove): DraftMove {
  return draft;
}

function moveDraftTo(draft: DraftMove, position: Vector3Tuple, targetZoneId: string | null): DraftMove {
  return { ...unsettled(draft), operation: 'move', position, targetZoneId, targetPieceId: null };
}

export function projectCarryAtPosition(state: TableState, draft: DraftMove, position: Vector3Tuple): DraftMove | null {
  const piece = heldPieceFor(state, draft);
  if (!piece) {
    return null;
  }
  if (isSpicePiece(piece) && isSpiceBankPosition(position)) {
    return moveDraftTo(draft, [...position], null);
  }
  if (isFactionToken(piece)) {
    const pose = factionTokenRingPose(factionTokenRingAngle(position), position[1]);
    return { ...moveDraftTo(draft, pose.position, null), orientation: pose.orientation };
  }
  const placementAnchor = placementAnchorAtPosition(piece, position);
  const targetPiece = anchoredStackTarget(state, draft, piece, position, placementAnchor);
  if (targetPiece) {
    return {
      ...unsettled(draft),
      operation: 'merge',
      position: [...position],
      targetZoneId: targetPiece.zoneId,
      targetPieceId: targetPiece.id,
    };
  }
  if (placementAnchor) {
    return moveDraftTo(draft, [placementAnchor.position[0], position[1], placementAnchor.position[2]], null);
  }
  return moveDraftTo(draft, [...position], nearestZone(position)?.id ?? null);
}

/* The stack a held piece would join at `position`, judged in the anchor's pose and spot when it falls in one. */
function anchoredStackTarget(
  state: TableState,
  draft: DraftMove,
  piece: TablePiece,
  position: Vector3Tuple,
  placementAnchor: PlacementAnchor | null
): TablePiece | null {
  const projectedPiece = placementAnchor ? { ...piece, orientation: placementAnchor.orientation } : piece;
  const targetPosition = placementAnchor?.position ?? position;
  return compatibleStackTarget(state, projectedPiece, targetPosition, { draft });
}

/* A faction token settles at the centre of the sector it is over; a locked token already standing there keeps its place. */
function settleFactionTokenAt(state: TableState, draft: DraftMove, piece: TablePiece, position: Vector3Tuple) {
  const pose = factionTokenSectorPose(position);
  const occupant = factionTokenInSector(state.pieces, pose.position, draft.sourcePieceId);
  if (occupant?.locked) {
    return null;
  }
  /* The occupant steps aside only when it trades sectors; one already sharing the carried token's own sector stays an obstacle. */
  const swapping = occupant && sectorIndexAt(occupant.position) !== sectorIndexAt(draft.origin) ? occupant : undefined;
  const obstacles = placementObstaclesFor(state, draft).filter((candidate) => candidate.id !== swapping?.id);
  const placed = { ...piece, orientation: pose.orientation };
  const resting = restingPositionAt(pose.position, placed);
  if (!isOverlapFreePosition(placed, resting, obstacles)) {
    return null;
  }
  if (swapping && !swapLandingIsClear(swapping, draft, obstacles)) {
    return null;
  }
  return { ...moveDraftTo(draft, resting, null), orientation: pose.orientation };
}

/* The token traded out takes the sector the carried one came from, which must be clear of everything but the two tokens. */
function swapLandingIsClear(occupant: TablePiece, draft: DraftMove, obstacles: TablePiece[]) {
  const pose = factionTokenSectorPose(draft.origin);
  const moved = { ...occupant, orientation: pose.orientation };
  return isOverlapFreePosition(moved, restingPositionAt(pose.position, moved), obstacles);
}

function settleMoveAtPosition(
  state: TableState,
  draft: DraftMove,
  piece: TablePiece,
  position: Vector3Tuple
): DraftMove | null {
  if (isFactionToken(piece)) {
    return settleFactionTokenAt(state, draft, piece, position);
  }
  const placementAnchor = placementAnchorAtPosition(piece, position);
  if (placementAnchor) {
    const anchoredPiece = {
      ...piece,
      orientation: placementAnchor.orientation,
    };
    const anchoredPosition = restingPositionAt(placementAnchor.position, anchoredPiece);
    const rules = placementRules(state.pieces, piece, placementObstaclesFor(state, draft));
    if (
      !isOverlapFreePosition(anchoredPiece, anchoredPosition, rules.obstacles) ||
      !rules.fits(anchoredPosition, placementAnchor.orientation)
    ) {
      return null;
    }
    return { ...moveDraftTo(draft, anchoredPosition, null), orientation: placementAnchor.orientation };
  }
  const landing = territoryLanding(
    state,
    piece,
    restingPositionAt(position, piece),
    placementObstaclesFor(state, draft)
  );
  if (landing !== undefined) {
    return (
      landing && {
        ...moveDraftTo(draft, landing.position, nearestZone(landing.position)?.id ?? null),
        nudges: landing.nudges,
      }
    );
  }
  const clampedPosition = clampPositionToTable(piece, restingPositionAt(position, piece));
  const rules = placementRules(state.pieces, piece, placementObstaclesFor(state, draft));
  const inside = keepsInsideTerritory(state, piece, state.pieces);
  const resolvedPosition = nearestCollisionFreePosition(
    piece,
    clampedPosition,
    rules.obstacles,
    (candidate) => rules.fits(candidate) && inside(candidate)
  );
  if (!resolvedPosition) {
    return null;
  }
  const restingPosition = restingAmongLeaders(piece, restingPositionAt(resolvedPosition, piece), rules.obstacles);
  return moveDraftTo(draft, restingPosition, nearestZone(restingPosition)?.id ?? null);
}

/** Why a carry let go at `position` found no place to rest: the territory it was let go over is full, or the table has no clear space. */
export function noRoomMessage(state: TableState, draft: DraftMove, position: Vector3Tuple): string {
  const piece = heldPieceFor(state, draft);
  const territory = piece && territoryAtTable(state, position);
  return piece && territory && packsInTerritory(piece)
    ? `${territory.name} has no room for that.`
    : 'There is no clear space for that object.';
}

export function settleCarryAtPosition(state: TableState, draft: DraftMove, position: Vector3Tuple): DraftMove | null {
  const projected = projectCarryAtPosition(state, draft, position);
  if (!projected) {
    return null;
  }
  const piece = heldPieceFor(state, projected);
  if (!piece) {
    return null;
  }
  if (isSpicePiece(piece) && isSpiceBankPosition(position)) {
    return projected;
  }
  if (projected.operation === 'merge' && projected.targetPieceId) {
    const target = state.pieces.find((candidate) => candidate.id === projected.targetPieceId);
    if (!target) {
      return null;
    }
    const targetItems = remainingItemsFor(target, projected);
    return {
      ...projected,
      position: stackPreviewPositionFor({ ...target, items: targetItems }),
    };
  }
  return settleMoveAtPosition(state, projected, piece, position);
}

/**
 * A piece played from a hand onto a placement anchor or into a territory settles the way a carry released there would.
 * On an anchor it takes the anchor's pose, or joins the compatible stack already resting in it with the played items on top;
 * in a territory it packs in with the stacks already there, which shift over to make room.
 * A drop that misses every anchor and territory returns null so the caller keeps its own placement.
 */
export function playFromHandSettled(state: TableState, piece: TablePiece, position: Vector3Tuple): TableState | null {
  const inTerritory = packsInTerritory(piece) && territoryAtTable(state, position);
  if (!placementAnchorAtPosition(piece, position) && !inTerritory) {
    return null;
  }
  const table = { ...state, pieces: [...state.pieces, piece] };
  const draft = draftForGesture(piece, 'whole');
  const settled = draft && settleCarryAtPosition(table, draft, position);
  if (!settled) {
    return rejection(
      state,
      'piece.move',
      draft ? noRoomMessage(table, draft, position) : 'There is no clear space for that object.'
    );
  }
  return applyDraftToState(table, settled);
}

/*
 * A held piece turns over in hand as it would at rest, except a prediction card not yet revealed,
 * which lands face down so placing it stays its reveal (#1753). Once placed it turns like any card.
 */
export function canFlipInHand(
  piece: TablePiece | null | undefined,
  unrevealed: (stepId: string) => boolean
): piece is TablePiece {
  return (
    isFlippablePiece(piece) &&
    !piece.items.some((item) => item.artwork?.prediction && unrevealed(item.artwork.prediction.stepId))
  );
}

/** A stack turned over: its order reversed and every face the other way up. */
function turnedOver(items: TablePiece['items']): TablePiece['items'] {
  return [...items].reverse().map((item) => ({ ...item, faceUp: !item.faceUp }));
}

function flipMessageFor(flipped: TablePiece): string {
  return `${publicPieceLabel(flipped)} flipped ${flipped.items.at(-1)?.faceUp ? 'face up' : 'face down'}.`;
}

/* A carry that landed turned over is logged as a flip first, as if it were flipped where it was picked up. */
function withCarryFlipEvent(current: TableState, draft: DraftMove, piece: TablePiece): TableState {
  const turned = (draft.flips ?? 0) % 2 === 1 && isFlippablePiece(piece);
  return turned ? accepted(current, 'piece.flip', flipMessageFor(piece)) : current;
}

export function flipPieceInState(state: TableState, pieceId?: string): TableState {
  if (state.draftMove) {
    return rejection(state, 'piece.flip', 'Finish or cancel the current move before flipping.');
  }
  const selectedId = pieceId ?? state.selectedPieceId;
  const piece = state.pieces.find((candidate) => candidate.id === selectedId);
  if (!isFlippablePiece(piece)) {
    return state;
  }
  const blockedReason = gestureBlockReason(piece);
  if (blockedReason) {
    return rejection(state, 'piece.flip', blockedReason);
  }
  const items = turnedOver(piece.items);
  return accepted(
    {
      ...state,
      selectedPieceId: piece.id,
      pieces: state.pieces.map((candidate) =>
        candidate.id === piece.id
          ? { ...piece, items, battleOverlay: undefined, flipRevision: (piece.flipRevision ?? 0) + 1 }
          : candidate
      ),
    },
    'piece.flip',
    flipMessageFor({ ...piece, items })
  );
}

export function moveStormInState(state: TableState, direction: -1 | 1 = 1): TableState {
  if (direction !== -1 && direction !== 1) {
    return state;
  }
  const stormSectorIndex = moveStormCounterclockwise(state.stormSectorIndex, direction);
  return accepted(
    { ...state, stormSectorIndex },
    'storm.move',
    direction > 0
      ? `Storm advanced to sector ${stormSectorIndex + 1}.`
      : `Storm moved back to sector ${stormSectorIndex + 1}.`
  );
}

function withdrawalSource(
  state: TableState,
  withdrawal: DraftMove['withdrawals'][number],
  projectedItems: Map<string, TableItem[]>
) {
  const source = state.pieces.find((piece) => piece.id === withdrawal.sourcePieceId);
  const items = projectedItems.get(withdrawal.sourcePieceId);
  if (!source || !items?.some((item) => item.id === withdrawal.itemId)) {
    return null;
  }
  return { source, items };
}

function withdrawalConstraintMessage(state: TableState, draft: DraftMove): string | null {
  const seenItemIds = new Set<string>();
  const projectedItems = new Map(state.pieces.map((piece) => [piece.id, [...piece.items]]));
  for (const withdrawal of draft.withdrawals) {
    if (seenItemIds.has(withdrawal.itemId)) {
      return 'The held group contains the same item twice.';
    }
    seenItemIds.add(withdrawal.itemId);
    const available = withdrawalSource(state, withdrawal, projectedItems);
    if (!available) {
      return 'One of the held items is no longer available.';
    }
    const blocked = gestureBlockReason(available.source);
    if (blocked) {
      return blocked;
    }
    if (available.items.at(-1)?.id !== withdrawal.itemId) {
      return `The top of ${publicPieceLabel(available.source)} changed while the group was held.`;
    }
    available.items.pop();
  }
  return null;
}

/** Only a stack that lost items is renamed; every other stack keeps the name it has. */
function piecesWithoutWithdrawals(state: TableState, draft: DraftMove): TablePiece[] {
  return state.pieces.flatMap((piece) => pieceWithoutWithdrawals(state, piece, draft));
}

type DraftApplication = {
  current: TableState;
  rejectedBase: TableState;
  draft: DraftMove;
  piece: TablePiece;
};

type DraftResolution = DraftApplication | { rejected: TableState };

function rejectDraft(rejectedBase: TableState, command: string, message: string): DraftResolution {
  return { rejected: rejection(rejectedBase, command, message) };
}

function settleDraftApplication(application: DraftApplication): DraftResolution {
  const { current, draft, piece, rejectedBase } = application;
  /* A draft already settled into a territory carries its layout; packing the territory again could only disagree with it. */
  if (draft.nudges) {
    return application;
  }
  const settled = settleMoveAtPosition(current, draft, piece, draft.position);
  if (!settled) {
    return rejectDraft(rejectedBase, 'piece.move', 'There is no clear space for that object.');
  }
  const held = heldPieceFor(current, settled);
  if (!held) {
    return rejectDraft(rejectedBase, 'piece.move', 'The held object is no longer available.');
  }
  return { ...application, draft: settled, piece: held };
}

function validateDraftApplication(current: TableState, draft: DraftMove): DraftResolution {
  const rejectedBase = { ...current, selectedPieceId: draft.sourcePieceId, draftMove: null };
  const piece = heldPieceFor(current, draft);
  if (!piece) {
    return rejectDraft(rejectedBase, 'piece.move', 'The held object is no longer available.');
  }
  const blocked = gestureBlockReason(piece);
  if (blocked) {
    return rejectDraft(rejectedBase, 'piece.move', blocked);
  }
  const withdrawalConstraint = withdrawalConstraintMessage(current, draft);
  if (withdrawalConstraint) {
    return rejectDraft(rejectedBase, 'stack.take', withdrawalConstraint);
  }
  return { current, rejectedBase, draft, piece };
}

function resolveDraftApplication(current: TableState, draft: DraftMove): DraftResolution {
  const application = validateDraftApplication(current, draft);
  if ('rejected' in application) {
    return application;
  }
  return draft.operation === 'move' ? settleDraftApplication(application) : application;
}

function mergeTargetIsStable(piece: TablePiece, draft: DraftMove, target: TablePiece): boolean {
  if (target.locked || target.items.length === 0) {
    return false;
  }
  if (!piecesCanStack(piece, target) || target.zoneId !== draft.targetZoneId) {
    return false;
  }
  const shift = planarDistance(draft.position, target.position);
  if (shift > 0.001) {
    return false;
  }
  return piecesTouchForStack(piece, draft.position, target);
}

function mergeTargetFor({ current, draft, piece }: DraftApplication): TablePiece | null {
  const target = current.pieces.find((candidate) => candidate.id === draft.targetPieceId);
  if (!target) {
    return null;
  }
  const liveTarget = { ...target, items: remainingItemsFor(target, draft) };
  return mergeTargetIsStable(piece, draft, liveTarget) ? target : null;
}

function piecesWithoutHeld(current: TableState, draft: DraftMove, piece: TablePiece): TablePiece[] {
  const pieces = draft.withdrawals.length ? piecesWithoutWithdrawals(current, draft) : current.pieces;
  return pieces.filter((candidate) => candidate.id !== piece.id);
}

function mergeMessageFor(piece: TablePiece, target: TablePiece): string {
  const count = pieceCount(piece);
  const [one, many] = pieceUnits(piece);
  const unit = count === 1 ? one : many;
  const placement = piece.kind === 'card' ? 'placed on' : 'stacked with';
  return `${count} ${unit} ${placement} ${publicPieceLabel(target)}.`;
}

function mergeHeldItems(
  current: TableState,
  basePieces: TablePiece[],
  target: TablePiece,
  piece: TablePiece
): TablePiece[] {
  const items = [...target.items, ...piece.items];
  return basePieces.map((candidate) =>
    candidate.id === target.id
      ? {
          ...candidate,
          label: labelForCount(candidate, items.length, current.factionNames),
          items,
          battleOverlay: undefined,
        }
      : candidate
  );
}

function applyMerge(application: DraftApplication): TableState {
  const { current, rejectedBase, draft, piece } = application;
  const target = mergeTargetFor(application);
  if (!target) {
    return rejection(rejectedBase, 'stack.merge', 'That stack target moved or is no longer available.');
  }
  const basePieces = piecesWithoutHeld(current, draft, piece);
  const baseTarget = basePieces.find((candidate) => candidate.id === target.id);
  if (!baseTarget) {
    return rejection(rejectedBase, 'stack.merge', 'That stack target has no items left.');
  }
  return accepted(
    {
      ...current,
      pieces: mergeHeldItems(current, basePieces, baseTarget, piece),
      selectedPieceId: baseTarget.id,
      draftMove: null,
    },
    'stack.merge',
    mergeMessageFor(piece, target)
  );
}

function moveCommandFor({ current, draft, piece }: DraftApplication): string {
  const source = current.pieces.find((candidate) => candidate.id === draft.sourcePieceId);
  const peeledFromStack = Boolean(source && draft.withdrawals.length && pieceCount(source) > 1);
  if (!peeledFromStack) {
    return 'piece.move';
  }
  return piece.kind === 'card' ? 'deck.draw' : 'stack.split';
}

function piecesAfterMove(current: TableState, draft: DraftMove, movedPiece: TablePiece): TablePiece[] {
  if (draft.withdrawals.length) {
    return [...piecesWithoutHeld(current, draft, movedPiece), movedPiece];
  }
  return withRidersCarried(current.pieces, movedPiece).map((candidate) =>
    candidate.id === movedPiece.id ? movedPiece : candidate
  );
}

/* A faction token set down in a sector another token holds trades places with it: that token takes the sector the carried one came from. */
function swappedFactionTokens(current: TableState, draft: DraftMove, piece: TablePiece, pieces: TablePiece[]) {
  const occupant = isFactionToken(piece) && factionTokenInSector(current.pieces, draft.position, draft.sourcePieceId);
  if (!occupant || sectorIndexAt(occupant.position) === sectorIndexAt(draft.origin)) {
    return null;
  }
  const pose = factionTokenSectorPose(draft.origin);
  const moved = { ...occupant, orientation: pose.orientation, zoneId: null };
  return {
    occupant,
    pieces: pieces.map((candidate) =>
      candidate.id === occupant.id ? { ...moved, position: restingPositionAt(pose.position, moved) } : candidate
    ),
  };
}

function applyFactionTokenMove(application: DraftApplication, movedPiece: TablePiece): TableState {
  const { current, draft, piece } = application;
  const pieces = piecesAfterMove(current, draft, movedPiece);
  const swap = swappedFactionTokens(current, draft, piece, pieces);
  return accepted(
    { ...current, pieces: swap?.pieces ?? pieces, selectedPieceId: movedPiece.id, draftMove: null },
    'piece.move',
    swap
      ? `${publicPieceLabel(piece)} swapped places with ${swap.occupant.label}.`
      : `${publicPieceLabel(piece)} moved to sector ${sectorIndexAt(draft.position) + 1}.`
  );
}

function applyMove(application: DraftApplication): TableState {
  const { current, draft, piece } = application;
  const destination =
    territoryAtTable(current, draft.position)?.name ?? zoneById(draft.targetZoneId)?.label ?? 'a free table position';
  const movedPiece: TablePiece = {
    ...piece,
    position: [...draft.position],
    orientation: draft.orientation,
    zoneId: draft.targetZoneId,
  };
  if (isFactionToken(piece)) {
    return applyFactionTokenMove(application, movedPiece);
  }
  return accepted(
    {
      ...current,
      pieces: withNudges(piecesAfterMove(current, draft, movedPiece), draft.nudges),
      selectedPieceId: movedPiece.id,
      draftMove: null,
    },
    moveCommandFor(application),
    `${publicPieceLabel(piece)} moved to ${destination}.`
  );
}

function returnSpiceDraftToSpiceBank(current: TableState, draft: DraftMove, actorName = 'A player'): TableState {
  const application = validateDraftApplication(current, draft);
  if ('rejected' in application) {
    return application.rejected;
  }
  const { piece, rejectedBase } = application;
  const sources = [draft.sourcePieceId, ...draft.withdrawals.map((withdrawal) => withdrawal.sourcePieceId)];
  if (
    !isSpicePiece(piece) ||
    !isSpiceBankPosition(draft.position) ||
    sources.some((id) => !isSpicePiece(current.pieces.find((candidate) => candidate.id === id)))
  ) {
    return rejection(rejectedBase, 'spice.return', 'Only carried spice can be dropped on the Spice Bank.');
  }
  return accepted(
    { ...current, pieces: piecesWithoutHeld(current, draft, piece), selectedPieceId: null, draftMove: null },
    'spice.return',
    `${actorName} returned ${pieceCount(piece)} spice to the Spice Bank.`
  );
}

/** What a carry of spice let go over a faction's token becomes, as the placer chose. */
export type SpiceGiftLanding = Readonly<{
  as: SpiceGift;
  /* The receiving faction's name, for the event. */
  factionName: string;
  /* The spice went onto the placer's own token: nothing changes hands, so the event says where it went instead. */
  own?: boolean;
  /* Where that faction's bribe pile stands; a bribe needs it. */
  pile?: Vector3Tuple;
}>;

/* The newest event, accepted, said again as a gift; a rejection keeps its own words. */
function relabelLatest(state: TableState, command: string, message: string): TableState {
  const [latest, ...rest] = state.events;
  return latest?.status === 'accepted' ? { ...state, events: [{ ...latest, command, message }, ...rest] } : state;
}

/**
 * Spice carried onto a faction's token and given to it, the placer's own included.
 * A payment takes the spice off the table, for the caller to add to that faction's spice reserve;
 * a bribe sets it down on that faction's bribe pile, joining the spice already there.
 */
export function giveSpiceDraft(
  current: TableState,
  draft: DraftMove,
  gift: SpiceGiftLanding,
  actorName = 'A player'
): TableState {
  const application = validateDraftApplication(current, draft);
  if ('rejected' in application) {
    return application.rejected;
  }
  const { piece, rejectedBase } = application;
  const sources = [draft.sourcePieceId, ...draft.withdrawals.map((withdrawal) => withdrawal.sourcePieceId)];
  if (
    !isSpicePiece(piece) ||
    sources.some((id) => !isSpicePiece(current.pieces.find((candidate) => candidate.id === id)))
  ) {
    return rejection(rejectedBase, 'spice.give', 'Only carried spice can be given to a faction.');
  }
  const amount = `${pieceCount(piece)} spice`;
  if (gift.as === 'payment') {
    return accepted(
      { ...current, pieces: piecesWithoutHeld(current, draft, piece), selectedPieceId: null, draftMove: null },
      'spice.pay',
      gift.own
        ? `${actorName} moved ${amount} into its own spice reserve.`
        : `${actorName} paid ${amount} to ${gift.factionName}.`
    );
  }
  const settled = gift.pile && settleCarryAtPosition(current, draft, gift.pile);
  if (!settled) {
    return rejection(
      rejectedBase,
      'spice.bribe',
      `There is no clear space by ${gift.own ? 'its own token' : gift.factionName} for the bribe.`
    );
  }
  return relabelLatest(
    applyDraftToState(current, settled, actorName),
    'spice.bribe',
    gift.own
      ? `${actorName} moved ${amount} onto its own bribe pile.`
      : `${actorName} bribed ${gift.factionName} with ${amount}.`
  );
}

/** Where a faction's troop reserves stand, for a carry of its troops let go over its faction token. */
export type TroopReserveLanding = Readonly<{
  /* The faction's name, for the event. */
  factionName: string;
  /* Each troop kind's reserve spot, in the order setup laid them out. */
  spots: readonly TroopReserveSpot[];
}>;

/* How far from its spot a pile of a faction's troops off the board still counts as that kind's reserve, knocked aside. */
const RESERVE_GATHER_REACH = 1;

/*
 * Whether `position` lies where a faction keeps its reserves: on the round table, off the board, short of the Tanks shelf beyond it,
 * and near one of its reserve spots.
 * Any of the spots counts, since a reserve may stand on another kind's spot once the smaller stacks move nearer the bottom of the screen.
 */
function inReserveArea(position: Readonly<Vector3Tuple>, spots: readonly TroopReserveSpot[]) {
  const radius = Math.hypot(position[0], position[2]);
  return (
    radius > BOARD_RIM_RADIUS &&
    radius <= TABLE_PLAY_RADIUS &&
    spots.some((spot) => planarDistance(position, spot.position) <= RESERVE_GATHER_REACH)
  );
}

/* A pile of `spot`'s troop kind in the faction's reserve area, free to be moved back. */
function liesInReserve(piece: TablePiece, spot: TroopReserveSpot, spots: readonly TroopReserveSpot[]) {
  return (
    piece.stackKey === spot.stackKey &&
    !piece.inventory &&
    !piece.hiddenZone &&
    !piece.locked &&
    inReserveArea(piece.position, spots)
  );
}

/* One troop kind's reserve gathered into a single pile, and the piles it was gathered from. */
type GatheredReserve = { pile: TablePiece; from: ReadonlySet<string>; spot: TroopReserveSpot };

/*
 * One troop kind's reserve gathered into a single pile, with `returned` laid on top; undefined when the kind has nothing behind the seat.
 * The pile nearest the spot keeps its identity; with no pile left there, the returned troops become the reserve.
 */
function gatheredReserve(
  pieces: readonly TablePiece[],
  spot: TroopReserveSpot,
  landing: { returned: TablePiece | undefined; spots: readonly TroopReserveSpot[] },
  factionNames: TableState['factionNames']
): GatheredReserve | undefined {
  const { returned, spots } = landing;
  const piles = pieces
    .filter((piece) => liesInReserve(piece, spot, spots))
    .sort((a, b) => planarDistance(a.position, spot.position) - planarDistance(b.position, spot.position));
  const keeper = piles[0] ?? returned;
  if (!keeper) {
    return undefined;
  }
  const items = [...piles.flatMap((pile) => pile.items), ...(returned?.items ?? [])];
  const pile: TablePiece = {
    ...keeper,
    items,
    label: labelForCount(keeper, items.length, factionNames),
    orientation: 0,
    zoneId: null,
    battleOverlay: undefined,
  };
  return { pile, from: new Set(piles.map((candidate) => candidate.id)), spot };
}

/* Spots closer than this on the table's depth count as level: neither stands in front of the other. */
const LEVEL_DEPTH = 0.05;

/*
 * The reserves set on their spots, the smaller stacks nearer the bottom of the screen so the taller ones never hide them.
 * The map view looks across the table from its near edge, so a spot further towards it (a larger z) shows lower down.
 * Kinds of one size keep setup order, and so do reserves whose spots all stand level, as at the far and near seats.
 */
function reservesOnSpots(reserves: readonly GatheredReserve[]) {
  const depths = reserves.map((reserve) => reserve.spot.position[2]);
  if (Math.max(...depths) - Math.min(...depths) < LEVEL_DEPTH) {
    return reserves.map(({ pile, spot }) => ({ pile, spot: spot.position }));
  }
  const spots = reserves.map((reserve) => reserve.spot.position).sort((a, b) => a[2] - b[2]);
  const largestFirst = [...reserves].sort((a, b) => b.pile.items.length - a.pile.items.length);
  return largestFirst.map(({ pile }, index) => ({ pile, spot: spots[index]! }));
}

/*
 * The reserves set down on their spots, each as near its spot as the pieces around it allow; null when one finds no room.
 * Whatever stays where it is, a locked pile or one another player is carrying among them, is kept clear of, and so is each reserve already set down.
 * A reserve stays wholly on the round table and inside the reserve area, where the next return finds it again.
 */
function placedReserves(
  staying: readonly TablePiece[],
  reserves: readonly GatheredReserve[],
  spots: readonly TroopReserveSpot[]
) {
  const obstacles = staying.filter((piece) => !piece.inventory && !piece.hiddenZone && pieceCount(piece) > 0);
  const placed: TablePiece[] = [];
  for (const { pile, spot } of reservesOnSpots(reserves)) {
    const position = nearestCollisionFreePosition(
      pile,
      restingPositionAt(spot, pile),
      [...obstacles, ...placed],
      (candidate) => isOnRoundTable(pile, candidate) && inReserveArea(candidate, spots)
    );
    if (!position) {
      return null;
    }
    placed.push({ ...pile, position: restingPositionAt(position, pile) });
  }
  return placed;
}

/**
 * Troops carried onto their own faction token go back to that faction's reserves, face up, as setup dealt them.
 * Every kind's reserve is then set back on the spots setup laid out behind the seat, with any piles of it knocked nearby gathered in, the smaller stacks on the spots nearer the bottom of the screen.
 */
export function returnTroopsDraftToReserves(
  current: TableState,
  draft: DraftMove,
  landing: TroopReserveLanding,
  actorName = 'A player'
): TableState {
  const application = validateDraftApplication(current, draft);
  if ('rejected' in application) {
    return application.rejected;
  }
  const { piece, rejectedBase } = application;
  if (!isTroopStack(piece) || !landing.spots.some((spot) => spot.stackKey === piece.stackKey)) {
    return rejection(
      rejectedBase,
      'troops.reserve',
      `Only ${landing.factionName} troops go back to ${landing.factionName}'s reserves.`
    );
  }
  const returned = { ...piece, items: piece.items.map((item) => ({ ...item, faceUp: true })) };
  const base = piecesWithoutHeld(current, draft, piece);
  const reserves = landing.spots.flatMap(
    (spot) =>
      gatheredReserve(
        base,
        spot,
        { returned: spot.stackKey === piece.stackKey ? returned : undefined, spots: landing.spots },
        current.factionNames
      ) ?? []
  );
  const moving = new Set(reserves.flatMap((reserve) => [reserve.pile.id, ...reserve.from]));
  const staying = base.filter((candidate) => !moving.has(candidate.id));
  const placed = placedReserves(staying, reserves, landing.spots);
  if (!placed) {
    return rejection(rejectedBase, 'troops.reserve', `There is no clear space for ${landing.factionName}'s reserves.`);
  }
  const pieces = [...staying, ...placed];
  const count = pieceCount(piece);
  const [one, many] = pieceUnits(piece);
  return accepted(
    { ...current, pieces, selectedPieceId: null, draftMove: null },
    'troops.reserve',
    `${actorName} returned ${count} ${count === 1 ? one : many} to ${landing.factionName}'s reserves.`
  );
}

export function applyDraftToState(current: TableState, requestedDraft: DraftMove, actorName = 'A player'): TableState {
  if (isSpiceBankPosition(requestedDraft.position) && isSpicePiece(heldPieceFor(current, requestedDraft))) {
    return returnSpiceDraftToSpiceBank(current, requestedDraft, actorName);
  }
  const application = resolveDraftApplication(current, requestedDraft);
  if ('rejected' in application) {
    return application.rejected;
  }
  const flipLogged = {
    ...application,
    current: withCarryFlipEvent(application.current, application.draft, application.piece),
  };
  const { draft } = flipLogged;
  return draft.operation === 'merge' && draft.targetPieceId ? applyMerge(flipLogged) : applyMove(flipLogged);
}

function additionalTargetMatches(held: TablePiece, target: TablePiece, draft: DraftMove): boolean {
  if (target.zoneId !== draft.targetZoneId || target.locked) {
    return false;
  }
  return piecesCanStack(held, target);
}

function additionalTargetFor(state: TableState, draft: DraftMove): TablePiece | null {
  const heldPiece = heldPieceFor(state, draft);
  const target = state.pieces.find((piece) => piece.id === draft.targetPieceId);
  if (!heldPiece || !target) {
    return null;
  }
  const liveTarget = compatibleStackTarget(state, heldPiece, draft.position, { draft });
  if (liveTarget?.id !== target.id) {
    return null;
  }
  return additionalTargetMatches(heldPiece, target, draft) ? target : null;
}

export function draftWithAdditionalTop(state: TableState, draft: DraftMove): DraftMove | null {
  if (!draft.targetPieceId || !canTakeAdditionalFromDraft(state, draft)) {
    return null;
  }
  const target = additionalTargetFor(state, draft);
  if (!target) {
    return null;
  }
  const topItem = remainingItemsFor(target, draft).at(-1);
  if (!topItem) {
    return null;
  }
  const nextDraft: DraftMove = {
    ...draft,
    withdrawals: [...draft.withdrawals, { sourcePieceId: target.id, itemId: topItem.id }],
  };
  return projectCarryAtPosition(state, nextDraft, draft.position) ?? nextDraft;
}

export function canTakeAdditionalFromDraft(state: TableState, draft: DraftMove): boolean {
  const heldPiece = heldPieceFor(state, draft);
  /* A piece turned over in hand would turn the next top over with it, so a flip ends taking more. */
  return (
    draft.pickedUpItemIds.length === 1 &&
    !draft.flips &&
    heldPiece !== null &&
    !heldPiece.locked &&
    withdrawalConstraintMessage(state, draft) === null
  );
}

export function draftForGesture(piece: TablePiece, pickup: 'top' | 'whole'): DraftMove | null {
  const count = pieceCount(piece);
  if (count === 0) {
    return null;
  }
  /*
   * A singleton is already the whole physical object.
   * Withdrawing its only item would replace the captured mesh during the drag.
   */
  const topItem = pickup === 'top' && count > 1 ? piece.items.at(-1) : undefined;
  const gesturePieceId = topItem ? `${piece.id}-held-${topItem.id}` : piece.id;

  return {
    operation: 'move',
    pieceId: gesturePieceId,
    sourcePieceId: piece.id,
    pickedUpItemIds: topItem ? [topItem.id] : piece.items.map((item) => item.id),
    withdrawals: topItem ? [{ sourcePieceId: piece.id, itemId: topItem.id }] : [],
    origin: [...piece.position],
    originOrientation: piece.orientation,
    position: [...piece.position],
    orientation: piece.orientation,
    targetZoneId: piece.zoneId,
    targetPieceId: null,
  };
}
