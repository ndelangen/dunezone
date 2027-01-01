import { Group, Stack, Text, Tooltip } from '@mantine/core';
import { becomesDiscoveryToken } from '@shared/play/discoveryToken';
import type { TablePiece } from '@shared/play/model';
import { IconAction } from '@ui/control/IconAction';
import { TooltipTarget } from '@ui/control/TooltipTarget';
import { Dices, Plus } from 'lucide-react';
import { Children, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';

import { SpawnAssetPicker } from '@app/pickers/SpawnAssetPicker';

import type { TableSession } from '../../../db/tabletop/TableSession';
import { PieceArtwork } from '../../../widgets/tabletop/PieceArtwork';
import { usePlayUiScale } from '../../table/playUiScale';
import styles from './Inventory.module.css';
import { DISCOVERY_SHELF, inventoryFace } from './inventoryRows';
import { inventoryName, PieceTooltipLabel } from './PieceTooltipLabel';
import type { SharedInventory, SharedInventoryProps } from './useSharedInventory';

/**
 * One piece of the inventory at the size a layout asks for: drag it onto the table, Shift-drag to take only its top item.
 * It lifts under the pointer and its tooltip names it.
 */
export function InventoryPiece({
  inventory,
  piece,
  size,
}: Readonly<{ inventory: SharedInventory; piece: TablePiece; size: number }>) {
  const card = piece.kind === 'card';
  const src = inventoryFace(piece);
  const width = size * usePlayUiScale();
  const height = card ? Math.round((width * 4) / 3) : width;
  const face = (
    <>
      <PieceArtwork piece={piece} src={src} name={inventoryName(piece)} width={width} height={height} />
      {piece.items.length > 1 && <span className={styles.badge}>{piece.items.length}</span>}
    </>
  );
  return (
    <div className={styles.tile} role="listitem" data-round={!card || undefined}>
      <Tooltip label={<PieceTooltipLabel piece={piece} />} multiline w={260} withArrow openDelay={250}>
        <TooltipTarget>
          {inventory.observing ? (
            /* An observer only looks, so the piece is shown as it is rather than as a greyed-out drag handle. */
            <span className={styles.face} data-observed role="group" aria-label={inventoryName(piece)}>
              {face}
            </span>
          ) : (
            <button
              type="button"
              className={styles.face}
              disabled={!inventory.movable(piece)}
              aria-label={`Drag ${piece.label} onto the table`}
              onPointerDown={(event) => inventory.carry(event, piece)}
            >
              {face}
            </button>
          )}
        </TooltipTarget>
      </Tooltip>
    </div>
  );
}

/* Which ends of a sideways-scrolling strip hide pieces past them, kept as the strip scrolls, resizes or gains and loses pieces. */
function useHiddenEnds(strip: RefObject<HTMLDivElement | null>, pieces: number) {
  const [ends, setEnds] = useState({ start: false, end: false });
  useEffect(() => {
    const element = strip.current;
    if (!element) {
      return undefined;
    }
    const measure = () => {
      const start = element.scrollLeft > 1;
      const end = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setEnds((last) => (last.start === start && last.end === end ? last : { start, end }));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    for (const child of element.children) {
      resize.observe(child);
    }
    element.addEventListener('scroll', measure, { passive: true });
    return () => {
      resize.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [strip, pieces]);
  return ends;
}

/**
 * A row's pieces side by side, scrolling sideways rather than wrapping when they do not fit.
 * An end that hides pieces fades out, so the row shows there is more of it even where scrollbars stay hidden.
 * Only a shelf with pieces has one.
 * An empty shelf shows its caption alone.
 */
export function PieceStrip({ children, label }: Readonly<{ children: ReactNode; label: string }>) {
  const strip = useRef<HTMLDivElement>(null);
  const pieces = Children.count(children);
  const ends = useHiddenEnds(strip, pieces);
  return (
    <div
      ref={strip}
      className={styles.strip}
      role="list"
      aria-label={label}
      data-more-start={ends.start || undefined}
      data-more-end={ends.end || undefined}
    >
      {children}
    </div>
  );
}

export const DRAW_ICON = <Dices size={16} aria-hidden />;

/* What the picker says about the chosen asset: how many items it adds, why it cannot, or that it is still being checked. */
function catalogueStatus(catalogue: ReturnType<TableSession['getSnapshot']>['catalogue'], requestId: string | null) {
  const checking = 'Checking published definitions and images...';
  if (!catalogue || catalogue.requestId !== requestId) {
    return checking;
  }
  if (catalogue.contents) {
    const items = catalogue.contents.pieces.reduce((count, piece) => count + piece.items.length, 0);
    return `${items} ${items === 1 ? 'item' : 'items'} ready to add`;
  }
  return catalogue.error || checking;
}

/** The catalogue, open: pick an asset, and the table checks it before any seated player adds it to the game box, with nobody's approval. */
export function CataloguePicker({ client, table, inventory }: SharedInventoryProps & { inventory: SharedInventory }) {
  const view = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const catalogue = inventory.catalogue;
  if (!catalogue?.shelf) {
    return null;
  }
  const { selection, requestId } = catalogue.picker;
  const contents = view.catalogue?.requestId === requestId ? view.catalogue.contents : null;
  /* On the Discovery shelf only a bundle with plain disc tokens adds anything. */
  const discovery = catalogue.shelf === DISCOVERY_SHELF;
  const noDiscoveries = discovery && !!contents && !contents.pieces.some(becomesDiscoveryToken);
  return (
    <Stack gap="sm">
      {/* The picker lists the catalogue; the table checks the choice, so a pick asks it before Add opens. */}
      <SpawnAssetPicker
        value={selection}
        types={catalogue.picker.types}
        disabled={table.reconnecting}
        onPick={({ type, slug }) => catalogue.select({ type, slug })}
      />
      <AddToBox
        status={
          noDiscoveries
            ? 'This bundle has no disc tokens.'
            : selection
              ? catalogueStatus(view.catalogue, requestId)
              : null
        }
        disabledReason={
          noDiscoveries
            ? 'Choose a bundle with disc tokens.'
            : table.canHandleTable && contents && selection
              ? undefined
              : 'Choose an available piece first.'
        }
        onAdd={() => {
          if (selection) {
            client.command({
              kind: 'spawn-request',
              type: selection.type,
              slug: selection.slug,
              ...(discovery ? { discovery: true as const } : {}),
            });
          }
        }}
      />
    </Stack>
  );
}

/**
 * The catalogue's Add, beside what the table says of the chosen asset: it lands in the game box at once, with nobody's approval, and every other player is told who added it.
 * It stays off until the table has checked the asset.
 */
export function AddToBox({
  status,
  disabledReason,
  onAdd,
}: Readonly<{ status: string | null; disabledReason?: string; onAdd: () => void }>) {
  return (
    <Group align="center">
      <IconAction
        label="Add to the game box"
        tooltip="Add to the game box. It lands on its shelf at once, and every other player is told who added it."
        intent="positive"
        emphasis="standard"
        icon={<Plus size={16} aria-hidden />}
        disabledReason={disabledReason}
        onClick={onAdd}
      />
      {status && <Text size="sm">{status}</Text>}
    </Group>
  );
}
