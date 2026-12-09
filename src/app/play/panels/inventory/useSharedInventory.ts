import type { SpawnType } from '@shared/play/captureTypes';
import type { SpawnSelection } from '@shared/play/inventory';
import { topItemFaceUp } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';
import { drawableTechTokens } from '@shared/play/techToken';
import { discoveryPiles, hideableBoxTokens, TECH_TOKEN_DRAW } from '@shared/play/tokenDraw';
import type { HideableShelf } from '@shared/play/tokenDraw';
import { useReducer } from 'react';
import type { ReactNode, PointerEvent as ReactPointerEvent } from 'react';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { usePointerSession } from '../../../widgets/tabletop/PointerSessionContext';
import { offersActions } from '../../table/tableFactions';
import { traitorDeckActions } from '../traitors/traitorDeckActions';
import type { TraitorDeckActionsProps } from '../traitors/TraitorDeckActions';
import { inventoryRows } from './inventoryRows';
import type { InventoryRow } from './inventoryRows';

export type SharedInventoryProps = Readonly<{ client: TableSession; table: TableProjection }>;

/* The catalogue picker, open on one shelf's own type while it names a shelf, and the asset chosen in it. */
type PickerState = Readonly<{
  shelf: string | null;
  types: readonly SpawnType[];
  selection: SpawnSelection | null;
  requestId: string | null;
}>;
type PickerEvent =
  | { type: 'open'; shelf: string; types: readonly SpawnType[] }
  | { type: 'close' }
  | { type: 'select'; selection: SpawnSelection; requestId: string };

const CLOSED: PickerState = { shelf: null, types: [], selection: null, requestId: null };

function pickerReducer(state: PickerState, event: PickerEvent): PickerState {
  if (event.type === 'select') {
    return { ...state, selection: event.selection, requestId: event.requestId };
  }
  return event.type === 'open' ? { shelf: event.shelf, types: event.types, selection: null, requestId: null } : CLOSED;
}

/** What the random tech token draw says it does, or why it is off. */
export function drawHelp(left: number) {
  return left
    ? `Picks one of the ${left} tech ${left === 1 ? 'token' : 'tokens'} left here at random and sets it down face up in front of you on the table.`
    : 'No tech tokens are left in the game box.';
}

/** What a random Discovery token draw says it does. */
export function discoveryDrawHelp(left: number) {
  return `Picks one of the ${left} Discovery ${left === 1 ? 'token' : 'tokens'} with this back left here at random and sets it down face down in front of you on the table.`;
}

/** The draw's name: with more than one pile to draw from, which of them it is. */
export function discoveryDrawLabel(index: number, backs: number) {
  return backs > 1 ? `Draw random Discovery token, pile ${index + 1} of ${backs}` : 'Draw random Discovery token';
}

/** The shelves whose tokens can be turned face down, so nobody can tell which ones were drawn. */
const HIDEABLE: Record<HideableShelf, string> = { 'token-tech': 'tech tokens', discovery: 'Discovery tokens' };
const isHideable = (type: string | null): type is HideableShelf => type !== null && Object.hasOwn(HIDEABLE, type);

/** What a shelf's Hide button says: what it does, or what pressing it again does. */
function hideHelp(type: HideableShelf, hidden: boolean) {
  return hidden
    ? `The ${HIDEABLE[type]} here lie face down, so nobody can tell which ones were drawn. Press again to turn them face up.`
    : `Turns the ${HIDEABLE[type]} here face down and shuffles them, so nobody can tell which ones were drawn.`;
}

/** A shelf's Hide toggle, or null for a shelf with nothing it could hide; `send` asks the table to turn them. */
export function shelfHide(row: InventoryRow, enabled: boolean, send: (type: HideableShelf, hidden: boolean) => void) {
  /* The tech token shelf is keyed by its type, and the Discovery token shelf by its own key. */
  const type = row.key;
  const covered = isHideable(type) ? hideableBoxTokens(row.pieces, type) : [];
  if (!isHideable(type) || !covered.length) {
    return null;
  }
  const hidden = covered.every((piece) => !topItemFaceUp(piece));
  return {
    hidden,
    label: `Hide which ${HIDEABLE[type]} are left`,
    help: hideHelp(type, hidden),
    enabled,
    run: () => send(type, !hidden),
  };
}

