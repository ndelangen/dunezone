import { useState } from 'react';

import { useOrderedRulesetFactions } from '@db/rulesets';
import type { RulesetEntry } from '@db/rulesets';

/* The Factions list's first load and each "Load more": a ruleset seldom has more, and dragging only reorders what is loaded. */
const FACTION_LIST_STEP = 50;

/*
 * The ruleset's linked factions as the page reads them once, for the Factions list and the readiness check alike, so the editor holds one subscription for them.
 * The last answer stays while Load more asks for a longer list, so the list and the button keep their place and focus.
 */
export function useLinkedFactions(rulesetId: RulesetEntry['_id']) {
  const [limit, setLimit] = useState(FACTION_LIST_STEP);
  const answered = useOrderedRulesetFactions(rulesetId, limit);
  const [lastAnswered, setLastAnswered] = useState(answered);
  if (answered !== undefined && answered !== lastAnswered) {
    setLastAnswered(answered);
  }
  return {
    ordered: answered ?? lastAnswered,
    loadMore: () => setLimit((current) => (answered === undefined ? current : current + FACTION_LIST_STEP)),
  };
}
