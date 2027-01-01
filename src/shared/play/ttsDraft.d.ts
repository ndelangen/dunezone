import type { BattleDialing } from '../rulesets/battleDialingModes';
/** Fields that travel from the publisher to a TTS draft, including older catalogues. */
export type TtsDraftFaction = {
  id: string;
  familyId?: string;
  slug: string;
  name: string;
  variantName?: string;
  color?: string;
  published?: boolean;
  linked?: boolean;
  token?: string | null;
  emblemObj?: string | null;
  /** Older publishers omit the field. A current publisher sends false when the PDF is unavailable. */
  sheet?: string | false;
};

export type TtsRuleset = { id: string; slug: string; name: string; ready?: boolean; cover?: string };
export type TtsCatalogue = {
  rulesets: TtsRuleset[];
  phases: { id: string; label: string; symbol?: string }[];
};

type SupplyAsset = { type: string; slug: string; name?: string };
export type TtsBoardSkin = { id: string; name?: string } & (
  | { front: string; shading?: undefined }
  | { shading: string; front?: undefined }
);

/** The publisher sends null for a missing board. TTS decodes it as an absent field. */
export type TtsRules = {
  ruleset: TtsRuleset;
  board?: {
    skinFingerprint?: string;
    asset: { id: string; slug: string; name: string };
    skins?: TtsBoardSkin[];
  } | null;
  slots: { slot: string; asset: SupplyAsset }[];
  battleDialing?: BattleDialing | null;
  defaultStorm?: SupplyAsset | null;
  factions: TtsDraftFaction[];
};
