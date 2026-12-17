/** Stable public links for players choosing between Gale Force Nine editions. */
function book(rulesetSlug: string, rulebookSlug: string) {
  return { to: '/rulesets/$rulesetSlug/rulebooks/$rulebookSlug', params: { rulesetSlug, rulebookSlug } } as const;
}

export const GF9_BOOKS = {
  core: book('gf9', 'dune-core-rules'),
  second: book('gf9-2-0', 'gf9-2-0-rulebook'),
  changes: book('gf9-2-0', 'gf9-2019-to-2-0-what-changes'),
};
