import { readFileSync } from 'node:fs';

import { describe, expect, test } from 'vite-plus/test';
import { versions } from 'vite-plus/versions';

/*
 * `vp lint` and `vp fmt` run vite-plus's own Oxlint and Oxfmt, and `@rolldown/plugin-babel` types its plugin with the
 * Rolldown it finds, which has to be the one Vite+ bundles. The Bun catalog pins each to the version vite-plus names.
 */
const catalog = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    workspaces: { catalog: Record<string, string> };
  }
).workspaces.catalog;

describe('the Bun catalog follows vite-plus', () => {
  test.each(['oxlint', 'oxfmt', 'rolldown', 'vitest'] as const)('%s is the version vite-plus pins', (name) => {
    expect(catalog[name], `package.json workspaces.catalog.${name}`).toBe(versions[name]);
  });
});
