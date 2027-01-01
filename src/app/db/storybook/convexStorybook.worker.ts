/// <reference lib="webworker" />

import { AsyncLocalStorage } from 'node:async_hooks';

import { convexTest } from 'convex-test';
import { createFunctionHandle, getFunctionName, makeFunctionReference } from 'convex/server';
import type { WithoutSystemFields } from 'convex/server';
import { Base64, convexToJson, jsonToConvex } from 'convex/values';
import type { JSONValue, Value } from 'convex/values';

import { api } from '../../../../convex/_generated/api';
import type { Doc, Id, TableNames } from '../../../../convex/_generated/dataModel';
import type { DatabaseWriter, MutationCtx } from '../../../../convex/_generated/server';
import { applicationTriggers } from '../../../../convex/lib/applicationTriggers';
import { insertSeedFaction } from '../../../../convex/lib/factionFamilies';
import schema from '../../../../convex/schema';
import aggregateSchema from '../../../../node_modules/@convex-dev/aggregate/src/component/schema';
import migrationsSchema from '../../../../node_modules/@convex-dev/migrations/src/component/schema';
import rateLimiterSchema from '../../../../node_modules/@convex-dev/rate-limiter/src/component/schema';
import { resolveSeedValue } from '../../../shared/seedReferences';
import { STORYBOOK_NOW } from './protocol';
import type {
  ContextConformanceResult,
  ContextTraceEntry,
  SeedDocument,
  SeedDocumentFor,
  SeedPatchFor,
  RollbackProbeResult,
  SchedulerProbeResult,
  StoryQueryMode,
  WorkerIdentity,
  WorkerRequest,
  WorkerResponse,
  WorkerSocketDelivery,
  WorkerSocketMessage,
} from './protocol';

/*
 * Every sign-in provider is configured, as they are in production, so the pages that offer them show them as available; the values never reach a provider, since no story signs in.
 * Steam needs no secret, only the site its return page lives on.
 */
const STORYBOOK_ENV = {
  AUTH_GOOGLE_ID: 'storybook',
  AUTH_GOOGLE_SECRET: 'storybook',
  AUTH_DISCORD_ID: 'storybook',
  AUTH_DISCORD_SECRET: 'storybook',
  SITE_URL: 'https://storybook.invalid',
};
Object.assign(globalThis, { global: globalThis, process: { env: STORYBOOK_ENV } });
const NativeDate = Date;
/* The story clock: the seeding runs at `STORYBOOK_NOW`, and a reset may open the story some time later, so seeded rows have aged by then. */
let storyNow = STORYBOOK_NOW;
class DeterministicStorybookDate extends NativeDate {
  constructor(
    ...args:
      | []
      | [value: string | number]
      | [
          year: number,
          monthIndex: number,
          date?: number,
          hours?: number,
          minutes?: number,
          seconds?: number,
          ms?: number,
        ]
  ) {
    if (args.length === 0) {
      super(storyNow);
    } else if (args.length === 1) {
      super(args[0]);
    } else {
      super(...args);
    }
  }

  static override now() {
    return storyNow;
  }
}
Object.defineProperty(globalThis, 'Date', {
  configurable: false,
  value: DeterministicStorybookDate,
  writable: false,
});
Object.defineProperty(globalThis, 'fetch', {
  configurable: false,
  value: () => Promise.reject(new Error('Convex Storybook workers cannot make network requests.')),
  writable: false,
});
Object.defineProperty(globalThis, 'Worker', {
  configurable: false,
  value: class DisabledStorybookSubworker {
    constructor() {
      throw new Error('Convex Storybook workers cannot start subworkers.');
    }
  },
  writable: false,
});

const modules = import.meta.glob([
  '../../../../convex/**/*.{ts,js}',
  '!../../../../convex/convex.config.ts',
  '!../../../../convex/**/*.d.ts',
  '!../../../../convex/**/*.test.ts',
  '!../../../../convex/**/*.test.fixture.ts',
  '!../../../../convex/**/*.stories.ts',
]);

const aggregateModules = import.meta.glob([
  '../../../../node_modules/@convex-dev/aggregate/src/component/**/*.{ts,js}',
  '!../../../../node_modules/@convex-dev/aggregate/src/component/convex.config.ts',
  '!../../../../node_modules/@convex-dev/aggregate/src/component/**/*.helpers.ts',
  '!../../../../node_modules/@convex-dev/aggregate/src/component/**/*.test.ts',
]);

