import type { AssetDetailInitialPage } from '@app/db/assets';
import { publicDescription } from '@app/routes/publicPage';

type Variant = NonNullable<AssetDetailInitialPage['context']>['variants'][number];

function deckLabel(deck: string): string {
  return deck.replace(/ (?:treachery|spice) deck$/i, '');
}

/**
 * Use a card's deck when the same name appears in several decks.
 * Cards in one deck can share even that name, such as the numbered Nexus cards.
 * Use their own short labels when possible and the public slug as a last resort.
 */
export function cardTitle(name: string, slug: string, variants: readonly Variant[] = []): string {
  const card = variants.find((variant) => variant.slug === slug);
  if (!card) {
    return name;
  }
  const otherCards = variants.filter((variant) => variant.slug !== slug);
  const short = deckLabel(card.deck);
  const names = new Set(variants.map((variant) => variant.deck));
  const shortened = new Set(variants.map((variant) => deckLabel(variant.deck)));
  const deck = shortened.size < names.size ? card.deck : short;
  const title = deck ? `${name} · ${deck}` : name;
  if (deck && !otherCards.some((other) => other.deck === card.deck)) {
    return title;
  }
  const label = publicDescription(card.text);
  const unique = label && label.length <= 24 && !otherCards.some((other) => publicDescription(other.text) === label);
  return `${title} · ${unique ? label : slug}`;
}

/**
 * A deck called "Treachery Deck" says little about the version.
 * The current card has live ruleset links, so it can name the games that use it.
 */
export function assetPageName(
  asset: Pick<AssetDetailInitialPage['asset'], 'name' | 'slug'>,
  context: AssetDetailInitialPage['context']
): string {
  const { name, slug } = asset;
  const variants = context?.variants ?? [];
  const rulesets = context?.rulesets ?? [];
  const game = rulesets.map((ruleset) => ruleset.name).join(' and ');
  const card = variants.find((variant) => variant.slug === slug);
  if (
    card &&
    /^(?:treachery|spice) deck$/i.test(card.deck) &&
    game &&
    rulesets.length <= 2 &&
    !variants.some((other) => other.slug !== slug && (other.deck === card.deck || deckLabel(other.deck) === game))
  ) {
    return `${name} · ${game}`;
  }
  return cardTitle(name, slug, variants);
}
