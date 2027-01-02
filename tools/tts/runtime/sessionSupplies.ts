import { letters, usesOnly } from '../../../src/shared/ascii';
import { stormCards } from '../../../src/shared/play/stormCards';
import { invalidAsset } from './files';
import type { SessionModules } from './sessionModules';

type Shared = Parameters<SessionModules['kit']['discoveries']['collect']>[0];
type Asset = { type: string; slug: string; name?: string };
type Slot = { slot: string; asset: Asset };
type Supply = Parameters<SessionModules['kit']['pieces']['asset']>[0] &
  Parameters<SessionModules['decks']['annotate']>[1] &
  Parameters<SessionModules['extras']['collect']>[2];
type Candidate = { membersTruncated?: boolean; members?: { asset: { type: string } }[] };
type Spice = Parameters<SessionModules['placement']['layout']['plan']>[3];

export type SupplyState = {
  rules: { slots: Slot[]; defaultStorm?: Asset };
  supplement?: { slots: Slot[] };
  failedDecks?: Record<string, boolean>;
};
export type SupplyKit = {
  definition: { data: { extras: Asset[]; themeColor?: string } };
  extras: GObjectData[];
};
export type BuildRequest = { path: string; name: string; seat?: number; allowMissing?: boolean; fallback?: boolean };
export type LoadActions = {
  batch: (
    this: void,
    requests: BuildRequest[],
    label: string,
    done: (this: void, values: Record<string, unknown>) => void
  ) => void;
  fail: (this: void, message: string) => void;
};

export function assetPath({ type, slug }: Asset) {
  if (!usesOnly(type, letters + '-') || !usesOnly(slug, letters + '0123456789-')) {
    invalidAsset('Invalid asset reference.');
  }
  return 'assets/' + type + '/' + slug;
}

function allStorm(supply?: Candidate) {
  if (!supply || supply.membersTruncated) {
    return undefined;
  }
  return stormCards(supply.members, (member) => member.asset.type);
}

export function chooseStorm(slots: Slot[], data: Partial<Record<string, Candidate>>, issues: string[]) {
  let custom: Slot | undefined;
  for (const entry of slots) {
    if (entry.slot === 'storm' || entry.slot === 'custom') {
      const storm = allStorm(data[assetPath(entry.asset)]);
      if (entry.slot === 'storm') {
        /* Leave incomplete publications to the normal card checks. */
        if (storm !== false) {
          return entry;
        }
        issues.push('Skipped ' + entry.asset.name + '. The storm deck needs storm cards only.');
      } else if (!custom && storm) {
        custom = entry;
      }
    }
  }
  return custom;
}

type AddSupply = (this: void, requests: BuildRequest[], asset: Asset, fallback?: boolean) => BuildRequest;

function requestSupplies({ slots, defaultStorm }: SupplyState['rules'], kits: SupplyKit[], add: AddSupply) {
  const requests: BuildRequest[] = [];
  let fate: string | undefined;
  let candidate = false;
  for (const entry of slots) {
    if (entry.slot === 'storm' || entry.slot === 'custom') {
      candidate = true;
    }
    const item = add(requests, entry.asset);
    if (entry.slot === 'fate') {
      fate = item.path;
    }
  }
  if (defaultStorm && !candidate) {
    add(requests, defaultStorm, true);
  }
  const spice = add(requests, { type: 'token-disc', slug: 'spice' });
  spice.allowMissing = false;
  for (const kit of kits) {
    for (const extra of kit.definition.data.extras) {
      add(requests, extra);
    }
  }
  return { requests, defaultStorm, fate, spice };
}

function placeSupplies(
  slots: Slot[],
  data: Partial<Record<string, Supply>>,
  issues: string[],
  fate: string | undefined,
  shared: Shared,
  kits: SupplyKit[],
  take: (this: void, asset: Asset, slot: string | undefined, destination: Shared, edge?: string) => void
) {
  const storm = chooseStorm(slots, data, issues);
  const stormPath = storm && assetPath(storm.asset);
  for (const entry of slots) {
    const path = assetPath(entry.asset);
    const duplicate = entry.slot === 'custom' && (path === fate || path === stormPath);
    if (entry === storm) {
      take(entry.asset, 'storm', shared);
    } else if (entry.slot !== 'storm' && !duplicate) {
      take(entry.asset, entry.slot, shared);
    }
  }
  for (const kit of kits) {
    for (const extra of kit.definition.data.extras) {
      take(extra, undefined, kit.extras, kit.definition.data.themeColor);
    }
  }
  return storm;
}

