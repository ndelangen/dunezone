import { QualifiedName } from '@ui/content/QualifiedName';
import { TitledLine } from '@ui/content/TitledLine';
import type { SearchListRow } from '@ui/control/SearchList';

import type { FactionLoadPickerRow } from '@db/factions';

import { PickerToken } from './PickerToken';

export function factionLoadOptionSearchText(row: FactionLoadPickerRow): string {
  return [row.id, row.data.name, row.variant ?? '', row.slug, row.groupLabel, row.ownerUsername ?? ''].join(' ');
}

/* Never the owner's raw account id, which means nothing to a reader; an owner without a public name is unknown, as in the other pickers. */
function maintainers(row: FactionLoadPickerRow): string {
  return `${row.ownerUsername?.trim() || 'Unknown owner'} · ${row.groupLabel}`;
}

const factionFace = ({ data }: FactionLoadPickerRow) => (
  <PickerToken emblem={data.emblem} background={data.background} />
);

/** One Faction in the picker's list: its token, its name with the variant that tells it from another, and who maintains it. */
export function factionLoadRow(row: FactionLoadPickerRow, picked: boolean): SearchListRow {
  return {
    id: row.id,
    name: <QualifiedName name={row.data.name} qualifier={row.variant ?? undefined} />,
    note: maintainers(row),
    figure: factionFace(row),
    wraps: row.variant != null,
    state: picked ? 'picked' : undefined,
  };
}

/** The chosen Faction, over the button that confirms it. */
export function FactionLoadChoice({ row }: Readonly<{ row: FactionLoadPickerRow }>) {
  return (
    <TitledLine
      media={factionFace(row)}
      title={row.data.name}
      qualifier={row.variant ?? undefined}
      detail={maintainers(row)}
    />
  );
}
