import { capturedBattleFaces } from '../battle';
import type { FactionCapture, RulesetCapture, SlotCapture } from '../capture';
import { accepted, nextSnapshot } from '../commands';
import { asDiscoveryItem } from '../discoveryToken';
import { isFactionToken } from '../factionToken';
import type { StoredPiece, TablePiece, Vector3Tuple } from '../model';
import { tableForViewer } from '../protocol';
import { GameRejection } from '../rejection';
import type { TableRoster } from '../schema';
import { SPECTATOR_SEAT } from '../schema';
import { factionSupply, place } from '../setupSupply';
import { cardBaySlotPositions } from '../tableFurnitureLayout';
import { tableSeatAngles } from '../tableSettings';
import type { CaptureStore } from './captures';
import { concealCards, shuffledCards } from './decks';
import { hostRandomInt, hostRandomUUID } from './host';
import { initialSetup } from './setup-progress';
import type { StoredSnapshot } from './state';

/** Supply and its receipt commit in the transaction that closes trading or fills its last vacancy. */
export class SetupSupply {
  constructor(
    private readonly storage: DurableObjectStorage,
    private readonly captures: CaptureStore
  ) {
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS setup_supply (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, created_at INTEGER NOT NULL, data TEXT NOT NULL)'
    );
  }

  enter(snapshot: StoredSnapshot, now: number): StoredSnapshot {
    if (snapshot.stage !== 'swapping' || !snapshot.swapping?.closed) {
      return snapshot;
    }
    if (this.storage.sql.exec('SELECT id FROM setup_supply WHERE id=1').toArray().length) {
      throw new GameRejection('Setup supply has already been recorded.');
    }
    const { ruleset, factions } = this.retainedSupply(snapshot.roster);
    const supplied = suppliedSnapshot(snapshot, ruleset, factions);
    this.record(supplied, now);
    return supplied;
  }

  private retainedSupply(roster: TableRoster | undefined) {
    const ruleset = this.captures.ruleset();
    if (!ruleset || !roster) {
      throw new GameRejection('The game is missing its retained setup supply.');
    }
    return { ruleset, factions: this.seatedCaptures(roster) };
  }

  private seatedCaptures(roster: TableRoster) {
    const angles = tableSeatAngles(roster.seatCount);
    const factions = roster.seats.map((seat) => {
      const capture = seat.faction && this.captures.faction(seat.faction.id);
      if (!capture) {
        throw new GameRejection('A seated faction is missing its retained setup supply.');
      }
      return { capture, angle: angles[seat.position]! };
    });
    /* A Traitor deck with no back stacks with nothing that has one, so a missing back counts as a different back. */
    const backs = new Set(factions.map(({ capture }) => capture.components.traitors.back));
    if (backs.size > 1) {
      throw new GameRejection('The retained traitor decks need a shared back.');
    }
    return factions;
  }

  private record(supplied: StoredSnapshot, now: number) {
    this.storage.sql.exec(
      'INSERT INTO setup_supply VALUES(1,?,?,?)',
      supplied.revision,
      now,
      JSON.stringify({
        pieces: supplied.table.pieces,
        inventories: supplied.factionInventories,
        /* Glossary term: "spice reserve" (see CONTEXT.md); the `banks` key is kept for stored data. */
        banks: supplied.factionBanks,
        event: supplied.table.events[0],
      })
    );
  }
}

function suppliedSnapshot(
  snapshot: StoredSnapshot,
  ruleset: RulesetCapture,
  factions: { capture: FactionCapture; angle: number }[]
): StoredSnapshot {
  const next = structuredClone(snapshot);
  const table = tableForViewer(next, SPECTATOR_SEAT);
  for (const { capture, angle } of factions) {
    const { token, reserves, hand, traitors } = factionSupply(capture, angle, {
      id: () => hostRandomUUID(),
      shuffle: shuffledCards,
    });
    hand.push(...capture.extras.flatMap((slot) => slotPieces(slot, capture.faction.id)));
    table.pieces.push(...token, ...reserves, ...traitors);
    supplyInventory(next, capture, hand);
  }
  table.pieces.push(
    ...slotPieces(ruleset.decks.treachery, 'shared', cardBaySlotPositions('left')[0]!),
    ...spiceDeck(ruleset.decks),
    ...stormDeck(ruleset.decks.storm),
    ...[...ruleset.decks.custom, ruleset.bundles.techToken, ...ruleset.bundles.custom].flatMap((slot) =>
      slotPieces(slot, 'shared')
    ),
    ...discoveryTokens(ruleset.bundles.discovery)
  );
  const message = 'Setup supplied from the retained ruleset and factions. Starting spice credited.';
  return concealCards(
    {
      ...nextSnapshot(next, accepted(table, 'setup-supply', message)),
      stage: 'setup',
      battleDialing: ruleset.battleDialing,
      setup: initialSetup(
        factions.map(({ capture }) => capture),
        next.roster,
        table.stormSectorIndex,
        table.pieces
      ),
      controls: { ...next.controls!, ready: [] },
    },
    table.pieces,
    true
  );
}

