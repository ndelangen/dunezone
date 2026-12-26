import { sha256Hex } from '@shared/sha256';
import { parseHTML } from 'linkedom/worker';

import type { PublishedRulebook } from './publishedReader';

type RenderedPublication = Omit<PublishedRulebook, 'markup' | 'css'> & { digest: string };

/* On the server the reader prints the full book, but only its digest and reading targets need to travel in TanStack's hydration script. */
const publications = new WeakMap<RenderedPublication, PublishedRulebook | null>();

/* Synchronous, so hydration never suspends on it: a suspended reader showed the route's loading page in place of the printed book. */
function digestOf(css: string, markup: string) {
  return sha256Hex(JSON.stringify([css, markup]));
}

export function renderedPublication(book: PublishedRulebook): RenderedPublication {
  const { css, markup, ...targets } = book;
  const rendered = { ...targets, digest: digestOf(css, markup) };
  /* Render directly from this request's validated publication. */
  publications.set(rendered, book);
  return rendered;
}

function readRenderedBook(href: string) {
  const root = document.querySelector('[data-published-rulebook]');
  if (!root || root.getAttribute('data-published-rulebook') !== href) {
    return null;
  }
  /* Only the two direct children printed by the reader belong to this publication. */
  const css = root.querySelector(':scope > style')?.textContent;
  const source = root.querySelector(':scope > div')?.innerHTML;
  if (!css || !source) {
    return null;
  }
  /* Browsers expand self-closing SVG tags. Restore the publisher parser's spelling before checking the exact bytes. */
  const markup = parseHTML(`<html><body>${source}</body></html>`).document.body.innerHTML;
  return { css, markup };
}

function restorePublication({ digest, ...targets }: RenderedPublication): PublishedRulebook | null {
  try {
    const book = readRenderedBook(targets.href);
    if (book && digestOf(book.css, book.markup) === digest) {
      return { ...targets, ...book };
    }
  } catch {
    /* The DOM may have changed before hydration. */
  }
  /* Leave the one abortable fetch and same-Edition fallback to the reader. */
  return null;
}

/** Client navigations already have the full publication. During hydration the printed book is read once and kept. */
export function readerPublication(input: PublishedRulebook | RenderedPublication | null): PublishedRulebook | null {
  if (!input || !('digest' in input)) {
    return input;
  }
  const cached = publications.get(input);
  if (cached !== undefined) {
    return cached;
  }
  const restored = restorePublication(input);
  publications.set(input, restored);
  return restored;
}
