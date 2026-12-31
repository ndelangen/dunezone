import { familyOf } from '../../../src/shared/play/draftFamily';

type Row = {
  id: string;
  familyId?: string;
  slug: string;
  name: string;
  published?: boolean;
  linked?: boolean;
  token?: string | null;
};
type Choice = { id: string; enabled: boolean };
type Family<T> = { rows: T[]; linked: boolean; enabled: boolean; index: number };
type ByKey<T> = Partial<Record<string, T>>;

/* Independently published editions sometimes have separate IDs. Only the table merges these aliases. */
const aliases: ByKey<string> = {
  'house atreides': 'atreides',
  'house richese': 'richese',
  'bene tleilaxu': 'tleilaxu',
  'thaydean ixians': 'ixians',
  'ginaz swordmasters': 'ginaz',
  'spice smugglers': 'smugglers',
  'combine honnete ober advancer mercantiles': 'choam',
  'emperor choam': 'emperor',
};

/* Lua scans bytes. Restrict case folding and punctuation to ASCII to keep UTF-8 names intact. */
function separator(code: number) {
  return (
    (code >= 9 && code <= 13) ||
    (code >= 32 && code <= 47) ||
    (code >= 58 && code <= 64) ||
    (code >= 91 && code <= 96) ||
    (code >= 123 && code <= 126)
  );
}

function nameOf(text: string) {
  let name = '';
  let gap = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (separator(code)) {
      gap = name !== '';
    } else {
      if (gap) {
        name += ' ';
        gap = false;
      }
      name += code >= 65 && code <= 90 ? text[i].toLowerCase() : text[i];
    }
  }
  for (const suffix of [' unfinished', ' in progress', ' herring edition']) {
    if (name.endsWith(suffix)) {
      name = name.slice(0, -suffix.length);
    }
  }
  return aliases[name] ?? name;
}

function preferred(a: Row, b: Row) {
  if ((a.linked ?? false) !== (b.linked ?? false)) {
    return a.linked ? -1 : 1;
  }
  if (a.name !== b.name) {
    return a.name < b.name ? -1 : 1;
  }
  return a.slug === b.slug ? 0 : a.slug < b.slug ? -1 : 1;
}

function groupFamilies<T extends Row>(rows: readonly T[]) {
  const parent: ByKey<string> = {};
  function root(key: string) {
    let next = parent[key];
    while (next !== undefined) {
      key = next;
      next = parent[key];
    }
    return key;
  }

  /* Resolve links first. A late alias can join families that both have earlier entries. */
  for (const row of rows) {
    const name = nameOf(row.name);
    if (name !== '') {
      const id = root(familyOf(row));
      const other = root('name:' + name);
      if (id !== other) {
        parent[other] = id;
      }
    }
  }

  const families: Family<T>[] = [];
  const groups: ByKey<Family<T>> = {};
  for (const row of rows) {
    const id = root(familyOf(row));
    let family = groups[id];
    if (!family) {
      family = { rows: [], index: 1, linked: false, enabled: false };
      groups[id] = family;
      families.push(family);
    }
    family.linked ||= row.linked === true;
    family.rows.push(row);
  }
  return families;
}

export function draftCatalogue<T extends Row>(rows: readonly T[], saved?: { draft?: Choice[] }) {
  const choices: ByKey<Choice> = {};
  for (const choice of saved?.draft ?? []) {
    choices[choice.id] = choice;
  }
  const families = groupFamilies(rows.filter((row) => row.published && row.token));
  const lookup: ByKey<{ family: Family<T>; index: number }> = {};
  for (const family of families) {
    family.rows.sort((a, b) => preferred(a, b));
    let restored: Choice | undefined;
    for (let i = 0; i < family.rows.length; i++) {
      const row = family.rows[i];
      /* Old saves can select several copies. Keep an enabled pick, preferring a linked edition. */
      const choice = choices[row.id];
      if (choice && (!restored || (choice.enabled && !restored.enabled))) {
        restored = choice;
        family.index = i + 1;
      }
      lookup[row.slug] = { family, index: i + 1 };
    }
    family.enabled = restored?.enabled ?? false;
  }
  families.sort((a, b) => preferred(a.rows[0], b.rows[0]));
  return { families, lookup };
}
