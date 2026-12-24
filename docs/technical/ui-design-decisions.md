# UI design decisions

The rules that govern UI code in this app, each with the one reason it exists. This is the current
rulebook, not a changelog: every rule here applies. Most are also stated in
[`AGENTS.md`](../../AGENTS.md) or caught by a guard; the italic line under each rule says where it
is enforced and where its canonical statement lives.

## The component boundary

### A component renders what it is given

It renders its inputs; it does not go and get things. All of a component's traffic crosses its
membrane, in both directions: a fetch brings data in that the caller never handed over, and a
navigation sends an effect out that the caller never receives. Both route around the membrane, and
either way the component stops being reusable and a screen's behaviour scatters across the tree.
What matters is the capability, not where the file sits: a ban keyed on import *aliases* once waved
through `FaqList` calling `useNavigate` while flagging harmless compile-time `import type`s, so the
rule bans the behaviour, not the location.

*Enforced by [`.oxlintrc.json`](../../.oxlintrc.json) for `src/app/ui/**`: no Convex client, no
value import from a data module (`import type` stays legal), no router navigation
(`useNavigate`/`useRouter`; `Link` stays), no reach into `shell`/`widgets`/`routes`. Canonical in
[`AGENTS.md`](../../AGENTS.md#component-taxonomy).*

### Widgets are the last resort

A widget is a shared assembly for the rare case that none of the six kit categories fit. Like any
component it renders what it is handed and never fetches, because fetching would multiply a route's
live subscriptions and scatter its authoritative shape.

*Enforced by [`.oxlintrc.json`](../../.oxlintrc.json) for `src/app/widgets/**`. Canonical in
[`AGENTS.md`](../../AGENTS.md).*

### Pickers are the one place a component may fetch

A Picker is a domain control whose whole job is to let the user choose from a list it loads itself,
so a "pick a user" control never queries every user up front. It fetches only what showing its own
options needs, read-only, through a subscription torn down when it leaves the screen; it never
mutates, never reads the page's data, and returns the chosen value through an `onPick`-style
callback. It is the deliberate exception to the fetch ban, justified by the one-query subscription
discipline below rather than by being a new category, and it renders *through* the kit as a peer of
Widgets.

*Structural: the `pickers` slot in `check:app-layout` and its deliberate absence from the fetch bans;
the lazy/read-only/never-mutate contract is convention. Canonical in [`AGENTS.md`](../../AGENTS.md).
Example: `FactionPicker` in `src/app/pickers/`.*

### Extract a component only at a real concern boundary

A component must own a behaviour or domain concept behind a small, meaningful API, not a slice of
one page's layout, and not a thin wrapper that merely renames or forwards a Mantine component.
`RulesetGroupToolbarControl` was neither: it took ~11 props, every one a mirror of the route's own
state, was used once, and handed that state straight back, so you read two files to understand one
toolbar. It was inlined. A view-only sub-view stays inline in the route, or becomes a local helper
function in the same file.

*Convention. The taxonomy's membrane test in [`AGENTS.md`](../../AGENTS.md#component-taxonomy): the
JSDoc must be able to say "callers own X; this owns Y" in one sentence.*

## Where components live

### Six categories, one home each

Once Mantine became the shared layer, recurring concerns (the pane treatment, titled regions,
heading levels) were re-spelled at every call site and drifted. The kit fixes that with six
domain-free categories under `src/app/ui`: Content, Controls, Lists, Layout, Surfaces, Blocks. Each
is decided at the membrane, by what a caller hands the component. The category is the folder and the
Storybook root; feature folders keep only organs.

*Top-level slots enforced by `check:app-layout`; category placement is convention. Canonical in
[`AGENTS.md`](../../AGENTS.md#component-taxonomy).*

### The shell is chrome, decided by position

`AppRoot`, `AppHeader`, and `AppFooter` belong to no kit category. The header is full-bleed artwork
that content sits *beside* in a shared grid row, whereas a Surface is something content sits *on*,
and a Layout is transparent while the header paints. So the shell is decided by *position*, not at the
membrane: it lives in `src/app/shell/**`, reached only through its doorway (`routes/_app/route.tsx` mounts
`ApplicationChrome` and `AppNotFound`), and it carries stories under the `Shell` root. Its band
height is negotiated with the page in CSS, since the page joins the grid through `display: contents`
and declares its state via `data-page-layout-*`, which `AppHeader.module.css` reads back with
`:has()`. That is why the band and the page frame stay in one place, and why `PageLayout` is the
container-query exemption below.

*Enforced by `check:app-layout` and the `data-page-layout-*` contract. Canonical in
[`AGENTS.md`](../../AGENTS.md).*

### Play's chrome is its own; everything on its panel is the kit

The play route arrived as a foreign codebase with its own stylesheet, tokens, `.button` and
`.eyebrow`, and a session editing the panel reads that file as the house style: three deliveries
later the panel spoke four vocabularies (a raw `.button`, a Mantine `Button`, the imported section
and a kit `Card` on a pane of its own), and the kit `Section` an earlier one had tried rendered its
title at 1.3:1 because the shell pinned none of the tokens it reads. So the line is drawn at what the kit
has no concern for. Play's own set is the 3D scene and the labels it projects, the overlays on the
table, the phase symbol and status, and the camera button; `dune-play.css` carries those rules
and nothing else. The compass over the table, its panels and the two slots they pin into are play's
as well, each in its own CSS module under `play/compass/`. A panel's (?) is the kit's `HelpMark`,
the one glyph the control block's help uses. A panel's content holds `Section`, `Eyebrow`, Mantine
controls and the rest of the kit, on the dark-scheme island the
shell declares with `data-scheme-dark` (`tokens.css` gives that subtree the dark block even outside the app
chrome, and a nested provider re-emits Mantine's root-scoped scheme variables under it; a
stylesheet keyed on `html[data-mantine-color-scheme]` does not follow the island). A Select, Menu or
Combobox dropdown portals out of the shell, so the provider gives every Popover dropdown it renders
the island's attributes. A tooltip's colours key on an ancestor, so the provider portals its
tooltips into a child of `body` that carries those attributes. A panel paints the ground, and
nothing inside a panel brings a pane of its own. The island shares the app's warm mineral tokens and Mantine ramps. It keeps the provider and portal
scoping so controls still paint correctly outside the table, without maintaining a second palette.
The Three scene reads resolved theme variables from its canvas through `tablePalette.ts`, including
its table materials, ground and lights. UI colours live in `src/shared/uiPalette.ts`: scoped UI variables,
Mantine ramps, table materials, interaction feedback and UI fallback roles. Procedural game materials
live separately in `src/shared/play/assetColors.ts`, alongside neutral rendering utilities. The game
palette imports no UI theme. [The colour audit](play-colour-audit.md) traces the former mixed swatch group
to its consumers and source artwork. `bun run generate:palette` produces
`styles/palette.generated.css`, imported by `tokens.css`; JavaScript consumes the same source directly.
`verify:palette` checks the generated file, and `check:play-colors` rejects new inline colour literals
in Play, its tabletop widget and its radial menu. Authored SVGs, bitmap artwork, faction definitions
and story fixtures retain their own palettes.
Play's interaction roles and table materials reference `coreColors`, the same pigments that supply
the app's dark tokens. Targets, selection rings, labels and confetti use brass and cream; readiness
uses the shared confirmation palette and destructive actions use the shared error palette.
Printed board and piece colours and faction colours stay independent. Alliance markers take each
ally's authored faction colour from the roster, with retained table tokens covering older snapshots.
Multiple allies appear as segments around the marker, matching the coloured coins on the table.

The same drift has a second source: a prototype is accepted from a picture, in prototype-local CSS
that can never merge, and nothing says which kit component each accepted part becomes, so the
delivery session copies the prototype. A prototype therefore closes out with a parts ledger, one line
per accepted part naming the kit component it becomes or the one concern that makes it a new
component under the taxonomy; a delivery ticket names what it builds with; and the independent
review checks that line before the merge.

Play's tooltips are raised rather than glass so they remain distinct from the panels (#2048). The island sets `--tip-surface`,
`--tip-ring` and `--tip-title` in `DarkSchemeIsland.css` (not `tokens.css`, which the faction sheet renderer bundles), and the Tooltip class in `appContentTheme` reads them with
the glass as fallback, so every tooltip on the island is a warm mineral card with a brass ring and shadow, a
titled one takes the pale sand title, and nothing outside the island changes. A panel's guidance lives
behind the (?) in its header, the kit's `HelpMark`: hovering or focusing it shows the one-line
description and the full help under it, and the compass's search shows the description as each
panel's hint. Play is desktop-only for the beta, so a touch path to that guidance is out of scope
until touch is.

Hover labels use Mantine `Tooltip`; floating panes use Mantine `Popover`, `HoverCard` or `Menu`
under the same app theme. Components may own their interaction, such as a tab's five-second hover
delay, while the theme owns the pane's appearance. Native `title` attributes and CSS hints stored
in `data-tip` or `data-tooltip` are forbidden by lint, including in game renderers and previews.
An iframe keeps its accessible `title`, and an SVG may retain a descriptive `<title>` child.
Standalone rulebook output includes the faction in its heading label; the app reader adds the shared
tooltip from that metadata. Legacy title attributes become accessible labels or descriptions when
read, without changing the stored publication or its selectable text.

*Guarded in part: the lint rule `local/no-title-tooltip` rejects a native `title` and the `data-tip`/`data-tooltip` words of a hand-rolled CSS tooltip, and `scripts/no-css-tooltips.test.ts` rejects a stylesheet printing an attribute as `content`, so the kit `Tooltip` stays the only tooltip look (#2550). Help reads as short lines: `helpLines` joins them with line breaks, which every multiline tooltip keeps, and the lint rule `local/tooltip-length` rejects a line past 100 characters written into a `Tooltip` label, a `HelpMark` or a `ControlBlock` description, following the module's own constants. `check:css-orphans` reads route stylesheets, and the `SchemeIsland` story in
[`panel.layout.stories.tsx`](../../src/app/routes/_app/play/panel.layout.stories.tsx) holds the island and
a piece menu and a tab's tooltip opened on it, painted with the island's raised tooltip surface; the
`TabGuidance` story in [`NestedTabs.stories.tsx`](../../src/app/ui/surface/NestedTabs.stories.tsx)
holds a tab's description, its rested help and its accessible description. The vocabulary on the panel, the parts ledger and the
built-with line are convention, checked in review; the ledger and the line are proposed for the play
map's Notes on [#1007](https://github.com/ndelangen/dunezone/issues/1007#issuecomment-5666664413).*

## Layout and spacing

### Spacing comes from the scale, and the scale is responsive

Spacing was written seven ways across 56 distinct values, so no two panes agreed and no gap shrank on
a phone. There is now one scale with five steps, `xs sm md lg xl`, defined in
[`tokens.css`](../../src/app/styles/tokens.css) as `--space-xs` through `--space-xl` and bound to
Mantine's spacing keys in [`theme.ts`](../../src/app/ui/theme.ts). CSS writes `var(--space-md)`; TSX
writes `gap="md"`. Both resolve to the same number, and both shrink below 62rem and again below 48rem
because the token shrinks, not because the call site asked.

Reach for a step by what the gap separates, not by how it looks: `xs` inside a control, `sm` between
items in a list, `md` between blocks in a section, `lg` for a pane's own inset, `xl` between the
major regions of a page. If two steps both seem right, take the smaller one: this app is compact
before it is spacious.

A component owns a spacing decision only when it has a reason the scale cannot express, and then it
names that reason as its own custom property in terms of the scale. Never write a raw length in a
spacing property: a number with no step behind it cannot shrink, cannot match the pane beside it, and
will not be found by anyone changing the rhythm later.

The scale is already responsive, so most components need no query at all. A pane's inset is a
window decision, because a pane in a narrow sidebar on a wide screen has to read like the panels
beside it, not like a phone, and a step of the scale already follows the window. `SectionedSurface`
is the worked example: its row inset was keyed on `@container (max-width: 34rem)`, which fired for a
24rem sidebar column on a 1160px desktop and rendered an 8px inset beside a panel with 20px padding.
The measurement was about the reader's window and the query asked the box.

*Partly enforced: the scale's reach through props is structural, because Mantine resolves `gap="md"`
to `var(--mantine-spacing-md)` and `theme.ts` points that at `--space-md`, so a named-step prop
cannot opt out. A numeric prop such as `gap={4}` is baked by Mantine and does not follow the scale.
Nothing yet catches a raw length in a spacing property; that is convention. Canonical here.*

### Breakpoints are one ladder, and only the window asks the window

There are three breakpoints: 30rem, 48rem and 62rem. 48rem and 62rem are Mantine's `sm` and `md`, so
a responsive prop and a stylesheet agree without a second definition, and 30rem is the phone step.
They are written literally, in rem, because `var()` resolves in neither a media nor a container
condition. A fourth step is a decision about the whole app and belongs here in writing, not in one
stylesheet.

A step belongs to its wider side. A query reads strictly below it, `width < 48rem`, or from it up,
`width >= 48rem`, never `max-width: 48rem`, and a container query on the ladder is written the same
way. Mantine's responsive props switch at the step itself, and so do the spacing scale and the
window chrome, so at exactly 768px they agree on tablet mode.

Everything inside a page responds with `@container`: kit components, Blocks, Layouts, widgets and
route compositions. The same component can sit in a rail and in a full-width panel on one screen,
and only its container knows which. The window's answer is already in the spacing scale, so a
component that needs a query of its own asks its box. `@media` belongs to the window's own frame: the
shell chrome (`AppHeader`, `AppRoot`, `SiteNavigation`, `page.css`), `PageLayout`, the play route's
fullscreen frame in `dune-play.css`, and the spacing tokens in `tokens.css`, all on the ladder.

The Play table has a second ladder above these three, for large screens only. The 3D scene fills
whatever window it is given, but Panels sized in rem stay a laptop's size, so on a large monitor the
cards in them are too small to read. While a table is mounted it marks `<html>`, and
[`play-ui-scale.css`](../../src/app/play/table/play-ui-scale.css) raises the root font size a step at
a time: 1.125 from 112.5rem by 56.25rem, 1.25 from 118.75rem by 62.5rem, 1.5 from 150rem by 78.125rem,
2 from 200rem by 106.25rem and 2.25 from 237.5rem by 121.875rem, which keeps the interface's share of
the screen. The steps measure a maximised browser window, not the screen, since tabs, the address bar
and the system's own bars take 100 to 150 pixels of its height. A step needs its width and its height both, so a wide but short window keeps the smaller
interface. Each viewer sizes the interface on top of the step, from 80% to 150%, with "Interface
size" in the game menu, kept in the browser because the right size depends on the screen. The step
is `--play-ui-step`, the viewer's factor `--play-ui-user-scale`, and `--play-ui-scale` the two
multiplied. Every rem length in the Play interface follows, a length that has to stay in pixels
multiplies by `--play-ui-scale`, and script reads the same number through `playUiScale()`. No other
page steps here, and no other stylesheet may name these widths.

An unnamed `@container` asks the nearest container. On a document page that is the frame `AppHeader`
declares around the band and the page, named `page-frame`, as wide as the page between the shell's
gutters, or a Layout's container when one sits between, as `ColumnsWithRailLayout`'s does.
A page composition needs no container of its own. A component that lays out its own children by
width names the container it asks, so a container inserted above it cannot move it. When that layout
is the page's rhythm it asks `page-frame`, as `AuthoringToolbar`'s review action does, because the
review's stage spans the page the toolbar sits above. When it is the room it is given it asks that
room: the faction editor's workbench asks `faction-review-stage`, the review's stage that spans the
editor, and its sections ask `ConnectedTabs`' `connected-tabs-panel`. A story has no page, so a
component that asks `page-frame` shows its widest layout there.

A faction list is sized by its column count, not by its card width. `TileGrid` with the `card`
size declares `tile-grid` and takes its count from its own width: two columns below 30rem, three from 30rem,
and from 48rem as many as fit at 11.5rem or wider, which keeps a card around 200px. A card fills its
column and sets no width, and below the same 11.5rem of its own width it takes the compact caption.

A container query sits on the ladder too, unless its threshold is derived from its own content, such
as two 14rem columns and a gap, and a comment next to it says so. A viewport number copied into a
`@container` condition is a window decision wearing the wrong at-rule.

A container threshold may also stay off the ladder when Norbert has looked at it and kept it, either
because the ladder step looked worse by eye or because the screen waits for his redesign, and a
comment next to it names that decision. The ladder is the default for a threshold nobody has looked
at, and the comment keeps a later sweep from snapping one that someone has.

When a script has to act on a container query's verdict, for example to skip loading something a
narrow page never shows, it reads the verdict from the stylesheet, such as whether an element the
query shows is displayed. A `matchMedia` copy of the threshold disagrees with the container by the
shell's gutters.

*Media queries enforced by `check:breakpoints`
([`assert-breakpoints.ts`](../../scripts/assert-breakpoints.ts)): a width query outside the window
chrome, off the ladder, or in a form other than `width < step` or `width >= step`, fails. Media
conditions written in TypeScript and container queries are checked in review. Canonical here.*

### Layouts own spacing and lay out through named slots

Margin scattered through leaf components makes layout inconsistent and buries pages in nested
`<Stack><Group><Grid>`. Spacing belongs to a Layout: a custom component built on Mantine primitives
that arranges two or more **named compound slots**, as in
`<ColumnsWithRailLayout><ColumnsWithRailLayout.Primary>…</ColumnsWithRailLayout.Primary>…</ColumnsWithRailLayout>`, so composition
reads top-down and large content never rides inside a prop. A leaf never carries page margin (only
for unavoidable third-party constraints), one slot is a passthrough rather than a Layout, and Layouts
respond by **container query, not media query**, so they lay out by the room they are given.

*Exemption:* `PageLayout` uses `@media`. It is the shell's page frame, sized against the viewport in
concert with `AppHeader`, genuinely viewport-scoped rather than a container.

*Container-query half enforced by `check:breakpoints`, which refuses a width `@media` in every
Layout stylesheet but `PageLayout`'s; the rest convention. Canonical in [`AGENTS.md`](../../AGENTS.md).
The layouts themselves are whatever [`src/app/ui/layout`](../../src/app/ui/layout) holds; a roster
written here would go stale the first time one is added.*

### Floating UI is small and single-layer

Popovers clip, misposition, and outgrow their anchors when they carry real editors, and a dropdown
opened inside a popover stacks pane on pane. So floating UI (popovers, menus, dropdowns) appears only
where reflow is undesirable, such as a toolbar action or a pick-one list, and it stays small: few
controls, no modes, no sub-editors. Anything with modes, a collection to manage, or sub-controls of its own
expands inline and accepts the reflow. One floating layer at a time: a floating pane never opens
another floating pane inside itself; its innards render inline (a search field with an inline
options list, not a nested dropdown). Dropdowns portal to the document, never `withinPortal: false`,
which ties positioning to whatever containment the anchor sits in. A select
that has to live inside a popover renders its options inline instead of as a dropdown, which is the
same one-layer rule rather than an exception to it (see `AssignPopover`).

*Exemption:* display-only, hover-transient UI, a tooltip or a hover preview, may appear over a
floating pane; it is glanceable, not operable.

*Convention. The faction editor carries the shapes: the Base/Pattern color editors expand inline
below their trigger cards, and [`FactionPicker`](../../src/app/pickers/FactionPicker.tsx) renders
its option list inline inside one popover (Combobox without dropdown).*

### Terminal routes mount PageLayout

A parent-owned `staticData.PageHead` bridge once split one screen into detached header and body
sub-views, duplicated the page query, and hid the whole composition across router metadata and the
shell. So every terminal `_app` route renders `PageLayout` directly and fills only the slots that
page needs, often all of `Header`/`Toolbar`/`Content`, though a page may omit the header and render
`Content` alone, which marks it compact. Route parents are outlet-only, and `AppRoot` owns only
persistent chrome and document effects.

`PageLayout height="fullscreen"` is the frame for a table workspace. It removes the shell chrome,
keeps the header in the accessibility tree but hides it visually, and gives the content the whole
viewport, so the document never scrolls. A table route mounts it from its first render, before its
data answers, so the frame does not change under the reader between the wait and the settled table
([#1260](https://github.com/ndelangen/dunezone/issues/1260)). A workspace that divides the content
into its own panes uses a full-height child with `min-height: 0` and owns those panes' scrolling.
`Content width="viewport"` remains a separate width choice. Every other page keeps the default
`document` height, with document scrolling and the shell's band and footer.

*Enforced by
[`PageLayout.architecture.test.ts`](../../src/app/ui/layout/PageLayout.architecture.test.ts) (every
terminal route mounts it). Canonical in [`AGENTS.md`](../../AGENTS.md).*

## Data

### One Convex query per route

Mounting several `useQuery` hooks on a route multiplies live subscriptions, complicates loading
states, and scatters a screen's authoritative shape across Convex functions. Each route subscribes to
**at most one Convex query for page data**, plus `useCurrentProfile` when the UI is auth-aware;
derive UI-ready fields inside that query, and pass small server-derived collections into controls
through it rather than adding child subscriptions. The viewer's own half of a page's capabilities
(their membership of the subject's Group) is the other allowed subscription, because the page query
itself may not depend on the viewer; see [`state-management.md`](../state-management.md#rules). The one documented exception is a lazily-mounted
[Picker](#pickers-are-the-one-place-a-component-may-fetch), which may hold its own read-only options
subscription, so a control choosing from a large set never forces those rows into the page query.
This subscription discipline is the real reason widgets don't fetch and Pickers fetch only lazily.
Mutations don't count.

*Convention, with no automated guard. (`check:convex-skip` bans `useQuery("skip")` inside
`src/app/db`, a separate, adjacent rule.) Stated here; [`AGENTS.md`](../../AGENTS.md) and
[`state-management.md`](../state-management.md) cite it.*

### State past one primitive is a local reducer

A screen whose state sits in a row of `useState` calls has no single place that says what a
transition does, and Reset is where that shows: it has to remember every setter, so the piece added
last is the one it forgets, and the repair arrives as an effect resyncing what a rebuild would have
handled. So once a component holds more than one `useState` of a primitive in one cohesive state
machine, that state becomes a `useReducer` in the file that owns it, with named events instead of
loose setters, and the events that replace state rebuild it whole rather than assigning a field at a
time.

A chapter selection and a picker's open flag are not that machine. They are their own concerns and
stay their own `useState` beside the reducer, which is why the representative file below has two of
them sitting next to one. And a single `patch` merging an author's edits into the draft is already a
named event, because every field edit means the same thing and it can reach nothing outside the
draft. The names this rule exists to force into the open are the transitions: replacing the whole
state, moving the baseline after a save, whatever a Reset or a Load performs. Those get their own
event, and never hide inside a setter or inside a patch.

The reducers this produces come out near-identical across sites, and that repetition is the design
rather than something to remove later. A generic stateful hook standing over them takes explicit
sign-off, with its costs written out: what a call site can no longer read in one file, what a new
event has to negotiate with every other caller, and what the abstraction is worth against the lines
it saves. Pure functions lifted out of a reducer are exempt, and so is a hook that owns one concern
rather than a screen's state.

*Convention, with no automated guard. The asset editors under
[`src/app/routes/_app/assets/`](../../src/app/routes/_app/assets/) each carry their own copy;
`-tokenEdit.tsx` is representative. Stated here.*

## Visual semantics

### Variants, not colours

An app UI component takes a semantic variant keyword and the theme owns what that keyword resolves
to in that component's context. A colour value crossing an app component's boundary is the
anti-pattern: it moves a decision the theme should own into a caller that cannot see the other
callers, and it names a hue where the reader needs a meaning.

The enums are per component and per prop rather than one shared union, because a badge's states and
an action's intents are different questions. They draw their words from one language so a reader
meeting a new component already knows what the words mean.

A forward-moving primary uses the shared bright yellow with dark text. The homepage's primary
uses the `artwork` variant of `cta`, near-black with cream text against the sandy header.
The `brand` family retains pale gold for emphasis and selected Play choices. Positive statuses
remain olive, destructive actions are `negative`, and auxiliary actions are `neutral`.
`CallToAction` and a strong `IconAction` or `LabeledAction` own primary emphasis; callers supply their words and intent.

The rule's subject is app UI. Asset components are not app components and live under their own
rules, and `src/game`'s renderers are outside it entirely: a renderer draws an artifact, not an
interface, and its colours are the artifact's own. "Token" here means a CSS custom property, never
the game token an asset editor makes.

The language, each word earned by usage the survey found rather than invented:

| word | means | where |
| --- | --- | --- |
| `neutral` | recedes; the default weight | any |
| `positive` | affirms or creates | any |
| `negative` | destroys, or reports a failure | any |
| `caution` | warns without failing | any |
| `cta` | the forward-moving primary action | buttons |
| `artwork` | a primary action contrasted against sandy artwork | `cta` buttons |
| `brand` | active emphasis and ownership | any |
| `selected` | currently chosen among alternatives | any |
| `pending` | waiting to start | `StatusBadge`, `StatusMark` |
| `progress` | running | `StatusBadge`, `StatusMark` |
| `muted` | recedes behind the content it names | `Eyebrow` |
| `accent` | ties the label to the brand | `Eyebrow` |
| `inverse` | legible on dark artwork | `Eyebrow` |
| `silent` | no chrome at all, even hovered | `IconAction` |
| `quiet` | blends in until hovered | `IconAction` |
| `standard` | a tinted tile; the everyday weight | `IconAction`, `LabeledAction` |
| `strong` | fully filled; the action a row leads with | `IconAction`, `LabeledAction` |

The words marked `any` are context-free and belong to any component that needs them. The rest are
scoped to the component that earned them, and a component adding a word takes it from this table
before inventing one. The `IconAction` four (its worded sibling `LabeledAction` takes only the framed two, since an unframed worded button is a text-only button) are a loudness axis rather than a meaning: they rename
the four Mantine variants the code already used, added when that vendor enum stopped crossing the
component's boundary. At the token layer, `inverse` also names caution's legible-on-dark-artwork
value (`--color-caution-inverse`), the same meaning the Eyebrow row gives the word. Default actions,
hover states, links, ownership marks and keyboard focus use the warm mineral UI palette. The former
dune colour name resolves to that same palette; it must not introduce an independent palette.
The canonical `cta` role owns the spice-amber action accent.
Destructive actions use red. Game artwork and authored asset colours remain renderer-owned.
Selected fills, text and hover states resolve through the `--button-toggle-*` tokens in both schemes.
Selection controls use `color="selected"`; dropdown options receive the same treatment through
the theme. A worded toggle is `LabeledAction pressed` and a glyph one `IconAction pressed`, which
wear that selected tile without naming a colour. Selection borders use `--selection-border`, a neutral ink that contrasts with both
schemes, rather than a fixed palette shade. Focus uses `--color-focus-ring` for a visible boundary
in each scheme.

*Convention. The theme in [`theme.ts`](../../src/app/ui/theme.ts) owns resolution. Raw colour
tokens belong to the theme, to component stylesheets, and to renderer-owned game visuals; what they
do not belong in is an app component's props.*

### Hover changes how a control looks, never where it is

A control that lifts, grows or shifts under the pointer moves its own click target, makes its
neighbours look as if they moved, and reads as a different kind of control from the still one beside
it. Hover therefore says "this is the thing you would press" with colour, edge, shadow or opacity,
and leaves position and size alone: no `transform`, `translate`, `scale` or `rotate`, no change to
an offset, a size, a margin, a padding, a gap, a border width or the type, and no animation whose
keyframes set any of those. That holds for every button, tab, link and pressable pane on the site.
Motion that follows an action (a press, a drag, an arrival, a Panel opening) is not hover and is
unaffected.

One kind of thing may move under the pointer: the art of a game asset. A token or a card that lifts
a little reads as a piece about to be picked up, which is what it is, and nobody presses it for an
ordinary action (Norbert, 2026-12-24). Where an asset lifts, prefer to keep the hovered element
still and move only the art inside it, as the hand, the inventory and the catalogue tile do: an
element that moves away from the pointer drops its own hover at its lower edge and flickers.

The rule exists because the table's bar broke it three ways at once. The keyboard shortcuts button,
the Controls button and a chat token were three hand-styled buttons in one stylesheet: one turned
its edge, one lifted and grew, and one did both because it stacked the classes of the other two.
The cause was a missing shared button, so the fix is shared buttons, used everywhere:

- Play's chrome (the bar, a Panel's faction token, the bidder, the movement turns, the open seat and faction tokens of drafting) draws
  every button with `ChromeButton` (`src/app/play/chrome/ChromeButton.tsx`) in one of its shapes,
  `round`, `pill` or `token`. It alone decides how a chrome button rests, answers the pointer and
  shows that it is open. A place sizes it with `--chrome-button-size` and seats it with a class.
- A glyph-only action in the chrome or in a Panel (pin, close, a mode toggle) is the kit's
  `IconAction`, and any other button inside a Panel is the kit's or Mantine's.
- The treachery tracker draws every button with `TrackerButton`, whose `look` says whether it holds
  a picture, which takes a ring, or a line of words, which takes the tint.

A file in Play that still draws a `<button>` of its own is listed in the check with its reason: a
game piece, a drag handle, a key on the drawn keyboard, a chart segment.

*Enforced by `check:hover-motion` ([`scripts/assert-no-hover-motion.ts`](../../scripts/assert-no-hover-motion.ts)),
which reads every stylesheet under `src`: geometry set in a hover rule, an animation a hover starts
whose keyframes move, and a custom property a hover sets that a geometry property reads. A rule that
lifts a game asset is named in `scripts/hover-game-assets.json` with its value and the asset;
anything else that moves fails, as does a listed rule that changes its value. The same check counts
the buttons each Play file draws for itself (`<button>`, `UnstyledButton`, `component="button"`,
`role="button"`) against the list in the script, so a new hand-styled button fails. The stylesheet
of a file that draws a shared button may place and size it and may not style hover, active, pressed
or open for anything, bar two listed handles. A new entry in either list, or in the game asset list,
is a product decision for the owner, not a way past the check. `ChromeButton`'s own stories (`Play/Chrome button`) put the real pointer on
every shape and fail when anything moves or the wells take different edges, and the bar's stories
(`Play/Table bar alone`) fail when a button on it is not a `ChromeButton`. The check reads one
stylesheet at a time, so a hover driven by a script, and a custom property one stylesheet sets under
the pointer for another to size or place with, are out of its reach and stay with review.*

### One primary per toolbar, and an icon-only action says what it is

A toolbar with several competing "primary" buttons makes none of them primary, and an icon-only
control with no explicit semantics makes the reader guess. Keep exactly one clear primary per
toolbar. Use an icon-only button only for a common, recognizable action with an `aria-label`; if the
icon would be ambiguous, label it.

*Convention. The kit carries it: `IconAction` for icon-only actions, `LabeledAction` for an action
with room for its words (always beside a glyph, never text alone), and `CallToAction` for the
forward-moving primary. Outside `src/app/ui` every button is one of these three rather than a raw
Mantine `Button`, enforced by `no-restricted-imports` in `.oxlintrc.json` for `src/**` outside
`src/app/ui`, stories and tests. A real exception (a shaped part of the game board, a split button,
a list row until the kit has a selectable row) disables the rule on that file's one `Button`
import with a `--` reason; the disable covers the whole file, so the reason must cover every
`Button` in it. Which variant each takes is the section above; this one is about how many and how
labelled. (`StatusBadge`'s scale is for state, not actions.)*

### The breadcrumb is the way up, and a catalogue's create lives in its header

A detail page whose band carries a breadcrumb has no Back action in its toolbar: the breadcrumb
above the title already says where the page sits and goes there, and a second arrow below it
repeated it (Norbert, 2026-11-07). Pages without a breadcrumb (an editor, an FAQ question) keep the
toolbar Back. A catalogue that sits under another (an asset type under Assets) and an admin tool
under Admin tools wear the same breadcrumb above the title instead of a toolbar arrow or a link
below the band. A page with no band to carry a breadcrumb (a gallery under Media, a blog post, a
form) has the toolbar's back arrow instead. A catalogue page offers its one create action as a `CallToAction` under the title in
the header, never also as a `+` in the toolbar. A toolbar with no action left for this reader draws
nothing, and its slot steps aside.

*Convention. The kit carries it:
[`Breadcrumb`](../../src/app/ui/content/Breadcrumb.tsx) is the way up, given to `PageTitle` or
`PageIdentity` as their `breadcrumb`, `Toolbar` renders nothing
when none of its edges holds an action, and `CallToAction` and `LabeledAction` take the `md` size
inside `PageLayout.Header` whatever size a caller passes, so every header button is one size.*

### Which band a page gets

A form (create a ruleset, a Rulebook or a game, ask a question) has no band, like the editors: the
title stays for readers and search, and the toolbar's back arrow is the way up. The reading pages
(Glossary, Contributing, Privacy) and the admin tools take the short band with their title on the
band's one left edge. The big-title pages (Home, Tutorials, Play, Blog, Future plans) centre a
title card: the title, a gilt-ruled subtitle or a word above, and one line (Norbert, 2026-11-08).

A blog post is a reading page with no band: its big title, byline and summary open the reading
column, like a magazine article. The media catalogue has no band either and opens on its galleries.
The assets overview puts its title on the band's left edge and the fan of the latest treachery cards
on its right. A missing page or a failed sign-in collapses the band and deals the message as a
treachery card, with the error code as its type and a decal picked from the address. Catalogue
spotlights (New arrival, Freshly updated) show on desktop only (Norbert, 2026-11-08).

*Convention. The kit carries it: `PageLayout.Header size="collapsed"` keeps the title out of
sight, `size="inline"` sets the header at the top of the content for a page that opens like an
article (the blog post), `PageMessage`'s `card` deals the error card as decoration beside the
collapsed band's words, [`BackToolbar`](../../src/app/ui/block/BackToolbar.tsx) is the way back on
a page with no band, and `PageLayout.Header align="start"` sets the content on the one left edge, so
no page pads its own title into place.*

### Nothing here yet is one dimmed line

An empty section says so in one dimmed line, with no pane around it, so every empty state on a
detail page looks the same. A placeholder for a feature that does not exist yet is not shown at all.
A list of entities named as links is a real list, so its count is announced. A block that only
points elsewhere, such as Related FAQ or a question's Related questions, is left out entirely when
it has nothing to point at; a list only a maintainer can add to stays for them, for its Add action. A page
that cannot show what was asked for (a 404, a server that does not answer, a signed-out lobby) says
it in one line too, with the way onward as a boxed `LabeledAction`, never a bare link
(Norbert, 2026-11-07).

*Convention. The kit carries it: [`EmptyNote`](../../src/app/ui/content/EmptyNote.tsx) for the
line, and [`EntityLinkList`](../../src/app/ui/list/EntityLinkList.tsx) for the links.
`PageMessage` takes a `lede` for a message short enough to need no pane, and with `card` it deals
that sentence as a treachery card, which is how `RouteNotFound` and the site's 404 say a missing
page; its `Back` and `Home` are `LabeledAction`s, and
`LoginGate` puts its Log in under its sentence as one.*

### A frame is for something you pick, not for prose or for a group of framed things

A long text a reader reads through, such as the privacy policy, is open sections like a blog post,
and a group of tiles that are frames already (the Assets overview's piles, a catalogue's grid) sits
on the page under a section heading, not inside a second frame. A frame is kept for one thing that
must stand out, such as the privacy page's two promises at the top of its content (Norbert, 2026-11-07).

*Convention. The kit carries it: [`Section`](../../src/app/ui/block/Section.tsx) for the parts, and
[`Card`](../../src/app/ui/surface/Card.tsx) only for the one item that stands apart. A header's line
about the page is [`PageTitle`](../../src/app/ui/block/PageTitle.tsx)'s `lede`, never a pane beside
the title.*

### A bar states its statuses as glyphs and stays one line

A toolbar that runs out of room drops or iconifies; it never wraps. Status stated as prose made the
authoring toolbar noisy and wordy, and Norbert asked for icons with tooltips instead (#1423). Each
status is a glyph whose tooltip and accessible name carry the full wording, reachable by hover,
keyboard and touch. Where even the glyphs do not fit, they fold into one glyph whose tooltip lists
them all.

*Convention. The kit carries it: [`StatusMark`](../../src/app/ui/content/StatusMark.tsx) states one
status, and [`StatusInfo`](../../src/app/ui/control/StatusInfo.tsx) gathers a toolbar's statuses
behind one glyph whose popover lists them all.*

### A failure is a FormError

When an attempt did not happen, the page says so with
[`FormError`](../../src/app/ui/block/FormError.tsx): a title naming what failed, the reason under it,
and a live region so a screen reader hears it the moment it appears. A failure the reader settles on
the spot, such as a settings conflict, carries its choices in FormError's `action`, under the words. A
hand-made red Alert is the failure drawn a second way, usually without a title or without the
announcement.

*Enforced by [`.oxlintrc.json`](../../.oxlintrc.json): `local/form-error` rejects a Mantine `Alert`
with a red colour outside `src/app/ui`.*

### A field is captioned by its ControlBlock

Every form field takes its caption from [`ControlBlock`](../../src/app/ui/control/ControlBlock.tsx):
a bold title, its help behind a (?), and at most one caution line under the input. Mantine's own
`label` and `description` drew a second, smaller caption with a help paragraph under it, so the same
editor captioned fields two ways (Norbert, 2026-11-06). An input handed over as a function takes the
title as its `<label>`, so a click on the title focuses the field and tests find it by role or label.
A switch, checkbox or radio still labels its own option inline, and a radio or checkbox group keeps
a visually hidden `label`, since Mantine names the group only through it. Live state that belongs to
the field, such as a ruleset check, stays on screen under the input rather than behind the (?).

*Enforced by [`.oxlintrc.json`](../../.oxlintrc.json): `local/control-block-label` rejects `label` or
`description` on a Mantine field, or a visible `label` on `Radio.Group` and `Checkbox.Group`. It sees
direct `@mantine/core` imports only, so kit wrappers that pass Mantine's props through are on trust.*

### Destructive actions are held, not asked twice

A delete fires after its trigger is held for five seconds. Hovering says "hold to delete"; pressing
starts a countdown that the hover text and the glyph both show ("deletion in 4.."), and releasing
anywhere short of zero cancels with nothing fired. The keyboard holds the same way with Space or
Enter. A question-and-answer confirm asked for a second decision; the hold asks for sustained
intent, which is one interaction and cannot be clicked through on autopilot. On success the page
navigates to the deleted thing's parent, since its own address just died.

*Convention. The kit carries it as one component,
[`HoldAction`](../../src/app/ui/control/HoldAction.tsx), with a verb (delete, remove, convert,
publish, leave, and so on) and a shape: an icon trigger in toolbars, a full-width button on the
account-deletion page, or a menu item, such as deleting a piece from a Play table. Every held action
goes through it; a new verb is one more entry in its word table. The Play compass's
"Clear all chats" suggestion holds the same five seconds through the compass's own keys, since its search field
keeps focus ([`useHeldSuggestion`](../../src/app/play/compass/useHeldSuggestion.ts)). One `window.confirm` survives, at
the asset move on the group page, which is not a delete and is pending its own treatment.*

### A tab icon is an icon, never a proof

A chapter tab carries a simple, single-colour icon and nothing else. Not a rendered artifact, not a
live preview of the content, not an image of an authored asset. Several editors had drifted into
using the tab as a second proof: the deck editor's Identity tab wore the cardback it edited, the
bundle editor's wore its container, the treachery editor's Icon tab wore the chosen vector, and the
faction editor's Identity and Forces tabs wore the faction's emblem and first troop symbol. Each read
as clever in isolation and as noise in a row of tabs.

Norbert, 2026-08-20: *"tabs should contain simple single color icons, nothing else, ever."*

The rail beside the editor is where a proof belongs, and every one of those editors already has one.

*Convention. A tab icon is a lucide component or a `TopicIcon`; both render in `currentColor`. If a
chapter's concept recurs across editors it earns a `TopicIcon` topic rather than a local import.*

### One canonical icon per recurring topic

The same topic once appeared with different icons between the faction editor and the detail pages,
weakening recognition. Render recurring topic icons through `TopicIcon`; the faction editor's mapping
is authoritative. `identity`, `about` and `contents` are the chapter topics every asset editor
shares, so those come from the mapping rather than from a local import.

*Convention. The mapping is the code in [`TopicIcon.tsx`](../../src/app/ui/content/TopicIcon.tsx). A
one-off topic may keep a local icon until it recurs; renderer-owned game visuals stay isolated and
don't consume `TopicIcon`.*

### A published image arrives through `PublishedImage`

A publication drawn as a plain `<img>` pops in over whatever stands behind it, and a fallback drawn
underneath reads as "no artwork here" until the image contradicts it. So a published image in the
app goes through `PublishedImage`: a faint glass slot at the image's exact size while it loads, a
develop out of a blur when it lands, top-down in reading order, and a matte missing state with a
glyph that never looks like loading. An image already decoded appears at once, and reduced motion
turns the arrival into a short fade. A caller hands it the URL, the aspect and the outline; a caller
with its own stand-in for no publication at all, such as `FactionCard`'s cheap disc, draws that
itself and hands over only real URLs.

*Convention. The component is [`PublishedImage`](../../src/app/ui/content/PublishedImage.tsx).
Renderers and publisher captures draw their own images, since they stay isolated from the app kit.
Play's panel thumbnails in the shared inventory, the hand and the battle plan go through it; the 3D
table draws its textures directly, and a piece's face stays plain sand until its texture lands.
Faces that show the same published image share one texture, loaded once and released when the last
of them leaves the table (`sharedPublishedFaces` in `src/app/widgets/tabletop/publishedFaceRetry.ts`),
and a face that mounts while its image is already held draws it in its first frame.*

## Styling and renderers

### One owner per stylesheet, no `composes`

CSS `composes` pulls declarations across module boundaries, so the stylesheet a rule actually comes
from stops being greppable and two files quietly co-own one class. Ownership you cannot grep drifts.
Exactly one TSX component imports each `.module.css`; share through the component, not the stylesheet.

*`check:css-orphans`
([`assert-no-orphan-css-classes.ts`](../../scripts/assert-no-orphan-css-classes.ts)) catches
orphaned or unimported stylesheets, modules and the plain stylesheet a route imports alike, not
`composes` itself; the one-owner rule is convention.
Canonical in [`ui-component-hierarchy.md`](./ui-component-hierarchy.md) (Styling).*

### Layouts arrange content; they do not restyle it

This applies to application components and document renderers. A layout owns placement, dimensions,
order and spacing between its children. The child owns its typography, colour, background, border
and icon treatment. A parent selector must not reach into a child's markup or classes to change
that appearance. Renaming the selector or routing the override through an appearance variable does
not change the ownership.

The existing placement/appearance principle lacked an explicit renderer rule and regression check.
The Rulebook sequence layout exposed that gap by selecting `header h1` and replacing the shared
blue heading bar with smaller, left-aligned text. The intent was to fit more content, but changing
layout also changed the book's visual identity. Interior headings now belong to `RulebookInteriorHeading`
and its CSS Module. Cover titles have a separate owner. Layouts may change the space around a
heading, not how the heading paints. Solve a crowded page through composition or content density;
a deliberate visual variant belongs to the child and requires product approval.

*Enforced for Rulebook headings by the `HeadingConsistency` browser story in
[`RulebookPageLayouts.stories.tsx`](../../src/game/rulebook/RulebookPageLayouts.stories.tsx): it compares
rendered heading appearance across every registered interior layout, page size and design, with and
without an icon. A new layout enters that matrix automatically.
[`rulebookHtmlHeading.test.ts`](../../src/app/print/rulebookHtmlHeading.test.ts) checks the exported
document using only its emitted styles. The broader ownership rule is convention, not a claim of
complete static enforcement.*

### Rulebook prototypes use real pages and blocks

A page or chapter prototype in Storybook is a Rulebook document rendered through
`RulebookDocumentRenderer`, using the supported page layouts and registered blocks. The page size,
content regions, typography, decoration and clipping limits are part of what the user reviews.
A custom JSX page, prototype stylesheet or replacement `blockRenderer` would bypass those limits.

Compose existing blocks first. A missing capability may earn a new block when its purpose applies
to general rulebook authoring. Explain that purpose and give the block its normal data contract,
renderer and editor support. An isolated block story may exercise the component directly; a chapter
story may not substitute its own page body. Examples use the example callout block.

A chapter teaching a game phase uses the phase name as its opening page title, such as
"Shipment and Movement". Put its introduction between that title and the first subsections.
Later pages may use descriptive titles for the part of the phase they explain.

This follows the rejected combat prototypes, which ran in Storybook but used their own page bodies,
typography and footer. The revised chapter stories parse the render document contract and check
that every page region fits. Contract validation and fit are automated; choosing real blocks and
justifying additions remain review obligations.

### Page composition belongs to layouts

The `content-strip` layout keeps the main reading flow above a horizontal bottom strip.
The strip divides its width among the supplied blocks with flex layout.
It can hold decorative illustrations or other supporting blocks, without adding row placement options to each block.

When prose and illustrations need independent placement, the page layout owns their slots,
column widths, row alignment and spacing. Do not add empty illustration columns or procedure
layout to ordinary text blocks. The paired-rows layout provides opening and closing bands around
two pairs of content slots. Flex rows take their height from the taller content and keep their
column proportions aligned. Every slot accepts ordinary rulebook blocks. The band-columns layout
sizes its band to its content and gives the remaining height to the columns; an empty band
collapses instead of reserving a fraction of the page.

Battle plans have a standalone visual block so a page can place them beside a numbered list,
example or other explanation. The existing battle-step block remains available when its combined
explanation and illustration are useful. Standalone battle plans fill the width of their slot,
with equal space for each side, instead of imposing a fixed printed width. Neither block dictates
the page layout.

Piece transfers follow the same separation: the standalone block takes referenced piece groups and
a direction; the piece-movement block adds its numbered explanation and optional board. Neither
requires empty strings to suppress unwanted narrative furniture. Board scenes accept author-supplied
routes, using ordered territory references and optional positions. They draw paths and blocked segments;
they do not calculate game legality. Compact sizing preserves existing scenes, while fit-width uses
the available column at the board's natural proportions.

Ordinary illustrated layouts cap bottom clearance at 35 mm. Tall pages retain their smaller
artwork-based clearance of about 25.7 mm. Paired rows keep their existing 35 mm clearance in either
design. Decoration may extend behind the content area. The compact sequence layout retains its
13 mm clearance, and other restrained layouts retain their own margin. A chapter must not introduce
a stylesheet to alter these rules.

### Renderers stay isolated

Game-asset renderers must paint identically in a Worker, in print, and in the browser, and none of
those load the app shell. So a renderer imports no Mantine, no Radix, and nothing from `src/app`; it
is pure over its inputs. A single app import would couple print and Worker output to the browser
bundle; isolation is what lets one renderer serve three deploy targets.

*Enforced by [`rendererIsolation.test.ts`](../../src/game/rendererIsolation.test.ts). Canonical in
[`AGENTS.md`](../../AGENTS.md) (game assets).*

## Comments

### A comment is a claim, and the claim has to be earned

A comment is not helpful by existing. It earns its place one of two ways: it says what the code and
its tests cannot, or it prevents a specific future mistake. A prevention claim owes a scenario, and
the scenario owes an answer: why would someone realistically go wrong here? Three answers count.
**Precedent**: it already went wrong, in this repo or in the drafting of this very change. **Pull**:
the wrong way is shorter, more idiomatic, or what an editor or a tool proposes. **Invisible
coupling**: the reason lives in another file or another system the reader will not have open.
"Someone might think X" with none of the three attached is a worry, not a scenario. A worry does not
earn a line that every later reader must read and every later change must keep true.

Three kinds never survive. Restating the line below. Narrating what an assertion checks. Arguing
that the change is correct. The last one gets written anyway. It feels like substance, but its
audience is the reviewer, so it belongs in the pull request body, where it is read once and dies
with the review. What survives is written once, in the one place where the reader who would break it
is standing. Changing the fact then means changing one line, not hunting for three that have drifted
apart.

An export is the one case that usually deserves a JSDoc even when its body is plain, because its
reader is often not in the file at all. A hover in another file shows the JSDoc and nothing else, so
it is the one place to say what the value is for and how to use it: the expected call, the companion
it pairs with, the default worth knowing. The test stays the same; from outside the file, the code
the reader cannot see is all of it.

*Convention, with no automated guard. (`local/no-ai-tells` in
[`oxlint-local-plugin.ts`](../../scripts/oxlint-local-plugin.ts) and `check:prose` police how a
comment reads, never whether it earned its place.) Stated here.*