function missingDecks(
  current: (this: void) => SupplyState,
  filled: Record<string, boolean>,
  fallback: Asset | undefined,
  add: AddSupply
) {
  const extraRequests: BuildRequest[] = [];
  if (fallback) {
    add(extraRequests, fallback, true);
  }
  const borrowed: Slot[] = [];
  for (const entry of current().supplement?.slots ?? []) {
    const { slot } = entry;
    if ((slot === 'spice' || slot === 'treachery') && !filled[slot]) {
      borrowed.push(entry);
      add(extraRequests, entry.asset);
    }
  }
  return { extraRequests, borrowed };
}

export function loadSupplies(
  { kit: { pieces, discoveries }, decks, extras }: SessionModules,
  current: (this: void) => SupplyState,
  { batch, fail }: LoadActions,
  kits: SupplyKit[],
  ready: (this: void, shared: Shared, spice: Spice, issues: string[]) => void
) {
  const seen: Partial<Record<string, BuildRequest>> = {};
  function add(requests: BuildRequest[], asset: Asset, fallback?: boolean) {
    const path = assetPath(asset);
    const previous = seen[path];
    if (previous) {
      if (!fallback) {
        previous.fallback = false;
      }
      return previous;
    }
    const item = { path, name: asset.name ?? asset.slug, allowMissing: true, fallback };
    seen[path] = item;
    requests.push(item);
    return item;
  }

  const { requests, defaultStorm, fate, spice } = requestSupplies(current().rules, kits, add);
  batch(requests, 'Loading decks', (values) => {
    const data = values as Partial<Record<string, Supply>>;
    const shared: Shared = [];
    const issues: string[] = [];
    const filled: Record<string, boolean> = {};
    const failed: Record<string, boolean> = {};
    let failedCard: string | undefined;

    function place(asset: Asset, slot: string | undefined, destination: Shared, edge?: string) {
      const supply = data[assetPath(asset)];
      if (!supply) {
        return false;
      }
      let piece: Shared[number];
      try {
        piece = pieces.asset(supply, edge);
      } catch {
        return false;
      }
      if (slot === 'storm' && !allStorm(supply)) {
        return false;
      }
      if (slot) {
        piece.GMNotes = 'dz:supply:' + slot;
        decks.annotate(piece, supply, slot);
        piece.supplySlot = slot;
        if (supply.asset.type === 'deck') {
          piece.Nickname = supply.asset.name;
        }
        filled[slot] = true;
        if (discoveries.collect(destination, piece, supply, slot) || extras.collect(destination, piece, supply, slot)) {
          return true;
        }
      }
      destination.push(piece);
      return true;
    }

    function take(asset: Asset, slot: string | undefined, destination: Shared, edge?: string) {
      if (place(asset, slot, destination, edge)) {
        return;
      }
      const name = asset.name ?? asset.slug;
      issues.push('Unavailable piece / ' + name);
      if (slot === 'spice' || slot === 'treachery') {
        failed[slot] = true;
      } else if (asset.type === 'deck' || asset.type.startsWith('card-')) {
        failedCard = name;
      }
    }

    const storm = placeSupplies(current().rules.slots, data, issues, fate, shared, kits, take);

    /* Only borrow core decks that the chosen ruleset could not supply. */
    const fallback = !storm ? defaultStorm : undefined;
    const { extraRequests, borrowed } = missingDecks(current, filled, fallback, add);

    function finish(extra: Record<string, unknown>) {
      Object.assign(data, extra);
      /*
       * A missing stock deck is optional.
       * A failed publication chosen by a player blocks setup.
       */
      if (fallback) {
        place(fallback, 'storm', shared);
      }
      for (const entry of borrowed) {
        take(entry.asset, entry.slot, shared);
      }
      if (failedCard !== undefined) {
        fail('Could not load ' + failedCard + '. Click Start to retry.');
        return;
      }
      for (const slot of ['spice', 'treachery']) {
        if (!filled[slot]) {
          if (failed[slot]) {
            current().failedDecks = failed;
            fail('Could not load the ' + slot + ' deck. Click Start to retry or Redraft to borrow one.');
            return;
          }
          issues.push('Playing without a ' + slot + ' deck.');
        }
      }
      ready(shared, data[spice.path]!, issues);
    }
    if (extraRequests.length === 0) {
      finish({});
      return;
    }
    batch(extraRequests, 'Loading extra decks', finish);
  });
}
