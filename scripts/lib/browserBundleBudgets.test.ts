import { readFileSync } from 'node:fs';

import { createBuilder } from 'vite-plus';
import type { Rolldown } from 'vite-plus';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { browserBundleBudgets, inspectBrowserJavaScript } from './browserBundleBudgets';

const chunk = (bytes: number, ids: string[] = ['/src/page.tsx']) =>
  ({
    type: 'chunk',
    fileName: 'public/page.js',
    code: 'x'.repeat(bytes),
    modules: Object.fromEntries(ids.map((id) => [id, {}])),
  }) as Rolldown.OutputChunk;
const three = ['core', 'webgpu', 'nodes', 'tsl'].map((name) => `/project/node_modules/three/build/three.${name}.js`);

describe('browser JavaScript budgets', () => {
  test('fails an unknown oversized chunk rather than granting it a vendor budget', () => {
    expect(() => inspectBrowserJavaScript({ page: chunk(500_001) })).toThrow('500001 bytes exceeds 500000');
  });

  test('permits only the three identified vendor modules within their measured budget', () => {
    expect(inspectBrowserJavaScript({ three: chunk(1_148_985, three) })[0]).toContain('1148985/1175000');
    expect(inspectBrowserJavaScript({ three: chunk(1_148_985, three.slice(0, 3)) })[0]).toContain('1148985/1175000');
    expect(() => inspectBrowserJavaScript({ three: chunk(1_175_001, three) })).toThrow('1175000');
    expect(() => inspectBrowserJavaScript({ three: chunk(1_148_985, three.slice(1)) })).toThrow('500000');
    expect(() => inspectBrowserJavaScript({ three: chunk(1_148_985, [...three, '/src/page.tsx']) })).toThrow('500000');
  });

  test('permits the browser-local Convex worker its own measured budget', () => {
    const worker = (bytes: number, fileName = 'public/convexStorybook_worker-B2nB0OZd.js') =>
      ({ type: 'asset', fileName, source: 'x'.repeat(bytes) }) as Rolldown.OutputAsset;
    expect(inspectBrowserJavaScript({ worker: worker(1_158_751) })[0]).toContain('1158751/1200000');
    expect(() => inspectBrowserJavaScript({ worker: worker(1_200_001) })).toThrow('1200000');
    expect(() => inspectBrowserJavaScript({ worker: worker(1_158_751, 'public/page-B2nB0OZd.js') })).toThrow('500000');
  });

  test('permits the sql.js build only in a chunk of its own', () => {
    const sqlite = ['/project/node_modules/sql.js/dist/sql-asm-memory-growth.js'];
    expect(inspectBrowserJavaScript({ sqlite: chunk(1_358_982, sqlite) })[0]).toContain('1358982/1400000');
    expect(() => inspectBrowserJavaScript({ sqlite: chunk(1_400_001, sqlite) })).toThrow('1400000');
    expect(() => inspectBrowserJavaScript({ sqlite: chunk(1_358_982, [...sqlite, '/src/page.tsx']) })).toThrow(
      '500000'
    );
  });

  test("lets the bundler's small helpers and browser stand-ins sit beside sql.js, but no virtual module of code", () => {
    const sqlite = '/project/node_modules/sql.js/dist/sql-asm-memory-growth.js';
    const withModules = (modules: Record<string, number>) =>
      ({
        ...chunk(1_358_982),
        modules: Object.fromEntries(Object.entries(modules).map(([id, renderedLength]) => [id, { renderedLength }])),
      }) as Rolldown.OutputChunk;
    expect(
      inspectBrowserJavaScript({
        sqlite: withModules({ [sqlite]: 1_358_000, '\0rolldown/runtime.js': 600, '__vite-browser-external:fs': 40 }),
      })[0]
    ).toContain('1358982/1400000');
    expect(() =>
      inspectBrowserJavaScript({ sqlite: withModules({ [sqlite]: 1_158_000, '\0virtual:app-payload': 200_000 }) })
    ).toThrow('500000');
  });

  test('budgets the script every page loads before it hydrates, and keeps lazy-only libraries out of it', () => {
    const file = (fileName: string, bytes: number, imports: string[], isEntry = false, ids = ['/src/page.tsx']) =>
      ({ ...chunk(bytes, ids), fileName, imports, isEntry }) as Rolldown.OutputChunk;
    const lazy = file('lazy.js', 400_000, []);
    const bundle = (startupBytes: number, ids?: string[]) => ({
      entry: file('entry.js', 1000, ['startup.js'], true),
      startup: file('startup.js', startupBytes, [], false, ids),
      lazy,
    });
    expect(inspectBrowserJavaScript(bundle(400_000), { startup: true })).toContain(
      `startup JavaScript: ${401_000}/${1_250_000} bytes in 2 files`
    );
    const big = {
      ...bundle(400_000),
      more: file('more.js', 400_000, []),
      entry: file('entry.js', 1000, ['startup.js', 'more.js', 'most.js'], true),
      most: file('most.js', 400_000, []),
      last: file('last.js', 400_000, []),
    };
    big.most.imports.push('last.js');
    expect(() => inspectBrowserJavaScript(big, { startup: true })).toThrow(`${1_601_000} bytes exceeds ${1_250_000}`);
    expect(() =>
      inspectBrowserJavaScript(
        bundle(1000, ['/p/node_modules/.bun/jsts@2.12.1/node_modules/jsts/org/Polygonizer.js']),
        {
          startup: true,
        }
      )
    ).toThrow('loads on every page');
    expect(() => inspectBrowserJavaScript(bundle(1000, ['/p/src/app/db/rulesets.ts']), { startup: true })).toThrow(
      'loads on every page'
    );
    expect(
      inspectBrowserJavaScript(bundle(1000, ['/p/src/app/db/core/live.ts', '/p/src/app/db/accountBan.ts']), {
        startup: true,
      })
    ).toHaveLength(1);
    expect(inspectBrowserJavaScript(big)).toEqual([]);
  });

  test('identifies the Draco asset by its bytes and rejects a substituted oversized asset', () => {
    const source = readFileSync(new URL('../examples/jsm/libs/draco/draco_decoder.js', import.meta.resolve('three')));
    const asset = { type: 'asset', fileName: 'public/draco_decoder.js', source } as unknown as Rolldown.OutputAsset;
    expect(inspectBrowserJavaScript({ draco: asset })[0]).toContain('740000');
    expect(() => inspectBrowserJavaScript({ draco: { ...asset, source: 'x'.repeat(719_410) } })).toThrow('500000');
  });
});

