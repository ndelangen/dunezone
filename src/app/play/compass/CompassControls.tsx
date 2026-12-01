import { useContext, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';

import { PANEL_INFO } from '../panels/panelInfo';
import type { TablePanel } from '../table/GameTable';
import { ChatBar } from './ChatBar';
import { Compass } from './Compass';
import styles from './CompassControls.module.css';
import { CompassEpochContext } from './compassEpoch';
import { CompassPanelsContext } from './compassPanels';
import type { CompassTable } from './compassTable';
import { CompassTableContext } from './compassTable';
import { CompassActiveContext } from './controlsActive';
import { useHandChanges } from './handChanges';
import { PanelDock } from './PanelDock';
import { usePanelDock } from './panelDockChoice';
import { dockItemsOf } from './panelDockItems';
import { PanelFrames } from './PanelFrames';
import { FACTION_INFO, KEYBOARD_SHORTCUTS, useCompassPanels } from './panels';
import type { CompassPanel } from './panels';
import { SIDES } from './slotLimits';
import { useCompass } from './useCompass';
import { useOpenPanels } from './useOpenPanels';
import { RememberedContext } from './useRemembered';
import { useSlotHeights } from './useSlotHeights';

/*
 * The table's controls as a compass: Space opens a compass over the table; a panel opens in the centre and goes when
 * you click the table, or is pinned into the bottom-left or bottom-right slot. The chats are a bar of tokens beside the
 * Controls button, and the Panel dock floats by the right edge under the header
 * unless the viewer turned it off.
 */

export type CompassControlsProps = Readonly<{
  /** The table scene, which the controls lie over. */
  scene: ReactNode;
  decoration?: ReactNode;
  /** A stage's layer over the scene, under the header, which keeps to the table's box as the controls do. */
  overlay?: ReactNode;
  header: ReactNode;
  /** A board gesture holds the table, and the chrome over it stops taking input. */
  inert: boolean;
  /** The table's panels, grouped, which the compass opens one by one. */
  panels: readonly TablePanel[];
  /** Turns the camera between top-down and perspective, as its toggle does. */
  onToggleProjection: () => void;
  /** The panel an event asks for (a battle, the end of the game, a phase with a panel of its own), once per token. */
  /** A panel to open once per token; `seat` sets a seat's panel (Faction info) on that seat. */
  focus?: Readonly<{ key: string; token: string; placement?: 'centre'; seat?: string }> | null;
  /** Hears which panels are open, as their keys, whenever that changes: the table hints at a closed panel it needs. */
  onOpenPanels?: (keys: readonly string[]) => void;
}>;

/*
 * The scene and the chrome that only shows what it is handed stay mounted across an epoch; only the controls' own state starts afresh,
 * so the tutorial's Reset clears what was open, pinned or resized without building the table's scene again.
 */
export function CompassControls({ scene, decoration, overlay, header, ...controls }: CompassControlsProps) {
  const epoch = useContext(CompassEpochContext);
  const table = useContext(CompassTableContext);
  const recall = table?.recall;
  const rootRef = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.root} ref={rootRef} data-compass-controls>
      <div className={styles.scene}>
        <div className={styles.board}>{scene}</div>
      </div>
      {decoration}
      {overlay}
      {header}
      <CompassActiveContext value={!recall}>
        <CompassTableContext value={table ? { ...table, recall: undefined } : null}>
          <div style={{ display: recall ? 'none' : 'contents' }} inert={Boolean(recall)}>
            <Controls key={epoch} rootRef={rootRef} {...controls} />
          </div>
        </CompassTableContext>
      </CompassActiveContext>
      {recall && table && (
        <RecallControls key={recall.id} table={table} onToggleProjection={controls.onToggleProjection} />
      )}
    </div>
  );
}

/* A recall keeps its own slots and heights in memory; closing it leaves the normal controller untouched. */
function RecallControls({
  table,
  onToggleProjection,
}: Readonly<{ table: CompassTable; onToggleProjection: CompassControlsProps['onToggleProjection'] }>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const recall = table.recall!;
  const frozen = {
    ...table,
    players: table.players.filter((player) => player.own),
    tableChat: null,
    nextPhase: null,
    clearChats: null,
    token: null,
    bidding: null,
  };
  return (
    <RememberedContext value={false}>
      <CompassTableContext value={frozen}>
        <CompassActiveContext value>
          <div ref={rootRef} className={`${styles.root} ${styles.recallRoot}`} data-recall-controls="true">
            <Controls
              rootRef={rootRef}
              inert={false}
              panels={recall.panels}
              onToggleProjection={onToggleProjection}
              focus={{ key: 'recall-history', token: recall.id, placement: 'centre' }}
            />
          </div>
        </CompassActiveContext>
      </CompassTableContext>
    </RememberedContext>
  );
}

