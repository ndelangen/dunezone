import type { BattleDialing } from '../../../src/shared/rulesets/battleDialingModes';
import type { Faction, Family, Selection } from './draftSearch';
import type { Draft, Model } from './draftTable';
import type { PhaseEntry } from './phaseTrack';
import type { SessionModules } from './sessionModules';
import type { Offer } from './swappingOffers';
import type { Skin } from './terrain';
import type { Ruleset } from './welcomeLayout';

export type Get = <T>(
  this: void,
  path: string,
  done: (this: void, value: T | undefined, code: number) => void,
  openDraft?: boolean,
  observe?: (this: void, request?: WebRequest, code?: number) => void
) => void;

type Stage = 'welcome' | 'draft' | 'swap';
type SavedPick = { seat: number; id: string; ready?: boolean; guest?: boolean };
export type SavedSetup = NonNullable<Parameters<SessionModules['draft']['prepare']>[1]> & {
  count?: number;
  seats?: PlayerSeatColor[];
  stage?: Stage;
  allRulesets?: boolean;
  rule?: string;
  extra?: string;
  skin?: string;
  picks?: SavedPick[];
  offers?: Offer[];
};

type Board = { id: string; slug: string; name: string };
type Finish = Skin & { id: string };
type Fingerprint = { skinFingerprint?: string };
type Asset = { type: string; slug: string; name?: string };
type Source = {
  ruleset: Ruleset;
  board?: Fingerprint & { asset: Board; skins?: Finish[] };
  slots: { slot: string; asset: Asset }[];
  battleDialing?: BattleDialing;
  defaultStorm?: Asset;
};
export type Rules = Source & { factions: Faction[] };
export type Catalogue = { rulesets: (Ruleset & { id: string })[]; phases: PhaseEntry[] };
export type Sample = {
  source: Board;
  loading?: boolean;
  model?: Model & Fingerprint & { id: string };
  ready: LuaMap<Skin, boolean>;
};

/* The welcome screen already owns this object when the rules and draft arrive. */
export type SetupState = Partial<Selection> &
  Fingerprint & {
    stage?: Stage;
    busy?: boolean | object;
    pending?: SavedSetup;
    allRulesets?: boolean;
    catalogue?: Catalogue;
    rules?: Rules;
    library?: Ruleset & { index: number };
    supplement?: Source;
    extraIndex?: number;
    failedExtra?: { index: number; restore?: Pick<SavedSetup, 'extra' | 'skin'> };
    borrowDecks?: boolean;
    failedDecks?: Record<string, boolean>;
    fetchingCrests?: boolean;
    waitingForCrests?: boolean;
    board?: Board;
    skins?: Finish[];
    skinIndex?: number;
    skin?: Finish;
    preview?: Sample;
    picks?: (Faction & { ready?: boolean })[];
    offers?: Offer[];
  };

export type ActiveDraft = SetupState &
  Draft &
  Required<Pick<SetupState, 'catalogue' | 'rules' | 'skins' | 'skinIndex' | 'extraIndex'>>;
export type SetupSession = { state: SetupState; seats: PlayerSeatColor[] };

export function indexFor(list: readonly { slug: string }[], slug: string) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].slug === slug) {
      return i + 1;
    }
  }
}

/* A trade can resume only when every seat still has a distinct published family. */
export function restorePicks(
  rows: readonly Faction[],
  lookup: Selection['lookup'],
  seats: readonly PlayerSeatColor[],
  saved: readonly SavedPick[]
) {
  const picks: NonNullable<SetupState['picks']> = [];
  const guests: Partial<Record<number, boolean>> = {};
  const used = new Set<Family>();
  function restoreSeat(pick: SavedPick) {
    if (!seats[pick.seat - 1]) {
      return;
    }
    for (const row of rows) {
      const candidate = row.id === pick.id ? lookup[row.slug] : undefined;
      if (candidate && !used.has(candidate.family)) {
        picks[pick.seat - 1] = { ready: pick.ready, ...row };
        used.add(candidate.family);
        guests[pick.seat] = pick.guest;
      }
    }
  }
  for (const pick of saved) {
    restoreSeat(pick);
  }
  for (let i = 0; i < seats.length; i++) {
    if (!picks[i]) {
      return;
    }
  }
  return { picks, guests };
}
