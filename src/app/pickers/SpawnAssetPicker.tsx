import { Stack } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import type { SpawnType } from '@shared/play/captureTypes';
import { SPAWN_PICKER_STEP, spawnableKey } from '@shared/play/inventory';
import type { SpawnableAsset, SpawnableAssets, SpawnSelection } from '@shared/play/inventory';
import { SearchList } from '@ui/control/SearchList';
import { useState } from 'react';

import { useSpawnableAssets } from '@db/play';
import { useGrowingLimit, useGrowingSearch } from '@app/routes/growingSearch';

import { SpawnAssetCeiling, spawnAssetRow, spawnTypeWords } from './SpawnAssetPicker.parts';

/** How long typing settles before the catalogue is asked, so a word costs one read rather than one per keystroke. */
const SEARCH_SETTLE_MS = 250;

/** What the picker shows before the catalogue's first answer for a search. */
const NOTHING: SpawnableAssets = { entries: [], hasMore: false, capped: false };

export type SpawnAssetPickerProps = {
  /** The asset chosen so far, kept marked while the table checks it. */
  value: SpawnSelection | null;
  /** Only these types, as one shelf of the game box asks for its own; empty or absent offers every spawnable type. */
  types?: readonly SpawnType[];
  /** While the table is reconnecting no choice can be checked, so none is offered. */
  disabled?: boolean;
  /** Fires once per choice. The caller asks the table about it and decides what happens next. */
  onPick: (picked: SpawnableAsset) => void;
};

/* "A deck…": the placeholder starts a sentence, so its first word takes the article. */
function withArticle(words: string) {
  return `${/^[aeiou]/i.test(words) ? 'An' : 'A'} ${words}`;
}

/** The catalogue's answer at one limit; a search term and types go only when there are some, since an absent argument is not an undefined one. */
function useSpawnableRows(q: string, types: readonly SpawnType[], limit: number) {
  return useSpawnableAssets({ ...(q ? { q } : {}), ...(types.length ? { types: [...types] } : {}), limit }).data;
}

/**
 * A Picker: the decks, bundles and tokens a seated player may ask the table to spawn, searched on the server and grown with Load more.
 * It is mounted only while the game box's catalogue is open, so it subscribes the moment it mounts, and the subscription ends with the pane (see the Pickers section in AGENTS.md).
 * With nothing typed it lists the newest assets, which is the order the asset catalogue opens in and the one most likely to hold what was just published for this game;
 * a typed word asks the catalogue search over the asset's and its owner's name, best matches first.
 * The choice leaves through `onPick`;
 * checking the asset's definitions and requesting the spawn stay with the table.
 */
export function SpawnAssetPicker({ value, types = [], disabled = false, onPick }: SpawnAssetPickerProps) {
  const [search, setSearch] = useState('');
  const [settled] = useDebouncedValue(search.trim(), SEARCH_SETTLE_MS);
  /* Until the typed word settles the rows on screen answer the search before it, so a pick among them would take an asset the reader did not ask for. */
  const unsettled = search.trim() !== settled;
  const pickable = !disabled && !unsettled;
  const growing = useGrowingLimit({ q: settled, types }, SPAWN_PICKER_STEP);
  const live = useSpawnableRows(settled, types, growing.limit);
  const { data, loading, loadMore } = useGrowingSearch({
    search: growing,
    initial: NOTHING,
    live,
    rows: (page) => page.entries.length,
  });
  const pending = live === undefined && growing.limit === growing.step;
  const searched = settled !== '';
  const words = spawnTypeWords(types);
  const more = loading ? 'loading-more' : 'more';
  const grown = data.hasMore ? more : 'done';
  return (
    <Stack gap="sm">
      <SearchList
        searchLabel="Search the catalogue"
        placeholder={`${withArticle(words.one)}, or who made it`}
        listLabel="Catalogue assets"
        query={search}
        onQuery={setSearch}
        disabled={disabled}
        rows={pending ? [] : data.entries.map((entry) => spawnAssetRow(entry, value))}
        onToggle={(key) => {
          const entry = pickable ? data.entries.find((candidate) => spawnableKey(candidate) === key) : undefined;
          if (entry) {
            onPick(entry);
          }
        }}
        status={pending ? 'loading' : grown}
        stale={unsettled}
        onMore={loadMore}
        loading="Loading the catalogue…"
        empty={searched ? `No ${words.one} matches.` : `The catalogue has no ${words.many} yet.`}
      />
      {data.capped ? <SpawnAssetCeiling searched={searched} /> : null}
    </Stack>
  );
}
