import { deletablePiece, returnablePiece } from '@shared/play/commands';
import type { TablePiece } from '@shared/play/model';
import { hasHiddenFace, peeksWholeDeck } from '@shared/play/peeking';
import { TRAITORS_PER_PLAYER } from '@shared/play/setup';
import { isSpicePiece } from '@shared/play/spice';
import { isTabletopTraitor } from '@shared/play/traitorDeal';
import { isTroopStack } from '@shared/play/troop';
import type { RadialAction } from '@ui/control/RadialMenu';

import { Token as FactionToken } from '@game/assets/faction/token/Token';

import { peekableToken } from './peekableToken';
import type { TabletopContextValue } from './TabletopContext';

/* The ring's items for a piece, from the controls the table hands out while this viewer can act. */

export type MenuControls = Pick<
  TabletopContextValue,
  | 'deckControls'
  | 'spiceReserveControls'
  | 'spiceBlowControls'
  | 'peekControls'
  | 'deleteControls'
  | 'handControls'
  | 'allianceControls'
>;

type MenuOptions = Readonly<{
  /** Another player holds the piece, so it cannot be deleted from under them. */
  reserved: boolean;
  /** Why the traitor deal cannot run yet, read by the menu through a table subscription so it stays current while the ring is open. */
  dealBlocker?: string;
  onClose: () => void;
}>;

/* What deleting this piece takes away, in the hold's words. */
function deleteLabel(piece: TablePiece) {
  const count = piece.items.length;
  const unit =
    piece.kind === 'card' ? 'cards' : isSpicePiece(piece) ? 'spice' : isTroopStack(piece) ? 'troops' : 'tokens';
  const what = count > 1 ? `all ${count} ${unit} ` : '';
  return `Hold to delete ${what}permanently`;
}

/* Peeking at a deck's or a hidden token's faces; it closes the ring, since the peek opens its own view. */
function peekAction(piece: TablePiece, peekControls: MenuControls['peekControls'], onClose: () => void): RadialAction {
  const available = !!peekControls && !piece.inventory && !piece.battleOverlay && hasHiddenFace(piece);
  return {
    key: 'peek',
    label: peeksWholeDeck(piece) ? 'Peek at the deck' : 'Peek',
    icon: 'peek',
    disabled: !available,
    onSelect: () => {
      peekControls?.peek(piece.id);
      onClose();
    },
  };
}

/* Taking a spice pile into the reserve. */
function spiceActions(
  piece: TablePiece,
  spiceReserveControls: MenuControls['spiceReserveControls'],
  onClose: () => void
): RadialAction[] {
  return [
    {
      key: 'reserve',
      label: 'Take into spice reserve',
      icon: 'reserve',
      disabled: !spiceReserveControls || piece.locked || !spiceReserveControls.canCollect(piece.id),
      onSelect: () => {
        spiceReserveControls?.collect(piece.id);
        onClose();
      },
    },
  ];
}

/*
 * A revealed spice card's spice, set down in the territory it names (#2678).
 * It takes the peek's place on the ring, since a face-up spice card has nothing hidden to peek at, and closes the ring.
 */
function spiceBlowAction(
  piece: TablePiece,
  spiceBlowControls: NonNullable<MenuControls['spiceBlowControls']>,
  onClose: () => void
): RadialAction | null {
  const placement = spiceBlowControls.placement(piece.id);
  if (!placement) {
    return null;
  }
  return {
    key: 'spice-blow',
    label: `Place ${placement.amount} spice on ${placement.name}`,
    icon: 'place',
    disabled: piece.locked,
    onSelect: () => {
      spiceBlowControls.place(piece.id);
      onClose();
    },
  };
}

/* A deck's draw, deal and shuffle after its peek, or a revealed spice card's placing; the ring stays open so a deck can be dealt from again. */
function deckActions(
  piece: TablePiece,
  deckControls: MenuControls['deckControls'],
  first: readonly RadialAction[]
): RadialAction[] {
  const count = piece.items.length;
  const available = !!deckControls && !piece.locked && !piece.inventory && count > 0;
  return [
    ...first,
    {
      key: 'draw',
      label: 'Draw a card',
      icon: 'draw',
      shortcut: 'T',
      disabled: !available,
      onSelect: () => deckControls?.draw(piece.id),
    },
    {
      key: 'deal',
      label: 'Deal a card',
      targetsLabel: 'Deal 1 card to…',
      icon: 'deal',
      disabled: !available || !deckControls?.recipients.length,
      targets: (deckControls?.recipients ?? []).map((faction) => ({
        key: faction.id,
        label: `Deal 1 to ${faction.name}`,
        name: faction.name,
        face: faction.artwork ? (
          <FactionToken emblem={faction.artwork.emblem} background={faction.artwork.background} />
        ) : (
          faction.name.slice(0, 2)
        ),
        disabled: !available,
        onSelect: () => deckControls?.draw(piece.id, faction.id),
      })),
    },
    {
      key: 'shuffle',
      label: 'Shuffle',
      icon: 'shuffle',
      /* Hovering a deck and pressing R shuffles it. */
      shortcut: 'R',
      disabled: !available || count < 2,
      onSelect: () => deckControls?.shuffle(piece.id),
    },
  ];
}

/*
 * Any traitor card or traitor deck on the table offers the traitor deck's own two actions while the game sets up or plays (Norbert, 2026-12-09).
 * Force collect is held, since it takes cards out of every hand; the deal is a plain press, greyed out while the table's traitor cards are not one deck with four for each player.
 * A piece another player carries offers neither, since the room refuses both while a traitor card is carried.
 */
