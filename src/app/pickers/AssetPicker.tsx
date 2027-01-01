import { Group, Stack, Text } from '@mantine/core';
import { Pending } from '@ui/content/Pending';
import { matchAsset, searchTerms } from '@ui/control/assetSearch';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchList } from '@ui/control/SearchList';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useAssetsByTypes } from '@app/db/assets';
import type { AssetListEntry } from '@app/db/assets';

import { assetPickerRow, assetPickerSearchText } from './AssetPicker.parts';
import type { AssetFaceSide } from './AssetPicker.parts';

/**
 * What crosses back out when an Asset is chosen.
 * The identifiers matter as much as the payload: `data` alone cannot say *which* Asset was picked, since id, type and slug live on the row rather than inside the blob.
 */
export type PickedAsset = Pick<AssetListEntry, 'id' | 'type' | 'slug' | 'name' | 'data' | 'previewHref'>;

/**
 * Everything the picker says, supplied by the caller.
 * No defaults on purpose.
 * One caller is choosing a token's reverse face and another is filling a deck, and wording phrased for either reads as a mistake in the other.
 */
interface AssetPickerCopy {
  searchLabel: string;
  searchPlaceholder: string;
  /**
   * Shown when nothing is available to choose, which is not the same as a search matching nothing.
   * `excludeIds` counts: a caller that excludes the edited asset words this around that ("No other tokens of this shape exist yet").
   */
  emptyMessage: string;
  /** Optional dismissal, rendered only when the caller passes `onCancel`. */
  cancelLabel?: string;
}

export interface AssetPickerProps {
  /** Asset types to offer, as the flat discriminators the registry uses. */
  types: string[];
  /** Asset ids to leave out. In practice the one being edited, so nothing can reference itself. */
  excludeIds?: string[];
  /**
   * Which of the remaining rows may be chosen at all, applied after the exclude set.
   * For rules the picker cannot infer from a type: a back reference may only point at an asset whose own back is authored, so offering the rest would be offering a pick the save would refuse.
   * The server validators stay the backstop;
   * this only keeps the interface honest about what it has.
   * A caller that filters should say so in `emptyMessage`, since "nothing here" now also means "none qualify".
   */
  filter?: (entry: AssetListEntry) => boolean;
  /** Which face the row thumbnails draw. The back-pickers pass 'back', because picking a token picks its back and the row should preview the thing the pick takes. */
  previewSide?: AssetFaceSide;
  /** Focus the search field when the catalogue has loaded. */
  focusSearch?: boolean;
  copy: AssetPickerCopy;
  /** Fires once per choice. The picker never closes itself; the container that gated its mount decides that. */
  onPick: (picked: PickedAsset) => void;
  onCancel?: () => void;
}

/**
 * A Picker: it fetches the Assets a reader may choose from, lets one be chosen, and hands the choice back.
 *
 * It subscribes the moment it mounts, which is the gated-by-container shape.
 * Every consumer already gates that mount behind a popover or an unmounted tab panel, so being mounted is itself the reader's signal of intent.
 * See the Pickers section in AGENTS.md.
 *
 * Single-select, and it stays open after a pick.
 * Multi-select, per-card counts and any confirm-before-commit belong to the caller, so the deck editor's composition rows and count steppers stay in the deck editor.
 *
 * Two ceilings are inherited from `assets.listByTypes` and recorded rather than solved.
 * It truncates at 200 rows per type without saying so, and search runs client-side over whatever was fetched.
 * A dedicated `assets.listForPicker` lands when a type approaches that, following `factions.listForLoadPicker`.
 */
export function AssetPicker({
  types,
  excludeIds,
  filter,
  copy,
  onPick,
  onCancel,
  previewSide,
  focusSearch,
}: AssetPickerProps) {
  const catalogue = useAssetsByTypes(types);
  const [search, setSearch] = useState('');

  const availableRows = useMemo(() => {
    /* Built inside the memo that uses it: callers pass a fresh array each render, so memoizing the set alone never hits. */
    const excluded = new Set(excludeIds ?? []);
    const offered = (catalogue.data ?? []).filter((row) => !excluded.has(row.id));
    return filter ? offered.filter((row) => filter(row)) : offered;
  }, [catalogue.data, excludeIds, filter]);

  const terms = searchTerms(search);
  /* Near misses of a name follow rows containing every typed word. */
  const filteredRows = availableRows
    .map((row) => ({ row, match: matchAsset(terms, { label: row.name, keywords: assetPickerSearchText(row) }) }))
    .filter(({ match }) => match > 0)
    .sort((a, b) => b.match - a.match)
    .map(({ row }) => row);

  const pick = (id: string) => {
    const row = availableRows.find((offered) => offered.id === id);
    if (row) {
      onPick({
        id: row.id,
        type: row.type,
        slug: row.slug,
        name: row.name,
        data: row.data,
        previewHref: row.previewHref,
      });
    }
  };

  return (
    <Stack gap="md">
      {catalogue.isPending ? (
        <Pending>{copy.searchLabel}</Pending>
      ) : availableRows.length === 0 ? (
        <Text size="sm" c="dimmed">
          {copy.emptyMessage}
        </Text>
      ) : (
        <SearchList
          searchLabel={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          listLabel="Assets"
          focusOnOpen={focusSearch}
          query={search}
          onQuery={setSearch}
          rows={filteredRows.map((row) => assetPickerRow(row, previewSide))}
          onToggle={pick}
          empty="No matches"
        />
      )}

      {onCancel ? (
        <Group justify="flex-end">
          <LabeledAction size="compact-sm" icon={<X size={14} />} onClick={onCancel}>
            {copy.cancelLabel ?? 'Cancel'}
          </LabeledAction>
        </Group>
      ) : null}
    </Stack>
  );
}
