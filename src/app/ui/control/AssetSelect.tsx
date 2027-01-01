import { Combobox, Group, Image, Popover, ScrollArea, Stack, Text, TextInput, useCombobox } from '@mantine/core';
import type { ComboboxProps, TextInputProps } from '@mantine/core';
import { VECTOR_ARTWORK_ALIASES } from '@shared/vectorRules';
import clsx from 'clsx';
import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useId, useReducer, useRef } from 'react';

import { matchAsset, searchTerms } from './assetSearch';
import styles from './AssetSelect.module.css';
import { IconAction } from './IconAction';

/** A readable name from a file path, for a saved value with no matching option. */
function fileLabel(value: string) {
  return (value.split('/').at(-1) ?? value)
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

interface AssetSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  collection?: string;
  keywords?: string;
  glyphPreview?: boolean;
  /** Who made the artwork, shown under the hover preview. */
  credit?: string;
}

export interface AssetSelectProps extends Omit<
  TextInputProps,
  | 'onChange'
  | 'defaultValue'
  | 'description'
  | 'descriptionProps'
  | 'error'
  | 'errorProps'
  | 'inputContainer'
  | 'inputWrapperOrder'
  | 'label'
  | 'labelProps'
  | 'leftSection'
  | 'rightSection'
  | 'success'
  | 'size'
  | 'successProps'
  | 'value'
  | 'withAsterisk'
  | 'wrapperProps'
> {
  /** An icon trigger puts search inside the picker instead of leaving a field on the page. */
  trigger?: { label: string; icon: ReactNode };
  data: readonly AssetSelectOption[];
  getPreviewSrc: (value: string) => string | null | undefined;
  /** Live artwork can use the same picker without first publishing an image. */
  renderPreview?: (value: string, size: number) => ReactNode;
  /** Monochrome glyphs invert in the dark scheme; full-color portraits keep their colors. */
  glyphPreviews?: boolean;
  previewSize?: number;
  /** Leader portraits read as the round discs they become on the table; other artwork keeps its own outline. */
  previewShape?: 'square' | 'disc';
  value: string | null;
  onChange?: (value: string | null, option: AssetSelectOption) => void;
  allowDeselect?: boolean;
  clearable?: boolean;
  dropdownOpened?: boolean;
  /** Told each time the list opens or closes, by any path: a pick, Escape, or a click outside. */
  onDropdownChange?: (opened: boolean) => void;
  comboboxProps?: ComboboxProps;
}

interface BrowseState {
  collection: string;
  mode: 'artwork' | 'collections';
  search: string;
  hovered: string | null;
}

type BrowseEvent =
  | { type: 'collection'; value: string }
  | { type: 'mode'; value: BrowseState['mode'] }
  | { type: 'search'; value: string }
  | { type: 'hover'; value: string | null }
  | { type: 'close' };

function browseReducer(state: BrowseState, event: BrowseEvent): BrowseState {
  switch (event.type) {
    case 'collection':
      return { collection: event.value, mode: 'artwork', search: '', hovered: null };
    case 'mode':
      return { ...state, mode: event.value, search: '', hovered: null };
    case 'search':
      return { ...state, search: event.value, hovered: null };
    case 'hover':
      return { ...state, hovered: event.value };
    case 'close':
      return { ...state, mode: 'artwork', search: '', hovered: null };
  }
  throw new Error('Unreachable');
}