function traitorActions(
  piece: TablePiece,
  traitors: NonNullable<MenuControls['deckControls']>['traitors'],
  { reserved, dealBlocker, onClose }: MenuOptions
): RadialAction[] {
  if (!traitors || !isTabletopTraitor(piece)) {
    return [];
  }
  return [
    {
      key: 'traitors-collect',
      label: "Hold to force collect traitor cards, including from players' hands",
      icon: 'collect',
      held: true,
      holdVerb: 'Collecting',
      disabled: reserved,
      onSelect: () => {
        traitors.collect();
        onClose();
      },
    },
    {
      key: 'traitors-deal',
      label: `Shuffle and deal traitors, ${TRAITORS_PER_PLAYER} traitor cards per player`,
      icon: 'deal-all',
      disabled: reserved || dealBlocker !== undefined,
      onSelect: () => {
        traitors.deal();
        onClose();
      },
    },
  ];
}

/* Taking a loose card, battle leader or tech token into the hand; it closes the ring, since the piece leaves the table. */
function handAction(
  piece: TablePiece,
  handControls: NonNullable<MenuControls['handControls']>,
  onClose: () => void
): RadialAction {
  return {
    key: 'hand',
    label: 'Take into hand',
    icon: 'hand',
    onSelect: () => {
      handControls.take(piece.id);
      onClose();
    },
  };
}

/* What the viewer may do about another faction from its token (#2978): offer, accept, withdraw an offer, or break the alliance. */
const ALLIANCE_ITEMS = {
  none: { kind: 'alliance-offer', label: 'Offer alliance', icon: 'alliance' },
  incoming: { kind: 'alliance-accept', label: 'Accept alliance', icon: 'alliance' },
  outgoing: { kind: 'alliance-withdraw', label: 'Withdraw alliance offer', icon: 'alliance-pending' },
  ally: { kind: 'alliance-break', label: 'Break alliance', icon: 'alliance-break' },
} as const;

function allianceActionFor(
  piece: TablePiece,
  allianceControls: MenuControls['allianceControls'],
  onClose: () => void
): RadialAction | null {
  const relation = allianceControls?.relation(piece.id);
  if (!allianceControls || !relation) {
    return null;
  }
  const item = ALLIANCE_ITEMS[relation];
  return {
    key: 'alliance',
    label: item.label,
    icon: item.icon,
    onSelect: () => {
      allianceControls.act(piece.id, item.kind);
      onClose();
    },
  };
}

/*
 * Putting a piece back into the game box, where any player can take it out again; a reserved or locked piece stays.
 * It is a plain press beside the held delete, since nothing is lost, and it closes the ring as the piece leaves the table.
 */
function returnAction(
  piece: TablePiece,
  deleteControls: NonNullable<MenuControls['deleteControls']>,
  reserved: boolean,
  onClose: () => void
): RadialAction {
  return {
    key: 'box-return',
    label: 'Return to the game box',
    icon: 'box',
    disabled: reserved || piece.locked,
    onSelect: () => {
      deleteControls.returnToBox?.(piece.id);
      onClose();
    },
  };
}

/* Deleting a piece for good, held so a slip cannot do it; a reserved or locked piece stays. */
function deleteAction(
  piece: TablePiece,
  deleteControls: MenuControls['deleteControls'],
  reserved: boolean,
  onClose: () => void
): RadialAction {
  return {
    key: 'delete',
    label: deleteLabel(piece),
    icon: 'delete',
    held: true,
    disabled: !deleteControls?.remove || reserved || piece.locked,
    onSelect: () => {
      deleteControls?.remove(piece.id);
      onClose();
    },
  };
}

/* The piece's own actions: a spice pile's, a deck's, or a hidden token's peek. */
function ownActions(piece: TablePiece, controls: MenuControls, options: MenuOptions): RadialAction[] {
  const { onClose } = options;
  if (isSpicePiece(piece)) {
    return spiceActions(piece, controls.spiceReserveControls, onClose);
  }
  const peek = peekAction(piece, controls.peekControls, onClose);
  if (piece.kind === 'card') {
    const blow = controls.spiceBlowControls && spiceBlowAction(piece, controls.spiceBlowControls, onClose);
    /* A spice card topping a pile keeps the pile's peek beside its placing; a lone card has nothing hidden to peek at. */
    const pile = piece.items.length > 1;
    const first = blow ? [blow, ...(pile ? [peek] : [])] : [peek];
    return [
      ...deckActions(piece, controls.deckControls, first),
      ...traitorActions(piece, controls.deckControls?.traitors, options),
    ];
  }
  return peekableToken(piece) ? [peek] : [];
}

/**
 * Every item on a piece's ring, in the ring's order.
 * The piece's own actions come first, then the hand's take where the piece can be taken, then the return to the game box, and last the held delete where the piece can be deleted.
 */
export function pieceMenuActions(piece: TablePiece, controls: MenuControls, options: MenuOptions): RadialAction[] {
  const actions = ownActions(piece, controls, options);
  const alliance = allianceActionFor(piece, controls.allianceControls, options.onClose);
  if (alliance) {
    actions.unshift(alliance);
  }
  if (controls.handControls?.canTake(piece.id)) {
    actions.push(handAction(piece, controls.handControls, options.onClose));
  }
  if (controls.deleteControls?.returnToBox && returnablePiece(piece)) {
    actions.push(returnAction(piece, controls.deleteControls, options.reserved, options.onClose));
  }
  if (deletablePiece(piece)) {
    actions.push(deleteAction(piece, controls.deleteControls, options.reserved, options.onClose));
  }
  return actions;
}
