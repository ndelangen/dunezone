import { OTHER_RULESET } from '@shared/videos/videos';
import { SearchList } from '@ui/control/SearchList';
import { useState } from 'react';

import { useRulesetChoices } from '@db/rulesets';

import { rowState, toggled } from './tagPicks';
import type { TagPicks } from './tagPicks';

const OTHER = { id: OTHER_RULESET, name: OTHER_RULESET };

/**
 * A Picker: any number of the Rulesets on Dune Zone by name, and "Other" for rules the site does not hold.
 * "Other" stays at the end of the list whatever is searched, since a search that finds nothing is when it is wanted.
 * It reads the Rulesets while it is open, and every press hands the whole choice back.
 */
export function RulesetsPicker({ picked, settled, onChange }: TagPicks) {
  const [query, setQuery] = useState('');
  const { data } = useRulesetChoices();
  const words = query.trim().toLowerCase();
  const found = (data ?? []).filter(({ name }) => name.toLowerCase().includes(words));
  const offered = data ? [...found, OTHER] : [];
  return (
    <SearchList
      searchLabel="Search Rulesets"
      listLabel="Rulesets"
      query={query}
      onQuery={setQuery}
      rows={offered.map(({ id, name }) => ({ id, name, state: rowState(id, picked, settled) }))}
      status={data ? 'done' : 'loading'}
      loading="Loading the Rulesets…"
      empty="No Ruleset matches."
      enterPicks
      onToggle={(id) => onChange(toggled(picked, offered, id))}
    />
  );
}
