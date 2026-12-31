import type { Row } from './orderRows';

export const halfCard = 0.0136;
export const traitors = 'dz:traitors';
export const skills = 'dz:supply:leaderSkills';
export const fate = 'dz:supply:fate';

export type Step = {
  kind: string;
  seat?: number;
  id?: string;
  ready?: boolean;
  before?: string;
  order?: number;
  priority?: number;
  title?: string;
  symbol?: string;
  text?: string;
};

export type Print = { front: string; back: string; asset?: { data: { battlePriority: number } } };
export type Ledger = Partial<Record<string, number>>;

/* Saves number steps and seats from one. Older saves can predate the entire deal ledger. */
export type Opening = {
  players: { seat: number; count: number }[];
  steps: Step[];
  index: number;
  cardsFirst?: boolean;
  ordered?: boolean;
  shown?: number;
  count: number;
  traitors: number;
  treachery: number;
  manualTraitors?: boolean;
  centralTraitors?: boolean;
  centerDeal?: boolean;
  shuffleOnArrival?: string;
  traitorsPlaced?: boolean;
  skillBeside?: boolean;
  skillsJoining?: boolean;
  skillsShown?: boolean;
  fate?: boolean;
  fateShown?: boolean;
  fateCount?: number;
  traitorSource?: Print[];
  treacherySource?: Print[];
  fateSource?: Print[];
  dealt?: { traitors: Ledger; treachery: Ledger; skills?: Ledger; fate?: Ledger };
  returned?: Partial<Record<string, number>>;
};

export type OpeningPlay = { opening?: Opening; order?: Row[]; queue?: unknown[]; ring?: number[] };
