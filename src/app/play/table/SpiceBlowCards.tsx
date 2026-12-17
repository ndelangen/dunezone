import { Anchor, Group, Stack, Text } from '@mantine/core';
import { openSpiceCards } from '@shared/play/spiceBlowPlacement';
import { spiceBlowTerritoryName } from '@shared/play/spiceBlowSpot';

import { PieceArtwork } from '@app/widgets/tabletop/PieceArtwork';

import type { TableProjection } from '../../db/tabletop/TableSession';
import { usePlayUiScale } from './playUiScale';

/* A listed card's picture: small beside its line, at a card's own proportions. */
const CARD_WIDTH = 36;
const CARD_HEIGHT = 50;

type OpenCard = ReturnType<typeof openSpiceCards<TableProjection['state']['pieces'][number]>>[number];

/* What pressing the button does for one open card: its territory and spice, or that it places none. */
function cardLine(table: TableProjection, { item, blow }: OpenCard) {
  const name = item.artwork?.name ?? 'Spice card';
  if (!blow) {
    return `${name}: places no spice`;
  }
  return `${spiceBlowTerritoryName(table.snapshot, blow) ?? name}: ${blow.amount} spice`;
}

/**
 * The face-up spice cards the Spice Blow button acts on, each with its picture and what it places: "Broken Land: 8 spice".
 * A card that places none, such as Shai-Hulud, is listed too, so the list is every open card and not only the ones with spice.
 * Under them, where a card's special token comes from;
 * "the game box" opens that Panel.
 * With no card face up it draws nothing, and the button's own reason says to turn one up.
 */
export function SpiceBlowCards({
  table,
  onOpenGameBox,
}: Readonly<{ table: TableProjection; onOpenGameBox: () => void }>) {
  const scale = usePlayUiScale();
  const cards = openSpiceCards(table.state.pieces);
  if (!cards.length) {
    return null;
  }
  return (
    <Stack gap="xs">
      <Stack gap="xs" role="list" aria-label="Open spice cards">
        {cards.map((card) => (
          <Group key={card.piece.id} gap="sm" wrap="nowrap" role="listitem">
            <PieceArtwork
              piece={card.piece}
              src={card.item.artwork?.front ?? null}
              name={card.item.artwork?.name ?? 'Spice card'}
              width={CARD_WIDTH * scale}
              height={CARD_HEIGHT * scale}
              radius="3px"
            />
            <Text size="sm">{cardLine(table, card)}</Text>
          </Group>
        ))}
      </Stack>
      <Text size="xs" c="dimmed">
        If a special token needs to be placed, take it from{' '}
        <Anchor component="button" type="button" inherit onClick={onOpenGameBox}>
          the game box
        </Anchor>
        .
      </Text>
    </Stack>
  );
}
