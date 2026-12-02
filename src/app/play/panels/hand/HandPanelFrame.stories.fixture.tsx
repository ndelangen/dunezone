import type { StoredSnapshot } from '@shared/play/engine/state';
import dreamrulesDecks from '@shared/play/fixtures/dreamrulesDecks.json';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { useContext, useEffect, useState, useSyncExternalStore } from 'react';

import { GameRuntimeContext } from '@db/tabletop/gameRuntime';
import { GameSubscription } from '@db/tabletop/GameSubscription';

import { TableSession } from '../../../db/tabletop/TableSession';
import { gameMeta, install } from '../../../routes/_app/play/game.stories.fixture';
import { chapter, journeySteps, journeyViewers } from '../../../routes/_app/play/journey.stories.fixture';
import { sandboxTransport } from '../../../routes/_app/play/sandbox.stories.fixture';
import compass from '../../compass/CompassControls.module.css';
import { PanelFrame } from '../../compass/PanelFrame';
import { HAND_AND_SPICE_GUIDANCE, HIDDEN_ZONE_GUIDANCE } from '../panelGuidance';
import { ConnectedPrivateSideTablePanel } from '../sideTable/usePrivateSideTablePanel';
import { ConnectedSpiceReservePanel } from '../spice/useSpiceReservePanel';
import { ConnectedHandPanel } from './useHandPanel';
import '../../table/dune-play.css';

/*
 * The Hand & spice panel on its own: a live table session from the story's transport, and the panel in a bottom-left slot
 * on the table's dark ground, as the compass composes it, without the table itself. The real Private side-table panel
 * sits bottom right, so a piece set aside is seen arriving; the Play debugger panel shows the room's state for the rest.
 */
function HandPanelHarness({ height = '28rem' }: Readonly<{ height?: number | string; seat?: string }>) {
  const runtime = useContext(GameRuntimeContext);
  const [client] = useState(
    () =>
      new TableSession(
        'hand-window-story',
        new GameSubscription(
          'hand-window-story',
          /* No game page asked the database for a seat, so the story admits itself, as the tutorial's table does. */
          () => Promise.resolve({ ok: true as const, pass: 'pass.0' }),
          runtime
        ),
        runtime
      )
  );
  const view = useSyncExternalStore(client.subscribe, client.getSnapshot);
  useEffect(() => client.connect(), [client]);
  const table = view.table;
  const hand = table?.snapshot.hand;
  return (
    <DarkSchemeIsland>
      <div className="dune-play-shell" style={{ height: '100vh' }}>
        <div className={compass.root}>
          {!hand && <p style={{ padding: 16 }}>{view.error ?? `Table: ${view.status}`}</p>}
          {table && hand && (
            <PanelFrame
              entry={{
                key: 'hand',
                label: 'Hand & spice',
                group: 'Yours',
                topic: 'hand',
                ...HAND_AND_SPICE_GUIDANCE,
                content: (
                  <>
                    <ConnectedSpiceReservePanel client={client} table={table} />
                    <ConnectedHandPanel client={client} table={table} hand={hand} />
                  </>
                ),
                layout: 'stack',
              }}
              where="left"
              inert={false}
              style={{ height }}
              onSeat={() => {}}
              onFaction={() => {}}
              actions={null}
            />
          )}
          {table && hand && (
            <PanelFrame
              entry={{
                key: 'hidden-zone',
                label: 'Private side-table',
                group: 'Yours',
                topic: 'hiddenZone',
                ...HIDDEN_ZONE_GUIDANCE,
                content: <ConnectedPrivateSideTablePanel client={client} table={table} hand={hand} />,
                layout: 'flush',
              }}
              where="right"
              inert={false}
              style={{ height }}
              onSeat={() => {}}
              onFaction={() => {}}
              actions={null}
            />
          )}
        </div>
      </div>
    </DarkSchemeIsland>
  );
}

/* The panel's stories and its behaviour tests share one setup: the harness on the game's decorators, motion on, and a seat control. */
export const handPanelMeta = {
  component: HandPanelHarness,
  decorators: gameMeta.decorators,
  globals: { motion: 'on' },
  argTypes: { seat: { control: 'select' as const, options: journeyViewers().filter((seat) => seat !== 'neutral') } },
};

/* Dreamrules Treachery cards for Atreides' hand, so it holds a real mix. */
const TREACHERY = ['Crysknife', 'Chaumas', 'Shield', 'Cheap Hero'];

/*
 * Atreides holds them in place of the Treachery card the recording dealt it: copies of that card with each card's published face.
 * The deal is random, so the dealt card is found by its kind and replaced, which keeps the hand the same on every recording.
 */
function withTreachery(stored: StoredSnapshot): StoredSnapshot {
  const hand = stored.factionInventories['house-atreides'] ?? [];
  const dealt = hand.find((piece) => piece.items[0]?.artwork?.type === 'card-treachery');
  if (!dealt) {
    return stored;
  }
  const drawn = TREACHERY.map((name) => {
    const card = dreamrulesDecks.treachery.cards.find((entry) => entry.name === name)!;
    const slug = card.file.replace(/\.jpg$/, '');
    const front = new URL(`/play-fixtures/dreamrules/${card.file}`, dealt.items[0]!.artwork!.back).href;
    return {
      ...dealt,
      id: `story-treachery-${slug}`,
      items: dealt.items.map((item) => ({
        ...item,
        id: `story-treachery-${slug}-item`,
        artwork: { ...item.artwork!, name, front },
      })),
    };
  });
  return {
    ...stored,
    factionInventories: {
      ...stored.factionInventories,
      'house-atreides': [...hand.filter((piece) => piece !== dealt), ...drawn],
    },
  };
}

/* The live table from the recorded journey: Atreides mid-game with leaders, Treachery, Traitor and Alliance cards, or earlier at Shipment. */
/* The seat Atreides holds at that step, found by its faction, so a re-recorded journey that reseats the factions keeps the same hand. */
function atreidesSeat(start: number) {
  const views = journeySteps()[start]!.views;
  return (
    Object.keys(views).find((seat) => views[seat]!.snapshot.spiceReserve?.factionId === 'house-atreides') ?? 'seat-1'
  );
}

export const at =
  (title: string) =>
  ({ args }: { args: { seat?: string } }) => {
    const start = chapter(title) - 1;
    return install(() => sandboxTransport({ start, seat: args.seat ?? atreidesSeat(start), prepare: withTreachery }))();
  };
