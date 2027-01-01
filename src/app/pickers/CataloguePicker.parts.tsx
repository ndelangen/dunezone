import { Box } from '@mantine/core';
import { nameWithVariant } from '@shared/factions/variantName';
import { QualifiedName } from '@ui/content/QualifiedName';
import type { SearchListRow } from '@ui/control/SearchList';

import type { CatalogueChoice } from '@db/cataloguePicker';
import { AssetFace } from '@app/widgets/asset-face/AssetFace';

import type { CataloguePickerProps } from './CataloguePicker';
import { PickerToken } from './PickerToken';

function catalogueChoiceCopy(choice: CatalogueChoice): { name: string; variant?: string; context: string } {
  if (choice.kind === 'faction') {
    return { name: choice.faction.data.name, variant: choice.variant, context: choice.faction.slug };
  }
  return { name: choice.asset.name, context: choice.asset.owner?.username || choice.asset.slug };
}

function CataloguePickerPreview({ choice }: { choice: CatalogueChoice }) {
  return choice.kind === 'faction' ? (
    <PickerToken emblem={choice.faction.data.emblem} background={choice.faction.data.background} />
  ) : (
    <AssetFace
      href={choice.asset.previewHref}
      type={choice.asset.type}
      data={choice.asset.data}
      name={choice.asset.name}
    />
  );
}

function choiceState(selected: boolean, pending = false): SearchListRow['state'] {
  if (selected) {
    return 'settled';
  }
  return pending ? 'out' : undefined;
}

/** One thing in the catalogue's list: its face and name, and what tells it from another; ticked once it is a reference. */
export function cataloguePickerRow(
  choice: CatalogueChoice,
  { selectedIds, pending }: Pick<CataloguePickerProps, 'selectedIds' | 'pending'>
): SearchListRow {
  const selected = choice.selected ?? (selectedIds?.includes(choice.id) || false);
  const { name, variant, context } = catalogueChoiceCopy(choice);
  const full = nameWithVariant(name, variant);
  return {
    id: choice.id,
    name: <QualifiedName name={name} qualifier={variant} />,
    label: selected ? `${full}, already selected` : full,
    note: context,
    figure: (
      <Box aria-hidden w={36} miw={36} h={42} style={{ display: 'grid', placeItems: 'center' }}>
        <CataloguePickerPreview choice={choice} />
      </Box>
    ),
    wraps: variant !== undefined,
    state: choiceState(selected, pending),
  };
}
