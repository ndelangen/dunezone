/*
 * Runs one advisory scanner over the proposed merge and its first parent, and lists on the step summary only what the change adds.
 * `bun scripts/advisory-review.ts <trees|zizmor|imports|css|links>` from advisory-review.yml, in that job's checkout.
 * `trees` comes first: it writes the two source trees the scanners read.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { addSummary, required } from './lib/github-actions';
import { byCodeUnit } from './lib/storybook-shards';

const SHOWN = 25;
const MAX_OUTPUT = 512 * 1024 * 1024;
const TREES = { base: 'HEAD^1', proposed: 'HEAD' } as const;
type Tree = keyof typeof TREES;

export type Finding = { file: string; line: number; message: string; feature?: string; path?: string[] };
type Compared<T> = Record<Tree, T>;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' };

function printable(text: string, limit: number): string {
  return text
    .replaceAll(/\p{Cc}/gu, ' ')
    .slice(0, limit)
    .replaceAll(/[&<>'"]/g, (character) => ENTITIES[character] ?? character);
}

function section(tool: string, count: string, lines: readonly string[]): string {
  return [
    `## ${tool}`,
    '',
    count,
    ...(lines.length > SHOWN ? [`Showing the first ${SHOWN}.`] : []),
    '',
    ...(lines.length > 0 ? ['<pre>', ...lines.slice(0, SHOWN), '</pre>'] : []),
  ].join('\n');
}

function groupByKey(findings: readonly Finding[]): Map<string, Finding[]> {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = JSON.stringify([finding.file, finding.message, finding.feature, finding.path]);
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }
  return groups;
}

/**
 * The findings the proposed tree adds.
 * A shifted line is not a new finding, but a further occurrence of the same one is.
 * For identical messages we know how many were added, not which lines are new, so the last ones stand as examples.
 */
export function summarize(tool: string, { base, proposed }: Compared<readonly Finding[]>): string {
  const before = groupByKey(base);
  const added = [...groupByKey(proposed)].flatMap(([key, findings]) => {
    const known = before.get(key)?.length ?? 0;
    return findings
      .toSorted((a, b) => a.line - b.line)
      .slice(known)
      .map((finding) => ({ ...finding, example: known > 0 }));
  });
  const lines = added
    .toSorted((a, b) => byCodeUnit(a.file, b.file) || a.line - b.line)
    .map(({ example, file, line, message }) =>
      printable(`${example ? 'Example at ' : ''}${file}:${line}  ${message}`, 600)
    );
  return section(tool, `New findings · ${lines.length}`, lines);
}

type ZizmorAudit = {
  ident: string;
  ignored: boolean;
  locations: {
    symbolic: {
      kind: unknown;
      annotation: string;
      key: { Local: { given_path: string } };
      route: { route?: { Key?: string }[] };
    };
    concrete: { feature: string; location: { start_point: { row: number } } };
  }[];
};

export function zizmorFindings(audits: readonly ZizmorAudit[]): Finding[] {
  return audits
    .filter((audit) => !audit.ignored)
    .flatMap((audit) =>
      audit.locations
        .filter(({ symbolic }) => symbolic.kind === 'Primary')
        .map(({ symbolic, concrete }) => ({
          file: symbolic.key.Local.given_path,
          feature: concrete.feature,
          path: (symbolic.route.route ?? []).flatMap((step) => step.Key ?? []),
          line: concrete.location.start_point.row + 1,
          message: `${audit.ident}  ${symbolic.annotation}`,
        }))
    );
}

type StylelintResult = {
  source: string;
  warnings: { line: number; text: string }[];
  invalidOptionWarnings: unknown[];
};

export function stylelintFindings(results: readonly StylelintResult[], root: string): Finding[] {
  if (results.some((result) => result.invalidOptionWarnings.length > 0)) {
    throw new Error('Invalid Stylelint options');
  }
  return results.flatMap(({ source, warnings }) =>
    warnings.map(({ line, text }) => ({ file: withoutPrefix(source, root), line, message: text }))
  );
}

type LycheeReport = {
  error_map: Record<string, { url: string; span: { line: number }; status: { text: string } }[]>;
};

/** Only links to a file in the tree count; a site route such as /admin is not a repository file. */
export function lycheeFindings(report: LycheeReport, tree: string, root: string): Finding[] {
  return Object.entries(report.error_map).flatMap(([source, errors]) =>
    errors
      .filter(({ url }) => url.startsWith(`file://${root}`))
      .map(({ url, span, status }) => ({
        file: withoutPrefix(source, `${tree}/`),
        line: span.line,
        message: `${url.slice(`file://${root}`.length)}  ${status.text}`,
      }))
  );
}

function withoutPrefix(text: string, prefix: string): string {
  return text.startsWith(prefix) ? text.slice(prefix.length) : text;
}

export type CruiseResult = {
  modules: { source: string; dependencies: { resolved: string; couldNotResolve: boolean }[] }[];
  summary: {
    violations: {
      from: string;
      to: string;
      rule: { name: string };
      cycle?: { name: string }[];
      via?: { name: string }[];
    }[];
  };
};

/**
 * The import routes the change adds.
 * Removing an import can make the scanner show a different route that already existed, so a route counts only when at least one of its imports is new.
 */
