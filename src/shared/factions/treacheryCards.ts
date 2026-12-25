/** How many Treachery cards a faction is dealt at the start of the game when its rules name no number, as the standard rules deal every faction. */
const STANDARD_STARTING_TREACHERY_CARDS = 1;

/** The Treachery cards a faction is dealt at the start of the game: its own number, or the standard one. */
export function startingTreacheryCards(rules: { treacheryCount?: number | undefined }): number {
  return rules.treacheryCount ?? STANDARD_STARTING_TREACHERY_CARDS;
}

/** Whether a faction starts with a number of Treachery cards other than the standard one, which printed rules then name. */
export function hasNonStandardTreacheryCards(rules: { treacheryCount?: number | undefined }): boolean {
  return startingTreacheryCards(rules) !== STANDARD_STARTING_TREACHERY_CARDS;
}

/** "1 Treachery card", "2 Treachery cards". */
export function treacheryCardsLabel(count: number): string {
  return `${count} Treachery ${count === 1 ? 'card' : 'cards'}`;
}

/** How many Treachery cards a faction may hold when its rules name no number, as the standard rules let every faction hold. */
const STANDARD_HAND_LIMIT = 4;

/** The most Treachery cards a faction may hold: its own number, or the standard one. */
export function treacheryHandLimit(rules: { handLimit?: number | undefined }): number {
  return rules.handLimit ?? STANDARD_HAND_LIMIT;
}

/** Whether a faction may hold a number of Treachery cards other than the standard one, which printed rules then name. */
export function hasNonStandardHandLimit(rules: { handLimit?: number | undefined }): boolean {
  return treacheryHandLimit(rules) !== STANDARD_HAND_LIMIT;
}

/** "Holds up to 8 Treachery cards". */
export function handLimitLabel(count: number): string {
  return `Holds up to ${count} Treachery ${count === 1 ? 'card' : 'cards'}`;
}