async function fixtureBuilder(minify?: false) {
  const entry = 'virtual:budget-build';
  return createBuilder({
    configFile: false,
    logLevel: 'silent',
    plugins: [
      browserBundleBudgets(),
      {
        name: 'budget-build-fixture',
        resolveId: (id) => (id === entry ? entry : undefined),
        load: (id) => (id === entry ? `globalThis.budgetFixture = ${JSON.stringify('x'.repeat(500_001))};` : undefined),
      },
    ],
    build: { write: false, sourcemap: true, minify, rolldownOptions: { input: entry } },
  });
}

describe('resolved build budget scope', () => {
  beforeEach(() => vi.stubEnv('NODE_ENV', 'production'));
  afterEach(() => vi.unstubAllEnvs());
  test('enforces the existing limit in a default minified production build', async () => {
    const builder = await fixtureBuilder();
    expect(builder.config.isProduction).toBe(true);
    expect(builder.environments.client.config.build.minify).not.toBe(false);
    await expect(builder.build(builder.environments.client)).rejects.toThrow('exceeds 500000 bytes');
  });

  test('accepts the same oversized fixture in an unminified coverage build', async () => {
    const builder = await fixtureBuilder(false);
    expect(builder.config.isProduction).toBe(true);
    expect(builder.environments.client.config.build.minify).toBe(false);
    await expect(builder.build(builder.environments.client)).resolves.toBeDefined();
  });
});
