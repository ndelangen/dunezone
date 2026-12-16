import type { Plugin } from 'vite-plus';

/*
 * Route files (`index.tsx`, `*.route.tsx`, `route.tsx`, `__root.tsx`) under src/app/routes, as `vite.config.ts` names them.
 * Only the reference half TanStack's splitter leaves of each is checked: its id carries no query.
 */
const ROUTE_FILE = /\/src\/app\/routes\/(?:.*\/)?(?:index|__root|(?:[^/]*\.)?route)\.[jt]sx?$/u;
const NAMED_IMPORT = /^import \{([^}]*)\} from "([^"]+)";$/gmu;

/** The names a route reference imports by value and never uses; empty when every import is used. */
export function unusedReferenceImports(code: string): { source: string; names: string[] }[] {
  const unused: { source: string; names: string[] }[] = [];
  for (const match of code.matchAll(NAMED_IMPORT)) {
    const [statement, list, source] = match as unknown as [string, string, string];
    /* The splitter's own split halves and shared modules belong to the route. */
    if (source.includes('?tsr-')) {
      continue;
    }
    const rest = code.replace(statement, '');
    const names = list
      .split(',')
      .map((specifier) =>
        specifier
          .trim()
          .split(/\s+as\s+/u)
          .at(-1)!
      )
      .filter((name) => name && !new RegExp(`(?<![\\w$])${name.replaceAll('$', '\\$')}(?![\\w$])`, 'u').test(rest));
    if (names.length) {
      unused.push({ source, names });
    }
  }
  return unused;
}

/**
 * Fails the build when a route's reference half still imports a binding only its component uses.
 *
 * Every route reference is part of the entry's static graph, and `vite.config.ts` gathers that graph into the
 * `startup` chunks every page loads before it hydrates.
 * The group is decided by the import graph, before tree shaking drops the unused binding, so one leftover import puts the whole module, and everything it imports, on every page.
 * TanStack's splitter leaves such an import when the binding also appears in a type, as in
 * `ReturnType<typeof useGameAccess>`: `@db/play` once brought the game table's geometry library (~300 kB) to the homepage.
 * Name the type through a type-only import instead (`import type { useGameAccess as GameAccessHook }`).
 */
export function routeReferenceImports(): Plugin {
  return {
    name: 'dunezone:route-reference-imports',
    apply: 'build',
    applyToEnvironment: ({ name }) => name === 'client',
    enforce: 'post',
    transform(code, id) {
      if (!ROUTE_FILE.test(id) || !code.includes('$$splitComponentImporter')) {
        return null;
      }
      const unused = unusedReferenceImports(code);
      if (unused.length) {
        const list = unused.map(({ source, names }) => `${names.join(', ')} from ${source}`).join('; ');
        this.error(
          `${id}: the route's reference keeps imports only its component uses (${list}), which puts them on every page. ` +
            'Name types through a type-only import (import type { x as XHook }) rather than `typeof x`.'
        );
      }
      return null;
    },
  };
}
