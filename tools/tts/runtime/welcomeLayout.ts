import { api } from './files';
import type { Files } from './files';
import { usesOnly } from './meshPaths';
import type { Library } from './rulebooksEditions';

export type Ruleset = Library & { slug: string; ready?: boolean; cover?: string };
export type WelcomeState = {
  catalogue?: { rulesets: Ruleset[] };
  allRulesets?: boolean;
  busy?: boolean | object;
  page?: number;
};

const capacity = 8;

export function coverUrl(
  files: Pick<Files, 'resolve' | 'url'>,
  defaults: readonly string[],
  rule: Ruleset,
  index: number
) {
  const path = rule.cover ?? '';
  const prefix = '/user-images/';
  if (path.startsWith(prefix) && path.endsWith('.jpg')) {
    const digest = path.slice(prefix.length, -4);
    if (digest.length === 64 && usesOnly(digest, '0123456789abcdef')) {
      return files.resolve(api + 'covers/' + digest + '.jpg');
    }
  }
  return files.url(defaults[(index - 1) % 2]);
}

export function catalogueLayout(state: WelcomeState) {
  // Draft saves and supplements still refer to the unfiltered catalogue's one-based indices.
  const rules = state.catalogue?.rulesets ?? [];
  const visible: number[] = [];
  let canExpand = false;
  for (let i = 0; i < rules.length; i++) {
    const ready = rules[i].ready === true;
    canExpand ||= !ready;
    if (ready || state.allRulesets) {
      visible.push(i + 1);
    }
  }
  const pages = Math.max(1, Math.ceil(visible.length / capacity));
  const page = Math.max(1, Math.min(pages, state.page ?? 1));
  const first = (page - 1) * capacity;
  const count = Math.min(capacity, visible.length - first);
  const covers = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 4);
    const width = Math.min(4, count - row * 4);
    const x = ((i % 4) - (width - 1) / 2) * 7.19;
    const z = count > 4 ? 3.12 - row * 8.14 : -0.65;
    const index = visible[first + i];
    covers.push({ rule: rules[index - 1], index, x, z, delay: i * 0.084 });
  }
  return { canExpand, page, pages, covers, bannerZ: count > 4 ? 10.8 : 6.9 };
}
