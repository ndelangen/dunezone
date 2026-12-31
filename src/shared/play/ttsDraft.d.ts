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
