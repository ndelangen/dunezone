import { Combobox, ScrollArea, Text, TextInput, useCombobox } from '@mantine/core';
import { Pending } from '@ui/content/Pending';
import { useTouchSurface } from '@ui/surface/TouchSheet';
import clsx from 'clsx';
import { Check, Search } from 'lucide-react';
import { useEffect } from 'react';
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
  /** A line under the name: what tells it from another, or why it is out of reach. */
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
  /** The words in the empty field; `searchLabel` when left out. */
  placeholder?: string;
  /** What the list holds: "Factions". */
  listLabel: string;
  query: string;
  onQuery: (query: string) => void;
  /** The things the search leaves, in the order they are offered. */
  rows: readonly SearchListRow[];
  /** A press on a row that is not picked, or on one that is, which lets it go. */
  onToggle: (id: string) => void;
  /** Several rows can be picked before anything happens with them. */
  several?: boolean;
  /** Holds the field and the rows still while the last pick is on its way. */
  disabled?: boolean;
  status?: SearchListStatus;
  onMore?: () => void;
  /** The line shown while the first rows are on their way. */
  loading?: string;
  /** The line shown when nothing matches. */
  empty: string;
}

/*
 * The keyboard's place in the list: once a search's rows are on screen the first open one is marked, so Enter after typing takes the best match.
 * With nothing typed no row is marked, so a stray Enter picks nothing.
 * Loading more keeps the mark where the reader moved it.
 * The methods are taken off the store because the store is a fresh object every render.
 */
function useListKeyboard(query: string, status: SearchListStatus) {
  /* No dropdown is mounted, so "opened" changes nothing visually; it is what lets Enter take the marked row. */
  const combobox = useCombobox({ opened: true });
  const { selectFirstOption, resetSelectedOption } = combobox;
  const searched = status === 'loading' ? '' : query.trim();
  useEffect(() => {
    if (searched === '') {
      resetSelectedOption();
    } else {
      selectFirstOption();
    }
  }, [selectFirstOption, resetSelectedOption, searched]);
  return combobox;
}

/**
 * Picks from a list too long to lay out whole: a search field, then the things it leaves, each a row with a tick once picked.
 * Only what the list offers can be picked, never the typed words.
 *
 * Callers own the things, the search and what a pick means, one thing or several;
 * this owns the field, the rows, their states, the keyboard and the ways the list can be empty, still loading or longer than shown.
 * It draws in place and paints no box of its own, so it fits a popover, a phone's sheet or a form: the field stands on a line and the rows run from edge to edge.
 */
export function SearchList({
  searchLabel,
  placeholder = searchLabel,
  listLabel,
  query,
  onQuery,
  rows,
  onToggle,
  several = false,
  disabled = false,
  status = 'done',
  onMore,
  loading = 'Searching…',
  empty,
}: SearchListProps) {
  const touch = useTouchSurface();
  const combobox = useListKeyboard(query, status);
  return (
    <div className={styles.search}>
      <Combobox store={combobox} onOptionSubmit={onToggle}>
        <Combobox.EventsTarget>
          {/* Safari and password managers ignore autoComplete="off" alone; the search type, neutral name and opt-outs keep their prompts off this field. */}
          <TextInput
            type="search"
            name="list-search"
            variant="unstyled"
            classNames={{ wrapper: styles.field, input: styles.input, section: styles.glass }}
            aria-label={searchLabel}
            placeholder={placeholder}
            size={touch ? 'lg' : 'sm'}
            leftSection={<Search size={16} />}
            leftSectionWidth={44}
            value={query}
            disabled={disabled}
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
            data-bwignore
            data-form-type="other"
            onChange={(event) => onQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              /* Enter takes a row or does nothing; it never sends the form the list stands in. */
              if (event.key === 'Enter') {
                event.preventDefault();
              }
            }}
          />
        </Combobox.EventsTarget>
        <ScrollArea.Autosize mah={touch ? '55dvh' : 320} type="auto" overscrollBehavior="contain">
          <Combobox.Options aria-label={listLabel} aria-multiselectable={several || undefined}>
            {rows.map((row) => (
              <Row key={row.id} row={row} touch={touch} disabled={disabled} />
            ))}
          </Combobox.Options>
          <ListEnd status={status} bare={rows.length === 0} loading={loading} empty={empty} onMore={onMore} />
        </ScrollArea.Autosize>
      </Combobox>
    </div>
  );
}

/* What follows the rows: a first page on its way, nothing found, or more to load. */
function ListEnd({
  status,
  bare,
  loading,
  empty,
  onMore,
}: Readonly<{ status: SearchListStatus; bare: boolean; loading: string; empty: string; onMore?: () => void }>) {
  if (status === 'loading') {
    return (
      <div className={styles.line}>
        <Pending>{loading}</Pending>
      </div>
    );
  }
  if (status !== 'done') {
    return <LoadMoreButton loading={status === 'loading-more'} onLoadMore={() => onMore?.()} />;
  }
  return bare ? (
    <Text size="sm" c="dimmed" className={styles.line}>
      {empty}
    </Text>
  ) : null;
}

/* One thing to pick: its picture, its name with any note under it, and a tick once it is picked. */
function Row({ row, touch, disabled }: Readonly<{ row: SearchListRow; touch: boolean; disabled: boolean }>) {
  const ticked = row.state === 'picked' || row.state === 'settled';
  return (
    <Combobox.Option
      value={row.id}
      className={clsx(styles.row, row.state === 'out' && styles.rowOut)}
      data-touch={touch ? 'true' : 'false'}
      data-figure={row.figure === undefined ? undefined : 'true'}
      disabled={disabled || row.state === 'settled' || row.state === 'out'}
      aria-label={row.label}
      aria-selected={ticked}
    >
      {row.figure}
      <Text size="sm" component="span" className={row.wraps ? styles.nameWrapping : styles.name}>
        {row.name}
        {row.note ? (
          <Text size="xs" span display="block" c="dimmed">
            {row.note}
          </Text>
        ) : null}
      </Text>
      {ticked ? <Check size={16} aria-hidden /> : null}
    </Combobox.Option>
  );
}
