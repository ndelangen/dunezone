import { slugify } from '@shared/slugify';
import { NameDisc } from '@ui/content/NameDisc';
import { QualifiedName } from '@ui/content/QualifiedName';
import { SearchList } from '@ui/control/SearchList';
import { useTouchSurface } from '@ui/surface/TouchSheet';
import { useState } from 'react';

import { usePlayerChoices } from '@db/profiles';

import { rowState, searchStatus, toggled } from './tagPicks';
import type { TagPicks } from './tagPicks';

/**
 * A Picker: any number of the people with a public profile on Dune Zone, searched by name.
 * A name that is not its profile's address shows the address beside it, since two people may share a name.
 * With `single` the last press is the whole choice.
 * It reads a few at a time while it is open, and every press hands the whole choice back.
 */
export function PlayersPicker({ picked, settled, single, onChange }: TagPicks & Readonly<{ single?: boolean }>) {
  const [query, setQuery] = useState('');
  const { results, status, loadMore } = usePlayerChoices(query.trim());
  const size = useTouchSurface() ? 36 : 28;
  return (
    <SearchList
      several={!single}
      searchLabel="Search players"
      listLabel="Players"
      query={query}
      onQuery={setQuery}
      rows={results.map(({ id, name, slug, image }) => ({
        id,
        name: <QualifiedName name={name} qualifier={slugify(name) === slug ? undefined : slug} />,
        figure: <NameDisc aria-hidden name={name} src={image} size={size} />,
        state: rowState(id, picked, settled),
      }))}
      status={searchStatus(status)}
      onMore={loadMore}
      loading="Searching the players…"
      empty="Nobody by that name has a profile here."
      onToggle={(id) => onChange(toggled(single ? picked.filter((person) => person.id === id) : picked, results, id))}
    />
  );
}
