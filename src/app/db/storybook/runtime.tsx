import { getFunctionName } from 'convex/server';
import type { FunctionArgs, FunctionReference, FunctionReference_future, FunctionReturnType } from 'convex/server';
import { ConvexError, jsonToConvex } from 'convex/values';

import { api } from '../../../../convex/_generated/api';
import type {
  ContextConformanceResult,
  RollbackProbeResult,
  SchedulerProbeResult,
  SeedDocument,
  WorkerIdentity,
  WorkerRequest,
  WorkerResponse,
  SeedReference,
} from './protocol';

type WithoutId<Request> = Request extends unknown ? Omit<Request, 'id'> : never;
type WorkerRequestPayload = WithoutId<WorkerRequest>;

/** The worker itself. Stories never hold one directly, so a pooled worker can serve the next story without the last one reaching it. */
export class ConvexStorybookWorker {
  private readonly worker = new Worker(new URL('./convexStorybook.worker.ts', import.meta.url), { type: 'module' });
  private readonly pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private nextId = 1;
  /** False once the worker crashed or stopped, so it is never handed to another story. */
  healthy = true;

  constructor() {
    this.worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) {
        return;
      }
      this.pending.delete(response.id);
      if (response.ok) {
        pending.resolve(response.result);
      } else {
        pending.reject(
          response.convexErrorData === undefined
            ? new Error(response.error)
            : new ConvexError(jsonToConvex(response.convexErrorData))
        );
      }
    });
    this.worker.addEventListener('error', (event) => {
      this.healthy = false;
      this.rejectPending(new Error(event.message));
    });
  }

  async request(request: WorkerRequestPayload): Promise<unknown> {
    if (!this.healthy) {
      throw new Error('The Convex Storybook worker stopped.');
    }
    const id = this.nextId;
    this.nextId += 1;
    return await new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...request, id } satisfies WorkerRequest);
    });
  }

  terminate() {
    this.healthy = false;
    this.worker.terminate();
    this.rejectPending(new Error('The Convex Storybook worker stopped.'));
  }

  private rejectPending(error: Error) {
    for (const pending of this.pending.values()) {
      pending.reject(error);
    }
    this.pending.clear();
  }
}

/** One story's session on a worker. Once retired it refuses every call, so a late handler from a finished story cannot write into the next story's database. */
export class ConvexStorybookWorkerClient {
  private readonly listeners = new Set<() => void>();
  private revision = 0;
  private retired = false;

  constructor(private readonly worker = new ConvexStorybookWorker()) {}

  query = async <Query extends FunctionReference<'query'> | FunctionReference_future<'query'>>(
    fn: Query,
    args: FunctionArgs<Query>,
    identity?: WorkerIdentity
  ): Promise<FunctionReturnType<Query>> => {
    return (await this.request({
      operation: 'query',
      name: getFunctionName(fn),
      args,
      identity,
    })) as FunctionReturnType<Query>;
  };

  mutation = async <Mutation extends FunctionReference<'mutation'> | FunctionReference_future<'mutation'>>(
    fn: Mutation,
    args: FunctionArgs<Mutation>,
    identity?: WorkerIdentity
  ): Promise<FunctionReturnType<Mutation>> => {
    const result = (await this.request({
      operation: 'mutation',
      name: getFunctionName(fn),
      args,
      identity,
    })) as FunctionReturnType<Mutation>;
    this.notifyQueries();
    return result;
  };

  action = async <Action extends FunctionReference<'action'> | FunctionReference_future<'action'>>(
    fn: Action,
    args: FunctionArgs<Action>,
    identity?: WorkerIdentity
  ): Promise<FunctionReturnType<Action>> => {
    try {
      return (await this.request({
        operation: 'action',
        name: getFunctionName(fn),
        args,
        identity,
      })) as FunctionReturnType<Action>;
    } finally {
      this.notifyQueries();
    }
  };

  reset = async (seed: SeedDocument[], elapsedMs?: number, discordVoice?: boolean) => {
    await this.request({
      operation: 'reset',
      seed,
      ...(elapsedMs === undefined ? {} : { elapsedMs }),
      ...(discordVoice ? { discordVoice } : {}),
    });
    this.resolved.clear();
    this.notifyQueries();
  };

  private readonly resolved = new Map<string, Promise<string>>();

  /** A seed reference resolved to its id or text. The promise is kept per reference so `use()` reads one thenable. */
  resolve = (reference: SeedReference): Promise<string> => {
    const key = `${reference.$seedRef}\n${reference.$seedText ?? ''}`;
    let pending = this.resolved.get(key);
    if (!pending) {
      pending = this.request({ operation: 'resolve', reference }) as Promise<string>;
      this.resolved.set(key, pending);
    }
    return pending;
  };

  runNetworkProbe = async () => (await this.request({ operation: 'networkProbe' })) as string;

  runSubworkerProbe = async () => (await this.request({ operation: 'subworkerProbe' })) as string;

  runHttpProbe = async () =>
    (await this.request({ operation: 'httpProbe' })) as { body: { error?: string }; status: number };

  runSchedulerProbe = async () => (await this.request({ operation: 'schedulerProbe' })) as SchedulerProbeResult;

  runRollbackProbe = async () => (await this.request({ operation: 'rollbackProbe' })) as RollbackProbeResult;

  runContextConformance = async () =>
    (await this.request({ operation: 'contextConformance' })) as ContextConformanceResult;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getRevision = () => this.revision;

  /** Ends this session and hands back its worker, which the next story reseeds before using. */
  retire(): ConvexStorybookWorker {
    this.retired = true;
    return this.worker;
  }

  terminate() {
    this.retired = true;
    this.worker.terminate();
  }

  private notifyQueries() {
    this.revision += 1;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private async request(request: WorkerRequestPayload): Promise<unknown> {
    if (this.retired) {
      throw new Error('This story has finished, so its Convex Storybook database is gone.');
    }
    return await this.worker.request(request);
  }
}

export const convexStorybookReferences = {
  migrationsAdminDashboard: api.migrations.adminDashboard,
  migrationsSyncRuns: api.migrations.syncMigrationRuns,
  profileSession: api.profiles.session,
  rulesetsCatalogue: api.rulesets.catalogue,
};

export type { FunctionArgs, FunctionReference, FunctionReturnType };
