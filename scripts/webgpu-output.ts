import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { parseHTML } from 'linkedom';
import { z } from 'zod';

import { parseLsTree } from './lib/ci-job-inputs';
import type { TrackedFile } from './lib/ci-job-inputs';
import { GitHubRepository, addSummary, required, setOutput } from './lib/github-actions';
import { reachesHostedPlay } from './lib/hosted-play-closure';
import { importedFiles } from './lib/import-graph';
import { byCodeUnit } from './lib/storybook-shards';
import { nodeVersion } from './webgpu-runtime';

const groups = ['browser', 'server', 'runtime', 'environment'] as const;
type Fingerprint = Record<(typeof groups)[number], string>;
const hex = /^[a-f0-9]{64}$/u;

function digest(entries: Array<[string, string]>) {
  if (!entries.length) {
    throw new Error('Empty WebGPU comparison input');
  }
  return createHash('sha256')
    .update(JSON.stringify(entries.toSorted(([a], [b]) => byCodeUnit(a, b))))
    .digest('hex');
}

/* Names matter too. A changed import URL can break an otherwise identical chunk. */
function output(root: string, normalize?: (path: string, bytes: Buffer) => Buffer | string) {
  const files: Array<[string, string]> = [];
  for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const file = join(root, name);
    const stat = statSync(file);
    if (stat.isDirectory()) {
      continue;
    }
    if (!stat.isFile()) {
      throw new Error('Unexpected entry in the hosted build');
    }
    const bytes = readFileSync(file);
    files.push([
      name,
      createHash('sha256')
        .update(normalize ? normalize(name, bytes) : bytes)
        .digest('hex'),
    ]);
  }
  return digest(files);
}

/* TanStack writes a build-time updatedAt into each prerendered route. The shell's
 * inline script also supplies a CSP hash. Replace only hashes of scripts we actually normalized. */
