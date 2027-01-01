import { ThemeIcon } from '@mantine/core';
import { OTHER_RULESET } from '@shared/videos/videos';
import { NameDisc, nameDiscColor } from '@ui/content/NameDisc';
import { SearchList } from '@ui/control/SearchList';
import { useTouchSurface } from '@ui/surface/TouchSheet';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';

import { useRulesetChoices } from '@db/rulesets';

import { rowState, toggled } from './tagPicks';
import type { TagPicks } from './tagPicks';

const OTHER = { id: OTHER_RULESET, name: OTHER_RULESET, coverThumbUrl: null };

type Choice = Readonly<{ id: string; name: string; coverThumbUrl: string | null }>;

/* The Ruleset's cover as a disc, its initial where it has none, and three dots for "Other". */
function Cover({ id, name, coverThumbUrl, size }: Choice & Readonly<{ size: number }>) {
  return id === OTHER.id ? (
    <ThemeIcon aria-hidden size={size} radius="50%" variant="light" color="dune">
      <Ellipsis size={size / 2} />
    </ThemeIcon>
  ) : (
    <NameDisc name={name} src={coverThumbUrl} size={size} color={coverThumbUrl ? undefined : nameDiscColor(name)} />
  );
}

/**
 * A Picker: any number of the Rulesets on Dune Zone, each with its cover, and "Other" for rules the site does not hold.
 * "Other" stays at the end of the list whatever is searched, since a search that finds nothing is when it is wanted.
 * It reads the Rulesets while it is open, and every press hands the whole choice back.
 */
export function RulesetsPicker({ picked, settled, onChange }: TagPicks) {
  const [query, setQuery] = useState('');
  const size = useTouchSurface() ? 36 : 28;
  const { data } = useRulesetChoices();
  const words = query.trim().toLowerCase();
  const found = (data ?? []).filter(({ name }) => name.toLowerCase().includes(words));
  const offered: readonly Choice[] = data ? [...found, OTHER] : [];
  return (
    <SearchList
      several
      searchLabel="Search Rulesets"
      listLabel="Rulesets"
      query={query}
      onQuery={setQuery}
      rows={offered.map((choice) => ({
        id: choice.id,
        name: choice.name,
        figure: <Cover {...choice} size={size} />,
        state: rowState(choice.id, picked, settled),
      }))}
      status={data ? 'done' : 'loading'}
      loading="Loading the Rulesets…"
      empty="No Ruleset matches."
      onToggle={(id) => onChange(toggled(picked, offered, id))}
    />
  );
}
