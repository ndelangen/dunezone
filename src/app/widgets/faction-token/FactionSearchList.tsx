import { QualifiedName } from '@ui/content/QualifiedName';
import { SearchList } from '@ui/control/SearchList';
import type { SearchListRow, SearchListStatus } from '@ui/control/SearchList';
import { useTouchSurface } from '@ui/surface/TouchSheet';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';
import type { FactionToken, ListedFactionToken } from '@app/widgets/faction-token/FactionTokenFace';
import { searchRowSeating } from '@app/widgets/faction-token/searchRowSeating';

/** How far the search has read the factions: the first page, more to load, or all of them. */
export type FactionSearchStatus = SearchListStatus;

/**
 * A search over every faction on Dune Zone, drawn for the tools: a field, then one row per faction with its token.
 * A faction already at the table stays in the list, ticked, so the player sees it is there.
 * A tool that seats one variant per Faction keeps a sibling of a seated variant in the list too, dimmed, saying which variant is seated.
 * The page reads the factions and hands them in.
 */
export function FactionSearchList({
  query,
  onQuery,
  factions,
  seated,
  status,
  onMore,
  onPick,
}: Readonly<{
  query: string;
  onQuery: (query: string) => void;
  factions: readonly ListedFactionToken[];
  seated: readonly string[];
  status: FactionSearchStatus;
  onMore: () => void;
  onPick: (faction: FactionToken) => void;
}>) {
  const touch = useTouchSurface();
  const rows = factions.map(({ variant, seatedAs, ...token }): SearchListRow => {
    const here = seated.includes(token.id);
    const { label, note } = searchRowSeating({ name: token.name, variant, seatedAs }, here);
    return {
      id: token.id,
      name: <QualifiedName name={token.name} qualifier={variant} />,
      label,
      figure: <FactionTokenFace token={token} size={touch ? 36 : 28} />,
      note,
      wraps: variant !== undefined,
      state: here ? 'settled' : note === undefined ? undefined : 'out',
    };
  });
  return (
    <SearchList
      searchLabel="Search factions"
      listLabel="Factions"
      query={query}
      onQuery={onQuery}
      rows={rows}
      status={status}
      onMore={onMore}
      loading="Searching the factions…"
      empty="No faction matches."
      onToggle={(id) => {
        const picked = factions.find((faction) => faction.id === id);
        if (picked) {
          const { variant: _variant, seatedAs: _seatedAs, ...token } = picked;
          onPick(token);
        }
      }}
    />
  );
}
