/*
 * What a workflow step written in TypeScript needs from GitHub: a typed REST client and the runner's output files.
 * It imports no packages at run time (the types are erased), so a job can run it with Bun alone and no dependency install.
 * Such a job passes `--no-install`, because Bun would otherwise download a package that a later change imports, past the lockfile.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Endpoints } from '@octokit/types';

import { describeError, retryTransient, TransientError } from '../retry-transient';

type Route = Extract<keyof Endpoints, `${string} /repos/{owner}/{repo}${string}`>;
type Parameters<R extends Route> = Omit<Endpoints[R]['parameters'], 'owner' | 'repo'>;
type Data<R extends Route> = Endpoints[R]['response']['data'];
export type Request = (url: string, init: RequestInit) => Promise<Response>;
export type Environment = Readonly<Record<string, string | undefined>>;

export class GitHubError extends Error {
  readonly status: number;

  constructor(route: string, status: number, detail: string) {
    super(`${route} answered HTTP ${status}: ${detail}`);
    this.name = 'GitHubError';
    this.status = status;
  }
}

/** A value a workflow step must pass; an unset or empty one fails with its name, since YAML cannot type it. */
export function required(env: Environment, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set`);
  }
  return value;
}

/** A path or query value as text; a missing or nested one would otherwise reach GitHub as `undefined` or `[object Object]`. */
function plain(name: string, value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  throw new Error(`${name} must be a plain value`);
}

function unzip(args: readonly string[]): string {
  const run = spawnSync('unzip', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (run.status !== 0) {
    throw new Error(`unzip ${args.join(' ')} failed: ${run.error?.message ?? run.stderr.trim()}`);
  }
  return run.stdout;
}

/** GitHub's REST API for the repository the workflow runs in, which fills every route's owner and repo. */
export class GitHubRepository {
  readonly name: string;
  readonly #api: string;
  readonly #token: string;
  readonly #request: Request;
  readonly #retryDelaysMs: readonly number[];

  constructor(env: Environment, request: Request = fetch, retryDelaysMs: readonly number[] = [1000, 4000]) {
    this.name = required(env, 'GITHUB_REPOSITORY');
    this.#token = required(env, 'GITHUB_TOKEN');
    this.#api = env.GITHUB_API_URL ?? 'https://api.github.com';
    this.#request = request;
    this.#retryDelaysMs = retryDelaysMs;
  }

  /** Calls one documented route: the route types its parameters and its answer. Any answer but a 2xx throws. */
  async call<R extends Route>(route: R, parameters: Parameters<R>): Promise<Data<R>> {
    return (await this.#send(route, parameters)).json() as Promise<Data<R>>;
  }

  /**
   * Reads a list route page by page, only as far as the caller iterates.
   * @yields One page's answer.
   */
  async *pages<R extends Route>(route: R, parameters: Parameters<R>): AsyncGenerator<Data<R>> {
    for (let page = 1, more = true; more; page += 1) {
      const response = await this.#send(route, { per_page: 100, ...parameters, page });
      more = response.headers.get('link')?.includes('rel="next"') ?? false;
      yield (await response.json()) as Data<R>;
    }
  }

  /** One file of this repository at a commit, as text. */
  async rawFile(file: string, ref: string): Promise<string> {
    const route = 'GET /repos/{owner}/{repo}/contents/{path}';
    return (await this.#send(route, { path: file, ref }, { accept: 'application/vnd.github.raw' })).text();
  }

  /** One file of a workflow artifact, as text. */
  async artifactFile(artifact: number, file: string): Promise<string> {
    return this.#withArchive(artifact, (zip) => unzip(['-p', zip, file]));
  }

  /** Unpacks a whole workflow artifact into a directory, over the files already there. */
  async unpackArtifact(artifact: number, directory: string): Promise<void> {
    await this.#withArchive(artifact, (zip) => unzip(['-o', '-q', zip, '-d', directory]));
  }

  async #withArchive<T>(artifact: number, use: (zip: string) => T): Promise<T> {
    const route = 'GET /repos/{owner}/{repo}/actions/artifacts/{artifact_id}/{archive_format}';
    /* GitHub redirects to a signed storage URL, which must not receive the token. */
    const redirect = await this.#send(route, { artifact_id: artifact, archive_format: 'zip' }, { redirect: 302 });
    const location = redirect.headers.get('location');
    if (!location) {
      throw new Error(`Artifact ${artifact} has no download address`);
    }
    const archive = await this.#request(location, { signal: AbortSignal.timeout(60_000) });
    if (!archive.ok) {
      throw new Error(`Downloading artifact ${artifact} answered HTTP ${archive.status}`);
    }
    const directory = mkdtempSync(path.join(tmpdir(), 'artifact-'));
    try {
      const zip = path.join(directory, 'artifact.zip');
      writeFileSync(zip, new Uint8Array(await archive.arrayBuffer()));
      return use(zip);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  /** Sends one request; a read is retried while GitHub is unreachable, and a write is not, since it may have arrived. */
  async #send(route: string, parameters: object, options: { accept?: string; redirect?: 302 } = {}): Promise<Response> {
    const [method = '', template = ''] = route.split(' ');
    const [owner = '', repo = ''] = this.name.split('/');
    const rest = new Map<string, unknown>(Object.entries({ ...parameters, owner, repo }));
    const pathname = template.replaceAll(/\{(\w+)\}/g, (_, name: string) => {
      const value = rest.get(name);
      rest.delete(name);
      const encoded = encodeURIComponent(plain(name, value));
      /* A file's path keeps its slashes. */
      return name === 'path' ? encoded.replaceAll('%2F', '/') : encoded;
    });
    rest.delete('owner');
    rest.delete('repo');
    const url = new URL(`${this.#api}${pathname}`);
    if (method === 'GET') {
      for (const [name, value] of rest) {
        if (value !== undefined) {
          url.searchParams.set(name, plain(name, value));
        }
      }
    }
    const attempt = async () => {
      const response = await this.#request(url.href, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(30_000),
        headers: {
          Accept: options.accept ?? 'application/vnd.github+json',
          Authorization: `Bearer ${this.#token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: method === 'GET' ? undefined : JSON.stringify(Object.fromEntries(rest)),
      }).catch((error: unknown) => {
        throw new TransientError(describeError(error));
      });
      if (response.status === 429 || response.status >= 500) {
        throw new TransientError(`HTTP ${response.status}`);
      }
      return response;
    };
    const response = await retryTransient(attempt, {
      subject: route,
      delaysMs: method === 'GET' ? this.#retryDelaysMs : [],
    });
    if (!response.ok && response.status !== options.redirect) {
      throw new GitHubError(route, response.status, (await response.text()).slice(0, 500));
    }
    return response;
  }
}

function writeCommand(file: 'GITHUB_OUTPUT' | 'GITHUB_ENV', name: string, value: string | number | boolean): void {
  const line = `${name}=${value}`;
  if (/[\r\n]/.test(line)) {
    throw new Error(`${name} must be one line`);
  }
  const target = process.env[file];
  if (target) {
    appendFileSync(target, `${line}\n`);
  } else {
    console.log(line);
  }
}

/** Sets one output of the running step; a local run prints it instead. */
export function setOutput(name: string, value: string | number | boolean): void {
  writeCommand('GITHUB_OUTPUT', name, value);
}

/** Sets a variable for the job's later steps; a local run prints it instead. */
export function setVariable(name: string, value: string | boolean): void {
  writeCommand('GITHUB_ENV', name, value);
}

/** Adds Markdown to the running step's summary page; a local run prints it instead. */
export function addSummary(markdown: string): void {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  } else {
    console.log(markdown);
  }
}
