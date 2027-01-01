import { site } from './files';
import { singleLine } from './rulebooksTitle';
import { containsOnly, idChars } from './sheetUrls';

export type Edition = { id: string; name: string; edition: number; slug?: unknown };
export type Marks = Partial<Record<string, number>>;
export type Library = {
  name: string;
  slug?: string;
  books?: Edition[];
  packedBooks?: Record<string, boolean>;
  bookmarks?: Partial<Record<PlayerSeatColor, Marks>>;
};
export type FetchBooks = (this: void, path: string, done: (this: void, result?: { books?: unknown }) => void) => void;
type Present = (this: void, books: Edition[]) => void;
type Deliver = (this: void, books?: Edition[]) => void;
type Request = Record<string, Deliver>;

function validSlug(value: unknown): value is string {
  return typeof value === 'string' && containsOnly(value, idChars + '-');
}

function validBook(row: unknown): row is Edition {
  return (
    typeof row === 'object' &&
    row !== null &&
    'name' in row &&
    typeof row.name === 'string' &&
    'id' in row &&
    typeof row.id === 'string' &&
    row.id.length === 32 &&
    containsOnly(row.id, idChars) &&
    'edition' in row &&
    typeof row.edition === 'number' &&
    row.edition >= 1 &&
    row.edition % 1 === 0 &&
    row.edition <= 9_007_199_254_740_991
  );
}

// Lua can print large edition numbers in scientific notation. Keep the publication path decimal.
function editionUrl({ id, edition }: Edition) {
  return site + '/published/rulebooks/' + id + '/editions/' + edition.toFixed(0) + '/rulebook.pdf';
}

// Check saved entries too. Only the ID and edition can select a PDF.
export function bookUrl(row: unknown) {
  return validBook(row) ? editionUrl(row) : undefined;
}

export function publishedBooks(value: unknown) {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const seen: Record<string, boolean> = {};
  const books: Edition[] = [];
  const rows: unknown[] = Array.isArray(value) ? value : [];
  for (const row of rows) {
    if (validBook(row)) {
      const link = editionUrl(row);
      if (!seen[link]) {
        seen[link] = true;
        books.push(row);
      }
    }
  }
  return books;
}

export function description(rule: Library, item: Edition) {
  const name = singleLine(item.name, true);
  let hint = 'Point here and type a page number.';
  if (rule.slug !== undefined && validSlug(item.slug)) {
    hint += '\n' + site + '/rulesets/' + rule.slug + '/rulebooks/' + item.slug;
  }
  return { name, title: name + '   /   Edition ' + item.edition, hint };
}

export function createEditions() {
  let pending: Partial<Record<string, Request>> = {};
  let shelf: Library | undefined;
  let onPublished: Present | undefined;

  // A draft inherits the welcome screen's in-flight lookup for the same ruleset.
  function reset(rule?: Library) {
    const slug = rule?.slug;
    const loading = slug === undefined ? undefined : pending[slug];
    pending = {};
    if (loading && slug !== undefined) {
      pending[slug] = loading;
    }
    shelf = rule;
    onPublished = undefined;
  }

  /* A started table keeps the editions its players consulted. */
  function publish(rule: Library, books: Edition[]) {
    rule.books = books;
    if (shelf === rule && onPublished) {
      const present = onPublished;
      onPublished = undefined;
      present(books);
    }
  }

  /* All readers of the same ruleset share one request. */
  function editions(rule: Library, key: string, get: FetchBooks, done?: Deliver) {
    function deliver(books?: Edition[]) {
      if (books && books.length > 0) {
        publish(rule, books);
      }
      done?.(books);
    }
    if (rule.books && rule.books.length > 0) {
      deliver(rule.books);
      return;
    }
    const slug = rule.slug;
    if (!validSlug(slug)) {
      deliver();
      return;
    }
    requestBooks(slug, key, get, deliver);
  }

  function requestBooks(slug: string, key: string, get: FetchBooks, deliver: Deliver) {
    const loading = pending[slug];
    if (loading) {
      loading[key] = deliver;
      return;
    }
    const request: Request = { [key]: deliver };
    pending[slug] = request;
    get('rulebooks/' + slug, (result) => {
      if (pending[slug] !== request) {
        return;
      }
      delete pending[slug];
      const books = publishedBooks(result?.books);
      for (const receive of Object.values(request)) {
        receive(books);
      }
    });
  }

  // Retry a failed automatic lookup once. An empty list can be valid while the first edition prints.
  function preload(rule: Library, get: FetchBooks, present: Present) {
    if (rule.slug === undefined) {
      return;
    }
    onPublished = present;
    editions(rule, 'automatic', get, (books) => {
      if (!books && onPublished === present) {
        Wait.time(() => {
          if (onPublished === present) {
            editions(rule, 'automatic', get);
          }
        }, 2);
      }
    });
  }

  return { reset, editions, preload, shelf: () => shelf };
}
