import type { FunctionReturnType, WithoutSystemFields } from 'convex/server';
import type { GenericId, JSONValue } from 'convex/values';

import type { api } from '../../../../convex/_generated/api';
import type { Doc, TableNames } from '../../../../convex/_generated/dataModel';
import type { SeedReference } from '../../../shared/seedReferences';

export { SEED_REF_TOKEN } from '../../../shared/seedReferences';
export type { SeedReference } from '../../../shared/seedReferences';

export const STORYBOOK_NOW = Date.parse('2026-01-01T12:00:00.000Z');

export type WithSeedReferences<Value> =
  Value extends GenericId<string>
    ? Value | SeedReference
    : Value extends (infer Item)[]
      ? WithSeedReferences<Item>[]
      : Value extends ArrayBuffer
        ? Value
        : Value extends object
          ? { [Key in keyof Value]: WithSeedReferences<Value[Key]> }
          : Value;

/* The fields `insertFaction` writes, which a seeded faction with no parent may leave out. */
type MadeWithItsFaction = 'family_id' | 'variant_name' | 'variant_slug';

/** A row as a seed writes it: a faction may leave its Faction to be made with it, as `factions.create` makes it. */
export type SeedRow<TableName extends TableNames> = WithSeedReferences<
  TableName extends 'factions'
    ? Omit<WithoutSystemFields<Doc<'factions'>>, MadeWithItsFaction> &
        Partial<Pick<Doc<'factions'>, MadeWithItsFaction>>
    : WithoutSystemFields<Doc<TableName>>
>;

export type SeedDocumentFor<TableName extends TableNames> = {
  operation?: 'insert';
  key?: string;
  table: TableName;
  value: SeedRow<TableName>;
};

export type SeedInsertDocument = {
  [TableName in TableNames]: SeedDocumentFor<TableName>;
}[TableNames];

export type SeedPatchFor<TableName extends TableNames> = {
  operation: 'patch';
  key: string;
  table: TableName;
  value: Partial<WithSeedReferences<WithoutSystemFields<Doc<TableName>>>>;
};

export type SeedPatch = {
  [TableName in TableNames]: SeedPatchFor<TableName>;
}[TableNames];

export type SeedDocument = SeedInsertDocument | SeedPatch;

export type WorkerIdentity = {
  name?: string;
  subjectKey: string;
  sessionKey?: string;
};

export type SchedulerProbeResult = {
  after: FunctionReturnType<typeof api.statistics.getGlobalTotals>;
};

export type RollbackProbeResult = {
  error: string;
  usersAfterFailure: number;
};

export type ContextTraceEntry = {
  actual: string | null;
  expected: string;
  step: string;
};

export type ContextConformanceResult = {
  date: {
    deterministicDefault: boolean;
    multiArgumentMatchesNative: boolean;
  };
  ambient: {
    mismatches: number;
    trace: ContextTraceEntry[];
  };
  explicit: {
    iterations: number;
    mismatches: number;
    sources: string[];
  };
  convexHelper: {
    error: string;
    handle: string | null;
    status: 'blocked' | 'supported';
  };
};

export type WorkerRequest =
  | { id: number; operation: 'ping' }
  | { id: number; operation: 'networkProbe' }
  | { id: number; operation: 'subworkerProbe' }
  | { id: number; operation: 'httpProbe' }
  | { id: number; operation: 'schedulerProbe' }
  | { id: number; operation: 'rollbackProbe' }
  | { id: number; operation: 'contextConformance' }
  | { id: number; operation: 'query'; name: string; args: unknown; identity?: WorkerIdentity }
  | { id: number; operation: 'action'; name: string; args: unknown; identity?: WorkerIdentity }
  | { id: number; operation: 'mutation'; name: string; args: unknown; identity?: WorkerIdentity }
  /* `elapsedMs` is how long after the seeding the story opens: the seeds keep the story clock's creation times, and every later request runs that much later. */
  | { id: number; operation: 'reset'; seed: SeedDocument[]; elapsedMs?: number; discordVoice?: boolean }
  /* A seed reference resolved to its id or text, for a story that addresses a route by a generated id. */
  | { id: number; operation: 'resolve'; reference: SeedReference };

/**
 * How a story's Convex client hears its queries.
 * `live` answers every query.
 * `neverAnswers` leaves every page query unanswered once the viewer's session is known (paginated lists still answer).
 * `seatFactionsResolve` answers a Play seat's faction page address from the catalogue, since Play's fixtures seat factions by slug.
 */
export type StoryQueryMode = 'live' | 'neverAnswers' | 'seatFactionsResolve';

/** A story's real ConvexReactClient talks to the worker over a stand-in WebSocket: these carry its frames, without a reply. */
export type WorkerSocketMessage =
  | { operation: 'socketOpen'; connection: number; mode: StoryQueryMode }
  | { operation: 'socketSend'; connection: number; data: string }
  | { operation: 'socketClose'; connection: number };

/** A frame from the worker to one of the page's stand-in WebSockets. */
export type WorkerSocketDelivery = { socket: number; data: string };

/**
 * A refusal carries `convexErrorData`, the ConvexError's data in Convex's JSON form, so the client can rebuild the same ConvexError the production client throws, and code that reads `.data` sees it (#1892).
 */
export type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string; convexErrorData?: JSONValue };
