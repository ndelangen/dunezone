import { Group, Stack, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { PublishedImage } from '@ui/content/PublishedImage';
import { IconAction } from '@ui/control/IconAction';
import { EyeOff, Layers, Plus } from 'lucide-react';

import { SHARED_INVENTORY_HELP } from '../panelGuidance';
import styles from './Inventory.module.css';
import { DRAW_ICON, InventoryPiece, PieceStrip } from './InventoryParts';
import { DISCOVERY_SHELF } from './inventoryRows';
import type { InventoryRow } from './inventoryRows';
import type { SharedInventory, SharedInventoryViewProps } from './useSharedInventory';

/* Where a bundle loaded from this shelf's + lands. */
function shelfNote(row: InventoryRow): string {
  if (row.key === DISCOVERY_SHELF) {
    return ' Its disc tokens land here face down, shuffled.';
  }
  return row.holdsPieces ? '' : " A bundle's tokens land on their own shelves.";
}

/* What a shelf's + says it does: the Discovery shelf's loads a bundle, every other shelf's adds its own type. */
function shelfAddLabel(row: InventoryRow, open: boolean): string {
  if (row.key === DISCOVERY_SHELF) {
    return open ? 'Close the bundle catalogue' : 'Load a bundle as Discovery tokens';
  }
  return open ? `Close the ${row.label.toLowerCase()} catalogue` : `Add ${row.label.toLowerCase()} from the catalogue`;
}

/* A shelf's own +, which opens the catalogue on that shelf's type alone. */
function AddToShelf({ inventory, row }: Readonly<{ inventory: SharedInventory; row: InventoryRow }>) {
  const catalogue = inventory.catalogue;
  if (!catalogue || !row.spawnType || inventory.observing) {
    return null;
  }
  const open = catalogue.shelf === row.key;
  const label = shelfAddLabel(row, open);
  /* The Bundles shelf and the Discovery shelf say where a bundle's tokens go, whether their + can add or not. */
  const note = shelfNote(row);
  return (
    <IconAction
      label={label}
      tooltip={note ? `${label}.${note}` : undefined}
      intent="neutral"
      emphasis="quiet"
      size="sm"
      pressed={open}
      icon={<Plus size={16} aria-hidden />}
      disabledReason={catalogue.enabled ? undefined : `Only a seated player can add to the table.${note}`}
      onClick={() => catalogue.toggleShelf(row)}
    />
  );
}

/* A token shelf's Hide toggle, which turns its tokens face down so nobody can tell which ones were drawn. */
function HideShelf({ inventory, row }: Readonly<{ inventory: SharedInventory; row: InventoryRow }>) {
  const hide = inventory.hide(row);
  if (!hide || inventory.observing) {
    return null;
  }
  return (
    <IconAction
      label={hide.label}
      tooltip={hide.help}
      intent="neutral"
      emphasis="quiet"
      size="sm"
      pressed={hide.hidden}
      icon={<EyeOff size={16} aria-hidden />}
      disabledReason={hide.enabled ? undefined : 'Only a seated player can hide the tokens.'}
      onClick={hide.run}
    />
  );
}

/**
 * The Game box, as shelves: one for every type the catalogue can add, its name and count on the left of its caption and its own + on the right, which opens the catalogue on that type alone;
 * its pieces sit on one row that scrolls sideways, and a line divides it from the next.
 * The shelves holding pieces come first.
 * An empty one shows only its name and +, with no count.
 * The Bundles shelf only adds, since a bundle's tokens land on their own shelves.
 * Its + says so.
 * The Discovery tokens have a shelf of their own, always shown: the ruleset's Discovery tokens start there, and its + loads a bundle whose disc tokens land there too.
 * The tech and Discovery token shelves can hide their tokens: Hide turns them face down and shuffles them, so nobody can tell which ones a draw took.
 * The tech token shelf also draws one of its tokens at random.
 * So does the Discovery token shelf, once for each pile (each back): the draw wears that back and lands face down.
 * Whatever a player picks there is added at once, with nobody's approval, and every other player is told who added it.
 * An observer sees the shelves and their pieces only.
 */
export function SharedInventoryPanel({ inventory, picker }: SharedInventoryViewProps) {
  const { catalogue, gather, draw, discoveryDraws, observing } = inventory;
  return (
    <Section hiddenHeading title="Game box" help={SHARED_INVENTORY_HELP}>
      <Stack gap="md">
        {gather && !observing && (
          <IconAction
            label="Gather tabletop traitors"
            intent="neutral"
            emphasis="quiet"
            icon={<Layers size={16} aria-hidden />}
            disabledReason={gather.enabled ? undefined : 'Cannot gather traitors now.'}
            onClick={gather.run}
          />
        )}
        {inventory.rows.map((row) => (
          <section key={row.key} aria-label={row.label} className={styles.shelf}>
            <Group justify="space-between" wrap="nowrap" mb={4}>
              <Text size="xs" fw={700} className={styles.rowLabel}>
                {row.label} {row.count > 0 && <span className={styles.count}>{row.count}</span>}
              </Text>
              <Group gap="xs" wrap="nowrap">
                <HideShelf inventory={inventory} row={row} />
                {row.spawnType === 'token-tech' && !observing && (
                  <IconAction
                    label="Draw random tech token"
                    tooltip={draw.help}
                    intent="neutral"
                    emphasis="quiet"
                    size="sm"
                    icon={DRAW_ICON}
                    disabledReason={draw.enabled ? undefined : draw.help}
                    onClick={draw.run}
                  />
                )}
                {row.key === DISCOVERY_SHELF &&
                  !observing &&
                  discoveryDraws.map((discovery) => (
                    <IconAction
                      key={discovery.back}
                      label={discovery.label}
                      tooltip={`${discovery.label}. ${discovery.help}`}
                      intent="neutral"
                      emphasis="quiet"
                      size="sm"
                      icon={
                        <span className={styles.drawBack}>
                          <PublishedImage src={discovery.back} name="" aspect={1} radius="50%" />
                        </span>
                      }
                      disabledReason={discovery.enabled ? undefined : 'Only a seated player can draw a token.'}
                      onClick={discovery.run}
                    />
                  ))}
                <AddToShelf inventory={inventory} row={row} />
              </Group>
            </Group>
            {catalogue?.shelf === row.key && !observing && picker}
            {row.pieces.length > 0 && (
              <PieceStrip label={row.label}>
                {row.pieces.map((piece) => (
                  <InventoryPiece key={piece.id} inventory={inventory} piece={piece} size={64} />
                ))}
              </PieceStrip>
            )}
          </section>
        ))}
      </Stack>
    </Section>
  );
}
