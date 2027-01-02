import type { TtsBoardSkin, TtsCatalogue, TtsRules } from '../../../src/shared/play/ttsDraft';
import type { Faction, Family, Selection } from './draftSearch';
import type { Draft } from './draftTable';
import type { SessionModules } from './sessionModules';
import type { SavedSkinLink } from './skinLink';
import type { Offer } from './swappingOffers';
import type { Skin } from './terrain';
import type { Ruleset } from './welcomeLayout';

export type Get = <T>(
  this: void,
  path: string,
  done: (this: void, value: T | undefined, code: number) => void,
  mode?: 'draft' | 'supplement',
  observe?: (this: void, request?: WebRequest, code?: number) => void
) => void;

type Stage = 'welcome' | 'draft' | 'swap';
type SavedPick = { seat: number; id: string; ready?: boolean; guest?: boolean };
export type SavedSetup = NonNullable<Parameters<SessionModules['draft']['prepare']>[1]> & {
  count?: number;
  seats?: PlayerSeatColor[];
  stage?: Stage;
  showFactionSheets?: boolean;
  allRulesets?: boolean;
  rule?: string;
  extra?: string;
  skin?: string;
  customSkin?: SavedSkinLink;
  files?: Record<string, string>;
  picks?: SavedPick[];
  offers?: Offer[];
};

type Board = NonNullable<TtsRules['board']>['asset'];
type Finish = TtsBoardSkin;
type Fingerprint = { skinFingerprint?: string };
export type Source = Omit<TtsRules, 'factions' | 'board' | 'defaultStorm' | 'battleDialing'> & {
  battleDialing?: NonNullable<TtsRules['battleDialing']>;
  board?: NonNullable<TtsRules['board']>;
  defaultStorm?: NonNullable<TtsRules['defaultStorm']>;
};
export type Rules = Source & Pick<TtsRules, 'factions'>;
export type Catalogue = { rulesets: (TtsCatalogue['rulesets'][number] & Ruleset)[]; phases: TtsCatalogue['phases'] };
export type Sample = {
  source: Board;
  loading?: boolean;
  model?: Fingerprint & { image?: string };
  ready: LuaMap<Skin, string | false>;
};

/* The welcome screen already owns this object when the rules and draft arrive. */
export type SetupState = Partial<Selection> &
  Fingerprint & {
    stage?: Stage;
    busy?: boolean | object;
    pending?: SavedSetup;
    showFactionSheets?: boolean;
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
    skin?: Finish;
    customSkin?: SavedSkinLink;
    preview?: Sample;
    picks?: (Faction & { ready?: boolean })[];
    offers?: Offer[];
  };

export type ActiveDraft = SetupState &
  Draft &
  Required<Pick<SetupState, 'catalogue' | 'rules' | 'skins' | 'extraIndex'>>;
export type SetupSession = { state: SetupState; seats: PlayerSeatColor[] };

export function indexFor(list: readonly { slug: string }[], slug: string) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].slug === slug) {
      return i + 1;
    }
  }
  return undefined;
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
      return undefined;
    }
  }
  return { picks, guests };
}
