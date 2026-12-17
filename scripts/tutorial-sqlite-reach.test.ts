import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import { expect, test } from 'vite-plus/test';

import { importGraph } from './lib/import-graph';

const root = resolve(import.meta.dirname, '..');

/*
 * The tutorial's practice table runs the game's own session on an in-page SQLite (sql.js, about 450 KB gzipped).
 * Only the tutorial may reach it: the bundle budget checks a chunk's size, not which pages load it.
 */
const SQLITE = 'src/app/routes/_app/tutorial/table/browserSqlite.ts';
const TUTORIAL = 'src/app/routes/_app/tutorial/';

/** Every page module outside the tutorial: route files, their components, and the router itself. */
function pageModules(): string[] {
  return readdirSync(resolve(root, 'src/app/routes'), { recursive: true, withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && /\.tsx?$/u.test(entry.name) && !/\.(test|stories|fixture|d)\./u.test(entry.name)
    )
    .map((entry) => relative(root, resolve(entry.parentPath, entry.name)))
    .filter((file) => !file.startsWith(TUTORIAL) && !file.includes('.stories.') && !file.includes('.test.'))
    .concat('src/app/router.tsx');
}

/** One import chain from an entry to `file`, entry first. */
function chainTo(graph: Map<string, string[]>, file: string): string[] {
  const chain = [file];
  const seen = new Set(chain);
  let current = file;
  for (;;) {
    const next = (graph.get(current) ?? []).find((importer) => !seen.has(importer));
    if (next === undefined) {
      return chain.reverse();
    }
    chain.push(next);
    seen.add(next);
    current = next;
  }
}

/** The files the entries import through the graph's edges, entries included; the graph lists importers, so this walks it forward. */
function staticallyReached(graph: Map<string, string[]>, entries: readonly string[]): Set<string> {
  const imports = new Map<string, string[]>();
  for (const [file, importers] of graph) {
    importers.forEach((importer) => imports.set(importer, [...(imports.get(importer) ?? []), file]));
  }
  const reached = new Set(entries);
  const queue = [...entries];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const next = (imports.get(file) ?? []).filter((imported) => !reached.has(imported));
    next.forEach((imported) => reached.add(imported));
    queue.push(...next);
  }
  return reached;
}

test('no page outside the tutorial reaches the in-page SQLite', async () => {
  /* The generated route tree names every page, the tutorial's too; each page is an entry here instead. */
  const graph = await importGraph(root, pageModules(), /^\/|routeTree\.gen$/, 'test-results/tutorial-sqlite-reach');
  expect(graph.size).toBeGreaterThan(200);
  const reaching = graph.has(SQLITE) ? chainTo(graph, SQLITE) : [];
  expect(reaching, 'an import chain from a page outside the tutorial to the in-page SQLite').toEqual([]);
}, 60_000);

test('the tutorial itself still reaches it, so the check above guards a real file', async () => {
  const graph = await importGraph(
    root,
    ['src/app/routes/_app/tutorial/practiceTable.tsx'],
    /^\/|routeTree\.gen$/,
    'test-results/tutorial-sqlite-reach-self'
  );
  expect(graph.has(SQLITE)).toBe(true);
}, 60_000);

/*
 * The generated route tree imports every page's route module eagerly, the tutorial's too, and splits only their
 * components. So the tutorial's route modules must reach the SQLite only through `import()`: a static import there
 * (for a loader, a head or a search check) would load sql.js on every page.
 */
test('the tutorial loads the in-page SQLite only on demand, not with the route tree', async () => {
  const routes = readdirSync(resolve(root, TUTORIAL))
    .filter((name) => /route\.tsx?$|^index\.tsx?$/u.test(name))
    .map((name) => `${TUTORIAL}${name}`);
  expect(routes.length).toBeGreaterThan(1);
  const graph = await importGraph(root, routes, /^\/|routeTree\.gen$/, 'test-results/tutorial-sqlite-static', 'static');
  const reached = staticallyReached(graph, routes);
  expect(reached.size).toBeGreaterThan(routes.length);
  expect(reached.has(TUTORIAL + 'chapterScripts/scripts.ts'), 'reading a lesson pulls in the game scripts').toBe(false);
  expect(reached.has(SQLITE), 'a tutorial route module imports the in-page SQLite statically').toBe(false);
}, 60_000);

/* The graph stops at packages, so a second module importing sql.js itself would slip past the checks above. */
test('only the in-page SQLite module imports sql.js', () => {
  const importers = readdirSync(resolve(root, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/u.test(entry.name))
    .map((entry) => relative(root, resolve(entry.parentPath, entry.name)))
    .filter((file) => /from 'sql\.js[/']/u.test(readFileSync(resolve(root, file), 'utf8')) && !file.includes('.test.'));
  expect(importers).toEqual([SQLITE]);
});
