import { Box } from '@mantine/core';

import type { FactionData } from '@db/factions';
import { Token } from '@game/assets/faction/token/Token';

/** A Faction's token before its name in a picker's row: a round piece, drawn live from the Faction's own emblem and background. */
export function PickerToken({
  emblem,
  background,
}: Readonly<{ emblem: FactionData['emblem']; background: FactionData['background'] }>) {
  return (
    <Box aria-hidden w={30} h={30} miw={30} style={{ borderRadius: '50%', overflow: 'hidden' }}>
      <Token emblem={emblem} background={background} />
    </Box>
  );
}
