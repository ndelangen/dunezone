import { Stack, Text } from '@mantine/core';
import { topItemFaceUp } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';
import { FormattedTextSource } from '@ui/content/FormattedText';

import { pieceName } from '../../hand/HandPiece';

/** What a piece is called where the inventory names it: a face-up token by its own name, a card stack or a face-down token by its label, which never names a hidden face. */
export function inventoryName(piece: TablePiece): string {
  return piece.kind === 'card' || !topItemFaceUp(piece) ? piece.label : pieceName(piece);
}

/** A piece's tooltip: its name and count, and for a tech token what it does, as its author described it on the asset; both read the top item, the one its face shows. */
export function PieceTooltipLabel({ piece }: Readonly<{ piece: TablePiece }>) {
  const description = topItemFaceUp(piece) ? piece.items.at(-1)?.artwork?.description : undefined;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={700}>
        {inventoryName(piece)}
        {piece.items.length > 1 ? ` × ${piece.items.length}` : ''}
      </Text>
      {description && <FormattedTextSource source={description} size="sm" />}
    </Stack>
  );
}