const migrationsModules = import.meta.glob([
  '../../../../node_modules/@convex-dev/migrations/src/component/**/*.{ts,js}',
  '!../../../../node_modules/@convex-dev/migrations/src/component/convex.config.ts',
  '!../../../../node_modules/@convex-dev/migrations/src/component/**/*.test.ts',
]);

const rateLimiterModules = import.meta.glob([
  '../../../../node_modules/@convex-dev/rate-limiter/src/component/**/*.{ts,js}',
  '!../../../../node_modules/@convex-dev/rate-limiter/src/component/convex.config.ts',
  '!../../../../node_modules/@convex-dev/rate-limiter/src/component/**/*.test.ts',
]);

type TestWorld = ReturnType<typeof convexTest>;
type World = { test: TestWorld; references: Map<string, string> };
type WorldRequest = Exclude<
  WorkerRequest,
  { operation: 'contextConformance' | 'networkProbe' | 'ping' | 'reset' | 'subworkerProbe' }
>;

async function insertDocument<TableName extends TableNames>(
  db: DatabaseWriter,
  document: SeedDocumentFor<TableName>,
  references: Map<string, string>
): Promise<Id<TableNames>> {
  const value = resolveSeedValue(document.value, references);
  if (document.table === 'factions') {
    return await insertSeedFaction({ db } as MutationCtx, value as Parameters<typeof insertSeedFaction>[1]);
  }
  return await db.insert(document.table, value as WithoutSystemFields<Doc<TableName>>);
}

async function patchDocument<TableName extends TableNames>(
  db: DatabaseWriter,
  document: SeedPatchFor<TableName>,
  references: Map<string, string>
) {
  const id = references.get(document.key);
  if (!id) {
    throw new Error(`Storybook database patch ${document.key} has no matching row.`);
  }
  const value = resolveSeedValue(document.value, references) as Partial<Doc<TableName>>;
  await db.patch(document.table, id as Id<TableName>, value);
}

/**
 * A seeded variant's Faction goes by `<the variant's key>:family`, so a seed patch can change it.
 * The Faction is made with the variant, so no seed row holds it.
 */
async function nameFamily(db: DatabaseWriter, key: string, id: Id<TableNames>, references: Map<string, string>) {
  const familyId = db.normalizeId('factions', id) ? (await db.get('factions', id as Id<'factions'>))?.family_id : null;
  if (familyId) {
    references.set(`${key}:family`, familyId);
  }
}

async function insertSeedRows(db: DatabaseWriter, documents: SeedDocument[], references: Map<string, string>) {
  for (const document of documents) {
    if (document.operation === 'patch') {
      continue;
    }
    const id = await insertDocument(db, document, references);
    if (document.key) {
      references.set(document.key, id);
      await nameFamily(db, document.key, id, references);
    }
  }
}

async function applySeedPatches(db: DatabaseWriter, documents: SeedDocument[], references: Map<string, string>) {
  for (const document of documents) {
    if (document.operation === 'patch') {
      await patchDocument(db, document, references);
    }
  }
}

async function insertDocuments(world: World, documents: SeedDocument[], delay = 0) {
  await new Promise((resolve) => setTimeout(resolve, delay));
  await world.test.run(async (ctx) => {
    /* Seeds write through the application's triggers, so every read model a real write keeps is derived the same way here. */
    const wrapped = applicationTriggers.wrapDB(ctx as unknown as MutationCtx);
    await insertSeedRows(wrapped.db, documents, world.references);
    await applySeedPatches(wrapped.db, documents, world.references);
  });
}

async function createWorld(seed: SeedDocument[]): Promise<World> {
  const world = { test: convexTest(schema, modules), references: new Map<string, string>() };
  world.test.registerComponent('statistics', aggregateSchema, aggregateModules);
  world.test.registerComponent('profileActivity', aggregateSchema, aggregateModules);
  world.test.registerComponent('profileDiscovery', aggregateSchema, aggregateModules);
  world.test.registerComponent('catalogueOrder', aggregateSchema, aggregateModules);
  world.test.registerComponent('publicationQueue', aggregateSchema, aggregateModules);
  world.test.registerComponent('migrations', migrationsSchema, migrationsModules);
  world.test.registerComponent('rateLimiter', rateLimiterSchema, rateLimiterModules);
  await insertDocuments(world, seed);
  return world;
}

