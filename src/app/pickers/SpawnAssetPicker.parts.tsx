import { Text } from '@mantine/core';
import { ASSET_TYPES, assetTypeNoun } from '@shared/assets/types';
import type { SpawnType } from '@shared/play/captureTypes';
import { spawnableKey } from '@shared/play/inventory';
import type { SpawnableAsset, SpawnSelection } from '@shared/play/inventory';
import type { SearchListRow } from '@ui/control/SearchList';

/**
 * What the picker offers, in words: a deck, bundle or token by default, or the types a shelf narrowed it to.
 * `one` names a single asset, `many` the lot.
 */
export function spawnTypeWords(types: readonly SpawnType[]): Readonly<{ one: string; many: string }> {
  if (types.length === 0) {
    return { one: 'deck, bundle or token', many: 'decks, bundles or tokens' };
  }
  const either = (words: string[]) =>
    words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}` : (words[0] ?? '');
  return {
    one: either(types.map((type) => assetTypeNoun(type).toLowerCase())),
    many: either(types.map((type) => ASSET_TYPES[type].label.toLowerCase())),
  };
}

/** One asset in the picker's list, ticked while it is the one the table checks. */
export function spawnAssetRow(entry: SpawnableAsset, chosen: SpawnSelection | null): SearchListRow {
  const id = spawnableKey(entry);
  return {
    id,
    name: entry.name,
    note: `${ASSET_TYPES[entry.type].shortLabel} · ${entry.owner ?? 'Unknown owner'}`,
    state: chosen && spawnableKey(chosen) === id ? 'picked' : undefined,
  };
}

/** The note under the rows once the shared ceiling stops Load more, pointing a search at a narrower word and the newest list at search. */
export function SpawnAssetCeiling({ searched }: { searched: boolean }) {
  return (
    <Text size="xs" c="dimmed" ta="center">
      {searched
        ? "That's as far as this search goes. Add a word to narrow it."
        : "That's as far as the newest go. Search for an older one by name."}
    </Text>
  );
}