function normalizeRoutes(html: string) {
  return html.replace(
    /(\$R\[\d+\]=\{i:"[^"]+",u:)\d{13}(,s:"success")/gu,
    (_match, prefix: string, suffix: string) => `${prefix}0${suffix}`
  );
}

function browserOutput(assets: string) {
  const shell = readFileSync(join(assets, 'index.html'), 'utf8');
  const hashes = new Map<string, string>();
  const hash = (script: string) => createHash('sha256').update(script).digest('base64');
  for (const script of parseHTML(shell).document.querySelectorAll('script')) {
    const source = script.textContent.replace(/\r\n?/gu, '\n').replaceAll('\0', '\uFFFD');
    const stable = normalizeRoutes(source);
    if (source !== stable) {
      hashes.set(hash(source), hash(stable));
    }
  }
  return output(assets, (name, bytes) => {
    if (name === '_headers') {
      return bytes
        .toString()
        .replace(/'sha256-([a-zA-Z0-9+/]{43}=)'/gu, (token, value: string) =>
          hashes.has(value) ? `'sha256-${hashes.get(value)}'` : token
        );
    }
    return name.endsWith('.html') ? normalizeRoutes(bytes.toString()) : bytes;
  });
}

const comparisonScripts = new Set(['scripts/webgpu-output.ts', 'scripts/webgpu-runtime.ts']);

/* The browser driver and Workers also import app modules directly. Keep those
 * files even when tree shaking removed the changed code from the Linux build. */
export function runtimeInputs(files: readonly TrackedFile[], imports: ReadonlySet<string>) {
  return digest(
    files
      .filter(({ path }) => {
        if (imports.has(path) || comparisonScripts.has(path)) {
          return true;
        }
        return reachesHostedPlay(path) && !/^(?:src\/app|public|tools\/tts|scripts\/tts)\//u.test(path);
      })
      .map(({ path, blob }) => [path, blob])
  );
}

type Build = {
  root: string;
  files: readonly TrackedFile[];
  platform: string;
  imports: ReadonlySet<string>;
};

export function fingerprint({ root, files, platform, imports }: Build): Fingerprint {
  const assets = join(root, 'workers/publisher/dist');
  const server = join(root, 'dist/server');
  const renderer = join(root, 'workers/publisher/runtime-generated');
  for (const entry of [
    join(assets, 'index.html'),
    join(server, 'server.js'),
    join(renderer, 'rulebook-html-renderer.mjs'),
  ]) {
    if (!statSync(entry).size) {
      throw new Error('Incomplete hosted build');
    }
  }
  return {
    browser: browserOutput(assets),
    server: digest([
      ['app', output(server)],
      ['renderer', output(renderer)],
    ]),
    runtime: runtimeInputs(files, imports),
    environment: createHash('sha256').update(platform).digest('hex'),
  };
}

export function compare(current: Fingerprint, baseline: unknown) {
  if (!baseline || typeof baseline !== 'object') {
    return 'Would run. No passing record for the base tree.';
  }
  const changed = groups.filter(
    (group) => !hex.test(current[group]) || Reflect.get(baseline, group) !== current[group]
  );
  return changed.length
    ? `Would run. Changed or missing: ${changed.join(', ')}.`
    : 'Would skip. All four hashes match.';
}

const recordName = (tree: string) => `webgpu-output-v1-${tree}`;

const sameRepositoryRun = z
  .object({
    id: z.number().positive(),
    repository_id: z.number().positive(),
    head_repository_id: z.number().positive(),
  })
  .refine((run) => run.head_repository_id === run.repository_id);

async function passedVerification(repository: GitHubRepository, id: number) {
  const source = await repository.call('GET /repos/{owner}/{repo}/actions/runs/{run_id}', { run_id: id });
  return (
    source.id === id &&
    source.event === 'pull_request' &&
    source.path === '.github/workflows/ci-pr.yml' &&
    source.conclusion === 'success'
  );
}

export async function passingBaseline(repository: GitHubRepository, tree: string) {
  const name = recordName(tree);
  const { artifacts } = await repository.call('GET /repos/{owner}/{repo}/actions/artifacts', { name, per_page: 100 });
  const passing = z.object({ tree: z.literal(tree), mac: z.literal('success') }).passthrough();
  for (const artifact of artifacts) {
    if (artifact.expired || artifact.name !== name) {
      continue;
    }
    const run = sameRepositoryRun.safeParse(artifact.workflow_run);
    if (!run.success || !(await passedVerification(repository, run.data.id))) {
      continue;
    }
    const contents = await repository.artifactFile(artifact.id, 'fingerprint.json');
    const record = passing.safeParse(JSON.parse(contents));
    if (record.success) {
      return record.data;
    }
  }
  return undefined;
}

if (import.meta.main) {
  const git = (...args: string[]) =>
    execFileSync('/usr/bin/git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const base = git('rev-parse', 'HEAD^1^{tree}').trim();
  const head = git('rev-parse', 'HEAD^{tree}').trim();
  if (
    git('rev-parse', 'HEAD^1').trim() !== required(process.env, 'BASE_SHA') ||
    git('rev-parse', 'HEAD').trim() !== required(process.env, 'GITHUB_SHA')
  ) {
    throw new Error('Checkout does not match the pull request merge and base');
  }
  const actual = required(process.env, 'MAC_RESULT');
  const mac = process.env.MAC_RUNTIME;
  const image = process.env.ImageVersion;
  if (!mac || !hex.test(mac) || !image) {
    addSummary(
      `### WebGPU trial\n\nWould run. Missing runner or browser version. Actual macOS result: **${actual}**.\n`
    );
    process.exit(0);
  }
  const imports = await importedFiles(
    process.cwd(),
    [
      'scripts/verify-hosted-play-browser.ts',
      'scripts/verify-hosted-play-stack.ts',
      'scripts/play-local.ts',
      'workers/game/index.ts',
      'workers/publisher/index.ts',
    ],
    /^\/|routeTree\.gen$/,
    'test-results/webgpu-graph'
  );
  const current = fingerprint({
    root: process.cwd(),
    files: parseLsTree(git('ls-tree', '-r', '-z', 'HEAD')),
    platform: [mac, image, nodeVersion(), Bun.version].join('\n'),
    imports: new Set(imports),
  });
  let verdict: string;
  try {
    verdict = compare(current, await passingBaseline(new GitHubRepository(process.env), base));
  } catch {
    verdict = 'Would run. The base record could not be read.';
  }
  addSummary(
    `### WebGPU trial\n\n${verdict} Actual macOS result: **${actual}**.\n\nBase tree: \`${base}\`. Tested tree: \`${head}\`.\n`
  );
  if (actual === 'success') {
    const file = join(required(process.env, 'RUNNER_TEMP'), 'fingerprint.json');
    await Bun.write(file, JSON.stringify({ ...current, tree: head, mac: actual }));
    setOutput('record', recordName(head));
  }
}
