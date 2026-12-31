import type { TtsDraftFaction as Faction } from '../../../src/shared/play/ttsDraft';
import { draftCatalogue } from './draftCatalogue';
import { stripMarkup } from './label';
import type { createCharacters } from './letterFit';

type Letters = Pick<ReturnType<typeof createCharacters>, 'characters' | 'short'>;
export type { Faction };
type Catalogue = ReturnType<typeof draftCatalogue<Faction>>;
type Entry = { label: string; edition: string; slug: string };
export type Family = Catalogue['families'][number] & {
  search?: Entry[];
  target?: number;
  page?: number;
  slot?: number;
};
export type Selection = {
  families: Family[];
  lookup: Catalogue['lookup'];
  allFactions: boolean;
  search: string;
  matches: number;
  page: number;
  pages: Family[][];
  browsePage?: number;
};
type Saved = Parameters<typeof draftCatalogue>[1] &
  Partial<Pick<Selection, 'allFactions' | 'page' | 'browsePage' | 'search'>>;

export function variant(family: Family) {
  return family.rows[family.index - 1];
}

export function save({ families }: Partial<Selection>) {
  return families?.map((family) => ({ id: variant(family).id, enabled: family.enabled }));
}

// The table merges aliases. A linked family needs the artwork of every edition, including aliases.
export function hasArtwork({ factions, files }: { factions?: Faction[]; files?: Record<string, string> }) {
  if (!factions || !files) {
    return false;
  }
  return draftCatalogue(factions).families.every(
    (family) => !family.linked || family.rows.every((row) => !!files[row.token])
  );
}

const groups: Record<string, string> = {
  a: 'ÀÁÂÃÄÅàáâãäå',
  c: 'Çç',
  e: 'ÈÉÊËèéêë',
  i: 'ÌÍÎÏìíîï',
  n: 'Ññ',
  o: 'ÒÓÔÕÖØòóôõöø',
  u: 'ÙÚÛÜùúûü',
  y: 'ÝŸýÿ',
  ae: 'Ææ',
  oe: 'Œœ',
  '': '\u0300\u0301\u0302\u0303\u0308\u030a\u0327',
};

// A slug identifies one edition even when two editions share a label.
function rank(name: Entry, term: string) {
  if (name.slug === term) {
    return 3;
  }
  if (name.label === term || name.edition === term) {
    return 2;
  }
  return name.label.includes(term) || name.slug.includes(term) ? 1 : 0;
}

export function createDraftSearch({ characters, short }: Letters, pageSize: number) {
  const accents: Partial<Record<string, string>> = {};
  for (const [letter, group] of Object.entries(groups)) {
    const next = characters(group);
    for (;;) {
      const [, ch] = next();
      if (ch === undefined) {
        break;
      }
      accents[ch] = letter;
    }
  }

  // Keep Lua's locale-sensitive lower() away from UTF-8 lead bytes.
  function words(value: string) {
    const next = characters(value);
    const folded: string[] = [];
    for (;;) {
      const [, ch] = next();
      if (ch === undefined) {
        break;
      }
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        folded.push(ch.toLowerCase());
      } else if (code < 128 && !(code >= 97 && code <= 122) && !(code >= 48 && code <= 57)) {
        folded.push(' ');
      } else {
        folded.push(accents[ch] ?? ch);
      }
    }
    return folded
      .join('')
      .split(' ')
      .filter((word) => word !== '')
      .join(' ');
  }

  function index(row: Faction) {
    const edition = row.variantName ?? 'Original';
    return { label: words(row.name + ' ' + edition), edition: words(edition), slug: words(row.slug) };
  }

  function searchIndex(family: Family) {
    family.search ??= family.rows.map((row) => index(row));
    return family.search;
  }

  function match(family: Family, term: string) {
    if (term === '') {
      return family.index;
    }
    const names = searchIndex(family);
    let best: number | undefined;
    let score = 0;
    for (let i = 0; i < names.length; i++) {
      const value = rank(names[i], term);
      if (value > score || (value > 0 && value === score && i + 1 === family.index)) {
        best = i + 1;
        score = value;
      }
    }
    return best;
  }

  function matchingFamilies(s: Selection, term: string) {
    const visible: Family[] = [];
    let linked = 0;
    for (const family of s.families) {
      delete family.page;
      delete family.slot;
      const target = s.allFactions || s.search !== '' || family.linked ? match(family, term) : undefined;
      /* Browsing another edition leaves the player's choice in the draw. */
      family.target = target === family.index ? undefined : target;
      if (target !== undefined) {
        visible.push(family);
        if (family.linked) {
          linked++;
        }
      }
    }
    return { visible, linked };
  }

  function paginate(s: Selection, query: string, page?: number) {
    s.search = short(stripMarkup(query, ''), 64);
    const term = words(s.search);
    if (term === '') {
      page ??= s.browsePage;
      s.search = '';
      delete s.browsePage;
    }
    const { visible, linked } = matchingFamilies(s, term);
    s.pages = [];
    s.matches = visible.length;
    let offset = 0;
    do {
      // Leave four rows of ten alternatives after the linked families on page one.
      const capacity = offset === 0 && linked > 0 && term === '' ? Math.min(pageSize, linked + 40) : pageSize;
      const entries = visible.slice(offset, offset + capacity);
      s.pages.push(entries);
      for (let i = 0; i < entries.length; i++) {
        entries[i].page = s.pages.length;
        entries[i].slot = i + 1;
      }
      offset += entries.length;
    } while (offset < visible.length);
    s.page = Math.max(1, Math.min(page ?? 1, s.pages.length));
  }

  function prepare(s: { rules: { factions: Faction[] } } & Partial<Selection>, saved?: Saved) {
    const selection = Object.assign(s, draftCatalogue(s.rules.factions, saved), {
      allFactions: saved?.allFactions === true,
      search: '',
      pages: [],
      matches: 0,
      page: 1,
    });
    selection.browsePage = saved?.browsePage;
    for (const family of selection.families) {
      searchIndex(family);
    }
    paginate(selection, saved?.search ?? '', saved?.page);
  }

  function caption(name: string, limit: number) {
    const plain = stripMarkup(name);
    let text = '';
    for (const ch of plain) {
      if (' \t\n\v\f\r'.includes(ch)) {
        if (!text.endsWith(' ')) {
          text += ' ';
        }
      } else {
        text += ch;
      }
    }
    return short(text, limit, true);
  }

  return { prepare, paginate, caption };
}
