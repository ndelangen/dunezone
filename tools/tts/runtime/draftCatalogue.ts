import { familyOf } from '../../../src/shared/play/draftFamily';
import type { TtsDraftFaction as DraftRow } from '../../../src/shared/play/ttsDraft';
import { asciiWords } from './label';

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

function nameOf(text: string) {
  let name = asciiWords(text);
  for (const suffix of [' unfinished', ' in progress', ' herring edition']) {
    if (name.endsWith(suffix)) {
      name = name.slice(0, -suffix.length);
    }
  }
  return aliases[name] ?? name;
}

function preferred(a: DraftRow, b: DraftRow) {
  if ((a.linked ?? false) !== (b.linked ?? false)) {
    return a.linked ? -1 : 1;
  }
  if (a.name !== b.name) {
    return a.name < b.name ? -1 : 1;
  }
  if (a.slug === b.slug) {
    return 0;
  }
  return a.slug < b.slug ? -1 : 1;
}

function familyRoots(rows: readonly DraftRow[]) {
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

  return root;
}

function groupFamilies<T extends DraftRow>(rows: readonly T[]) {
  const root = familyRoots(rows);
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

function restoreFamily<T extends DraftRow>(
  family: Family<T>,
  choices: ByKey<Choice>,
  lookup: ByKey<{ family: Family<T>; index: number }>
) {
  family.rows.sort((a, b) => preferred(a, b));
  /* Old saves can select several copies. Keep the first enabled edition in preference order. */
  let firstSaved: number | undefined;
  let firstEnabled: number | undefined;
  for (let i = 0; i < family.rows.length; i++) {
    const row = family.rows[i];
    const choice = choices[row.id];
    if (choice) {
      firstSaved ??= i + 1;
    }
    if (choice?.enabled) {
      firstEnabled ??= i + 1;
    }
    lookup[row.slug] = { family, index: i + 1 };
  }
  family.index = firstEnabled ?? firstSaved ?? family.index;
  family.enabled = firstEnabled !== undefined;
}

export function draftCatalogue<T extends DraftRow>(rows: readonly T[], saved?: { draft?: Choice[] }) {
  const choices: ByKey<Choice> = {};
  for (const choice of saved?.draft ?? []) {
    choices[choice.id] = choice;
  }
  const families = groupFamilies(rows.filter((row): row is T & { token: string } => !!row.published && !!row.token));
  const lookup: ByKey<{ family: Family<T & { token: string }>; index: number }> = {};
  for (const family of families) {
    restoreFamily(family, choices, lookup);
  }
  families.sort((a, b) => preferred(a.rows[0], b.rows[0]));
  return { families, lookup };
}