/** Callers own the selected artwork; this field owns searching and browsing its supplied collections. */
export function AssetSelect({
  'aria-describedby': ariaDescribedBy,
  attributes,
  comboboxProps,
  data,
  trigger,
  getPreviewSrc,
  renderPreview,
  glyphPreviews = false,
  previewSize = 28,
  previewShape = 'square',
  value,
  onChange,
  allowDeselect = true,
  clearable = false,
  dropdownOpened,
  onDropdownChange,
  onBlur,
  onClick,
  placeholder,
  ...props
}: AssetSelectProps) {
  const filterNameId = useId();
  const fieldLabelledBy = props['aria-labelledby'];
  const [browse, dispatch] = useReducer(browseReducer, {
    collection: '',
    mode: 'artwork',
    search: '',
    hovered: null,
  });
  const combobox = useCombobox({
    opened: dropdownOpened,
    onDropdownOpen: () => onDropdownChange?.(true),
    onDropdownClose: (eventSource) => {
      onDropdownChange?.(false);
      dispatch({ type: 'close' });
      combobox.resetSelectedOption();
      if (trigger && eventSource === 'keyboard') {
        combobox.focusTarget();
      }
    },
  });
  const viewport = useRef<HTMLDivElement>(null);
  const optionsByValue = new Map(data.map((option) => [option.value, option]));
  /* A value saved under a retired copy's name still shows its original's label and credit. */
  for (const [alias, target] of Object.entries(VECTOR_ARTWORK_ALIASES)) {
    const option = optionsByValue.get(target);
    if (option && !optionsByValue.has(alias)) {
      optionsByValue.set(alias, option);
    }
  }
  /* A saved value the list no longer offers, such as retired artwork, still shows its name and can be cleared. */
  const selectedOption = value ? (optionsByValue.get(value) ?? { value, label: fileLabel(value) }) : undefined;
  /* The option a saved value stands for, so a retired duplicate still highlights and deselects its original. */
  const selectedValue = selectedOption?.value ?? null;
  const isGlyph = (id: string) => optionsByValue.get(id)?.glyphPreview ?? glyphPreviews;
  const previewFor = (id: string, size: number) =>
    artworkPreview({
      value: id,
      size,
      getPreviewSrc,
      renderPreview,
      glyph: isGlyph(id),
      disc: previewShape === 'disc',
    });
  const selectedPreview = value ? previewFor(value, previewSize) : null;
  const hoveredCredit = browse.hovered ? optionsByValue.get(browse.hovered)?.credit : undefined;
  const hoveredArtwork = browse.hovered ? previewFor(browse.hovered, 144) : null;
  const hoveredPreview =
    hoveredArtwork && hoveredCredit ? (
      <Stack gap={4} align="center" className={styles.hoverPreview}>
        {hoveredArtwork}
        <Text size="xs" c="dimmed" ta="center">
          {hoveredCredit}
        </Text>
      </Stack>
    ) : (
      hoveredArtwork
    );
  const groups = new Map<string, AssetSelectOption[]>();
  for (const option of data) {
    const name = option.collection ?? 'Artwork';
    const items = groups.get(name) ?? [];
    items.push(option);
    groups.set(name, items);
  }
  const activeCollection = groups.has(browse.collection) ? browse.collection : '';
  const terms = searchTerms(browse.search);
  /* Near misses sort after options that contain every typed word, within and across collections, keeping the supplied order otherwise. */
  const visibleGroups = [...groups]
    .filter(([name]) => !activeCollection || activeCollection === name)
    .map(([name, items]) => {
      const ranked = items
        .map((option) => ({ option, match: matchAsset(terms, option, name) }))
        .filter(({ match }) => match > 0)
        .sort((a, b) => b.match - a.match);
      return { name, best: ranked[0]?.match ?? 0, items: ranked.map(({ option }) => option) };
    })
    .filter(({ items }) => items.length > 0)
    .sort((a, b) => b.best - a.best);
  const collections = [
    { value: '', label: 'All collections', count: data.length },
    ...[...groups].map(([name, items]) => ({ value: name, label: name, count: items.length })),
  ].filter((collection) => matchAsset(terms, collection) > 0);
  const choosingCollection = browse.mode === 'collections';
  const blocked = props.disabled || props.readOnly;

  return (
    <Combobox
      width={trigger ? 360 : undefined}
      position={trigger ? 'bottom-start' : undefined}
      preventPositionChangeWhenVisible={false}
      middlewares={{
        size: {
          apply: ({ availableHeight, elements }) => {
            elements.floating.style.setProperty('--asset-options-height', `${Math.max(0, availableHeight - 10)}px`);
          },
        },
      }}
      {...comboboxProps}
      keepMounted={false}
      store={combobox}
      readOnly={props.readOnly}
      onOptionSubmit={(next) => {
        combobox.resetSelectedOption();
        if (choosingCollection) {
          dispatch({ type: 'collection', value: next });
          viewport.current?.scrollTo({ top: 0 });
          combobox.focusTarget();
          return;
        }
        const option = optionsByValue.get(next);
        if (option) {
          onChange?.(allowDeselect && next === selectedValue ? null : next, option);
        }
        combobox.closeDropdown();
        if (trigger) {
          combobox.focusTarget();
        }
      }}
    >
      {trigger ? (
        <Combobox.Target>
          <IconAction
            label={trigger.label}
            icon={trigger.icon}
            emphasis="standard"
            disabled={blocked}
            pressed={combobox.dropdownOpened}
            onClick={() => combobox.toggleDropdown()}
          />
        </Combobox.Target>
      ) : (
        <Combobox.DropdownTarget>
          <div>
            {/* The display-only hover preview shares one anchor across all artwork options. */}
            <Popover
              opened={hoveredPreview != null}
              position="left-start"
              withinPortal
              withRoles={false}
              shadow="md"
              offset={8}
            >
              <Popover.Target>
                <div>
                  <Combobox.EventsTarget withExpandedAttribute>
                    <TextInput
                      {...props}
                      attributes={{
                        ...attributes,
                        input: { ...attributes?.input, 'aria-describedby': ariaDescribedBy },
                      }}
                      value={combobox.dropdownOpened ? browse.search : (selectedOption?.label ?? '')}
                      placeholder={
                        combobox.dropdownOpened
                          ? choosingCollection
                            ? 'Search collections...'
                            : 'Search artwork...'
                          : placeholder
                      }
                      onClick={(event) => {
                        if (!blocked) {
                          combobox.openDropdown();
                        }
                        onClick?.(event);
                      }}
                      onChange={(event) => {
                        dispatch({ type: 'search', value: event.currentTarget.value });
                        combobox.openDropdown();
                        combobox.resetSelectedOption();
                        viewport.current?.scrollTo({ top: 0 });
                      }}
                      onBlur={(event) => {
                        combobox.closeDropdown();
                        onBlur?.(event);
                      }}
                      leftSection={selectedPreview ?? undefined}
                      leftSectionPointerEvents="none"
                      rightSectionPointerEvents="all"
                      rightSectionWidth={clearable && value ? 64 : 36}
                      rightSection={
                        <Group gap={0} wrap="nowrap" h="100%" w="100%">
                          {clearable && value && !blocked ? (
                            <Combobox.ClearButton
                              aria-label="Clear artwork"
                              onClear={() => {
                                if (selectedOption) {
                                  onChange?.(null, selectedOption);
                                }
                                dispatch({ type: 'close' });
                              }}
                            />
                          ) : null}
                          {groups.size > 1 ? (
                            /* Keeps focus in the input, so opening the collection list never blurs and closes the dropdown. */
                            <span
                              role="presentation"
                              className={styles.filterSlot}
                              onMouseDown={(event) => event.preventDefault()}
                            >
                              {/* A field named by a caption elsewhere names its filter after that caption, word for word. */}
                              {fieldLabelledBy ? (
                                <>
                                  <span id={`${filterNameId}-before`} hidden>
                                    Filter
                                  </span>
                                  <span id={`${filterNameId}-after`} hidden>
                                    collections
                                  </span>
                                </>
                              ) : null}
                              <IconAction
                                label={`Filter ${props['aria-label'] ?? 'artwork'} collections`}
                                aria-labelledby={
                                  fieldLabelledBy
                                    ? `${filterNameId}-before ${fieldLabelledBy} ${filterNameId}-after`
                                    : undefined
                                }
                                tooltip={activeCollection || 'Filter by collection'}
                                icon={<SlidersHorizontal size={17} aria-hidden />}
                                intent="neutral"
                                emphasis="standard"
                                size="md"
                                pressed={Boolean(activeCollection) || choosingCollection}
                                disabledReason={blocked ? activeCollection || 'Filter by collection' : undefined}
                                onClick={() => {
                                  dispatch({ type: 'mode', value: choosingCollection ? 'artwork' : 'collections' });
                                  combobox.resetSelectedOption();
                                  combobox.openDropdown();
                                  combobox.focusTarget();
                                  viewport.current?.scrollTo({ top: 0 });
                                }}
                              />
                            </span>
                          ) : (
                            <Combobox.Chevron />
                          )}
                        </Group>
                      }
                    />
                  </Combobox.EventsTarget>
                </div>
              </Popover.Target>
              <Popover.Dropdown role="dialog" aria-label="Artwork preview" p="xs" style={{ pointerEvents: 'none' }}>
                {hoveredPreview}
              </Popover.Dropdown>
            </Popover>
          </div>
        </Combobox.DropdownTarget>
      )}
      <Combobox.Dropdown className={styles.dropdown}>
        {trigger && (
          <Group gap="xs" wrap="nowrap">
            <Combobox.Search
              ref={(input) => {
                input?.focus();
              }}
              aria-label="Search artwork"
              value={browse.search}
              placeholder={choosingCollection ? 'Search collections...' : 'Search artwork...'}
              onChange={(event) => {
                dispatch({ type: 'search', value: event.currentTarget.value });
                combobox.resetSelectedOption();
              }}
            />
            {groups.size > 1 && (
              <IconAction
                label="Filter artwork collections"
                emphasis="quiet"
                icon={<SlidersHorizontal size={17} />}
                pressed={choosingCollection || !!activeCollection}
                onClick={() => {
                  dispatch({ type: 'mode', value: choosingCollection ? 'artwork' : 'collections' });
                  combobox.resetSelectedOption();
                }}
              />
            )}
          </Group>
        )}

        <ScrollArea.Autosize mah="min(420px, var(--asset-options-height))" type="auto" viewportRef={viewport}>
          <Combobox.Options aria-label={choosingCollection ? 'Artwork collections' : 'Artwork'}>
            {choosingCollection ? (
              collections.map((collection) => (
                <Combobox.Option
                  key={collection.value}
                  value={collection.value}
                  active={collection.value === activeCollection}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Text size="sm">{collection.label}</Text>
                    <Text size="xs" c="dimmed">
                      {collection.count}
                    </Text>
                  </Group>
                </Combobox.Option>
              ))
            ) : (
              <ArtworkOptions
                groups={visibleGroups}
                value={selectedValue}
                previewFor={previewFor}
                onHover={(next) => dispatch({ type: 'hover', value: next })}
              />
            )}
            {(choosingCollection ? collections.length === 0 : visibleGroups.length === 0) ? (
              <Combobox.Empty>
                No matching {choosingCollection ? 'collections' : 'artwork'}. Try another search or collection.
              </Combobox.Empty>
            ) : null}
          </Combobox.Options>
        </ScrollArea.Autosize>
      </Combobox.Dropdown>
    </Combobox>
  );
}