function supplyInventory(next: StoredSnapshot, capture: FactionCapture, hand: StoredPiece[]) {
  const id = capture.faction.id;
  next.factionInventories[id] = hand;
  next.factionArtwork = {
    ...next.factionArtwork,
    [id]: {
      background: capture.definition.background,
      emblem: capture.definition.emblem,
      troops: capture.definition.troops.map(({ back, ...front }) => ({
        ...troopArtwork(front),
        ...(back ? { back: troopArtwork(back) } : {}),
      })),
    },
  };
  next.factionBanks[id] = capture.definition.rules.spiceCount;
  /* Faces missing authored values stay out; they never become fixture values, and the capture's verdict names them. */
  next.combatFaces[id] = capturedBattleFaces(capture.definition.troops);
  const prediction = capture.components.prediction;
  if (prediction?.back) {
    next.predictionFaces = { ...next.predictionFaces, [id]: { front: prediction.front, back: prediction.back } };
  }
}

/* Artwork is public and drawn by every client; a face's battle values reach the plans through `combatFaces` alone. */
function troopArtwork<Face extends { capable?: boolean; combat?: unknown }>(face: Face) {
  const { capable: _capable, combat: _battleValues, ...artwork } = face;
  return artwork;
}

/**
 * The one spice deck in the right card bay, with the creator's chosen extra spice decks shuffled into it (#2986).
 * Extras join a spice deck and never stand in for one, so the deck keeps the spice deck's label and stack.
 * Every card wears the spice deck's back, since a card on another deck's back would show what it is before it is drawn.
 */
export function spiceDeck(decks: Pick<RulesetCapture['decks'], 'spice' | 'spiceExtras'>): StoredPiece[] {
  const slots = decks.spice?.contents ? [decks.spice, ...decks.spiceExtras] : [decks.spice];
  const back = decks.spice?.contents?.pieces[0]?.items[0]?.artwork;
  return slotPieces(slots, 'shared', cardBaySlotPositions('right')[0]!).map((deck) => ({
    ...deck,
    items: deck.items.map((item) =>
      item.artwork && back ? { ...item, artwork: { ...item.artwork, back: back.back, backName: back.backName } } : item
    ),
  }));
}

/** The right bay's outer middle well: beside the spice deck, and clear of the spice discard that lies below it (#3048). */
export const STORM_DECK_POSITION = cardBaySlotPositions('right')[2]!;

/** The storm deck, shuffled face down in its own well. */
export function stormDeck(storm: SlotCapture | null): StoredPiece[] {
  return slotPieces(storm, 'shared', STORM_DECK_POSITION);
}

/**
 * The ruleset's Discovery tokens, in the game box as Discovery tokens: each token alone, face down and shuffled, one pile for each back.
 * The first random draw from a pile is then as blind as drawing from the real one.
 * Each lies under an id and stack key that name nothing but its back, as the game box's Hide leaves them.
 */
export function discoveryTokens(slot: SlotCapture | null, pick = hostRandomInt): StoredPiece[] {
  return asDiscoveryTokens(slotPieces(slot, 'shared'), pick);
}

/**
 * A bundle's pieces as Discovery tokens, wherever they come from: the ruleset's slot at setup, or a bundle loaded onto the game box's Discovery shelf.
 * Its plain disc tokens become Discovery tokens, each alone, face down and shuffled;
 * every other piece is returned as it was.
 */
export function asDiscoveryTokens<Piece extends TablePiece>(pieces: readonly Piece[], pick = hostRandomInt): Piece[] {
  /* Only plain disc tokens become Discovery tokens: a tech token or a leader slipped into the bundle keeps its own rules, and goes in the game box as any bundle's token does. */
  const plain = (piece: Piece) =>
    !isFactionToken(piece) && piece.items.every((item) => item.artwork?.type === 'token-disc');
  const singles = pieces
    .filter(plain)
    .flatMap((piece) =>
      piece.items.map((item) => ({ ...piece, items: [{ ...asDiscoveryItem(item), faceUp: false }] }))
    );
  const rest = [...singles];
  const shuffled = singles
    .map(() => rest.splice(pick(rest.length), 1)[0]!)
    .map((piece) => {
      const id = hostRandomUUID();
      return {
        ...piece,
        id,
        stackKey: `token:back:${piece.items[0]?.artwork?.back ?? ''}`,
        items: piece.items.map((item) => ({ ...item, id: hostRandomUUID() })),
      };
    });
  return [...shuffled, ...pieces.filter((piece) => !plain(piece))];
}

/** Every occurrence gets independent physical identities while its retained artwork and stack compatibility survive. */
function slotPieces(
  slots: SlotCapture | null | readonly (SlotCapture | null)[],
  owner: string,
  position?: Vector3Tuple
): StoredPiece[] {
  const pieces = [slots]
    .flat()
    .flatMap((slot) => slot?.contents?.pieces.map((source) => copyPiece(source, owner)) ?? []);
  if (!position || !pieces.length) {
    return pieces;
  }
  /* Captured deck members are separate pieces; the tabletop receives one deck in the normal deck area. */
  return [place({ ...pieces[0]!, items: shuffledCards(pieces.flatMap((entry) => entry.items)) }, position)];
}

function copyPiece(source: StoredPiece, owner: string): StoredPiece {
  const copy = structuredClone(source);
  copy.id = hostRandomUUID();
  copy.owner = owner;
  copy.inventory = owner === 'shared' ? 'shared' : undefined;
  copy.items = copy.items.map((sourceItem) => ({
    ...sourceItem,
    id: hostRandomUUID(),
    faceUp: source.kind !== 'card',
  }));
  if (copy.kind === 'card') {
    copy.items = shuffledCards(copy.items);
  }
  return copy;
}
