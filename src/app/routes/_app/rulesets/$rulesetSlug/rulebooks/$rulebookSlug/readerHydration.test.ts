import { parseHTML } from 'linkedom/worker';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import type { PublishedRulebook } from './publishedReader';
import { readerPublication, renderedPublication } from './readerHydration';

const book: PublishedRulebook = {
  href: '/published/rulebooks/test/editions/3/rulebook.html',
  css: '@scope ([data-published-rulebook]) {h2::before {content: "Dune"}}',
  markup: '<section><svg><path d="M1 1L4 2" /></svg><p>Fremen move three territories.</p></section>',
  pageOrder: ['INTRO'],
  pagesById: {
    INTRO: { id: 'INTRO', anchor: 'introduction', title: 'Dune', text: 'Spice', blocksById: {} },
  },
};

function browser({ href, css, markup } = book) {
  const { document } = parseHTML(
    `<html><body><div data-published-rulebook="${href}"><style>${css}</style><div>${markup}</div></div></body></html>`
  );
  vi.stubGlobal('document', document);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Rulebook hydration', () => {
  test('the server renders the original book and the browser restores the same Edition without a second copy', async () => {
    const rendered = await renderedPublication(book);
    expect(readerPublication(rendered)).toBe(book);
    expect(rendered).not.toHaveProperty('markup');
    expect(rendered).not.toHaveProperty('css');
    const received = structuredClone(rendered);
    browser();
    const publication = readerPublication(received);
    expect(readerPublication(received)).toBe(publication);
    await expect(publication).resolves.toEqual(book);
  });

  test.each([
    { ...book, href: '/other-edition.html' },
    { ...book, css: 'p{display:none}' },
    { ...book, markup: `<article><div>${book.markup}</div></article>` },
    { ...book, markup: '<section><img src="x" onerror="alert(1)"></section>' },
  ])('stale or modified content leaves the fetch to the reader', async (modified) => {
    browser(modified);
    const received = structuredClone(await renderedPublication(book));
    const publication = readerPublication(received);
    await expect(publication).resolves.toBeNull();
    expect(readerPublication(received)).toBe(publication);
  });

  test('missing Web Crypto makes no request during hydration', async () => {
    const received = structuredClone(await renderedPublication(book));
    browser();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('crypto', {});
    await expect(readerPublication(received)).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(readerPublication(book)).toBe(book);
    expect(readerPublication(null)).toBeNull();
  });
});
