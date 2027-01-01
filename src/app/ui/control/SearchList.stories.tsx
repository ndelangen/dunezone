import preview from '@sb/preview';
import { useState } from 'react';

import { SearchList } from './SearchList';
import type { SearchListProps } from './SearchList';

/* A list that keeps its own search and picks, as a picker does. */
function Picking({ rows, ...props }: SearchListProps) {
  const [query, setQuery] = useState(props.query);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const words = query.trim().toLowerCase();
  return (
    <SearchList
      {...props}
      query={query}
      onQuery={setQuery}
      rows={rows
        .filter((row) => row.id.toLowerCase().includes(words))
        .map((row) => (picked.includes(row.id) ? { ...row, state: 'picked' as const } : row))}
      onToggle={(id) => setPicked(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id])}
    />
  );
}

const meta = preview.meta({
  component: SearchList,
  parameters: { layout: 'padded' },
  globals: { backgrounds: { value: 'dark', grid: false } },
  decorators: [(Story) => <div style={{ maxWidth: '18rem' }}>{Story()}</div>],
  render: (args) => <Picking {...args} />,
  args: {
    searchLabel: 'Search languages',
    listLabel: 'Languages',
    query: '',
    onQuery: () => undefined,
    onToggle: () => undefined,
    empty: 'No language matches.',
    rows: ['English', 'Spanish', 'French', 'German', 'Polish', 'Dutch'].map((name) => ({ id: name, name })),
  },
});

/** Press a row to pick it and press it again to let it go; typing narrows the list. */
export const Default = meta.story({});

/** A row already settled stays ticked, and one out of reach says why. */
export const States = meta.story({
  args: {
    rows: [
      { id: 'English', name: 'English', state: 'settled' },
      { id: 'Spanish', name: 'Spanish' },
      { id: 'French', name: 'French', state: 'out', note: 'Already suggested' },
    ],
  },
});

/** Nothing matches the search. */
export const NoMatch = meta.story({ args: { query: 'Klingon' } });
