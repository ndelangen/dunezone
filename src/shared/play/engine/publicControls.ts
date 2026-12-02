import { accepted, nextSnapshot } from '../commands';
import { becomesDiscoveryToken, isDiscoveryToken } from '../discoveryToken';
import { BOX_ADDITIONS_KEPT, boxAdditionText, emptyPublicControls } from '../inventory';
import type { PublicAction, StoredControls, StoredSpawnContents } from '../inventory';
import type { TablePiece, TableState } from '../model';
import { seatSubject } from '../participation';
import { phaseAt } from '../phases';
import type { PhaseEntry } from '../phases';
import type { Viewer } from '../protocol';
import { GameRejection } from '../rejection';
import { hostRandomInt, hostRandomUUID } from './host';
import { asDiscoveryTokens } from './setup';
import type { StoredSnapshot } from './state';

/** What the room supplies for one public control: its table as of now, who is seated, and the table as this seat sees it. */
export type PublicControlsRoom = {
  snapshot: StoredSnapshot;
  seats: Viewer['viewerSeat'][];
  viewerTable: () => TableState;
  phases: readonly PhaseEntry[];
};

/** Readiness and loading into the game box: the controls every seated player shares, outside any one faction's pieces. */
export function publicControlsCommand(
  room: PublicControlsRoom,
  identity: Viewer,
  action: PublicAction,
  contents?: StoredSpawnContents
): StoredSnapshot {
  const { snapshot } = room;
  const controls = structuredClone(snapshot.controls ?? emptyPublicControls());
  controls.seats = room.seats;
  if (!controls.seats.includes(identity.viewerSeat)) {
    throw new GameRejection('Only a current seated player can use this control.');
  }
  const table = { ...room.viewerTable(), pieces: [...snapshot.table.pieces] };
  const message =
    action.kind === 'ready'
      ? setReadiness(room, identity, action.ready, controls)
      : loadIntoBox({ revision: snapshot.revision, controls, table }, identity, contents, action.discovery === true);
  return { ...nextSnapshot(snapshot, accepted(table, action.kind, message)), controls };
}

function setReadiness(room: PublicControlsRoom, identity: Viewer, ready: boolean, controls: StoredControls): string {
  if (!phaseAt(room.snapshot.phase, room.phases).allPlayersMustBeReady) {
    throw new GameRejection('Ready applies only during a phase where everyone must be ready, such as Mentat Pause.');
  }
  controls.ready = controls.ready.filter((seat) => seat !== identity.viewerSeat);
  if (ready) {
    controls.ready.push(identity.viewerSeat);
  }
  return `${seatSubject(identity.viewerSeat)} ${ready ? 'is ready' : 'withdrew readiness'}.`;
}

/** Where a load lands: the table's revision, its shared controls and the table whose game box takes the pieces. */
type LoadTarget = { revision: number; controls: StoredControls; table: TableState };

/* Any seated player loads a published asset into the game box at once, and the table notes who did, for every page to tell its player. */
function loadIntoBox(
  { revision, controls, table }: LoadTarget,
  identity: Viewer,
  contents: StoredSpawnContents | undefined,
  discovery: boolean
): string {
  if (!contents) {
    throw new GameRejection('Choose a complete published asset first.');
  }
  const id = `spawn-${revision + 1}`;
  const pieces = spawnPieces(contents, id);
  if (discovery && (contents.type !== 'bundle' || !pieces.some(becomesDiscoveryToken))) {
    throw new GameRejection('Choose a bundle with disc tokens to add them as Discovery tokens.');
  }
  const added = discovery ? asDiscoveryTokens(pieces) : pieces;
  /* Only the bundle's plain disc tokens became Discovery tokens; anything else in it went to its own shelf, face up. */
  const discoveries = added.filter(isDiscoveryToken).length;
  table.pieces.push(...added);
  /* A request left from when loading needed another player's approval can no longer be answered, so it goes. */
  controls.requests = [];
  const addition = { id, seat: identity.viewerSeat, name: contents.name, ...(discovery ? { discoveries } : {}) };
  controls.additions = [...(controls.additions ?? []), addition].slice(-BOX_ADDITIONS_KEPT);
  return `${seatSubject(identity.viewerSeat)} added ${boxAdditionText(addition)} to the game box.`;
}

function spawnPieces(contents: StoredSpawnContents, requestId: string): TablePiece[] {
  return contents.pieces.map((piece, index) => {
    const items = piece.items.map((item, itemIndex) => ({
      ...item,
      id: piece.kind === 'card' ? hostRandomUUID() : `${requestId}-${index}-${itemIndex}`,
      faceUp: piece.kind !== 'card',
    }));
    /* A new deck's hidden runtime order is independent of its public catalogue recipe. */
    if (piece.kind === 'card') {
      for (let cursor = items.length - 1; cursor > 0; cursor--) {
        const other = hostRandomInt(cursor + 1);
        [items[cursor], items[other]] = [items[other], items[cursor]];
      }
    }
    return { ...piece, id: `${requestId}-${index}`, inventory: 'shared', items };
  });
}
