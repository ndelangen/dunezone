import { ScrollArea, Text, TextInput, UnstyledButton } from '@mantine/core';
import { Pending } from '@ui/content/Pending';
import { useTouchSurface } from '@ui/surface/TouchSheet';
import clsx from 'clsx';
import { Check, Search } from 'lucide-react';
import type { ReactNode } from 'react';

import { LoadMoreButton } from './LoadMoreButton';
import styles from './SearchList.module.css';

/** How far the search has read its things: the first page, more to load, or all of them. */
export type SearchListStatus = 'loading' | 'more' | 'loading-more' | 'done';

export interface SearchListRow {
  id: string;
  /** The row's words: a name, with a qualifier where two things share one. */
  name: ReactNode;
  /** What a screen reader calls the row, when the name alone does not say what a press does: "Add Fremen". */
  label?: string;
  /** A small picture before the name, hidden from assistive tech: the name says it. */
  figure?: ReactNode;
  /** A line under the name that says why the row is out of reach. */
  note?: string;
  /** Lets a long name wrap, where its end is what tells it from another. */
  wraps?: boolean;
  /**
   * `picked` is ticked and another press lets it go;
   * `settled` is ticked and stays;
   * `out` cannot be picked now and its `note` says why.
   * Left out, the row can be picked.
   */
  state?: 'picked' | 'settled' | 'out';
}

export interface SearchListProps {
  /** What the field asks for: "Search factions". */
  searchLabel: string;
  /** What the list holds: "Factions". */
  listLabel: string;
  query: string;
  onQuery: (query: string) => void;
  /** The things the search leaves, in the order they are offered. */
  rows: readonly SearchListRow[];
  /** A press on a row that is not picked, or on one that is, which lets it go. */
  onToggle: (id: string) => void;
  status?: SearchListStatus;
  onMore?: () => void;
  /** The line shown while the first rows are on their way. */
  loading?: string;
  /** The line shown when nothing matches. */
  empty: string;
  /** Lets Enter in the field pick the first open row, for a list that answers the query at once. */
  enterPicks?: boolean;
}

/**
 * Picks from a list too long to lay out whole: a search field, then the things it leaves, each a row with a tick once picked.
 * Only what the list offers can be picked, never the typed words.
 *
 * Callers own the things, the search and what a pick means, one thing or several;
 * this owns the field, the rows, their states and the ways the list can be empty, still loading or longer than shown.
 * It draws in place, so it fits a popover, a phone's sheet or a form.
 */
export function SearchList({
  searchLabel,
  listLabel,
  query,
  onQuery,
  rows,
  onToggle,
  status = 'done',
  onMore,
  loading = 'Searching…',
  empty,
  enterPicks = false,
}: SearchListProps) {
  const touch = useTouchSurface();
  const pickFirst = () => {
    const first = query.trim() === '' ? undefined : rows.find((row) => row.state === undefined);
    if (first) {
      onToggle(first.id);
    }
  };
  return (
    <div className={styles.search}>
      <TextInput
        type="search"
        aria-label={searchLabel}
        placeholder={searchLabel}
        size={touch ? 'lg' : 'sm'}
        leftSection={<Search size={16} />}
        value={query}
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        onChange={(event) => onQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (enterPicks && event.key === 'Enter') {
            event.preventDefault();
            pickFirst();
          }
        }}
      />
      <ScrollArea.Autosize
        mah={touch ? '55dvh' : 320}
        type="auto"
        offsetScrollbars="present"
        overscrollBehavior="contain"
      >
        <ul className={styles.list} aria-label={listLabel}>
          {rows.map((row) => (
            <li key={row.id}>
              <Row row={row} touch={touch} onToggle={onToggle} />
            </li>
          ))}
        </ul>
        {status === 'loading' ? <Pending>{loading}</Pending> : null}
        {status === 'done' && rows.length === 0 ? (
          <Text size="sm" className={styles.dim}>
            {empty}
          </Text>
        ) : null}
        {status === 'more' || status === 'loading-more' ? (
          <LoadMoreButton loading={status === 'loading-more'} onLoadMore={() => onMore?.()} />
        ) : null}
      </ScrollArea.Autosize>
    </div>
  );
}

/* One thing to pick: its picture, its name with any note under it, and a tick once it is picked. */
function Row({
  row,
  touch,
  onToggle,
}: Readonly<{ row: SearchListRow; touch: boolean; onToggle: (id: string) => void }>) {
  const ticked = row.state === 'picked' || row.state === 'settled';
  return (
    <UnstyledButton
      className={clsx(styles.row, row.state === 'out' && styles.rowOut)}
      data-touch={touch ? 'true' : 'false'}
      data-figure={row.figure === undefined ? undefined : 'true'}
      disabled={row.state === 'settled' || row.state === 'out'}
      aria-label={row.label}
      aria-pressed={row.state === 'picked' ? true : undefined}
      onClick={() => onToggle(row.id)}
    >
      {row.figure}
      <Text size="sm" component="span" className={row.wraps ? styles.nameWrapping : styles.name}>
        {row.name}
        {row.note ? (
          <Text size="xs" span display="block">
            {row.note}
          </Text>
        ) : null}
      </Text>
      {ticked ? <Check size={16} aria-hidden /> : null}
    </UnstyledButton>
  );
}
