import { Stack, Text, Title } from '@mantine/core';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import type { PageLinkProps } from '../control/CataloguePager';
import { LabeledAction } from '../control/LabeledAction';

export interface EmptyResultsProps {
  /** What the reader finds, as a heading: "Nothing matches". */
  title: string;
  /** Why, in one sentence. */
  children: string;
  /** True when a search stopped before it checked everything, so another word may still find something. */
  capped?: boolean;
  /** The way on, as a `LabeledAction`: back to the last page, or a reset. */
  action?: ReactNode;
}

/** The one sentence a capped search adds, worded once for every catalogue. */
const CAPPED = 'Only the first matches of this search were checked. Add a word to narrow it.';

/**
 * Says that a list of results came back empty, and offers the way on.
 *
 * Three readers end up here and they share one arrangement: a search that matched nothing, a page number past the end of the list, and a catalogue with nothing in it yet.
 * The words are the caller's;
 * `PastTheEnd` below is the second case already worded, since every catalogue says it the same way.
 * It paints no pane: inside a `PageMessage` the message brings its own, and a results list puts one `Surface` around it.
 * Centred, because it stands in for a list's contents.
 * `PageState` is its page-level sibling: the page itself has nothing to show (gone, or not the reader's), so it reads as the page's heading and stays at the start.
 *
 * It exists because five catalogues each wrote both of these by hand, under four titles, and one of them wrapped its pane in a second.
 */
export function EmptyResults({ title, children, capped = false, action }: EmptyResultsProps) {
  return (
    <Stack gap="xs" align="center">
      <Title order={2}>{title}</Title>
      <Text c="dimmed" ta="center">
        {children}
      </Text>
      {capped ? (
        <Text size="xs" c="dimmed" ta="center">
          {CAPPED}
        </Text>
      ) : null}
      {action ? <Stack mt="xs">{action}</Stack> : null}
    </Stack>
  );
}

/** Past-the-end 404s stay cached for a minute, so a page that new entries just created can still miss. */
const recentPageHint = (noun: string) => `If new ${noun} were added in the last minute, wait a moment and refresh.`;

export interface PastTheEndProps {
  /** How many pages the list has now. */
  pageCount: number;
  /** What the pages hold, plural and lower case, as `CataloguePager` takes it: "factions". */
  noun: string;
  /** The props that make a link to one page, as `CataloguePager` takes them. */
  pageLinkProps: (page: number) => PageLinkProps;
  /** A server 404 that the edge keeps for a minute: says to refresh, in case new entries just made the page. */
  recent?: boolean;
}

/**
 * A page past the end, from an old link or a list that shrank: where the list ends, and a link there.
 * A route's 404 passes `recent`, since the edge keeps it for a minute and new entries may have made the page since.
 */
export function PastTheEnd({ pageCount, noun, pageLinkProps, recent = false }: PastTheEndProps) {
  const { component: Root, ...linkProps } = pageLinkProps(pageCount);
  return (
    <EmptyResults
      title="Nothing on this page"
      action={
        <LabeledAction icon={<ArrowLeft size={16} />} renderRoot={(props) => <Root {...props} {...linkProps} />}>
          {pageCount === 1 ? `Go to the ${noun}` : `Go to page ${pageCount}`}
        </LabeledAction>
      }
    >
      {[
        pageCount === 1 ? `The ${noun} fit on one page.` : `The ${noun} end on page ${pageCount}.`,
        recent ? recentPageHint(noun) : null,
      ]
        .filter(Boolean)
        .join(' ')}
    </EmptyResults>
  );
}
