/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { applicationTest } from './application.test.fixture';
import type { RulesetCover } from './lib/rulesetCover';

export const VALID_ABOUT = 'A house ruleset that rebalances spice income and shortens the endgame considerably.';

/** A stored cover drawn from one address, for fixtures that only care which thumb a reader shows. */
export function storedCover(url: string): RulesetCover {
  return { url, thumb_url: url, source_url: url, width: 800, height: 600 };
}

export function rulesetTest() {
  return applicationTest();
}

/** One signed-in Ruleset owner on a fresh test world, the fixture every Ruleset seam test starts from. */
export async function rulesetOwner() {
  const t = rulesetTest();
  const ownerId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Ruleset owner' }));
  return { t, owner: t.withIdentity({ subject: ownerId }) };
}
