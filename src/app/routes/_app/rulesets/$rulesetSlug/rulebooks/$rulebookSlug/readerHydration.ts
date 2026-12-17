import { parseHTML } from 'linkedom/worker';

import type { PublishedRulebook } from './publishedReader';

type RenderedPublication = Omit<PublishedRulebook, 'markup' | 'css'> & { digest: string };

/* On the server the reader prints the full book, but only its digest and reading targets need to travel in TanStack's hydration script. */
const publications = new WeakMap<RenderedPublication, PublishedRulebook | Promise<PublishedRulebook | null>>();

async function digestOf(css: string, markup: string) {
  const bytes = new TextEncoder().encode(JSON.stringify([css, markup]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function renderedPublication(book: PublishedRulebook): Promise<PublishedRulebook | RenderedPublication> {
  const { css, markup, ...targets } = book;
  if (!globalThis.crypto?.subtle) {
    return book;
  }
  const rendered = { ...targets, digest: await digestOf(css, markup) };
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

async function restorePublication({ digest, ...targets }: RenderedPublication) {
  try {
    if (!globalThis.crypto?.subtle) {
      return null;
    }
    const book = readRenderedBook(targets.href);
    if (book && (await digestOf(book.css, book.markup)) === digest) {
      return { ...targets, ...book };
    }
  } catch {
    /* The DOM may have changed before hydration. */
  }
  /* Leave the one abortable fetch and same-Edition fallback to the reader. */
  return null;
}

/** Client navigations already have the full publication. During hydration React must retry with one stable promise. */
export function readerPublication(input: PublishedRulebook | RenderedPublication | null) {
  if (!input || !('digest' in input)) {
    return input;
  }
  const cached = publications.get(input);
  if (cached) {
    return cached;
  }
  const pending = restorePublication(input);
  publications.set(input, pending);
  return pending;
}
