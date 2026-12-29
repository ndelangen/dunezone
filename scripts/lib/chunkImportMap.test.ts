import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vite-plus/test';

import { withImportMapFallback } from './chunkImportMap';

const HELPER = `function importMetaResolve(specifier) {
\t\t\tif (import.meta.resolve) return new URL(import.meta.resolve(specifier));
\t\t\treturn new URL(specifier, import.meta.url);
\t\t}`;

describe('preload helper import map fallback', () => {
  it('looks a preload key up in the document import map when the browser cannot resolve it', () => {
    const helper = withImportMapFallback(HELPER)
      .replaceAll('import.meta.resolve', 'undefined')
      .replaceAll('import.meta.url', "'https://dune.zone/public/startup-AbC.js'");
    const document = {
      querySelector: () => ({
        textContent: JSON.stringify({ imports: { '/public/startup-key.css': '/public/startup-Real.css' } }),
      }),
    };
    const importMetaResolve = runInNewContext(`${helper}; importMetaResolve`, {
      document,
      location: { href: 'https://dune.zone/' },
      URL,
    }) as (specifier: string) => URL;
    expect(importMetaResolve('/public/startup-key.css').href).toBe('https://dune.zone/public/startup-Real.css');
    expect(importMetaResolve('/public/other.js').href).toBe('https://dune.zone/public/other.js');
  });

  it('fails the build when the helper no longer reads as expected', () => {
    expect(() =>
      withImportMapFallback('function importMetaResolve(s) { return new URL(s, import.meta.url); }')
    ).toThrow('preload helper changed');
  });
});
