import type { BoardCapture } from '@shared/play/capture';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import { sampleTableSnapshot } from '@shared/play/fixtures/sampleTable';
import { tableProgressFor } from '@shared/play/phases';
import { SPECTATOR_SEAT } from '@shared/play/schema';
import type { RoomView } from '@shared/play/updates';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { TableSession } from '@db/tabletop/TableSession';

import type { TableSkin } from './boardSkinPreference';
import { PointerSession } from './PointerSession';
import { PointerSessionContext } from './PointerSessionContext';
import { TableKeyboard } from './TableKeyboard';
import { TableKeyboardContext } from './TableKeyboardContext';
import { TabletopSessionProvider } from './TabletopContext';
import { TabletopScene } from './TabletopScene';
import { BoardSkinOverride } from './useBoardSkinMaterial';

/* Every table plays on a board, so a story draws the saved Arrakis unless it names another. */
export function PreparedTable({
  presentation,
  board = arrakisBoardCapture,
  skin,
  planet = false,
  tints,
}: {
  presentation: 'play' | 'preview';
  board?: BoardCapture;
  skin?: TableSkin;
  planet?: boolean;
  tints?: import('@shared/play/territoryTints').TerritoryTint[];
}) {
  const [session] = useState(() => {
    const view: RoomView = {
      type: 'view',
      epoch: 'story',
      sequence: 1,
      viewer: { connectionId: 'story', userId: 'story', viewerSeat: SPECTATOR_SEAT, displayName: '', color: '#d7b65c' },
      snapshot: { ...sampleTableSnapshot(location.origin), board, ...(tints ? { tints } : {}) },
      carries: [],
      pointers: [],
    };
    return new TableSession(
      'story',
      {
        status: 'authorized',
        ready: true,
        getSnapshot: () => view,
        serverNow: () => 0,
        send: () => false,
        supportsCommand: () => false,
        subscribe(listener) {
          listener({ ...view, previous: null, snapshotChanged: true });
          return () => {};
        },
      },
      {
        openSocket() {
          throw new Error('The prepared story has no transport.');
        },
        monotonicNow: () => 0,
        onHidden: () => () => {},
        onVisible: () => () => {},
        onOnline: () => () => {},
      }
    );
  });
  const [pointer] = useState(() => new PointerSession());
  const [keyboard] = useState(() => new TableKeyboard());
  const ready = useSyncExternalStore(
    session.subscribeTable,
    () => session.getTable() !== null,
    () => false
  );
  useEffect(() => session.connect(), [session]);
  if (!ready) {
    return null;
  }
  return (
    <BoardSkinOverride value={skin ? { skin, planet } : null}>
      <PointerSessionContext value={pointer}>
        <TableKeyboardContext value={keyboard}>
          <TabletopSessionProvider session={session}>
            <div style={{ height: skin ? '100vh' : 700, display: 'grid' }}>
              <TabletopScene presentation={presentation} stage="play" tableProgress={tableProgressFor(0)} />
            </div>
          </TabletopSessionProvider>
        </TableKeyboardContext>
      </PointerSessionContext>
    </BoardSkinOverride>
  );
}
