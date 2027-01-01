import { NativeSelect } from '@mantine/core';
import { ASSET_TYPE_KEYS, ASSET_TYPES } from '@shared/assets/types';
import { SearchList } from '@ui/control/SearchList';
import { useReducer } from 'react';

import { useCataloguePickerGroup } from '@db/cataloguePicker';
import type { CatalogueSelection, CatalogueTarget } from '@db/cataloguePicker';

import { cataloguePickerRow } from './CataloguePicker.parts';
import { searchStatus } from './tagPicks';

export interface CataloguePickerProps {
  readonly selectedIds?: readonly string[];
  readonly selection?: CatalogueSelection;
  readonly pending?: boolean;
  readonly onPick: (target: CatalogueTarget) => void;
}

const GROUPS = [
  { value: 'faction', label: 'Factions' },
  ...ASSET_TYPE_KEYS.map((type) => ({ value: type, label: ASSET_TYPES[type].label })),
];

type CatalogueGroup = (typeof GROUPS)[number];
type PickerState = { group: CatalogueGroup; search: string };
type PickerEvent = { type: 'chooseType'; group: CatalogueGroup } | { type: 'changeSearch'; search: string };

function pickerReducer(state: PickerState, event: PickerEvent): PickerState {
  switch (event.type) {
    case 'chooseType':
      return { ...state, group: event.group };
    case 'changeSearch':
      return { ...state, search: event.search };
  }
  throw new Error('Unreachable');
}

/** Only the selected type loads read-only options; the caller owns saving. */
export function CataloguePicker(props: CataloguePickerProps) {
  const [state, dispatch] = useReducer(pickerReducer, {
    group: GROUPS.find((group) => group.value === 'card-treachery')!,
    search: '',
  });
  const { group, search } = state;
  const things = group.label.toLowerCase();
  const query = useCataloguePickerGroup(group.value, search, props.selection);
  return (
    <SearchList
      searchLabel={`Search ${things}`}
      placeholder="Search…"
      listLabel={`${group.label} choices`}
      focusOnOpen
      scope={
        <NativeSelect
          aria-label="Reference type"
          variant="unstyled"
          value={group.value}
          data={GROUPS}
          onChange={(event) =>
            dispatch({
              type: 'chooseType',
              group: GROUPS.find((item) => item.value === event.currentTarget.value)!,
            })
          }
        />
      }
      query={search}
      onQuery={(words) => dispatch({ type: 'changeSearch', search: words })}
      rows={query.results.map((choice) => cataloguePickerRow(choice, props))}
      onToggle={(id) => {
        const choice = query.results.find((candidate) => candidate.id === id);
        if (choice && !props.pending) {
          props.onPick({ kind: choice.kind, id: choice.id } as CatalogueTarget);
        }
      }}
      status={searchStatus(query.status)}
      onMore={() => query.loadMore(6)}
      loading={`Loading ${things}…`}
      empty={`No matching ${things}.`}
    />
  );
}
