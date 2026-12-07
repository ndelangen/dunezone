/*
 * The homepage's live demo table was retired in December 2026 (#3121), and the game Worker no longer answers this path.
 * Only the publisher Worker still names it, to count a POST here against its callback quota. Its bytes are part of
 * Renderer identity, so editing it would recapture every published asset; this constant goes with its next necessary change.
 */
export const HOMEPAGE_ACCOUNT_CUTOFF_PATH = '/__play/homepage/account-cutoff';