function clientFor(world: World, identity?: WorkerIdentity) {
  if (!identity) {
    return world.test;
  }
  const subject = world.references.get(identity.subjectKey);
  if (!subject) {
    throw new Error(`Unknown identity seed reference: ${identity.subjectKey}`);
  }
  if (identity.sessionKey) {
    const session = world.references.get(identity.sessionKey);
    if (!session) {
      throw new Error(`Unknown session seed reference: ${identity.sessionKey}`);
    }
    return world.test.withIdentity({ subject: `${subject}|${session}`, name: identity.name });
  }
  return world.test.withIdentity({ subject, name: identity.name });
}

async function queryWorld(world: World, name: string, args: unknown, identity?: WorkerIdentity) {
  const query = makeFunctionReference<'query', Record<string, unknown>, unknown>(name);
  return await clientFor(world, identity).query(query, args as Record<string, unknown>);
}

async function mutateWorld(world: World, name: string, args: unknown, identity?: WorkerIdentity) {
  const mutation = makeFunctionReference<'mutation', Record<string, unknown>, unknown>(name);
  return await clientFor(world, identity).mutation(mutation, args as Record<string, unknown>);
}

async function runNetworkProbe() {
  try {
    await fetch('https://example.com');
    throw new Error('The worker unexpectedly completed a network request.');
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function runSubworkerProbe() {
  try {
    const worker = new Worker(new URL('./protocol.ts', import.meta.url), { type: 'module' });
    worker.terminate();
    return 'The Convex Storybook worker started a subworker.';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

async function runHttpProbe(world: World) {
  const response = await world.test.fetch('/asset-publishing/render', {
    headers: { Authorization: 'Bearer missing-story-job' },
  });
  return { body: await response.json(), status: response.status };
}

async function runSchedulerProbe(world: World): Promise<SchedulerProbeResult> {
  await mutateWorld(world, 'statistics:rebuild', {});
  await world.test.finishAllScheduledFunctions(() => undefined);
  const after = (await queryWorld(world, 'statistics:getGlobalTotals', {})) as SchedulerProbeResult['after'];
  return { after };
}

async function runRollbackProbe(): Promise<RollbackProbeResult> {
  const isolated = await createWorld([]);
  let error = '';
  try {
    await isolated.test.run(async (ctx) => {
      await ctx.db.insert('users', { name: 'This user must roll back' });
      throw new Error('Intentional rollback probe');
    });
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  }
  const usersAfterFailure = await isolated.test.run(async (ctx) => (await ctx.db.query('users').collect()).length);
  return { error, usersAfterFailure };
}

type ExplicitFrame = Readonly<{
  auth: string | null;
  componentPath: string;
  depth: number;
  udfPath: string;
  world: string;
}>;

function delay(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

function nextMessage() {
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port2.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port1.postMessage(null);
  });
}

function traceContext(trace: ContextTraceEntry[], step: string, expected: string, actual?: string) {
  trace.push({ actual: actual ?? null, expected, step });
}

async function runAmbientContextBaseline() {
  const context = new AsyncLocalStorage<string>();
  const trace: ContextTraceEntry[] = [];
  const component = async (name: string, milliseconds: number) => {
    return await context.run(name, async () => {
      traceContext(trace, `${name}:start`, name, context.getStore());
      await delay(milliseconds);
      traceContext(trace, `${name}:resume`, name, context.getStore());
      return context.getStore() ?? null;
    });
  };

  await context.run('root', async () => {
    await Promise.all([component('statistics', 5), component('profileDiscovery', 15)]);
    traceContext(trace, 'root:after', 'root', context.getStore());
  });
  return { mismatches: trace.filter(({ actual, expected }) => actual !== expected).length, trace };
}

function childFrame(parent: ExplicitFrame, componentPath: string, udfPath: string): ExplicitFrame {
  return Object.freeze({
    auth: componentPath === parent.componentPath ? parent.auth : null,
    componentPath,
    depth: parent.depth + 1,
    udfPath,
    world: parent.world,
  });
}

async function resumeExplicitFrame(frame: ExplicitFrame, milliseconds: number) {
  await Promise.resolve();
  await delay(milliseconds);
  await nextMessage();
  await import('./protocol');
  return frame;
}

async function runExplicitFrameBaseline() {
  let mismatches = 0;
  const iterations = 100;
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const root = Object.freeze({
      auth: `identity-${iteration}`,
      componentPath: '',
      depth: 0,
      udfPath: 'root:probe',
      world: `world-${iteration}`,
    });
    const statistics = childFrame(root, 'statistics', 'public:probe');
    const discovery = childFrame(root, 'profileDiscovery', 'public:probe');
    const [statisticsAfter, discoveryAfter] = await Promise.all([
      resumeExplicitFrame(statistics, iteration % 3),
      resumeExplicitFrame(discovery, (iteration + 1) % 3),
    ]);
    const returnedRoot = await resumeExplicitFrame(root, iteration % 2);
    const expected = [statistics, discovery, root];
    const actual = [statisticsAfter, discoveryAfter, returnedRoot];
    mismatches += actual.filter((frame, index) => frame !== expected[index]).length;
    const expectedAuth = [null, null, root.auth];
    const actualAuth = [statisticsAfter.auth, discoveryAfter.auth, returnedRoot.auth];
    mismatches += Number(actualAuth.some((auth, index) => auth !== expectedAuth[index]));
  }
  return {
    iterations,
    mismatches,
    sources: ['native promise', 'setTimeout', 'MessageChannel', 'dynamic import'],
  };
}

async function runConvexHelperGate() {
  const reference = makeFunctionReference<'query'>('rulesets:catalogue');
  try {
    const helperWorld = await createWorld([]);
    const handle = await helperWorld.test.run(async () => {
      await Promise.resolve();
      return await createFunctionHandle(reference);
    });
    return {
      error: '',
      handle,
      status: 'supported' as const,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      handle: null,
      status: 'blocked' as const,
    };
  }
}

async function runContextConformance(): Promise<ContextConformanceResult> {
  const dateParts = [2020, 4, 3, 2, 1, 0, 9] as const;
  return {
    date: {
      deterministicDefault: new Date().getTime() === STORYBOOK_NOW,
      multiArgumentMatchesNative: new Date(...dateParts).getTime() === new NativeDate(...dateParts).getTime(),
    },
    ambient: await runAmbientContextBaseline(),
    explicit: await runExplicitFrameBaseline(),
    convexHelper: await runConvexHelperGate(),
  };
}

let world = createWorld([]);
const unhandledRequest = Symbol('unhandledRequest');

/* Resolves to `unhandledRequest` when the operation is not a lifecycle one, so the caller can try the next handler. */
async function handleLifecycleRequest(request: WorkerRequest): Promise<unknown> {
  if (request.operation === 'ping') {
    return null;
  }
  if (request.operation === 'reset') {
    /* The opt-in resets with each world; other stories keep Discord disabled and this worker still rejects every network call. */
    Object.assign(globalThis, {
      process: {
        env: {
          ...STORYBOOK_ENV,
          ...(request.discordVoice
            ? {
                DISCORD_BOT_TOKEN: 'storybook-only',
                DISCORD_GUILD_ID: '100',
                DISCORD_GAMES_CATEGORY_IDS: '200',
              }
            : {}),
        },
      },
    });
    storyNow = STORYBOOK_NOW;
    completedMutations.clear();
    world = createWorld(request.seed);
    await world;
    storyNow = STORYBOOK_NOW + (request.elapsedMs ?? 0);
    /* A story that reseeds its own database keeps its page open: every subscription answers afresh from the new rows. */
    for (const connection of connections.values()) {
      for (const subscription of connection.queries.values()) {
        subscription.lastAnswer = undefined;
        subscription.endCursor = undefined;
      }
    }
    ts += 1;
    await refreshAll();
    return null;
  }
  if (request.operation === 'networkProbe') {
    return await runNetworkProbe();
  }
  if (request.operation === 'subworkerProbe') {
    return runSubworkerProbe();
  }
  if (request.operation === 'contextConformance') {
    return await runContextConformance();
  }
  return unhandledRequest;
}

async function handleWorldRequest(request: WorldRequest, currentWorld: World): Promise<unknown> {
  if (request.operation === 'httpProbe') {
    return await runHttpProbe(currentWorld);
  }
  if (request.operation === 'schedulerProbe') {
    return await runSchedulerProbe(currentWorld);
  }
  if (request.operation === 'rollbackProbe') {
    return await runRollbackProbe();
  }
  if (request.operation === 'action') {
    const action = makeFunctionReference<'action', Record<string, unknown>, unknown>(request.name);
    return await clientFor(currentWorld, request.identity).action(action, request.args as Record<string, unknown>);
  }
  if (request.operation === 'mutation') {
    return await mutateWorld(currentWorld, request.name, request.args, request.identity);
  }
  if (request.operation === 'resolve') {
    return resolveSeedValue(request.reference, currentWorld.references);
  }
  return await queryWorld(currentWorld, request.name, request.args, request.identity);
}

async function handleRequest(request: WorkerRequest): Promise<unknown> {
  const lifecycleResult = await handleLifecycleRequest(request);
  if (lifecycleResult !== unhandledRequest) {
    return lifecycleResult;
  }
  /* The scheduler probe runs scheduled functions, so it writes too. */
  if (request.operation !== 'mutation' && request.operation !== 'action' && request.operation !== 'schedulerProbe') {
    return await handleWorldRequest(request as WorldRequest, await world);
  }
  /* A write from a loader or a story's own call reaches every open client too, as a deployment pushes it. */
  try {
    return await handleWorldRequest(request, await world);
  } finally {
    ts += 1;
    await refreshAll();
  }
}

/* By name, not instanceof: the function code and this module may hold different copies of convex/values. */
function isConvexError(error: unknown): error is Error & { data: Value } {
  return error instanceof Error && error.name === 'ConvexError' && 'data' in error;
}

/*
 * The sync protocol, as a deployment speaks it over its WebSocket, so a story's real ConvexReactClient and Convex's own hooks run unchanged:
 * subscriptions, their updates after every write, mutations that resolve once their results are in, auth, and paginated queries.
 */

/** The commit timestamp. Every write moves it on, and every Transition ends at it. */
let ts = 1;

type Subscription = {
  udfPath: string;
  args: JSONValue;
  /** Pins a page's end once it is first read, so pages stay gapless as rows come and go, as the deployment's journal keeps them. */
  endCursor?: string;
  lastAnswer?: string;
};

type Connection = {
  id: number;
  /** The client's session, which outlives a reconnect: a mutation it sends again is answered from `completedMutations`. */
  sessionId: string | null;
  mode: StoryQueryMode;
  version: { querySet: number; identity: number; ts: number };
  queries: Map<number, Subscription>;
  identity: WorkerIdentity | undefined;
};

const connections = new Map<number, Connection>();

/* A reconnecting client sends again every mutation it has not seen commit, as it would to a deployment, which runs each once. */
const completedMutations = new Map<string, Map<number, Record<string, unknown>>>();

function encodeTs(value: number): string {
  const bytes = new Uint8Array(8);
  let rest = BigInt(value);
  for (let index = 0; index < 8; index += 1) {
    bytes[index] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return Base64.fromByteArray(bytes);
}

function sendFrame(connection: Connection, message: Record<string, unknown>) {
  self.postMessage({ socket: connection.id, data: JSON.stringify(message) } satisfies WorkerSocketDelivery);
}

/** The story client's token is an unsigned JWT whose payload is the story's identity. */
function identityFromToken(token: string): WorkerIdentity {
  const payload = token.split('.')[1];
  if (!payload) {
    throw new Error('The story token is not a JWT.');
  }
  const bytes = Uint8Array.from(atob(payload.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
  const identity = JSON.parse(new TextDecoder().decode(bytes)) as WorkerIdentity;
  if (typeof identity.subjectKey !== 'string') {
    throw new Error('The story token names no identity.');
  }
  return identity;
}

const moduleLoaders = new Map(Object.entries(modules));

/** A client reaches public functions only, as on a deployment. */
async function assertPublic(udfPath: string) {
  const [modulePath, exportName = 'default'] = udfPath.split(':');
  /* Looked up in a Map, not on an object: the path comes from the client, so a name such as `__proto__` must not reach a loader or an export. */
  const loader =
    moduleLoaders.get(`../../../../convex/${modulePath}.ts`) ??
    moduleLoaders.get(`../../../../convex/${modulePath}.js`);
  const module =
    typeof loader === 'function' ? new Map(Object.entries((await loader()) as Record<string, unknown>)) : undefined;
  const exported = module?.get(exportName);
  if (typeof exported !== 'function' || !(exported as { isPublic?: boolean }).isPublic) {
    throw new Error(`Could not find public function for '${udfPath}'.`);
  }
}

async function runFromClient(
  kind: 'query' | 'mutation' | 'action',
  udfPath: string,
  args: Record<string, unknown>,
  identity: WorkerIdentity | undefined
) {
  await assertPublic(udfPath);
  const client = clientFor(await world, identity);
  if (kind === 'query') {
    return await client.query(makeFunctionReference<'query', Record<string, unknown>, unknown>(udfPath), args);
  }
  if (kind === 'mutation') {
    return await client.mutation(makeFunctionReference<'mutation', Record<string, unknown>, unknown>(udfPath), args);
  }
  return await client.action(makeFunctionReference<'action', Record<string, unknown>, unknown>(udfPath), args);
}

function describeError(error: unknown): { message: string; data?: JSONValue } {
  if (isConvexError(error)) {
    return { message: `ConvexError: ${error.message}`, data: convexToJson(error.data) };
  }
  return { message: error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
}

const NEVER_ANSWERED = Symbol('neverAnswered');

/** The query as the story's mode answers it: most run as they are, and a story may hold or stand in for a few. */
async function answer(connection: Connection, subscription: Subscription, args: Record<string, unknown>) {
  if (
    connection.mode === 'neverAnswers' &&
    subscription.udfPath !== getFunctionName(api.profiles.session) &&
    !('paginationOpts' in args)
  ) {
    return NEVER_ANSWERED;
  }
  if (connection.mode === 'seatFactionsResolve' && subscription.udfPath === getFunctionName(api.factions.pageSlug)) {
    const { id } = args as { id: string };
    const holder = await runFromClient(
      'query',
      getFunctionName(api.factions.slugTaken),
      { slug: id },
      connection.identity
    );
    return holder === 'live' ? id : null;
  }
  return await runFromClient('query', subscription.udfPath, args, connection.identity);
}

function argsWithPinnedEnd(subscription: Subscription) {
  const args = jsonToConvex(subscription.args) as Record<string, unknown>;
  const paginationOpts = args.paginationOpts as Record<string, unknown> | undefined;
  if (subscription.endCursor && paginationOpts && paginationOpts.endCursor === undefined) {
    return { ...args, paginationOpts: { ...paginationOpts, endCursor: subscription.endCursor } };
  }
  return args;
}

type Page = { page: unknown[]; continueCursor: string; isDone: boolean };

function isPage(value: unknown): value is Page {
  const page = value as Partial<Page> | null;
  return !!page && Array.isArray(page.page) && typeof page.continueCursor === 'string';
}

/**
 * A page keeps the range it first read, as a deployment's journal keeps it: its end is pinned at the cursor it first reported, or, for a page that read to the end, at the end itself ('_end_cursor'), so it grows with new rows rather than pushing them onto the next page.
 * A pinned row that is deleted still ends the range: convex-test then reports the page as done, so the pinned end stands in for it.
 */
function keepPageEnd(subscription: Subscription, value: unknown) {
  if (!isPage(value)) {
    return value;
  }
  if (!subscription.endCursor) {
    subscription.endCursor = value.continueCursor;
    return value;
  }
  if (subscription.endCursor !== '_end_cursor' && value.continueCursor !== subscription.endCursor) {
    return { ...value, continueCursor: subscription.endCursor, isDone: false };
  }
  return value;
}

function journalEnd(journal: unknown): string | undefined {
  if (typeof journal !== 'string') {
    return undefined;
  }
  try {
    const { endCursor } = JSON.parse(journal) as { endCursor?: unknown };
    return typeof endCursor === 'string' ? endCursor : undefined;
  } catch {
    return undefined;
  }
}

/** Runs one subscribed query and returns its modification, or null when its answer has not changed. */
async function evaluate(connection: Connection, queryId: number, subscription: Subscription) {
  let modification: Record<string, unknown>;
  let fingerprint: string;
  try {
    const value = await answer(connection, subscription, argsWithPinnedEnd(subscription));
    if (value === NEVER_ANSWERED) {
      return null;
    }
    const result = keepPageEnd(subscription, value);
    const json = convexToJson(result as Value);
    fingerprint = JSON.stringify(json);
    modification = {
      type: 'QueryUpdated',
      queryId,
      value: json,
      logLines: [],
      journal: subscription.endCursor ? JSON.stringify({ endCursor: subscription.endCursor }) : null,
    };
  } catch (error) {
    const { message, data } = describeError(error);
    fingerprint = `error:${message}:${JSON.stringify(data ?? null)}`;
    modification = {
      type: 'QueryFailed',
      queryId,
      errorMessage: message,
      logLines: [],
      journal: null,
      ...(data === undefined ? {} : { errorData: data }),
    };
  }
  if (fingerprint === subscription.lastAnswer) {
    return null;
  }
  subscription.lastAnswer = fingerprint;
  return modification;
}

function transition(
  connection: Connection,
  modifications: Array<Record<string, unknown> | null>,
  next: Partial<Connection['version']> = {},
  always = false
) {
  const changed = modifications.filter((modification) => modification !== null);
  const endVersion = { ...connection.version, ts, ...next };
  if (!always && changed.length === 0 && endVersion.ts === connection.version.ts) {
    return;
  }
  const encode = (version: Connection['version']) => ({ ...version, ts: encodeTs(version.ts) });
  sendFrame(connection, {
    type: 'Transition',
    startVersion: encode(connection.version),
    endVersion: encode(endVersion),
    modifications: changed,
  });
  connection.version = endVersion;
}

async function evaluateAll(connection: Connection) {
  const modifications = [];
  for (const [queryId, subscription] of connection.queries) {
    modifications.push(await evaluate(connection, queryId, subscription));
  }
  return modifications;
}

/** After a write, every open client hears the new answers in one Transition. */
async function refreshAll() {
  for (const connection of connections.values()) {
    transition(connection, await evaluateAll(connection));
  }
}

type ClientMessage =
  | { type: 'Connect'; sessionId: string }
  | {
      type: 'ModifyQuerySet';
      baseVersion: number;
      newVersion: number;
      modifications: Array<
        | { type: 'Add'; queryId: number; udfPath: string; args: JSONValue[]; journal?: string }
        | { type: 'Remove'; queryId: number }
      >;
    }
  | { type: 'Authenticate'; tokenType: 'User' | 'None' | 'Admin'; value?: string; baseVersion: number }
  | { type: 'Mutation' | 'Action'; requestId: number; udfPath: string; args: JSONValue[] }
  | { type: 'Event' };

async function respond(connection: Connection, message: Extract<ClientMessage, { type: 'Mutation' | 'Action' }>) {
  const kind = message.type === 'Mutation' ? 'mutation' : 'action';
  const responseType = message.type === 'Mutation' ? 'MutationResponse' : 'ActionResponse';
  const completed = connection.sessionId === null ? undefined : completedMutations.get(connection.sessionId);
  const earlier = kind === 'mutation' ? completed?.get(message.requestId) : undefined;
  if (earlier) {
    sendFrame(connection, earlier);
    /* Always: the client settles a replayed mutation only on the Transition after it, even at an unchanged timestamp. */
    transition(connection, [], {}, true);
    return;
  }
  let response: Record<string, unknown>;
  try {
    const args = jsonToConvex(message.args[0] ?? {}) as Record<string, unknown>;
    const result = await runFromClient(kind, message.udfPath, args, connection.identity);
    ts += 1;
    response = {
      type: responseType,
      requestId: message.requestId,
      success: true,
      result: convexToJson(result as Value),
      logLines: [],
      ...(kind === 'mutation' ? { ts: encodeTs(ts) } : {}),
    };
  } catch (error) {
    ts += 1;
    const { message: text, data } = describeError(error);
    response = {
      type: responseType,
      requestId: message.requestId,
      success: false,
      result: text,
      logLines: [],
      ...(data === undefined ? {} : { errorData: data }),
    };
  }
  if (kind === 'mutation') {
    if (completed) {
      completed.set(message.requestId, response);
    }
    /* A mutation resolves once the Transition after its response reaches its timestamp, with its new answers. */
    sendFrame(connection, response);
    await refreshAll();
    return;
  }
  /* An action resolves on its response, so the answers its writes changed go first, as a deployment has pushed them by then. */
  await refreshAll();
  sendFrame(connection, response);
}

function handleConnect(connection: Connection, sessionId: string) {
  connection.sessionId = sessionId;
  if (!completedMutations.has(sessionId)) {
    completedMutations.set(sessionId, new Map());
  }
}

async function handleModifyQuerySet(
  connection: Connection,
  message: Extract<ClientMessage, { type: 'ModifyQuerySet' }>
) {
  if (message.baseVersion !== connection.version.querySet) {
    sendFrame(connection, { type: 'FatalError', error: `Query set version ${message.baseVersion} is out of step.` });
    return;
  }
  const modifications = [];
  for (const change of message.modifications) {
    if (change.type === 'Remove') {
      connection.queries.delete(change.queryId);
      modifications.push({ type: 'QueryRemoved', queryId: change.queryId });
      continue;
    }
    /* A client that reconnects resends each page's journal, so the page keeps the range it had. */
    const subscription: Subscription = {
      udfPath: change.udfPath,
      args: change.args[0] ?? {},
      endCursor: journalEnd(change.journal),
    };
    connection.queries.set(change.queryId, subscription);
    modifications.push(await evaluate(connection, change.queryId, subscription));
  }
  transition(connection, modifications, { querySet: message.newVersion }, true);
}

async function handleAuthenticate(connection: Connection, message: Extract<ClientMessage, { type: 'Authenticate' }>) {
  try {
    const identity = message.tokenType === 'User' && message.value ? identityFromToken(message.value) : undefined;
    clientFor(await world, identity);
    connection.identity = identity;
  } catch (error) {
    /* A deployment drops the refused identity too; the client reconnects and signs in again. */
    connection.identity = undefined;
    sendFrame(connection, {
      type: 'AuthError',
      error: describeError(error).message,
      baseVersion: message.baseVersion,
      authUpdateAttempted: true,
    });
    return;
  }
  for (const subscription of connection.queries.values()) {
    subscription.lastAnswer = undefined;
  }
  transition(connection, await evaluateAll(connection), { identity: message.baseVersion + 1 }, true);
}

async function handleClientMessage(connection: Connection, message: ClientMessage) {
  switch (message.type) {
    case 'Connect':
      return handleConnect(connection, message.sessionId);
    case 'ModifyQuerySet':
      return await handleModifyQuerySet(connection, message);
    case 'Authenticate':
      return await handleAuthenticate(connection, message);
    case 'Mutation':
    case 'Action':
      return await respond(connection, message);
    default:
      return undefined;
  }
}

function handleSocketMessage(message: WorkerSocketMessage): Promise<void> | void {
  if (message.operation === 'socketOpen') {
    connections.set(message.connection, {
      id: message.connection,
      sessionId: null,
      mode: message.mode,
      version: { querySet: 0, identity: 0, ts: 0 },
      queries: new Map(),
      identity: undefined,
    });
    return;
  }
  if (message.operation === 'socketClose') {
    connections.delete(message.connection);
    return;
  }
  const connection = connections.get(message.connection);
  if (connection) {
    return (async () => handleClientMessage(connection, JSON.parse(message.data) as ClientMessage))().catch(
      (error: unknown) => {
        /* A message the server could not handle ends the connection, so the client reconnects and sends its open calls again instead of waiting on them. */
        console.error('[convex storybook worker]', error);
        sendFrame(connection, { type: 'FatalError', error: describeError(error).message });
      }
    );
  }
  return undefined;
}

let lane = Promise.resolve();

/* One message at a time: a write and the answers it changes never interleave with another client's. */
function enqueue(task: () => Promise<void> | void) {
  lane = lane.then(task).catch((error: unknown) => console.error('[convex storybook worker]', error));
}

/*
 * convex-test runs scheduled functions on timers. Once one has fired, wait for the functions it started and push their results,
 * as a deployment would once a scheduled mutation commits.
 */
/* Every timer in this worker goes through the wrapper, but only a timer that changed something shows: a refresh that finds the same answers sends nothing. */
const nativeSetTimeout = globalThis.setTimeout;
let refreshQueued = false;
globalThis.setTimeout = ((callback: (...args: unknown[]) => void, milliseconds?: number, ...args: unknown[]) =>
  nativeSetTimeout(() => {
    try {
      callback(...args);
    } finally {
      queueScheduledRefresh();
    }
  }, milliseconds)) as typeof setTimeout;

function queueScheduledRefresh() {
  if (connections.size > 0 && !refreshQueued) {
    refreshQueued = true;
    enqueue(async () => {
      refreshQueued = false;
      /* Bounded, so a scheduled function that never settles, or keeps rescheduling itself, cannot hold up every later message. */
      const current = await world;
      await Promise.race([
        current.test.finishInProgressScheduledFunctions(),
        new Promise((resolve) => nativeSetTimeout(resolve, 1000)),
      ]);
      ts += 1;
      await refreshAll();
    });
  }
}

/* The client reconnects after a minute without a word from its server. */
setInterval(() => {
  for (const connection of connections.values()) {
    sendFrame(connection, { type: 'Ping' });
  }
}, 20_000);

self.addEventListener('message', (event: MessageEvent<WorkerRequest | WorkerSocketMessage>) => {
  if (event.origin && event.origin !== self.location.origin) {
    return;
  }
  const request = event.data;
  if (!('id' in request)) {
    enqueue(() => handleSocketMessage(request));
    return;
  }
  enqueue(async () => {
    let response: WorkerResponse;
    try {
      response = { id: request.id, ok: true, result: await handleRequest(request) };
    } catch (error) {
      response = {
        id: request.id,
        ok: false,
        error: error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error),
        ...(isConvexError(error) ? { convexErrorData: convexToJson(error.data) } : {}),
      };
    }
    try {
      self.postMessage(response);
    } catch (error) {
      /* A result the browser cannot clone must still answer, or the caller waits forever. */
      self.postMessage({ id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
});
