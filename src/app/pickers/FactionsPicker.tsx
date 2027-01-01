import { Box } from '@mantine/core';
import { SearchList } from '@ui/control/SearchList';
import type { SearchListStatus } from '@ui/control/SearchList';
import { useTouchSurface } from '@ui/surface/TouchSheet';
import { useState } from 'react';

import { useVideoFactionChoices } from '@db/factions';
import { Token as FactionToken } from '@game/assets/faction/token/Token';

import { rowState, toggled } from './tagPicks';
import type { TagPicks } from './tagPicks';

/* How far the read has got, in the search list's words; anything else means it has read them all. */
const STATUS: Partial<Record<string, SearchListStatus>> = {
  LoadingFirstPage: 'loading',
  CanLoadMore: 'more',
  LoadingMore: 'loading-more',
};

/**
 * A Picker: any number of the Factions on Dune Zone, one row per Faction and never one per variant.
 * The base game's six come first, and a search finds a Faction by its variants' names too.
 * It reads a few at a time while it is open, and every press hands the whole choice back.
 */
export function FactionsPicker({ picked, settled, onChange }: TagPicks) {
  const [query, setQuery] = useState('');
  const { results, status, loadMore } = useVideoFactionChoices(query.trim());
  const size = useTouchSurface() ? 36 : 28;
  return (
    <SearchList
      searchLabel="Search factions"
      listLabel="Factions"
      query={query}
      onQuery={setQuery}
      rows={results.map(({ id, name, emblem, background }) => ({
        id,
        name,
        figure: (
          <Box aria-hidden w={size} h={size} style={{ borderRadius: '50%', overflow: 'hidden' }}>
            <FactionToken emblem={emblem} background={background} />
          </Box>
        ),
        state: rowState(id, picked, settled),
      }))}
      status={STATUS[status] ?? 'done'}
      onMore={loadMore}
      loading="Searching the factions…"
      empty="No faction matches."
      onToggle={(id) => onChange(toggled(picked, results, id))}
    />
  );
}
