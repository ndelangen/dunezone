import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vite-plus/test';

import { chunkImportMap } from './chunkImportMap';

const CLIENT_BUILD = { environment: { name: 'client', config: { command: 'build' } } };

/** Runs the plugin's transform hook on a module, as the client build does. */
function transform(code: string, id = '\0vite/preload-helper.js', context: unknown = CLIENT_BUILD): string | undefined {
  const hook = chunkImportMap().transform as (this: unknown, code: string, id: string) => { code: string } | null;
  return hook.call(context, code, id)?.code;
}

const HELPER = `function importMetaResolve(specifier) {
\t\t\tif (import.meta.resolve) return new URL(import.meta.resolve(specifier));
\t\t\treturn new URL(specifier, import.meta.url);
\t\t}`;

describe('preload helper import map fallback', () => {
  it('looks a preload key up in the document import map when the browser cannot resolve it', () => {
    const helper = (transform(HELPER) ?? '')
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
    expect(() => transform('function importMetaResolve(s) { return new URL(s, import.meta.url); }')).toThrow(
      'preload helper changed'
    );
  });

  it('leaves other modules and the dev server alone', () => {
    expect(transform(HELPER, '/src/main.ts')).toBeUndefined();
    expect(
      transform(HELPER, '\0vite/preload-helper.js', { environment: { name: 'client', config: { command: 'serve' } } })
    ).toBeUndefined();
    expect(
      transform(HELPER, '\0vite/preload-helper.js', { environment: { name: 'ssr', config: { command: 'build' } } })
    ).toBeUndefined();
  });
});
