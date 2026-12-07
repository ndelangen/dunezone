/*
 * The homepage's live demo table was retired in December 2026 (#3121), and the game Worker no longer answers this path.
 * Only the publisher Worker still names it, to count a POST here against its callback quota. `workers/publisher/index.ts`
 * is part of Renderer identity, so removing that clause recaptures every published asset; it and this file go with the
 * publisher's next necessary change.
 */
export const HOMEPAGE_ACCOUNT_CUTOFF_PATH = '/__play/homepage/account-cutoff';
