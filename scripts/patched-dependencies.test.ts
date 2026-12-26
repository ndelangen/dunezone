import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vite-plus/test';

/*
 * A patch is keyed to one exact version. Renovate moves the version but not the key, and Bun then installs the package
 * unpatched with only a warning, so every key must name a version the lockfile resolves.
 */
const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
  patchedDependencies: Record<string, string>;
};
const lock = readFileSync(new URL('bun.lock', root), 'utf8');

describe('patched dependencies', () => {
  test('every file in patches/ is a patch a key names', () => {
    const named = new Set(Object.values(manifest.patchedDependencies));
    const files = readdirSync(`${rootPath}patches`).map((name) => `patches/${name}`);
    expect(files.filter((file) => !named.has(file))).toEqual([]);
  });

  test.each(Object.entries(manifest.patchedDependencies))('%s is the version the lockfile installs', (key, file) => {
    expect(lock, `bun.lock resolves ${key}`).toContain(`["${key}"`);
    /* The file names keep the scope's slash encoded (`%2F`), so they are joined as paths, not URLs. */
    expect(existsSync(`${rootPath}${file}`), `${file} exists`).toBe(true);
  });
});
