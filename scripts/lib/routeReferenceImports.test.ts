import { describe, expect, it } from 'vite-plus/test';

import { unusedReferenceImports } from './routeReferenceImports.ts';

describe('unusedReferenceImports', () => {
  it('names a binding the reference imports and never uses', () => {
    const code = [
      'const $$splitComponentImporter = () => import("/src/app/routes/_app/play/$gameId.route.tsx?tsr-split=component");',
      'import { createFileRoute, redirect } from "@tanstack/react-router";',
      'import { useGameAccess } from "@db/play";',
      'export const Route = createFileRoute("/_app/play/$gameId")({ beforeLoad: () => { throw redirect({ to: "/" }); } });',
    ].join('\n');
    expect(unusedReferenceImports(code)).toEqual([{ source: '@db/play', names: ['useGameAccess'] }]);
  });

  it('accepts used, renamed and dollar-named bindings and the splitter’s own modules', () => {
    const code = [
      'import { pageHead as head, $special } from "@app/routes/pageTitle";',
      'import { backToProfiles } from "/src/app/routes/_app/profiles/index.tsx?tsr-shared=1";',
      'export const Route = { head: () => head($special) };',
    ].join('\n');
    expect(unusedReferenceImports(code)).toEqual([]);
  });
});