/** The game box's traitor deck actions: gather the tabletop ones, force collect them all and a normal deal. */
function traitorActions(client: TableSession, table: TableProjection): TraitorDeckActionsProps | null {
  const deck = traitorDeckActions(client, table);
  if (!deck) {
    return null;
  }
  const gather = {
    disabledReason: deck.collect.disabledReason,
    run: () => client.command({ kind: 'traitors-gather' }),
  };
  return { gather, ...deck };
}

/** The game box read from the table: its shelves, what a player may do with each piece, and its actions. */
export function useSharedInventory({ client, table }: SharedInventoryProps) {
  const pointerSession = usePointerSession();
  const [picker, dispatch] = useReducer(pickerReducer, CLOSED);
  const pieces = table.snapshot.table.pieces.filter((piece) => piece.inventory === 'shared');
  /* A token another player is carrying out is not there to draw, though the snapshot still lists it. */
  const techLeft = drawableTechTokens(pieces)
    .filter((piece) => !table.reservedPieceIds.has(piece.id))
    .reduce((count, piece) => count + piece.items.length, 0);
  const canHandle = table.canHandleTable;
  /* The Discovery tokens, one pile for each back: each pile draws one of its own at random. */
  const piles = discoveryPiles(pieces.filter((piece) => !table.reservedPieceIds.has(piece.id)));
  const rows = inventoryRows(pieces);
  return {
    rows,
    /** Whether the viewer only looks, as an observer or anyone watching a past table: the shelves then offer no draw, gather or add, not even greyed. */
    observing: !offersActions(table),
    /** Whether this piece can be dragged out now: nobody else is carrying it and the viewer may handle the table. */
    movable: (piece: TablePiece) => canHandle && !table.reservedPieceIds.has(piece.id),
    /** Picks the piece up under the pointer; Shift takes only its top item. */
    carry: (event: ReactPointerEvent<HTMLElement>, piece: TablePiece) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      pointerSession.carry(event.nativeEvent, piece.id, event.shiftKey ? 'top' : 'whole');
    },
    draw: {
      left: techLeft,
      enabled: canHandle && techLeft > 0,
      help: drawHelp(techLeft),
      run: () => client.command({ kind: 'token-draw', from: TECH_TOKEN_DRAW }),
    },
    /** One random draw for each Discovery token pile, such as the Hiereg and Smuggler piles. */
    discoveryDraws: piles.map(({ back, count }, index) => ({
      back,
      label: discoveryDrawLabel(index, piles.length),
      enabled: canHandle,
      help: discoveryDrawHelp(count),
      run: () => client.command({ kind: 'token-draw', from: { type: 'discovery', back } }),
    })),
    /** A shelf's Hide toggle, for the tech tokens and the Discovery tokens: pressed while every one of them lies face down. */
    hide: (row: InventoryRow) =>
      shelfHide(row, canHandle, (type, hidden) => client.command({ kind: 'box-hide', type, hidden })),
    /* Setup gathers the Traitor cards left on the table; force collect and a normal deal reach every traitor card, hands included, all game long. */
    traitors: traitorActions(client, table),
    /* The catalogue is open whenever the table is handled, setup included: anyone seated adds to the game box at any time. */
    catalogue: {
      enabled: canHandle,
      /** The shelf whose catalogue is open, if any. */
      shelf: picker.shelf,
      /** Opens the catalogue on one shelf's own types, or closes it when that shelf's is already open. */
      toggleShelf: (row: InventoryRow) =>
        dispatch(
          picker.shelf === row.key
            ? { type: 'close' }
            : { type: 'open', shelf: row.key, types: row.spawnType ? [row.spawnType] : [] }
        ),
      picker,
      select: (selection: SpawnSelection) =>
        dispatch({ type: 'select', selection, requestId: client.catalogue(selection) }),
    },
  };
}

export type SharedInventory = ReturnType<typeof useSharedInventory>;

/** What the inventory's view gets: the inventory, and the catalogue picker, which talks to the table itself. */
export type SharedInventoryViewProps = Readonly<{ inventory: SharedInventory; picker: ReactNode }>;
