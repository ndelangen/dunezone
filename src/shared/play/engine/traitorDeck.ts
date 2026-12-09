import { accepted, nextSnapshot } from '../commands';
import type { StoredPiece } from '../model';
import { rosterFactionIds, rosterFactionNames, tableForViewer } from '../protocol';
import { GameRejection } from '../rejection';
import { SPECTATOR_SEAT } from '../schema';
import { TRAITORS_PER_PLAYER } from '../setup';
import { SHARED_ITEM_PLACEMENT_ANCHORS } from '../tableFurnitureLayout';
import { restingPositionAt } from '../tableGeometry';
import { isCollisionFreePosition } from '../tablePhysics';
import { labelForCount } from '../tableState';
import { concealCards, shuffledCards } from './decks';
import { hostRandomUUID } from './host';
import type { StoredSnapshot } from './state';

export { TRAITORS_PER_PLAYER };

const isTraitorCard = (piece: StoredPiece) => piece.kind === 'card' && piece.stackKey === 'cards:traitor';
const onTable = (piece: StoredPiece) => isTraitorCard(piece) && !piece.inventory;

function requireUncarried(pieces: StoredPiece[], reserved: ReadonlySet<string>) {
  if (pieces.some((piece) => reserved.has(piece.id))) {
    throw new GameRejection('A traitor card is being carried. Try again once it is put down.');
  }
}

/** Commits a traitor transition as one accepted table event, retiring the handles of every card it moved. */
function commit(
  snapshot: StoredSnapshot,
  command: string,
  message: string,
  changes: Pick<StoredSnapshot, 'factionInventories'> & Partial<StoredSnapshot>,
  pieces: StoredPiece[],
  concealed: StoredPiece[],
  retired: StoredPiece[] = []
) {
  const table = tableForViewer(snapshot, SPECTATOR_SEAT);
  const next = nextSnapshot(snapshot, accepted({ ...table, pieces }, command, message));
  /* Cards that left a hand come back under new handles, as a card played from a hand does, so nobody can follow them into the deck. */
  return concealCards(concealCards({ ...next, ...changes }, concealed), retired, true);
}

/**
 * Force collect: every traitor card in the game, from the table, every hand and every private side-table, becomes one shuffled face-down deck below the Tleilaxu Tanks.
 * Traitor cards in the game box stay there, and a card someone is carrying holds the whole collect back until it is put down.
 */
export function collectTraitors(snapshot: StoredSnapshot, reserved: ReadonlySet<string>): StoredSnapshot {
  const tabled = snapshot.table.pieces.filter(onTable);
  requireUncarried(tabled, reserved);
  const held = Object.entries(snapshot.factionInventories).flatMap(([factionId, pieces]) =>
    pieces.filter(isTraitorCard).map((piece) => ({ factionId, piece }))
  );
  const sources = [...tabled, ...held.map(({ piece }) => piece)];
  if (!sources.length) {
    throw new GameRejection('There are no traitor cards to collect.');
  }
  const items = shuffledCards(sources.flatMap((piece) => piece.items));
  const template = sources[0]!;
  const deck: StoredPiece = {
    ...template,
    /* A deck left on the table keeps its identity; one rebuilt only from hands is a new piece. */
    id: tabled[0]?.id ?? hostRandomUUID(),
    label: labelForCount(template, items.length, rosterFactionNames(snapshot.roster)),
    owner: 'shared',
    locked: false,
    orientation: 0,
    zoneId: null,
    items,
    battleOverlay: undefined,
    shuffleRevision: snapshot.revision + 1,
  };
  const removed = new Set(sources.map((piece) => piece.id));
  const others = snapshot.table.pieces.filter((piece) => !removed.has(piece.id));
  const obstacles = others.filter((piece) => !piece.inventory);
  const vacant = SHARED_ITEM_PLACEMENT_ANCHORS.find((anchor) =>
    isCollisionFreePosition(deck, anchor.position, obstacles)
  );
  if (!vacant) {
    throw new GameRejection('Clear a spot below the Tleilaxu Tanks for the traitor deck first.');
  }
  deck.position = restingPositionAt(vacant.position, deck);
  const factionInventories = Object.fromEntries(
    Object.entries(snapshot.factionInventories).map(([factionId, pieces]) => [
      factionId,
      pieces.filter((piece) => !removed.has(piece.id)),
    ])
  );
  const handOrders = Object.fromEntries(
    Object.entries(snapshot.handOrders).map(([factionId, order]) => [factionId, order.filter((id) => !removed.has(id))])
  );
  const peeks = Object.fromEntries(Object.entries(snapshot.peeks).filter(([, grant]) => !removed.has(grant.pieceId)));
  const fromHands = held.reduce((count, { piece }) => count + piece.items.length, 0);
  const message =
    fromHands > 0
      ? `All ${items.length} traitor cards were collected into one shuffled deck below the Tleilaxu Tanks, ${fromHands} of them from players' hands.`
      : `All ${items.length} traitor cards were collected into one shuffled deck below the Tleilaxu Tanks.`;
  return commit(
    snapshot,
    'traitors-collect',
    message,
    { factionInventories, handOrders, peeks, pendingTraitors: [] },
    [...others, deck],
    [deck],
    held.map(({ piece }) => piece)
  );
}

