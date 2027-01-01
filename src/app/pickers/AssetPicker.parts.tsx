import { Box } from '@mantine/core';
import { ASSET_TYPES, isAssetType } from '@shared/assets/types';
import { TitledLine } from '@ui/content/TitledLine';
import type { SearchListRow } from '@ui/control/SearchList';

import type { AssetListEntry } from '@app/db/assets';
import { AssetFace } from '@app/widgets/asset-face/AssetFace';

/**
 * Which face of a token a row previews.
 * `back` shows the row's `authoredBackHref`, which only a custom back has, so any other row draws the neutral face.
 */
export type AssetFaceSide = 'front' | 'back';

/** Wide enough to tell two treachery cards apart at a glance, narrow enough that eight rows still fit a popover. */
const PREVIEW_WIDTH = 44;

function assetTypeLabel(type: string): string {
  return isAssetType(type) ? ASSET_TYPES[type].shortLabel : type;
}

function assetOwnerLabel(entry: Pick<AssetListEntry, 'owner'>): string {
  return entry.owner?.username?.trim() || 'Unknown owner';
}

/** Everything a reader might type to find a row. Joined rather than matched field by field, so one pass over it filters. */
export function assetPickerSearchText(entry: AssetListEntry): string {
  return [entry.name, entry.slug, assetTypeLabel(entry.type), assetOwnerLabel(entry)].join(' ');
}

/** A saved picker option uses its published face, with a cheap fallback while unavailable. */
function AssetPickerPreview({ entry, side }: { entry: AssetListEntry; side?: AssetFaceSide }) {
  return (
    <Box aria-hidden w={PREVIEW_WIDTH} miw={PREVIEW_WIDTH} style={{ display: 'grid', placeItems: 'center' }}>
      <AssetFace
        href={side === 'back' ? entry.authoredBackHref : entry.previewHref}
        type={entry.type}
        data={entry.data}
        name={entry.name}
      />
    </Box>
  );
}

/* What kind of thing it is, and whose. */
const assetPickerDetail = (entry: AssetListEntry) => `${assetTypeLabel(entry.type)} · ${assetOwnerLabel(entry)}`;

/** An Asset already picked, as the list of picks shows it. */
export function PickedAssetLine({ entry }: { entry: AssetListEntry }) {
  return (
    <TitledLine media={<AssetPickerPreview entry={entry} />} title={entry.name} detail={assetPickerDetail(entry)} />
  );
}

/** One Asset in the picker's list: its face and name, and under it what kind of thing it is and whose. */
export function assetPickerRow(entry: AssetListEntry, previewSide?: AssetFaceSide): SearchListRow {
  return {
    id: entry.id,
    name: entry.name,
    note: assetPickerDetail(entry),
    figure: <AssetPickerPreview entry={entry} side={previewSide} />,
  };
}