/*
 * An event opens its panel once per token, answered in the render that brings it, the first render included:
 * the table decides which events are news (panelFocus.ts). The Spice panel lives in the Hand & spice panel.
 */
function useFocusedPanel(
  focus: CompassControlsProps['focus'],
  panels: readonly CompassPanel[],
  reveal: (key: string, seat?: string) => void,
  active: boolean
) {
  const [followed, setFollowed] = useState<string | null>(null);
  const key = focus?.key === 'spice' ? 'hand' : focus?.key;
  if (active && focus && key && focus.token !== followed && panels.some((entry) => entry.key === key)) {
    setFollowed(focus.token);
    reveal(key, focus.seat);
  }
}

/* Tells the table which panels are open, once per change, so a hint elsewhere can offer a closed one. */
function useOpenPanelsReport(
  panels: readonly CompassPanel[],
  isOpen: (key: string) => boolean,
  report: ((keys: readonly string[]) => void) | undefined
) {
  const keys = panels.filter((entry) => isOpen(entry.key)).map((entry) => entry.key);
  const joined = keys.join('\n');
  /* Before paint, so a hint at a closed panel never shows for a frame after the panel opened; a report that stops leaves nothing open behind it. */
  useLayoutEffect(() => {
    report?.(joined ? joined.split('\n') : []);
    return () => report?.([]);
  }, [joined, report]);
}

function Controls({
  rootRef,
  inert,
  panels,
  onToggleProjection,
  focus,
  onOpenPanels,
}: Omit<CompassControlsProps, 'scene' | 'overlay' | 'header'> &
  Readonly<{ rootRef: RefObject<HTMLDivElement | null> }>) {
  const table = useContext(CompassTableContext);
  const active = useContext(CompassActiveContext);
  const openable = useCompassPanels(panels);
  const docked = usePanelDock();
  const [open, setOpen] = useState(false);
  const opened = useOpenPanels(openable, open, active);
  const handChanged = useHandChanges(table?.hand, opened.isOpen(PANEL_INFO.hand.key));
  const heights = useSlotHeights(
    rootRef,
    {
      left: opened.slots.left?.key ?? null,
      right: opened.slots.right?.key ?? null,
    },
    active
  );
  /* A centre focus opens a closed panel in the centre and brings one already open forward, never closing it. */
  const centre = (key: string, seat?: string) =>
    opened.isOpen(key) ? opened.reveal(key, seat) : opened.show(key, seat);
  useFocusedPanel(focus, openable, focus?.placement === 'centre' ? centre : opened.reveal, active);
  useOpenPanelsReport(openable, opened.isOpen, active ? onOpenPanels : undefined);
  /* The cheat sheet goes away as it came, by ? or the bar's button, from the centre or a slot alike. */
  const sheetSide = SIDES.find((side) => opened.slots[side]?.key === KEYBOARD_SHORTCUTS);
  /* Asked apart from the toggle, so the toggle stays the same across the table updates that rebuild the panels. */
  const hasSheet = openable.some((entry) => entry.key === KEYBOARD_SHORTCUTS);
  const toggleSheet = hasSheet
    ? () => (sheetSide ? opened.unpin(sheetSide) : opened.show(KEYBOARD_SHORTCUTS))
    : undefined;
  /* The dock's icon takes its Panel off the table wherever it stands: pinned, it is unpinned, as the cheat sheet's key does. */
  const toggle = (key: string) => {
    const side = SIDES.find((entry) => opened.slots[entry]?.key === key);
    return side ? opened.unpin(side) : opened.show(key);
  };
  const compass = useCompass({
    open: open && active,
    onOpen: setOpen,
    inert: inert || !active,
    openable,
    table,
    onToggleProjection,
    onShow: opened.show,
    onToggleSheet: toggleSheet,
  });
  return (
    <CompassPanelsContext
      value={{
        factionInfo: (seat) => opened.reveal(FACTION_INFO, seat),
        chat: (seat) => centre(`player:${seat}`),
      }}
    >
      <PanelFrames openable={openable} opened={opened} heights={heights} inert={inert} />
      <ChatBar
        inert={inert}
        hasHand={openable.some((entry) => entry.key === 'hand')}
        onToggleShortcuts={toggleSheet}
        isOpen={opened.isOpen}
        onOpenCompass={compass.openCompass}
        onShow={compass.show}
      />
      {docked && (
        <PanelDock items={dockItemsOf(openable, table, opened.isOpen, handChanged)} inert={inert} onToggle={toggle} />
      )}
      {open && active && <Compass {...compass.props} />}
    </CompassPanelsContext>
  );
}