/** The one traitor deck a deal draws from: every traitor card on the table has to lie in a single stack. */
function dealDeck(snapshot: StoredSnapshot, reserved: ReadonlySet<string>) {
  const decks = snapshot.table.pieces.filter(onTable);
  if (decks.length !== 1) {
    throw new GameRejection(
      decks.length ? 'Collect the traitor cards into one deck first.' : 'There is no traitor deck on the table.'
    );
  }
  requireUncarried(decks, reserved);
  return decks[0]!;
}

/** A normal deal: the traitor deck is shuffled and every seated faction is dealt four cards from it, face down into its hand. */
export function dealTraitors(snapshot: StoredSnapshot, reserved: ReadonlySet<string>): StoredSnapshot {
  const deck = dealDeck(snapshot, reserved);
  const factions = rosterFactionIds(snapshot.roster);
  if (!factions.length) {
    throw new GameRejection('Nobody is seated to deal traitor cards to.');
  }
  const needed = factions.length * TRAITORS_PER_PLAYER;
  if (deck.items.length < needed) {
    throw new GameRejection(
      `Dealing ${TRAITORS_PER_PLAYER} to each of ${factions.length} players needs ${needed} traitor cards; the deck has ${deck.items.length}.`
    );
  }
  const names = rosterFactionNames(snapshot.roster);
  const items = shuffledCards(deck.items);
  const factionInventories = { ...snapshot.factionInventories };
  const dealt: StoredPiece[] = [];
  factions.forEach((factionId, index) => {
    const end = items.length - index * TRAITORS_PER_PLAYER;
    const cards = items
      .slice(end - TRAITORS_PER_PLAYER, end)
      .reverse()
      .map((item) => ({
        ...deck,
        id: hostRandomUUID(),
        /* A dealt card is named as a card split off the deck would be, so a hand and the table agree. */
        label: labelForCount(deck, 1, names),
        owner: factionId,
        locked: false,
        items: [item],
        shuffleRevision: undefined,
        battleOverlay: undefined,
      }));
    dealt.push(...cards);
    factionInventories[factionId] = [...(factionInventories[factionId] ?? []), ...cards];
  });
  const remaining = items.slice(0, items.length - needed);
  const rest = remaining.length
    ? [
        {
          ...deck,
          label: labelForCount(deck, remaining.length, names),
          items: remaining,
          shuffleRevision: snapshot.revision + 1,
        },
      ]
    : [];
  const pieces = snapshot.table.pieces.flatMap((piece) => (piece.id === deck.id ? rest : [piece]));
  return commit(
    snapshot,
    'traitors-deal',
    `The traitor deck was shuffled and ${TRAITORS_PER_PLAYER} traitor cards were dealt to each player.`,
    { factionInventories },
    pieces,
    [...rest, ...dealt]
  );
}
