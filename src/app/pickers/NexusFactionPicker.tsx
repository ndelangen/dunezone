import { SearchList } from '@ui/control/SearchList';
import { useState } from 'react';

import { useNexusFactionChoices } from '@db/factions';
import type { NexusFactionChoice } from '@db/factions';

import { nexusFactionRow } from './NexusFactionPicker.parts';
import { searchStatus } from './tagPicks';

/**
 * A Picker: the Factions a Nexus card may link, one row per Faction and never one per variant (#2921).
 * It reads its own options a few at a time, read-only, and a search finds a Faction by its variants' names too.
 * A pick leaves through `onPick` at once, with no confirmation, since linking another Faction undoes it.
 * Its caller mounts it only while the reader is choosing, so the read lives no longer than the list.
 */
export function NexusFactionPicker({
  linkedId,
  onPick,
}: Readonly<{
  /** The Faction the card links now, marked in the list. */
  linkedId?: string;
  onPick: (faction: NexusFactionChoice) => void;
}>) {
  const [search, setSearch] = useState('');
  const query = search.trim();
  const { results, status, loadMore } = useNexusFactionChoices(query);
  return (
    <SearchList
      searchLabel="Search factions"
      placeholder="Faction or variant name"
      listLabel="Factions"
      query={search}
      onQuery={setSearch}
      rows={results.map((faction) => nexusFactionRow(faction, faction.id === linkedId))}
      onToggle={(id) => {
        const faction = results.find((candidate) => candidate.id === id);
        if (faction) {
          onPick(faction);
        }
      }}
      status={searchStatus(status)}
      onMore={loadMore}
      loading="Loading factions"
      empty={query ? 'No matching factions' : 'No faction is available to link.'}
    />
  );
}
