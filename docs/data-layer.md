# Data layer

## Domain file structure

```mermaid
flowchart TD
    Schema[Zod Schema<br/>src/shared/<domain>/] --> DomainFile[Domain File<br/>src/app/db/<domain>.ts]
    DomainFile --> Types[Types]
    DomainFile --> Loaders[Loaders<br/>db.query]
    DomainFile --> Queries[Live query hooks]
    DomainFile --> Mutations[Mutation hooks]
    Loaders --> Convex[(Convex)]
    Queries -->|useQuery + toLiveQueryResult| Convex
    Mutations -->|useLiveMutation| Convex
```

Each domain file follows this structure: types → loaders → live query hooks → mutation hooks. There
are no query keys and no cache; see [State Management](./state-management.md).

## Live table state

`src/app/db/tabletop` owns the live table projection and outgoing physical intentions for Play. Its
`TableSession` takes a subscription and runtime from its caller; Play supplies its game admission and
retained-table storage. The homepage no longer shows a live table (removed 2026-12-07); its server
side, the Game Worker's homepage room and its Convex tickets, stays deployed until #3121 removes it. The tabletop widget receives that session through its
membrane and does not open a connection.

## The only doorway to Convex

`src/app/db` is the only place in `src/**` that may import Convex: the generated API, the types
under `convex/lib`, or the `convex` package. A domain module re-exports the Convex shapes the rest
of the application needs, so a second import path never opens:

```typescript
export type { AssignedGroupSummary, MembershipState }; // src/app/db/groups.ts
```

Enforced by `no-restricted-imports` for all of `src/**` except `src/app/db/**`. See the Convex
doorway section in [`AGENTS.md`](../AGENTS.md) for why a second doorway costs type precision.

## Convex schema

Convex schema and indexes are defined in [`convex/schema.ts`](../convex/schema.ts). Domain-level Zod
schemas live in `src/shared/<domain>/`: the validators in `validation.ts`, and the faction contract
in [`src/shared/factions/schema.ts`](../src/shared/factions/schema.ts) with its generated asset-id
vocabulary in [`src/shared/assetIds.ts`](../src/shared/assetIds.ts). They sit in `src/shared`
because both the app and the Convex server parse against them.

## Basic DB structure

**Tables**: [`convex/schema.ts`](../convex/schema.ts) is the list, plus the Convex Auth tables. It is
not repeated here, because a copy of a registry goes stale without anything failing.

**Pattern**: Domain data is stored in Convex documents, validated with function validators at the
boundary and shared Zod schemas inside the handler. Factions, rulesets, groups, and community Assets
use soft delete.

## Domain file pattern

### 1. Types

Wrap Convex document types with domain types:

```typescript
export type FactionRow = Doc<'factions'>;
export type FactionEntry = Omit<FactionRow, 'data'> & {
  data: FactionData; // Validated Zod type
};
```

### 2. Loaders and hooks

A loader reads once for first paint; the hook subscribes and takes the loader's result as
`initialData`:

```typescript
export async function loadAssetCataloguePage(): Promise<AssetCataloguePageData> {
  return await db.query(api.assets.cataloguePage, {});
}

export function useAssetCataloguePage(options?: { initialData?: AssetCataloguePageData }) {
  const liveData = useLiveQuery(api.assets.cataloguePage, {});
  return toLiveQueryResult(liveData, () => options?.initialData);
}
```

**Example**: [`src/app/db/assets.ts`](../src/app/db/assets.ts)

## Data validation

Shared domain Zod schemas in `src/shared/<domain>/validation.ts` validate at runtime:

- Before database operations (mutations)
- After database reads (queries)
- Type inference: `type Faction = z.infer<typeof schema>`

**Example**: [`src/shared/factions/schema.ts`](../src/shared/factions/schema.ts)

## Validation standard

Use a two-layer validation model for all mutations:

1. **Boundary validation (Convex `v`)** for argument shape/type.
2. **Semantic validation (shared Zod)** for business rules.

Both client and server should parse the same Zod schema, but server parsing is authoritative.
Client parsing is for UX only and must not be treated as security.

### Enforcement order