function ArtworkOptions({
  groups,
  value,
  previewFor,
  onHover,
}: {
  groups: { name: string; items: AssetSelectOption[] }[];
  value: string | null;
  previewFor: (value: string, size: number) => ReactNode;
  onHover: (value: string | null) => void;
}) {
  return groups.map(({ name, items }) => (
    <Combobox.Group key={name} label={name} classNames={{ group: styles.optionGroup, groupLabel: styles.groupLabel }}>
      {items.map((option) => {
        const preview = previewFor(option.value, 72);
        return (
          <Combobox.Option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            active={option.value === value}
            className={styles.option}
            aria-description={option.credit}
            onMouseEnter={() => onHover(option.value)}
            onMouseLeave={() => onHover(null)}
          >
            <Stack gap="xs" align="center" className={styles.optionContent}>
              {preview}
              <Text size="xs" ta="center" lineClamp={2}>
                {option.label}
              </Text>
            </Stack>
          </Combobox.Option>
        );
      })}
    </Combobox.Group>
  ));
}

function artworkPreview({
  value,
  size,
  getPreviewSrc,
  renderPreview,
  glyph,
  disc,
}: Pick<AssetSelectProps, 'getPreviewSrc' | 'renderPreview'> & {
  value: string;
  size: number;
  glyph: boolean;
  disc: boolean;
}) {
  if (renderPreview) {
    return renderPreview(value, size);
  }
  const src = getPreviewSrc(value);
  return src ? (
    <Image
      src={src}
      alt=""
      w={size}
      h={size}
      loading="lazy"
      fit={disc ? 'cover' : 'contain'}
      className={clsx(disc ? styles.disc : styles.previewImg, glyph && styles.glyph)}
    />
  ) : null;
}
