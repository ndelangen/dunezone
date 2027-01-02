<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

## Project quick context

- Start with [`docs/README.md`](docs/README.md) for architecture and workflow links.
- Stack: TanStack Router, Start and Form, Convex, Vite, and Storybook. Reads go through Convex's own
  `useQuery` (page hooks wrap it in `useLiveQuery`, which keeps a closed page's subscription open
  briefly) inside `src/app/db`, so there is no TanStack Query and no client cache to manage; see
  [`docs/state-management.md`](docs/state-management.md) for what Convex holds instead. The one
  exception is the saved Arrakis board, which pages fetch per revision from the Worker's
  `/data/arrakis-board/*` route (`src/app/db/arrakis.ts`).
- UI shown to anyone, prototypes included, is built from the kit and passes lint first; see the
  [`ui-create-standards`](.agents/skills/ui-create-standards/SKILL.md) skill.
- Non-obvious workflow: `bun run generate` refreshes generated game data outputs.
- Vite+ (`vp`, package `vite-plus`) is the toolchain behind the `bun run` scripts.
- Import from `vite-plus` and `vite-plus/test`, not `vite` or `vitest`.
- Bump `vite`, `vitest`, `vite-plus`, Oxlint, `oxlint-tsgolint`, Oxfmt, Rolldown and the Vitest plugins together in
  the Bun catalog under `workspaces.catalog` in `package.json`. Use the Oxlint, Oxfmt, Rolldown and Vitest versions
  that `vite-plus/versions` lists, because `vp lint` runs its own copies and `@rolldown/plugin-babel` types its plugin
  with Rolldown's own types; `scripts/toolchain-versions.test.ts` fails when they drift. `oxlint-tsgolint` only has to
  meet Oxlint's peer range.
- Edit lint and format settings in `.oxlintrc.json` and `.oxfmtrc.json`; `vite.config.ts` reads them.
- `bun run app:dev` connects to the configured online Convex deployment. Treat that deployment as a
  shared integration target. For branch work on Convex functions, schemas, or migrations, add
  `--local`; each launch then owns a disposable Docker-backed environment with local test auth and
  fixture data, and `--local --data=snapshot` swaps the fixtures for the anonymised, published-only
  production snapshot. No launch loads raw production data. See `docs/README.md`.

## Worktree freshness

- Before making any edits in a Codex-managed worktree, run `bun run worktree:setup`.
- This command must fetch the remote before deciding whether the checkout is current. Never treat
  an existing remote-tracking ref as proof that the selected base branch is up to date.
- If the command reports a dirty, attached, or divergent stale checkout, stop and resolve that
  state instead of building changes on the stale base.
- The checked-in `Fresh default branch` Codex local environment runs this preflight automatically
  when a new worktree is created, then installs the frozen dependency graph.

## Production data writes

Administrative production data writes require both an explicit user request for the administrative
operation and the user's confirmation that the proposed action and scope are okay. This includes
creating, editing, deleting, or assigning ownership of application records through direct database
writes, Convex command-line or connector mutations, Dashboard edits, imports, seed scripts, repair
functions, or requests made with a supplied or fabricated user identity. Adding or deploying an
administrative write path to bypass the application's authentication and ownership checks requires
the same request and confirmation.

Before seeking confirmation, describe the production target, the records and fields affected, any
ownership or identity used, the expected result, and how to recover if the operation goes wrong.
Execute only the confirmed scope. A request to build, publish, verify, or deliver a feature does not
authorize administrative production writes. An earlier explicit request and confirmation remain
valid for the same action and scope; do not ask again unless that scope changes.

Use the normal authenticated application flow by default. Create requested assets under an owner
established by the user's instructions or verified signed-in identity. Never infer the owner from
an existing asset, a fixture, or a remembered profile name. Administrative stock content creation
and data repairs are allowed when explicitly requested and confirmed; they do not need to be
classified as migrations.

For production migrations, also present why the migration is necessary, the committed migration
code, and local verification before execution. Follow
[`docs/convex-migrations.md`](docs/convex-migrations.md). The established deployment workflow may run
migrations whose scope the user has already requested and confirmed; it does not authorize
additional administrative writes.

The owner's computer is logged out of Convex since 2 January 2027 (#2099), and the production deploy key
is readable only by workflows on `main`. Never run `convex login`, and never ask for a production key:
local development needs neither (`docs/README.md`).

This is an agent instruction, not a credential boundary. Do not claim production writes are
technically blocked while the agent can access production administrative credentials or the
developer's privileged Convex session. Changes to those credentials or access require a separate,
reviewable plan and the user's approval.

## Language

The technical vocabulary for this codebase's structure, the words for *how the code is built*.
Product vocabulary (Groups, factions, the catalogue) lives in [`CONTEXT.md`](CONTEXT.md). A term
earns an entry here when it carries an obligation you can check; say the words in prose and
reviews, because a term nobody uses stops retrieving its concept.

**Kit**:
The six-category component vocabulary under `src/app/ui`, reached through `@ui/*`. Domain-free,
story-covered apart from its organs, and never extracted into a package.
_Avoid_: design system, component library. Both promise an independence the kit does not have.

