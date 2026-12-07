import { ReleaseHero } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant F: the header says it and the three actions do the rest. No Play chapter; the page goes straight on to what it always showed. The baseline. */
export const quiet: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Custom factions and Rulebooks for the Dune board game"
      title="Dune Play is here"
      subtitle="The board. Your faction. The deal that changes everything. Your next game starts here."
    />
  ),
};
