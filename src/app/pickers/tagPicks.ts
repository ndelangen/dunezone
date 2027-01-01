import type { SearchListRow, SearchListStatus } from '@ui/control/SearchList';

/** A thing picked to tag something with. */
export type PickedTag = Readonly<{ id: string; name: string }>;

/** What a picker of several tags takes: the choice so far, which its caller owns, and the tags already there. */
export type TagPicks = Readonly<{
  picked: readonly PickedTag[];
  /** Ids of the tags that are there already: ticked, and not to be picked again. */
  settled?: readonly string[] | undefined;
  onChange: (picked: PickedTag[]) => void;
}>;

/** How a tag's row stands: there already, picked now, or open. */
export function rowState(id: string, picked: readonly PickedTag[], settled: readonly string[] = []) {
  const states: [boolean, SearchListRow['state']][] = [
    [settled.includes(id), 'settled'],
    [picked.some((tag) => tag.id === id), 'picked'],
  ];
  return states.find(([holds]) => holds)?.[1];
}

/** The choice after a press on one of the offered rows: without it when it was picked, with it when it was not. */
export function toggled(picked: readonly PickedTag[], offered: readonly PickedTag[], id: string): PickedTag[] {
  const without = picked.filter((tag) => tag.id !== id);
  const pressed = offered.find((tag) => tag.id === id);
  return without.length < picked.length || !pressed ? without : [...picked, { id: pressed.id, name: pressed.name }];
}

/* How far a paged read has got, in the search list's words; anything else means it has read them all. */
const STATUS: Partial<Record<string, SearchListStatus>> = {
  LoadingFirstPage: 'loading',
  CanLoadMore: 'more',
  LoadingMore: 'loading-more',
};

export const searchStatus = (status: string): SearchListStatus => STATUS[status] ?? 'done';