**Membrane**:
The surface where a component meets its caller. It is a bi-directional contract, selectively
permeable both ways: data, slots and values flow in; chosen values and intents flow out through
callbacks (`onChange`, `onPick`). In either direction what crosses is data, never effects. A
component may report "the user picked X," not go and do X. Two rules follow. What passes decides the
component's category: kind is judged at the membrane, and the insides are composition. And there is
no traffic *around* it: a fetch brings data in that the caller never handed over, a navigation sends
an effect out that the caller never receives. Both route around the membrane, which is why both are
banned. The Picker is the one documented fetch exception, and that is why a Picker is domain, never
kit, whatever its membrane resembles.
_Avoid_: interface, API. Both are one-way words that say how to call the thing, but not what flows
back out, or what may never cross at all.

**Organ**:
A file whose only importers are its own feature's or category's machinery. For the kit's own organs
(`BlockHeading`, the depth context) the machinery is the kit as a whole rather than one category: a
Surface naming itself takes its heading from the same file a Block uses, and that file stays as
private as ever. Two obligations, no
exceptions: nothing outside may import it, and it carries no story. A file that gains an outside
importer or a story is no longer an organ. It is vocabulary that needs a proper home.
_Avoid_: internal, private, helper. All three claim visibility without the obligations.

**Doorway**:
The one sanctioned import path to something otherwise off-limits. `src/app/db` is the Convex
doorway; `ApplicationChrome` and `AppNotFound` are the shell's. Reach the thing through its doorway
or not at all.
_Avoid_: wrapper, gateway.

**Seam**:
A joint where one implementation can be swapped for another, and therefore where tests attach.
[`src/app/db/core/live.ts`](src/app/db/core/live.ts) is the app–Convex seam, and the suites in
[ADR-0002](docs/adr/0002-confidence-stack.md), an Architecture Decision Record, are seam suites.
Not a synonym for membrane: a membrane classifies a component by what crosses it; a seam exists to
be swapped.

**Chrome**:
The persistent frame `_app` pages sit in (`src/app/shell`); bare renderer routes and the OAuth
callback go without. *Position* classifies it, not the membrane, so it is not a kit category, and
its stories and doorway audience are what keep it from being a set of organs.

## Component taxonomy

Every kit component is exactly one of these. The category is the folder; the folder is the Storybook
root. Both stay flat: one level, no nesting. What crosses a component's membrane, what a caller
hands it, decides its category.

| Category | Folder | Caller hands it | It owns |
|---|---|---|---|
| **Content** | `src/app/ui/content` | data | one kind of content, rendered our way: words, a status, a link |
| **Controls** | `src/app/ui/control` | a value + onChange, or an intent | the user changing things, whether editing a value or committing an action, and the furniture around doing so |
| **Lists** | `src/app/ui/list` | items of one shape | the rhythm between items: sequence, dividers, gaps |
| **Layout** | `src/app/ui/layout` | slots only | where things go, never what they are |
| **Surfaces** | `src/app/ui/surface` | slots for content; words only to name itself | the pane: border, infill, blur. **Surfaces never nest** |
| **Blocks** | `src/app/ui/block` | data; at most one slot for the region it names | turning words into Content components in one fixed arrangement |

**One tree, inside the app.** Every published component lives in `src/app/ui/<category>`, reached
through the `@ui/*` alias. There is no second components directory and no "Application" category or
root. It sits under `src/app` because there is one application and the kit is not a package anyone
extracts. A top-level `src/ui` promised an independence that does not exist.

**One rule guards it: a component renders what it is given; it does not go and get things.** That is
narrower than "domain-free", deliberately. A component may know the *shape* of what it renders. A
`FactionCatalogueEntry` type says exactly that, and types are erased at compile time anyway. It may
also compose a game renderer or a pure helper. What it may not do is fetch, or decide where
the reader goes next, because either one makes it unusable in a story and unusable on a second page.
So [`.oxlintrc.json`](.oxlintrc.json) forbids, inside `src/app/ui`:

- the Convex client in any form, including the relative path to `convex/_generated`;
- **value** imports from a data module by every spelling the config lists, aliased and relative
  alike. One alias is not one path: `@db/core` and `@app/db/core` are the same file, and it exports
  a live `ConvexReactClient`, so a ban that misses a spelling bans nothing.
  `allowTypeImports` keeps `import type` legal, since a type is a statement about what you render,
  not a dependency;
- the router's data and navigation surface, starting with `useRouter`, since it returns the whole
  router with `.navigate()` on it, plus `useLocation`, `useMatch(es)`, `useParams`, `useSearch`,
  `useLoaderData`, `useRouteContext`, `Navigate`, `redirect` and the rest. `Link`, `createLink`,
  `useLinkProps`, `useMatchRoute` and `renderRoot` stay allowed: pointing at a place is
  presentation, going there is a page's decision;
- `@app/shell/**`, `@app/widgets/**` and `@app/routes/**`, which is direction rather than fetching.
  The shell, widgets and routes are built *out of* the kit; the reverse inverts the taxonomy and
  invites a cycle.

Nothing is exempt and no filename marks an escape. An earlier version of this rule banned every
`@app`/`@db`/`@game` import and needed a `*.domain.tsx` suffix to carve out the seven components
that tripped it; every one of those imports turned out to be a type, a renderer, or a pure
formatter, while the one real violation, a list that called `useNavigate`, went unnoticed because
the router was not on the list. The suffix is gone.

Outside the kit:

