import { describe, expect, test } from 'vite-plus/test';

import type { CruiseResult, Finding } from './advisory-review';
import { lycheeFindings, stylelintFindings, summarize, summarizeImports, zizmorFindings } from './advisory-review';

const finding = (line: number): Finding => ({ file: 'guide.md', line, message: '<a> & b' });
const report = (base: Finding[], proposed: Finding[]) => summarize('test', { base, proposed }).split('\n');

describe('new findings', () => {
  test('a moved line or a removed occurrence is not new', () => {
    expect(report([finding(1)], [finding(4)])).toEqual(['## test', '', 'New findings · 0', '']);
    expect(report([finding(1), finding(9)], [finding(1)])).toEqual(['## test', '', 'New findings · 0', '']);
  });

  test('a further occurrence is shown as an example, with its message escaped', () => {
    expect(report([finding(1)], [finding(2), finding(3)])).toEqual([
      '## test',
      '',
      'New findings · 1',
      '',
      '<pre>',
      'Example at guide.md:3  &lt;a&gt; &amp; b',
      '</pre>',
    ]);
  });

  test('counts every new finding and lists at most 25', () => {
    const lines = report(
      [],
      Array.from({ length: 27 }, (_, index) => finding(index + 1))
    );
    expect(lines.slice(2, 4)).toEqual(['New findings · 27', 'Showing the first 25.']);
    expect(lines.filter((line) => line.startsWith('guide.md:'))).toHaveLength(25);
  });
});

describe('new import paths', () => {
  const graph = (edges: Record<string, string[]>, violations: CruiseResult['summary']['violations'] = []) => ({
    modules: Object.entries(edges).map(([source, targets]) => ({
      source,
      dependencies: targets.map((resolved) => ({ resolved, couldNotResolve: false })),
    })),
    summary: { violations },
  });
  const cycle = { from: 'a', to: 'b', rule: { name: 'cycle' }, cycle: [{ name: 'b' }, { name: 'a' }] };

  test('a route counts only when one of its imports is new', () => {
    const proposed = graph({}, [cycle]);
    expect(summarizeImports({ base: graph({ a: ['b'], b: ['a'] }), proposed })).toContain('New import paths · 0');
    expect(summarizeImports({ base: graph({ a: ['b'], b: [] }), proposed })).toContain('cycle  a -&gt; b -&gt; a');
  });

  test('a violation without a route is its one import', () => {
    const direct = { from: 'a', to: 'b', rule: { name: 'kit-to-db' } };
    expect(summarizeImports({ base: graph({}), proposed: graph({}, [direct]) })).toContain('kit-to-db  a -&gt; b');
  });
});

test('zizmor reports the primary location of each audit that is not ignored', () => {
  const location = (kind: string) => ({
    symbolic: {
      kind,
      annotation: 'is unpinned',
      key: { Local: { given_path: '.github/workflows/a.yml' } },
      route: { route: [{ Key: 'jobs' }, {}] },
    },
    concrete: { feature: 'uses: x', location: { start_point: { row: 4 } } },
  });
  const audit = { ident: 'unpinned-uses', ignored: false, locations: [location('Primary'), location('Related')] };
  expect(zizmorFindings([audit, { ...audit, ignored: true }])).toEqual([
    {
      file: '.github/workflows/a.yml',
      feature: 'uses: x',
      path: ['jobs'],
      line: 5,
      message: 'unpinned-uses  is unpinned',
    },
  ]);
});

test('Stylelint findings are relative to their tree, and a bad configuration fails', () => {
  const result = { source: '/r/base/src/a.css', warnings: [{ line: 2, text: 'bad' }], invalidOptionWarnings: [] };
  expect(stylelintFindings([result], '/r/base/')).toEqual([{ file: 'src/a.css', line: 2, message: 'bad' }]);
  expect(() => stylelintFindings([{ ...result, invalidOptionWarnings: [{}] }], '/r/base/')).toThrow(
    'Invalid Stylelint'
  );
});

test('Lychee findings are the links to files in the tree, not site routes', () => {
  const broken = (url: string) => ({ url, span: { line: 3 }, status: { text: 'Cannot find file' } });
  const errors = { 'base/docs/a.md': [broken('file:///r/base/docs/b.md'), broken('file:///admin')] };
  expect(lycheeFindings({ error_map: errors }, 'base', '/r/base/')).toEqual([
    { file: 'docs/a.md', line: 3, message: 'docs/b.md  Cannot find file' },
  ]);
});
