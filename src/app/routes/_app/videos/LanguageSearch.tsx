import { VIDEO_LANGUAGES } from '@shared/videos/videos';
import { SearchList } from '@ui/control/SearchList';
import { useState } from 'react';

/* The languages a search leaves: those that start with the typed words, then those that only hold them. */
function matching(query: string): string[] {
  const words = query.trim().toLowerCase();
  const held = VIDEO_LANGUAGES.filter((language) => language.toLowerCase().includes(words));
  const starts = (language: string) => language.toLowerCase().startsWith(words);
  return [...held.filter(starts), ...held.filter((language) => !starts(language))];
}

/**
 * Picks the one language a video is in from the fixed list, suggesting as the reader types.
 * A press is the pick, so there is nothing to confirm.
 */
export function LanguageSearch({ current, onPick }: Readonly<{ current: string; onPick: (language: string) => void }>) {
  const [query, setQuery] = useState('');
  return (
    <SearchList
      searchLabel="Search languages"
      listLabel="Languages"
      query={query}
      onQuery={setQuery}
      rows={matching(query).map((language) => ({
        id: language,
        name: language,
        state: language === current ? 'settled' : undefined,
      }))}
      empty="No language matches."
      enterPicks
      onToggle={onPick}
    />
  );
}