1. Normalize raw inputs (trim, map optional fields, etc.).
2. Run `safeParse` using shared Zod schema.
3. On parse failure, map issues to a stable, user-facing error message.
4. Continue mutation logic only with parsed data.

### Convex mutation pattern

```typescript
export const updateSomething = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const parsed = someSharedSchema.safeParse({
      name: args.name,
    });
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(' ');
      throw new Error(msg || 'Invalid input');
    }

    const input = parsed.data;
    // mutation logic using validated `input`
  },
});
```

### Adoption checklist

- Find duplicated manual checks in Convex handlers.
- Move those rules into shared Zod schemas.
- Parse the same schema in client and server.
- Keep Convex `v` validators at function boundaries.
- Keep validation error messages stable and user-friendly.

### Current exemplars

- Shared profile semantic schema: [`src/shared/profiles/validation.ts`](../src/shared/profiles/validation.ts)
- Server-authoritative parse in mutation: [`convex/profiles.ts`](../convex/profiles.ts)

## Soft delete pattern

Factions, rulesets, groups, and community Assets use `is_deleted` flags instead of hard deletes:

- Queries filter deleted rows in Convex query handlers
- Delete mutation sets `is_deleted: true`
- Deleting a group never cascades: memberships and asset `group_id` associations survive
- A group reference that does not resolve to a live group (soft-deleted, or a dangling id from
  historical hard deletions) is projected to `null` inside the Convex layer
  (`liveGroupOrNull` in [`convex/lib/collaborativeAccess.ts`](../convex/lib/collaborativeAccess.ts)),
  so clients never see a deleted group or a dangling reference
- Deleting an Asset never cascades either: `asset_relations` rows survive, so a deleted card stops
  appearing in the decks that reference it, filtered at query level
- Deleted names and slugs stay reserved (see ADR-0003)

**Example**: [`src/app/db/factions.ts`](../src/app/db/factions.ts)

## Convex `useQuery` in domain hooks (`src/app/db/*.ts`)

Avoid Convex React `"skip"` and `enabled ? args : 'skip'` in domain data modules. When a subscription should not run, **unmount** the component that calls `useQuery` (for example, render a child only when `open && userId`, or split route shells so live-only paths do not mount DB-mode hooks). Route loaders continue to prefetch with `db.query`; route leaves use matching `useQuery` with the same arguments and `initialData` from the loader where applicable.

**Guard**: `bun run check:convex-skip` fails if `skip` appears as a quoted string in any style, single or double or backtick, anywhere under `src/app/db/**/*.ts`, `core/` included, except the Storybook runtime and `core/live.ts`, whose shared hooks swap subscriptions inside one hook.

### Detail pages with cursor lists

FAQ, faction and asset detail routes use one paginated page query. Each native cursor range returns
one envelope containing its list items. Reference reads cap each range at 24 rows so server split
signals bound a range that grows after inserts. The first range also carries the page detail; later ranges
carry `detail: null`. The doorway hooks flatten the items and keep the first detail. Cursor and split metadata pass through unchanged, including when unavailable relationships leave
an empty range.

The doorway subscribes to the first range with `useLivePaginatedQuery` (`src/app/db/core/live.ts`),
as a plain held subscription with exactly the loader's arguments. Convex's own `usePaginatedQuery`
adds a per-tab pagination identifier to the arguments as a cache-buster, so the loader's read and
the browser's subscription never shared one cached answer, and each visit ran the page twice
(22 November 2026: these pages were a quarter of production reads). Loaders therefore keep the warm
hold, and each module names its page size once so loader and hook stay equal. Native pagination
starts on the first "load more": it reads the first range once more and the asked-for range after
it, and keeps every loaded range reactive from then on.

## Board listing reads

Board lists and ruleset slots read the existing `board_readiness` summaries through
`convex/lib/boardListing.ts`. Those rows retain source creation order, names, ownership, deletion
state and publication version dates. A listing's board `data` contains its name; editors and game
captures still read the full definition from `assets`.

Lists read the summaries' source creation index, which reads only the requested number of rows. The
asset trigger keeps summaries current in the same transaction as each write, so every board has one.
A point lookup for an asset without a summary (any other asset type) reads the source asset.