- **One page's composition belongs in the route file.** Not in a component folder but in the route,
  as local functions. `SignInPanel` lives inside `routes/_app/auth/login.route.tsx`, with its
  stylesheet as `login.module.css` beside it, because exactly one page signs anyone in. Splitting a
  long route into local functions is encouraged; exporting those pieces as feature components is
  not, because an export invites a second caller that the piece was never designed for.
  - **One page → route. Two or more pages → Widget.** That is the whole ladder for page
    composition, and it runs before any question about categories: a piece with a single caller
    cannot be vocabulary, whatever shape it has.
  - **There is no `src/app/components` at all.** It is deleted, and it should not come back: the
    name was the problem, because anything filed under it looked like a component whether or not it
    was one. What used to sit there went to the place that says what it is: `src/app/ui/<category>`
    when it was really vocabulary, the route when it was page composition, `src/app/print/` for the
    document-rendering glue, and `src/app/shell/` for the chrome.
- **The application shell** (`src/app/shell`) holds the chrome every page sits in: `AppRoot` (the
  frame and the document-level effects), `AppHeader` (the artwork band), `AppFooter`, and
  `SiteNavigation`. The shell is chrome, not a set of organs: it has a doorway, since
  `routes/_app/route.tsx` mounts `ApplicationChrome` and `AppNotFound` and nothing else outside the
  folder imports from it, and its chrome **carries stories**, filed under a `Shell` root, because those
  states are worth looking at and cannot be reached from any page's story. `SiteNavigation` is
  chrome for that reason: its four stories cover the overflow and collapsed states no page story can
  reach. An outside importer or a story alone ends organ-hood, so the shell has no organs. The shell
  is not a category and never will be: the six are decided at the membrane, and the shell is decided
  by position. See *The shell is chrome* in
  [`docs/technical/ui-design-decisions.md`](docs/technical/ui-design-decisions.md#the-shell-is-chrome-decided-by-position)
  for why the header is neither a Surface nor a Layout.
- **Error monitoring** (`src/app/monitoring`) starts Sentry from the root route and holds the context
  any page adds to its error reports, such as the Play table's stage. It is not chrome, so it lives
  outside the shell, where the Play table can reach it.
- **Widgets** (`src/app/widgets/<name>`) are an assembly too domain-specific to be kit and too
  shared to be one page's JSX. Prefab: built outside the page only because two or more routes
  install the identical thing.
  - **Last resort, with one more rung.** A widget extracted from pages exists only when ≥2 routes
    need the same assembly; one route → it is page composition, not a component. A widget may also
    be installed by other widgets, with no minimum count: widgets are complex bulk chunks, and
    splitting one into child widgets is legitimate to reduce complexity or preemptively when reuse
    is expected.
  - **Pages own the data.** A page hands a widget its value and callbacks; a widget never fetches
    and never routes. The day it does, it has become a page fragment wearing a component's name.
  - **Derive, don't mirror.** A widget may hold no state whose correctness depends on the history
    of the draft its caller owns. Anything derivable from the draft is computed each render;
    anything not derivable (a stock-or-custom mode) belongs in the draft itself and arrives as
    value plus onChange like every other field. Remounting is an escape hatch for bad design, and
    resync effects are worse. The reviewer's test is one line: if this useState's correctness
    depends on the draft, it belongs in the draft. What shape the *owning page's* own state then
    takes is a separate rule: see *State past one primitive is a local reducer* in
    [`docs/technical/ui-design-decisions.md`](docs/technical/ui-design-decisions.md#state-past-one-primitive-is-a-local-reducer).
  - **Kit all the way down.** A widget adds no new visual vocabulary; anything novel inside gets
    extracted to the kit first.
  - **Organs allowed.** A widget may split its body into private files; nothing outside the
    widget imports them.
  - **The shelf is a metric, for one kind of growth.** A widget extracted because routes repeated
    an assembly is a concession, and that kind of shelf growth means something upstream went wrong.
    A child widget split out of a bulky one is not; decomposition is maintenance, not concession.
- **Pickers** (`src/app/pickers`) are the one place a component may fetch, and the reason "a widget
  never fetches" is a rule about *where fetching lives* rather than a blanket ban. A Picker is a
  domain control whose whole job is to let the user choose from a list it loads itself, the factions
  you can load or the users you can assign, and it loads them **lazily and read-only**, so a page
  that renders a "pick a user" control never queries every user up front just in case the control is
  opened. That laziness is the entire justification (the *one Convex query per route* subscription
  discipline: hold no subscription you are not using); a Picker that fetched eagerly, or fetched
  page data, or *mutated*, would just be a widget breaking the rule.
  - **The contract.** A Picker fetches only what presenting its own options needs, through reads
    that are torn down when it leaves the screen; it never mutates and never reads the page's data;
    the chosen value leaves through an `onPick`-style callback, and the caller (a route, through a
    widget) decides what happens next, including any mutation.
  - **When it subscribes.** Two shapes. Wrapped in a container that already gates mounting, such as
    a popover mounted only while open, a Picker subscribes the moment it mounts, because being
    mounted already means the reader signalled intent (`FactionPicker` inside `FactionLoadPopover`
    is this case). Rendered inline with no such gate, a Picker instead defers its subscription to
    its own control's open, since its trigger must stay mounted to be clickable while its options
    must not load until wanted.
  - **List Pickers.** A Picker that keeps a list of choices (`AssetListPicker`) also reads the
    rows it lists, by the references the caller hands it: drawing what was chosen is presenting its
    own value, and the caller holds only those references. It is mounted only where the list shows,
    such as an editor chapter that mounts with its tab, and its catalogue read stays inside the open
    add popover.
  - **Domain, not kit.** A Picker knows *what* it fetches, so it can never live in the domain-free
    kit; it renders *through* the kit (a `Select`, an `AssignPopover`). It is a peer of Widgets, not
    a seventh kit category.
- **The Play table client** (`src/app/play`) is the hosted table the Play routes and the tutorial both
  mount: `table/` (`HostedTable`, `GameTable`, `StageHeader` and the table's own plumbing), the
  `compass/` that opens panels, the `panels/` themselves (one folder per panel, see ADR-0005), and the
  table's other parts filed by area (`battle/`, `bidding/`, `drafting/`, `hand/`, `movement/`,
  `notices/`, `prediction/`, `results/`, `review/`, `seats/`, `spice/`). It is not a widget, because
  it talks to the table session and asks for admission itself, and it is not one route's
  composition, because the tutorial installs it too. The routes under `routes/_app/play` keep only
  the pages and the page stories; outside its own stories and tests nothing in `src/app/play`
  imports a route. What the compass opens is a **panel** in code as on screen: `PanelFrame`,
  `CompassPanel`, `PANEL_INFO`, never "window".
- **Game assets** (`src/game`) are print-faithful renderers. They own their colours and are never
  themed. The glue that turns them into documents lives in **`src/app/print/`** and belongs to this
  world, not to the interface taxonomy: `print/sheet/` is the bridge a `Faction` row crosses to
  reach the sheet renderer, and it exists because `src/game` may not import `@db`, so something has
  to do that parse; `print/capture/` is the standalone page the publisher screenshots. The
  dependency runs one way, capture into sheet, which is why the sheet is not filed under capture.
  Reusable game visuals live in `src/game/assets/generic`, with stories under
  `Game Assets/Generic`. Shared rendering helpers live in `src/game/assets/utils`; rulebook
  composition stays in `src/game/rulebook`. The abandoned Scene and composition Blocks are removed.

**A plain module follows the same ladder as a component.** A function, a hook or a type is not
exempt from "one caller → beside that caller; two or more → a home named for its concern" just
because the six categories never claimed it. This is the rule that was missing while `src/app` was
filed by domain, and its absence is what left `access/`, `factions/`, `faq/`, `utils/`, `hooks/` and
`lib/` standing after the data modules moved to `src/app/db` and the validators to `src/shared`:
folders named for a noun or for a file type, holding a formatter here and a one-line type there.
Where they went, and why: `catalogue.ts` and `faqEditingSession.ts` had one route each, so they sit
beside it; `dnd-sortable-ids.ts` had two files in one widget, so it is that widget's organ; the date
formatters and the publishing copy turn data into words, which is Content's job, so they are support
modules in the kit.

**`src/app`'s top level is a closed set**, one entry per role: `db`, `pickers`, `play`, `print`,
`routes`, `shell`, `styles`, `ui`, `widgets`, plus `router.tsx` and the generated route tree.
`bun run check:app-layout` fails on anything else, because folders outlive the scheme that created
them and the ones above sat empty-but-alive for months. Adding a role means documenting it here
first. Inside `routes/`, **a route file is `index.tsx`, or its last dot-segment is `route`**
(`create.route.tsx`, `edit/route.tsx`); the generator's ignore pattern in `vite.config.ts` treats
every other source file as a co-located module, so `catalogue.ts` and `catalogue.test.ts` need no
prefix. A route owns a folder only when it has organs or child routes, and then it sits inside as
`route.tsx`; a route with neither is a flat file, and a stylesheet takes its route's stem
(`index.module.css`, `route.module.css`). Nothing else in a route folder can be a URL.

Not everything in a component folder is a component. Types, the theme, and story fixtures are
support modules. **Organs exist at every level, not only inside widgets**: a file whose only
importers are its own feature's or category's machinery is an organ, and "organ" *is* its
classification. It carries no story, and nothing outside may import it; gaining either an outside
importer or a story ends the classification. The kit has organs of its own (`BlockHeading`, the
depth context); a feature may keep a one-route form as an organ of its page.

Rules between categories:

- **Only Surfaces paint.** Everything else is transparent; Content marks nothing but its own text.
- **Surfaces never nest.**
- **Floating UI is small and single-layer.** Popovers/menus only where reflow is undesirable; few
  controls, no sub-editors; a floating pane never opens another floating pane (display-only
  tooltips/hover previews exempt); dropdowns portal to the document. Complex editors expand inline.
- **Only Blocks, and a Surface naming itself, render headings.** Loudness comes from depth, never
  from a prop. The page title is the depth-zero case, and it is a Block like the rest: one
  page-title Block, mounted once by the route, taking its words as data. `BlockHeading` keeps its
  `h2` floor, because depth governs loudness inside a page's content, below the page's own voice.
- **Receivers vs producers.** Layouts and Surfaces *receive* built content through slots. Blocks,
  Lists and Content *produce* content from data. Controls *change* data. A component doing two of
  these is two components.
- **Layouts own spacing and lay out through named slots.** A Layout arranges its slots; a leaf never
  carries page margin/padding. Every Layout is a custom component that
  takes **named compound slots** (`<ColumnsWithRailLayout><ColumnsWithRailLayout.Primary>…</ColumnsWithRailLayout.Primary>…`),
  never fewer than two, and is responsive **by container query, not media query**, so it lays out by
  the room it is given. `PageLayout` is the one exemption from the container-query rule: it is the
  shell's page frame, viewport-scoped in concert with `AppHeader` (see *Layouts own spacing* and
  *The shell is chrome* in `docs/technical/ui-design-decisions.md`). `bun run check:breakpoints`
  guards it, and holds every width media query in a stylesheet to the window chrome and the 30rem,
  48rem, 62rem ladder, written as `width < step` or `width >= step` so a step takes its wider side.
  The one other ladder is the Play table's large-screen steps, allowed only in
  `src/app/play/table/play-ui-scale.css`.
- **Knowledge points one way.** Content knows the theme. Blocks know Content. Lists know their
  item shape. Layouts and Surfaces know nothing about their contents. No component fetches, and none
  navigates on its own behalf. Pointing at a place is allowed two ways: a reusable component takes
  the link from its caller through `renderRoot`, and a component named for one entity
  (`ProfileLink`) may hardcode that entity's route, since the destination is its name.
- **Kind is judged at the membrane.** What a caller hands a component decides its kind; its
  insides are composition, governed by the rules above.
- **Adornments are not slots.** A glyph (`icon`), an action (`action`, `tool`) and hover text stay
  `ReactNode` in every category and never count against a slot budget. They decorate the thing, they
  are not the thing. So a Block may take `icon` and `action` beside the one region it names, and
  framing furniture for a control (`ControlBlock`) is a Control, not a Block.
- **Pages compose; that is where the heavy JSX belongs.** A recurring composition earns a Block
  only when its words can travel as data.

The tells:

- A control promises change; a link promises a place. Judge by the promise, not the tag.
- The look is not the contract: a component handed only data is a Block even when it renders
  something pane-like, because its artwork is content, not the pane treatment.
- Main content arriving as `ReactNode` → Layout or Surface.
- A string prop becoming a heading → Block, or a Surface naming itself.
- Two components answering the same question → one dies.
- The JSDoc cannot say "callers own X; this owns Y" in one sentence → not a component.
- A wrapper that only renames or lightly forwards a Mantine component → not a component. Use Mantine
  directly, and extract only when there is a concern to own.

Glyphs (`icon`) and controls (`action`) stay `ReactNode` everywhere, because "data" means *the words
are data*. Every component in `src/app/ui` has stories; Mantine components used by
the app get stories too, filed by kind under our theme, indistinguishable from ours. Two kinds of
file are exempt: organs, and a component whose story lives under a sibling's name because the two
only make sense together (`SortableItem` and `SortableReorderHandle` share `SortableDnd.stories.tsx`,
which is why no `SortableDnd.tsx` exists).

A story is visual or testing ([ADR-0004](docs/adr/0004-visual-stories-and-testing-stories.md)).
A visual story shows a UI capability no other story shows, using fixed fixture data rather than a
live catalogue. Behaviour, a repeat of a shown screen, and content go in a `name.testing.stories.tsx`
file on `testingPreview`. CI runs every story's play. The visual review compares the two stories tagged
`visual-review` with main and attaches the result to the pull request's Artifacts tab; don't tag
others without a reason ADR-0008 accepts. The run also publishes the
branch's Storybook at `https://pr-<number>-dune-zone-storybook.ndelangen.workers.dev`
([ADR-0008](docs/adr/0008-visual-review-as-pull-request-artifact.md)). Link that Storybook to show a
change; a moving part in a visual story carries `data-visual-ignore`.

A story shows only the states its own component owns
([ADR-0005](docs/adr/0005-stories-show-only-owned-states.md)). A composed component never shows again
the hover, focus, disabled, pending or open states of the children it composes, nor drives their
tooltips, holds or menus; it proves its wiring through the child's accessible name, value and
description. Each visual story changes one thing from its component's baseline, so a story name that
needs "and" is two stories. The `local/story-owns-its-states` lint rule rejects hovering and reading
a tooltip in any story outside `src/app/ui`. Beside it, `local/form-error` rejects a red Mantine `Alert`
outside the kit: a failure is a `FormError`. `local/eyebrow` rejects `tt="uppercase"` on a Mantine
`Text` outside the kit: a small capitals caption is an `Eyebrow`. `local/control-block-label` rejects a
Mantine field's own `label` or `description`: a field is captioned by `ControlBlock`. Raw `Badge`, `Title` and `Loader`
are restricted imports outside the kit, in favour of `StatusBadge`, `Section`/`Card`/`PageTitle` and
`Pending`; a deliberate exception takes a reasoned `oxlint-disable-next-line` comment.

Three filename conventions carry weight here. A story-only fixture takes the `.stories.fixture.tsx`
suffix, which the lint overrides key on, so it is a name the tooling reads rather than a preference.
A Picker's pure view splits into a `.parts.tsx` companion, keeping the fetching shell and the
rendering apart (`AssetPicker.parts.tsx`, `FactionPicker.parts.tsx`). And a directory whose stories
should appear needs an explicit `titlePrefix` entry in
[`.storybook/main.ts`](.storybook/main.ts): the category folder is the Storybook root for the kit,
but the registration is per directory, so an unregistered folder's stories never load.

## Shared contracts

`src/shared/**` holds what more than one deploy artifact needs: the Zod schemas and tag vocabularies
the client and the Convex server both parse against, the asset rules the generators and the Worker
both read, and the publisher's diagnostics and font contracts. Import it as `@shared/*` from the app,
and relatively from `convex/` and `workers/`. Use relative imports there deliberately, not because
aliases are unavailable: `workers/` has its own tsconfig with no `paths`, so it genuinely cannot
resolve `@shared`; `convex/` has no tsconfig of its own and falls under the root one, so it *does*
resolve `@shared` (and `@game`) today. What ends that is Convex's generated `convex/tsconfig.json`
template, which carries no `paths`, so the day `convex codegen` writes that file every alias in
`convex/` breaks at once. Relative paths are the spelling that survives that, and keeping both
artifacts on the same convention keeps the rule simple.

Three boundaries keep the browser app out of the shared layer, all absolute because nothing
legitimate crosses them. Two guard it from outside: `convex/**` may not import `src/app/**`, and
`workers/**` may not either. The third guards it from inside: `src/shared/**` may not import the
browser app (`@app`/`@ui`/`@db`, or a relative `../app/…`). That last one is the positive
counterpart: if a shared file needed something from `src/app`, that thing would not actually be
shared. Its lint pattern is written for the spelling a file *inside* `src` uses to reach the app
(`../app`), not the `../src/app` spelling the outside artifacts use; copying the outside pattern
verbatim would have matched nothing and passed silently. Before this layer existed seven convex
modules reached into `src/app/*/validation` for shared Zod schemas and the publisher Worker reached
into the app's capture folder for its diagnostics, so the "server must not import client code" rule
could only be written for one named file, and it never fired. **A rule that has to tolerate
exceptions cannot be enforced; move the exceptions out and then it can.** When you find yourself
widening a guard to fit the code, check whether the code wants hoisting instead.

And the boundary runs the other way too: `convex/**`, `workers/**` and `src/shared/**` may not
import `src/game` (`@game`, or a relative reach). The renderers are browser-only; nothing the server
or the shared layer needs lives among them. This became enforceable only once the faction contract,
a Zod schema five Convex modules parse against, moved out of `src/game/schema/` to
`src/shared/factions/schema.ts`, taking its generated asset-id vocabulary (`src/shared/assetIds.ts`)
and its shared test fixture (`src/shared/factions/fixtures/`) with it. Before that move a universal
contract sat in a folder named for renderers, and the `.oxlintrc.json` message already claimed
"a Zod schema … belongs in `src/shared/`" while the code did not; the move made the claim true and
the ban possible, with zero exceptions. The shared side of the ban is written `**/game/**` (the
`../../game` spelling a file inside `src` uses), not `**/src/game/**` (the outside spelling), the
same vacuous-pattern trap as the app ban.

`src/game` also has its own inward guard, `src/game/rendererIsolation.test.ts`, which forbids
Mantine, Radix, and any reach into the app, by alias or by relative climb. It is a test rather than
a lint override because it also bans framework packages a `no-restricted-imports` group would not
naturally express.

## The Convex doorway

`src/app/db` is the only place in `src/**` that may import Convex: the generated API, the types
under `convex/lib`, and the `convex` package itself. Everything else takes what it needs from the
domain module that owns it, which re-exports the Convex shapes the app uses (`AssignedGroupSummary`
from `@db/groups`, `PublicAssetPublishingStatus` from `@db/factions`).

The rule is mostly about keeping one import path, but one of the two modules that had opened a
second one showed the sharper cost. Each page query narrows its access type per kind, as
`Extract<CollaborativeAccess, { kind: 'faction' }>`, and `src/app/access/viewerActions.ts` reached
past that to `convex/lib` for the *wide* `CollaborativeAccess`, took it as possibly-`undefined` with
a `subjectGroupId: unknown` beside it, and re-narrowed at runtime with a `kind !== 'group'` check its
three callers had already settled statically. The other module imported two string-literal unions
and cost nothing but the second path. `no-restricted-imports` enforces this for all of `src/**`
except `src/app/db/**`.

`convex/queryAudience.ts` registers public, viewer and lifecycle queries without loading mutation triggers.
Read-only modules can import `publicQuery` and `viewerQuery` there to keep trigger registration
out of the first database read (#2437, #3236). `convex/functions.ts` re-exports all three builders.
`queryAudience.architecture.test.ts` checks the audience mark on every client-callable query.

Inside `convex/`, mutations come from the trigger-aware builders in
[`convex/functions.ts`](convex/functions.ts), never from `_generated/server`: the builders run the
registered triggers, so a mutation that bypasses them writes without them. `no-restricted-imports`
bans the `mutation` and `internalMutation` names from `_generated/server`, and every override
restates the ban, because an override replaces the root rule for the files it matches rather than
adding to it.

Convex seam suites sit beside the module they cover and are named `<domain>.<facet>.test.ts`
(`factions.catalogue.test.ts`, `groups.softDeletion.test.ts`). One facet per file, so a suite's name
says what broke before the failure text does.

**Deleting a public query the shell holds is an expand/contract change, not an edit.** Production ships
the Convex functions first and the browser bundle last
([`deploy-main.yml`](.github/workflows/deploy-main.yml)), so between those two steps every visitor
downloads the *previous* bundle against the *new* functions. That order is right for adding a
function and wrong for removing one: an old bundle subscribing to a deleted query gets "Could not
find public function", `useQuery` rethrows during render, and a query held by an always-mounted
component takes every page in `_app` down with it. Neither `routes/_app/route.tsx` nor `routes/__root.tsx`
defines an `errorComponent`, and refreshing does not help, because the Worker is still serving the
bundle that asks for the missing function. So:

1. Add the new query, move the client to it, ship.
2. Delete the old one in a **later** release, once no deployed bundle asks for it. Each deploy keeps
   the browser files of every release live within the last 24 hours (`scripts/carry-recent-bundles.ts`),
   so a tab opened on an older release keeps loading its own chunks for that long: delete the old
   query only once the last release that used it has left `/release-bundles.json` (its `liveUntil` plus
   24 hours has passed; `liveUntil` is recorded two hours after its replacement's deploy began).

The window is not as narrow as it looks. It measured 58 seconds on
[the #702 deploy](https://github.com/ndelangen/dunezone/actions/runs/32717958994), which ran no
migrations, and `migrations:deploy` sits inside it carrying a 45-minute guard budget. A deletion that
also carries a migration can hold the site on an error page for as long as the migration takes. This
is harsher than the stale-tab case, which at least ends in a refresh prompt once the tab's chunks are
no longer carried.

Moving a file named in `RENDERER_RUNTIME_CLOSURE_PATHS` changes the renderer digest, so
`publisher:release:verify` will report a `renderer-manifest.generated.ts` diff to commit. That is
identity, not staleness: regeneration is driven by the checked-in `renderer_revisions`, which a move
does not touch.

## Validation convention

Follow the canonical validation guidance in [`docs/data-layer.md`](docs/data-layer.md):

- Convex `v` validators for boundary shape/type checks.
- Shared Zod schemas parsed in Convex handlers (`safeParse`) for authoritative semantic/business rules.
- Client-side parsing only for UX feedback.

Type-safety and testing strategy follows
[ADR-0002 (the confidence stack)](docs/adr/0002-confidence-stack.md): every shape has one
authority and everything else derives from it; seam-level suites cover only what types cannot
express; a few happy-path e2e specs are the confidence anchor. Before adding a test, check
whether a type guarantee or an existing e2e path already covers it. Tests never assert on source
text or dictate API shape ([ADR-0001](docs/adr/0001-contracts-over-expressions.md)).

Two test regimes share the repository, and their `expect`s look alike but do not match (#606):

| | Unit and seam tests | Stories |
| --- | --- | --- |
| Files | `*.test.ts(x)` | `*.stories.tsx`, `*.testing.stories.tsx` |
| Run with | `bun run test`; `bun run game:test` for `workers/game`, `bun run publisher:test` for `workers/publisher` | `bun run storybook:test` or `bun run storybook:test:shard <shard>` |
| `expect` from | `vite-plus/test` | `storybook/test` |
| Document (DOM) matchers (`toBeVisible`, `toBeChecked`, `toBeDisabled`) | absent: `Invalid Chai property` | present |

A unit test that needs a DOM state asserts on the element's properties (`element.checked`) instead.
Do not install `@testing-library/jest-dom` to close the gap: that adds a second matcher stack beside
the one Storybook already provides. A behaviour that needs those matchers belongs in a story.

Write every test for a busy runner. Most past flakes came from four patterns:

- **No real-time waits on animations or timers.** A loaded runner can go 5 to 10 s without drawing a
  frame (the measurements are in `.storybook/storyWaits.ts`). Finish the animation from the test
  (`finishTransitions`), drive fake timers, or wait on a frame with `waitForFrame` and its shared
  bound. Open a tooltip in its component's own story; a page story checks the trigger's
  `toHaveAccessibleDescription` instead, where the trigger carries one even while closed (as
  `HelpMark` does).
  An animation test that only ever fails from frame lag gets deleted, not loosened.
- **Assert the final state, all at once.** A check that also passes on an in-between state, such as
  an empty loading grid, proves nothing. Wait on one condition that holds only when everything you
  expect is true together.
- **Size limits for a short-on-CPU runner, not an idle laptop.** A 2 s query bound or Vitest's 5 s
  default fails under load. Reuse a shared bound such as `storyWaits.ts`, or give a new limit
  headroom and say in a comment what it covers.
- **Diagnose before patching.** In every flake audit most red runs were real bugs (a wrongly keyed
  edge cache, a missing component registration). Find the mechanism, and when it is unclear add
  diagnostics and wait for the next failure. Never loosen a limit to make a failure go away, and
  never re-run CI to get green; see [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).

Before opening or updating any PR that changes application code, publisher code, or release
assets, run `bun run publisher:release:verify`. The publisher Worker contains the application
release, while its Renderer identity intentionally excludes application-only shell and chunk
files. A generated manifest diff must be resolved before push, not discovered by PR CI.

## House conventions

Practices the whole repo follows, written down because they are enforced or assumed rather
than obvious.

**Commit subjects are declarative sentences about the behaviour change**, present tense, no
conventional-commit prefix: "The slotted name field keeps the plain field's blur wiring". The subject
says what the code now does, so a log reads as a description of the system rather than a list of
categories.

**Block comments are the house style**, enforced by the local oxlint plugin
[`scripts/oxlint-local-plugin.ts`](scripts/oxlint-local-plugin.ts)
(`local/prefer-block-comments`, generated files exempt). The rule also normalises the shape, one
sentence per line, so a comment diff shows the sentence that changed.

**Package scripts follow a taxonomy.** `check:*` are static tree guards backed by
`scripts/assert-*.ts`; `verify:*` verify generated artifacts against their sources; `generate:*`
produce them. The prefix tells you whether a failure means "the code is wrong" or "the artifacts are
stale".

**Push a branch once the change is finished, and batch every follow-up into one push.** One PR run
takes 17 of the account's 20 runner slots and about 80 runner minutes. A newer push cancels older
runs in its own draft or full profile, but by then the run has usually spent most of those minutes,
so every push costs about a full run. The profiles have separate concurrency groups so a late draft
event cannot cancel full verification (#2429). In early October 2026 a merged PR took 3.1 runs on
average, and 60% of follow-up pushes
landed while the previous run was still going, one per review bot as each one reported
([#1921](https://github.com/ndelangen/dunezone/issues/1921)). So:

- Commit locally as often as you like. Only pushes cost CI.
- Open every pull request as a draft.
- Mark it ready for review only when the change is finished. A draft's run is lint, test and
  game_release alone, about 9 runner minutes or less, and reports as `ci_draft`. Its test job runs
  only the unit test files the change affects and those that read files by path
  ([`scripts/draft-unit-tests.ts`](scripts/draft-unit-tests.ts)). Marking it ready starts the
  full run, and only that run's `ci_ok` lets it merge. Every push after that runs in full again.
- Before the first push, find what CI and the review bots would find: run `bun run check`,
  `bun run typecheck`, and the unit tests and story files your change touches, and review your own
  diff.
- After a push, wait until `ci_draft` (on a draft) or `ci_ok` has reported and the review bots have commented on that commit,
  then fix everything they found in local commits and push once. Push sooner only when a job has
  already failed and nothing else is still pending.
- Before merging, answer every review comment where it was made: each inline thread, each finding
  in a review body (nitpicks and outside-diff items included) and each top-level finding, from
  every reviewer. Say `Fixed in <sha>` or why it does not apply. A bot marking a thread addressed
  or resolved is not an answer. An audit of 200 merged pull requests in November 2026 found about
  260 findings with no reply, about 60 of them never fixed.

**Developer-facing prose has no AI tells**, and two gates hold that: em dashes, curly quotes, filler
words, hedging openers, emoji and decorative divider bands. `local/no-ai-tells` in
[`scripts/oxlint-local-plugin.ts`](scripts/oxlint-local-plugin.ts) reads comment tokens off the
parsed syntax tree, so it sees comments and never string literals; product copy is out of its reach
by construction rather than by exclusion. `bun run check:prose`
([`scripts/assert-no-ai-tells.ts`](scripts/assert-no-ai-tells.ts)) covers what oxlint cannot see:
markdown, CSS, YAML and shell comments, and `.oxlintrc.json`, whose messages are prose too. It also
holds markdown headings to sentence case; a proper noun it flags belongs in that file's
`PROPER_NOUNS`. Both run in the `lint` job. Product copy is out of scope, and so is
`tools/svg-authoring` source, which keeps its own style.

## Agent skills

### Local skills

The skills an agent can load here live in `.agents/skills/`, indexed by
[`.agents/skills/README.md`](.agents/skills/README.md). `.claude/skills/<name>` is a symlink back
into that folder, because Claude Code reads only `.claude/skills`; the vendored Convex set is the
parts [`skills-lock.json`](skills-lock.json) names (the Convex set and the wayfinding set), and the
rest is repo-authored prose that `bun run check:prose` sweeps.

Research findings, including those of `research` subagents that `wayfinder` dispatches, go in a
resolution comment on the ticket or under `docs/research/`. Agent sessions never push a `research/*`
branch, even when a vendored skill says to.

### Issue tracker

Issues and specs are tracked in GitHub Issues through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default triage-label vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repository using root `CONTEXT.md` and `docs/adr/`. See `docs/agents/domain.md`.

## Image pipeline

Raster originals live in R2, not git (#1888): `media/raster.lock.json` records each by content, and
git ignores the `.png`, `.jpg` and `.jpeg` raster files under `media/`. Everything under `public/image/**`, `public/m/**`
and `public/web/**` is generated output (gitignored), apart from the committed files named in
`COMMITTED_WEB_FILES` (`src/shared/assetRules.ts`, read by both the generator and
`scripts/verify-images.ts`). The committed colour map `src/shared/media/map.generated.ts` is derived
from the lock. `bun run media:sync` puts every original the lock lists into `media/` at its
asset path (from the machine's originals store, shared by every worktree, or downloaded), and uploads new or changed originals through ingest with `MEDIA_UPLOAD_TOKEN` before it
writes the lock and the map. `generate:images` also downloads any original it needs that is missing.
A locked key is permanent: deleting its file locally changes nothing. Art not synced yet is a
draft: the dev server previews it straight from `media/` (`scripts/lib/unsyncedMediaPreview.ts`),
so it can be tried on a page and swapped without uploading (`generate:images` still refuses to run
while one is present). A blog post using an unsynced image fails `postBodies.test.tsx` until it is synced. Run
`bun run generate:images` after changing sources or `src/shared/assetRules.ts` (dev and Storybook
need the generated files locally; CI produces the deployed bytes). `app:dev`, `storybook` and
`play:local` run `generate:images --if-stale` on start, which does nothing while `public/` matches the
lock and rules. `storybook dev`, however it is started, also regenerates `public/vector` and `public/obj`
when missing or stale (`scripts/storybook-assets.ts`, from `.storybook/main.ts`) and refuses to start
on missing art. Off CI the variant store is one directory per machine (`~/.cache/dunezone/media/v`), and
missing variants come from `https://dune.zone/m/` before anything is encoded. `bun run verify:images` checks
the output structurally. Renderer identity hashes the *ingredients* (locked source hashes + other media bytes + rules +
generator + pinned sharp version), never encoder output, so `publisher:release:verify` remains a
local check. Image keys such as `/image/texture/021.jpg` are opaque asset ids stored on faction
documents; resolve them via the asset resolver, do not treat them as fetchable URLs (the
canonical-name files are fallback safety nets).
