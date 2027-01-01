import { FactionVariantCount } from '@ui/content/FactionVariantCount';
import type { SearchListRow } from '@ui/control/SearchList';

import type { NexusFactionChoice } from '@db/factions';

import { PickerToken } from './PickerToken';

/** One Faction in the Nexus card's picker: its token and name, who maintains it, and its variant count at the row's end. */
export function nexusFactionRow(faction: NexusFactionChoice, linked: boolean): SearchListRow {
  /* Never the owner's raw account id; an owner without a public name is unknown, as in the other pickers. */
  const owner = faction.owner?.trim() || 'Unknown owner';
  return {
    id: faction.id,
    name: faction.name,
    note: faction.group ? `${owner} · ${faction.group}` : owner,
    figure: <PickerToken emblem={faction.emblem} background={faction.background} />,
    end: <FactionVariantCount count={faction.variantCount} />,
    state: linked ? 'picked' : undefined,
  };
}