export function summarizeImports({ base, proposed }: Compared<CruiseResult>): string {
  const known = new Map(
    base.modules.map(({ source, dependencies }) => [
      source,
      new Set(dependencies.filter((dependency) => !dependency.couldNotResolve).map(({ resolved }) => resolved)),
    ])
  );
  const lines = proposed.summary.violations.flatMap(({ from, to, rule, cycle, via }) => {
    const through = (cycle ?? via ?? []).map(({ name }) => name);
    const route = [from, ...(through.length > 0 ? through : [to])];
    const isNew = route.slice(1).some((target, index) => !known.get(route[index] ?? '')?.has(target));
    return isNew ? [printable(`${rule.name}  ${route.join(' -> ')}`, 1200)] : [];
  });
  return section('dependency-cruiser', `New import paths · ${lines.length}`, lines);
}

const IMPORT_RULES = {
  forbidden: [
    { name: 'cycle', severity: 'warn', from: {}, to: { circular: true } },
    {
      name: 'kit-to-db',
      severity: 'warn',
      from: { path: '^src/app/ui/' },
      to: { path: '^src/app/db/', reachable: true },
    },
    {
      name: 'server-or-shared-to-app',
      severity: 'warn',
      from: { path: '^(src/shared|workers|convex)/' },
      to: { path: '^src/app/', reachable: true },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    includeOnly: '^(src|workers|convex)/',
    exclude: String.raw`(\.(test|spec|stories|stories\.fixture)\.|/_generated/|/routeTree\.gen\.|\.d\.ts$)`,
  },
};

/** Runs a tool and returns its standard output; an exit code outside the allowed ones fails the step. */
function tool(command: string, args: readonly string[], cwd: string, allowed: readonly number[] = [0]): string {
  const run = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: MAX_OUTPUT });
  if (run.error || run.status === null || !allowed.includes(run.status)) {
    throw new Error(`${path.basename(command)} failed: ${run.error?.message ?? `exit ${run.status}\n${run.stderr}`}`);
  }
  return run.stdout;
}

function compare<T>(scan: (tree: Tree) => T): Compared<T> {
  return { base: scan('base'), proposed: scan('proposed') };
}

function main(command: string | undefined): void {
  const workspace = process.cwd();
  const directory = path.join(realpathSync(required(process.env, 'RUNNER_TEMP')), 'reviews');
  const bin = (name: string) => path.join(workspace, 'node_modules/.bin', name);
  switch (command) {
    case 'trees':
      for (const [tree, ref] of Object.entries(TREES)) {
        const target = path.join(directory, tree);
        mkdirSync(target, { recursive: true });
        /* The whole tree: a deleted link target can break an unchanged document anywhere in it. */
        const archive = path.join(directory, `${tree}.tar`);
        tool('git', ['archive', '--output', archive, ref], workspace);
        tool('tar', ['-xf', archive, '-C', target], workspace);
      }
      return;
    case 'zizmor': {
      const args = [
        '--offline',
        '--strict-collection',
        '--no-config',
        '--format',
        'json-v1',
        '--no-exit-codes',
        '.github',
      ];
      const scan = (tree: Tree) => zizmorFindings(JSON.parse(tool('zizmor', args, path.join(directory, tree))));
      addSummary(summarize('zizmor', compare(scan)));
      return;
    }
    case 'imports': {
      const rules = path.join(directory, 'rules.json');
      writeFileSync(rules, JSON.stringify(IMPORT_RULES));
      const args = ['-c', rules, '-T', 'json', 'src', 'convex', 'workers'];
      const scan = (tree: Tree): CruiseResult => JSON.parse(tool(bin('depcruise'), args, path.join(directory, tree)));
      addSummary(summarizeImports(compare(scan)));
      return;
    }
    case 'css': {
      const config = path.join(workspace, '.github/stylelint.json');
      const scan = (tree: Tree) => {
        const output = path.join(directory, `${tree}.stylelint.json`);
        const files = [`${tree}/src/**/*.css`, `!${tree}/src/**/*.generated.css`];
        /* Exit 2 means findings. The report goes to a file, apart from parser diagnostics. */
        tool(
          bin('stylelint'),
          [...files, '--config', config, '--formatter', 'json', '--output-file', output],
          directory,
          [0, 2]
        );
        return stylelintFindings(JSON.parse(readFileSync(output, 'utf8')), `${directory}/${tree}/`);
      };
      addSummary(summarize('Stylelint', compare(scan)));
      return;
    }
    case 'links': {
      const args = ['--config', '/dev/null', '--offline', '--no-progress', '--format', 'json'];
      args.push('--include-fragments=anchor-only', '--hidden', '--no-ignore', '--extensions', 'md');
      /* Exit 2 means broken links. */
      const scan = (tree: Tree) =>
        lycheeFindings(
          JSON.parse(tool(path.join(directory, 'lychee'), [...args, tree], directory, [0, 2])),
          tree,
          `${directory}/${tree}/`
        );
      addSummary(summarize('Lychee', compare(scan)));
      return;
    }
    default:
      throw new Error('Choose trees, zizmor, imports, css or links');
  }
}

if (import.meta.main) {
  main(process.argv[2]);
}
