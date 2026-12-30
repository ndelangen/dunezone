import { PageState } from '@ui/block/PageState';

const capitalised = (noun: string) => `${noun[0]?.toUpperCase() ?? ''}${noun.slice(1)}`;

export interface NotFoundStateProps {
  /** What is missing, as the page names it: "ruleset", "FAQ question", "deck". */
  noun: string;
  /** The address is a slug that a rename replaces, so an old link may have moved. */
  renamed?: boolean;
  /** The page is server-rendered, so a 404 is kept at the edge for a minute and something just created can still look missing. */
  recent?: boolean;
}

/**
 * The site keeps a server-rendered missing page for a minute, so something created at that address a moment ago can still answer "not found" (Norbert, 2026-12-30).
 * Public pages end their not-found message with this, telling the reader to wait and refresh rather than give up.
 */
export const RECENTLY_CREATED_HINT = 'If it was created in the last minute, wait a moment and refresh.';

/** The one sentence for a thing that is not there, which `RouteNotFound` says in the band. */
export function notFoundSentence(noun: string, renamed = false, recent = false): string {
  return `This ${noun} does not exist or was deleted.${renamed ? ' Its address may have changed after a rename.' : ''}${recent ? ` ${RECENTLY_CREATED_HINT}` : ''}`;
}

/** The one wording for a thing that is not there, for a page that draws its own frame (the asset editors). */
export function NotFoundState({ noun, renamed = false, recent = false }: NotFoundStateProps) {
  return (
    <PageState kind="absent" title={`${capitalised(noun)} not found`}>
      {notFoundSentence(noun, renamed, recent)}
    </PageState>
  );
}
