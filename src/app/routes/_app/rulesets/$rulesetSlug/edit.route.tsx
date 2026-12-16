import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { Announcements, DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Anchor, Group, Popover, Radio, Stack, Text, TextInput } from '@mantine/core';
import { RULESET_ASSET_SLOT_ORDER, RULESET_ASSET_SLOTS } from '@shared/rulesets/assetSlots';
import type { RulesetAssetSlot } from '@shared/rulesets/assetSlots';
import {
  BATTLE_DIALING,
  BATTLE_DIALING_OPTIONS,
  battleDialingOf,
  battleDialingSchema,
} from '@shared/rulesets/battleDialing';
import type { BattleDialing } from '@shared/rulesets/battleDialing';
import { rulesetAboutSchema, rulesetNameSchema } from '@shared/rulesets/validation';
import { userImageSourceUrlSchema } from '@shared/user-images/contract';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { PageState } from '@ui/block/PageState';
import { Section } from '@ui/block/Section';
import type { AuthoringSaveState } from '@ui/content/assetPublishingStatus';
import { EmptyNote } from '@ui/content/EmptyNote';
import { FactionLink } from '@ui/content/FactionLink';
import { helpLines } from '@ui/content/helpLines';
import { HelpMark } from '@ui/content/HelpMark';
import { RULESET_ABOUT_HELP, rulesetAboutCount } from '@ui/content/rulesetAboutHint';
import { SlugRenameNotice } from '@ui/content/SlugRenameNotice';
import { TopicIcon } from '@ui/content/TopicIcon';
import { ControlBlock } from '@ui/control/ControlBlock';
import { FORMATTED_TEXT_SYNTAX_HELP, FormattedTextInput } from '@ui/control/FormattedTextInput';
import { HoldAction } from '@ui/control/HoldAction';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { LoadMoreButton } from '@ui/control/LoadMoreButton';
import { SortableItem } from '@ui/control/SortableItem';
import { SortableReorderHandle } from '@ui/control/SortableReorderHandle';
import { PageLayout } from '@ui/layout/PageLayout';
import { Bullets } from '@ui/list/Bullets';
import { Surface } from '@ui/surface';
import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  CircleCheck,
  Layers3,
  Link2,
  Link2Off,
  Pencil,
  Plus,
  RefreshCw,
  Replace,
  X,
} from 'lucide-react';
import { useReducer, useState } from 'react';

import { usePlayReadiness } from '@db/play';
import type { PlayReadinessCheck } from '@db/play';
import { useReorderRulebooks, useSoftDeleteRulebook } from '@db/rulebooks';
import type { RulebookMetadata } from '@db/rulebooks';
import {
  loadRulesetDetailPage,
  useAddRulesetFaction,
  useClearRulesetAssetSlot,
  useRehostRulesetCover,
  useOrderedRulesetFactions,
  useRemoveRulesetFaction,
  useReorderRulesetFactions,
  useRulesetDetailPage,
  useSetRulesetAssetSlot,
  useUpdateRuleset,
} from '@db/rulesets';
import type { RulesetEntry } from '@db/rulesets';
import { AssetPicker } from '@app/pickers/AssetPicker';
import { FactionPicker } from '@app/pickers/FactionPicker';
import { pageHead } from '@app/routes/pageTitle';
import { RouteNotFound } from '@app/routes/routeStates';
import { AuthoringToolbar, failureStatus } from '@app/widgets/authoring/AuthoringToolbar';
import { useEditPageHeader } from '@app/widgets/authoring/useEditPageHeader';
import { LoginGate } from '@app/widgets/page-message/LoginGate';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RoutePending } from '@app/widgets/page-message/RoutePending';

/**
 * The whole edit page for one ruleset, mounted with `key={r.slug}` so a rename remounts it and resets the draft.
 * It returns the full `PageLayout` itself rather than handing a header slot upward: the layout matches slots by identity, so the band must be this component's own direct child (#444), and per #897 that band stays closed until there are warnings.
 * The identity band with the cover art came off under the same ruling;
 * the toolbar and the page message frames carry the orientation now.
 */
function RulesetEditor({
  initial,
  canRename,
  canDelete,
  rulebooks,
  assetSlots,
}: {
  initial: RulesetEntry;
  canRename: boolean;
  canDelete: boolean;
  rulebooks: RulebookMetadata[];
  assetSlots: { slot: string; asset: SlottedAsset }[];
}) {
  const navigate = useNavigate();
  const updateRuleset = useUpdateRuleset();
  const rehostCover = useRehostRulesetCover();
  const linked = useLinkedFactions(initial._id);
  /* The form shows the URL the author pasted, not the delivery URL the rehost produced from it. */
  const initialCoverInput = initial.cover?.source_url ?? '';
  /* One draft, one reducer (the state rule): a patch arm for typing and a reset arm that returns to the saved row.
     A rename remounts the page via `key`, which is the only replace it knows. */
  const baseline = {
    name: initial.name,
    about: initial.about,
    coverUrl: initialCoverInput,
    battleDialing: battleDialingOf(initial.battle_dialing),
  };
  const [draft, dispatch] = useReducer(
    (
      state: { name: string; about: string; coverUrl: string; battleDialing: BattleDialing },
      event: { kind: 'patch'; update: Partial<typeof state> } | { kind: 'reset' }
    ) => (event.kind === 'reset' ? baseline : { ...state, ...event.update }),
    baseline
  );
  const { name, about, coverUrl, battleDialing } = draft;
  /* The rehost workflow as one value rather than a pending flag beside an error string. */
  const [rehostState, setRehostState] = useState<'idle' | 'pending' | { failed: string }>('idle');

  const mutationError =
    updateRuleset.isError && updateRuleset.error instanceof Error ? updateRuleset.error.message : null;
  const nameCheck = rulesetNameSchema.safeParse(name);
  /* A rename that the shared schema rejects is a field error here, never a thrown parse on save. */
  const nameError = name.trim().length > 0 && !nameCheck.success ? nameCheck.error.issues[0]?.message : undefined;
  const aboutCheck = rulesetAboutSchema.safeParse(about);
  /**
   * The floor applies to every save, with no exemption for the historical empty string, so that Ruleset cannot be saved until someone writes its About.
   * Shown as an error only once something has been typed;
   * an untouched empty field is explained by the requirement line and the disabled button instead.
   */
  const aboutError = about.trim().length > 0 && !aboutCheck.success ? aboutCheck.error.issues[0]?.message : undefined;

  const trimmedCover = coverUrl.trim();
  const coverChanged = trimmedCover !== initialCoverInput;
  const coverCheck = userImageSourceUrlSchema.safeParse(trimmedCover);
  /* Live once a changed, non-empty URL is present, per the about field's own gating below. */
  const coverFormatError =
    coverChanged && trimmedCover !== '' && !coverCheck.success
      ? (coverCheck.error.issues[0]?.message ?? 'Invalid cover image URL')
      : undefined;
  const rehostFailure = typeof rehostState === 'object' ? rehostState.failed : null;
  const warnings = [
    ...(nameError
      ? [
          {
            source: 'Name',
            complaint: nameError,
            focusId: 'ruleset-settings-name',
          },
        ]
      : []),
    ...(aboutError
      ? [
          {
            source: 'About',
            complaint: aboutError,
            focusId: 'ruleset-settings-about',
          },
        ]
      : []),
    ...(coverFormatError
      ? [
          {
            source: 'Cover image',
            complaint: coverFormatError,
            focusId: 'ruleset-settings-cover',
          },
        ]
      : []),
    ...(rehostFailure
      ? [
          {
            source: 'Cover image',
            complaint: rehostFailure,
            focusId: 'ruleset-settings-cover',
          },
        ]
      : []),
  ];
  const validationHeader = useEditPageHeader({
    warnings,
    onFocusWarning: (warning) => document.getElementById(warning.focusId)?.focus(),
  });

  const isDirty =
    name !== baseline.name ||
    about !== baseline.about ||
    coverUrl !== baseline.coverUrl ||
    battleDialing !== baseline.battleDialing;
  const saveState: AuthoringSaveState =
    updateRuleset.isPending || rehostState === 'pending'
      ? 'saving'
      : mutationError || rehostFailure
        ? 'error'
        : updateRuleset.data !== undefined
          ? 'saved'
          : 'idle';

  const save = async () => {
    /*
     * Every save starts by clearing what the previous one left, so the form and the toolbar state only this save's failure.
     * A save that stops at the cover never reaches the update, which would otherwise leave an earlier update failure standing beside the cover's.
     */
    updateRuleset.reset();
    setRehostState('idle');
    if (!nameCheck.success || !aboutCheck.success || coverFormatError !== undefined) {
      return;
    }
    const previousSlug = initial.slug;
    /*
     * A new cover URL goes through the rehost action before anything else is written: the Worker fetches it once and the document ends up serving our copy.
     * A refusal, a dead host or a non-image all surface here as the rehost failure, and the save stops without touching the other fields.
     */
    if (coverChanged && trimmedCover !== '' && coverCheck.success) {
      setRehostState('pending');
      try {
        await rehostCover({ id: initial._id, sourceUrl: coverCheck.data });
        setRehostState('idle');
      } catch (error) {
        setRehostState({
          failed: error instanceof Error ? error.message : 'The cover could not be stored',
        });
        return;
      }
    }
    const clearCover = coverChanged && trimmedCover === '';
    try {
      const entry = await updateRuleset.mutateAsync({
        id: initial._id,
        input: { name: nameCheck.data, about: aboutCheck.data },
        /* Only a cleared cover travels with the update; a rehosted cover is already committed, so the stored one is left alone. */
        clearCover,
        battleDialing,
      });
      if (previousSlug !== entry.slug) {
        void navigate({
          to: '/rulesets/$rulesetSlug/edit',
          params: { rulesetSlug: entry.slug },
          replace: true,
        });
      }
    } catch {
      /* surfaced through mutationError */
    }
  };
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void save();
  };

  const saveFailure = mutationError ?? rehostFailure;
  const toolbar = (
    <AuthoringToolbar
      status={{ isDirty, isNameBlank: name.trim() === '', saveState }}
      copy={{
        saveLabel: 'Save ruleset',
        nameBlankMessage: 'Add a ruleset name before saving; it determines the ruleset URL.',
      }}
      actions={{
        onSave: () => void save(),
        onReset: validationHeader.releasing(() => {
          dispatch({ kind: 'reset' });
          setRehostState('idle');
          updateRuleset.reset();
        }),
        /* Back returns to the ruleset itself, the page Edit came from, so no second "View ruleset" action is needed. */
        onBack: () =>
          navigate({
            to: '/rulesets/$rulesetSlug',
            params: { rulesetSlug: initial.slug },
          }),
      }}
      statuses={[failureStatus(saveFailure)]}
    />
  );

  return (
    <PageLayout>
      {validationHeader.slot}
      <PageLayout.Toolbar>{toolbar}</PageLayout.Toolbar>
      <PageLayout.Content>
        <Stack gap="lg">
          <Surface padding="lg">
            <Stack component="form" gap="md" onSubmit={handleSubmit} onBlurCapture={validationHeader.settle}>
              <ControlBlock
                title="Name"
                description={
                  canRename ? (
                    <SlugRenameNotice noun="ruleset" url={`…/rulesets/${initial.slug}`} />
                  ) : (
                    'Only the ruleset owner can rename it.'
                  )
                }
                inputId="ruleset-settings-name"
                input={(fieldProps) => (
                  <TextInput
                    {...fieldProps}
                    name="name"
                    required
                    error={nameError}
                    value={name}
                    onChange={(event) =>
                      dispatch({
                        kind: 'patch',
                        update: { name: event.currentTarget.value },
                      })
                    }
                    disabled={!canRename}
                  />
                )}
              />

              <ControlBlock
                title="About"
                description={helpLines(RULESET_ABOUT_HELP, FORMATTED_TEXT_SYNTAX_HELP)}
                inputId="ruleset-settings-about"
                input={(fieldProps) => (
                  <FormattedTextInput
                    {...fieldProps}
                    name="about"
                    description={rulesetAboutCount(about)}
                    error={aboutError}
                    required
                    minRows={4}
                    value={about}
                    onChange={(next) => dispatch({ kind: 'patch', update: { about: next } })}
                  />
                )}
              />

              <ControlBlock
                title="Cover image URL"
                description={
                  'Optional. A full https:// URL.\nSaving stores a copy, so later changes at the source do not show here.\nLeave empty to clear the cover.'
                }
                inputId="ruleset-settings-cover"
                input={(fieldProps) => (
                  <TextInput
                    {...fieldProps}
                    type="url"
                    error={coverFormatError ?? rehostFailure ?? undefined}
                    value={coverUrl}
                    onChange={(event) =>
                      dispatch({
                        kind: 'patch',
                        update: { coverUrl: event.currentTarget.value },
                      })
                    }
                    placeholder="https://…"
                    autoComplete="off"
                  />
                )}
              />

              <ControlBlock
                title="Battle dialing"
                description={
                  "How battle wheels count troops and spice in this ruleset's games.\nA game keeps the choice it started with."
                }
                input={
                  <Radio.Group
                    aria-label="Battle dialing"
                    name="battle-dialing"
                    value={battleDialing}
                    onChange={(value) =>
                      dispatch({ kind: 'patch', update: { battleDialing: battleDialingSchema.parse(value) } })
                    }
                  >
                    <Stack gap="sm">
                      {BATTLE_DIALING.map((option) => (
                        <Radio
                          key={option}
                          value={option}
                          label={BATTLE_DIALING_OPTIONS[option].label}
                          description={BATTLE_DIALING_OPTIONS[option].description}
                        />
                      ))}
                    </Stack>
                  </Radio.Group>
                }
              />

              <ActionError subject="Cover" verb="store" error={rehostFailure} />
              <ActionError subject="Ruleset" verb="save" error={mutationError} />
            </Stack>
          </Surface>
          <RulesetRulebooks
            rulebooks={rulebooks}
            rulesetSlug={initial.slug}
            rulesetId={initial._id}
            canDelete={canDelete}
          />
          <RulesetFactions rulesetId={initial._id} rulesetName={initial.name} linked={linked} />
          {/* A sibling pane rather than a nested one: surfaces do not nest, and slots are a different subject from the ruleset's own fields. */}
          <Surface padding="lg">
            <RulesetAssetSlots rulesetId={initial.id} slots={assetSlots} />
          </Surface>
          <RulesetPlayReadiness ruleset={initial} slots={assetSlots} linked={linked.ordered} />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

export const Route = createFileRoute('/_app/rulesets/$rulesetSlug/edit')({
  loader: async ({ params }) => {
    const detailPage = await loadRulesetDetailPage(params.rulesetSlug);
    if (!detailPage) {
      return { notFound: true as const };
    }
    return { notFound: false as const, detailPage };
  },
  /* A missing ruleset comes back as `notFound: true`, not a thrown notFound, so the head names that page itself. */
  head: ({ loaderData }) =>
    pageHead(
      !loaderData
        ? 'Edit ruleset'
        : loaderData.notFound
          ? 'Page not found'
          : `Edit ${loaderData.detailPage.ruleset.name}`
    ),
  component: RulesetEditPage,
});

function RulesetEditPage() {
  const { rulesetSlug } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const detailSeed = !loaderData.notFound && loaderData.detailPage ? loaderData.detailPage : undefined;
  const pageQuery = useRulesetDetailPage(rulesetSlug, {
    initialData: detailSeed,
  });
  const page = pageQuery.data;

  /* One condition, because the loader's verdict and a missing row are the same page to the reader.
     They were two identical blocks before, which is how they stayed identical. */
  if (loaderData.notFound || !page?.ruleset) {
    return (
      <RouteNotFound
        title="Edit ruleset"
        back={<PageMessage.Back to="/rulesets">Back to rulesets</PageMessage.Back>}
        noun="ruleset"
      />
    );
  }

  const r = page.ruleset;
  const viewerAccess = page.viewerAccess;
  /* The ruleset's name rather than the identity band it wears when loaded: a message page says what
     it is about in words, and the band with its cover art belongs to the page that has something to
     edit. The way back points at the ruleset itself, which is the more useful of the two
     destinations the toolbar offered. */
  const guardBack = (
    <PageMessage.Back to="/rulesets/$rulesetSlug" params={{ rulesetSlug: r.slug }}>
      Back to ruleset
    </PageMessage.Back>
  );

  if (!page.viewerResolved) {
    return (
      <RoutePending size="compact" title={`Edit ${r.name}`} back={guardBack} loading="Loading your profile">
        Checking what you may change here.
      </RoutePending>
    );
  }

  if (viewerAccess.viewer.kind === 'anonymous') {
    return (
      <PageMessage size="compact" title={`Edit ${r.name}`} back={guardBack}>
        <LoginGate action="edit this ruleset" />
      </PageMessage>
    );
  }

  if (!viewerAccess.capabilities.edit) {
    return (
      <PageMessage size="compact" title={`Edit ${r.name}`} back={guardBack}>
        <PageState kind="absent" title="You cannot edit this ruleset">
          {r.group_id
            ? 'Only the ruleset owner or an active member of its group can edit this ruleset.'
            : 'Only the ruleset owner can edit this ruleset.'}
        </PageState>
      </PageMessage>
    );
  }

  return (
    <RulesetEditor
      key={r.slug}
      initial={r}
      canRename={viewerAccess.capabilities.rename}
      canDelete={viewerAccess.capabilities.delete}
      rulebooks={page.rulebooks}
      assetSlots={page.assetSlots}
    />
  );
}

type SlottedAsset = { id: string; type: string; slug: string; name: string };

/**
 * Whether a game can start with this ruleset, by the game's own captures, so the content left to fix is named here rather than when a game is created.
 * It checks the factions the Factions list has loaded, and checks again whenever a slot or a linked faction changes on this page, when the window regains focus, and on Check again.
 */
function RulesetPlayReadiness({
  ruleset,
  slots,
  linked,
}: {
  ruleset: RulesetEntry;
  slots: { slot: string; asset: SlottedAsset }[];
  linked: LinkedFactions['ordered'];
}) {
  const factions = linked?.factions.map((faction) => ({ id: faction._id as string, name: faction.name }));
  const revision = slots.map((entry) => `${entry.slot}:${entry.asset.id}`).join('|');
  const { check, recheck } = usePlayReadiness({ id: ruleset._id, name: ruleset.name }, factions, revision);
  return (
    <PlayReadinessReport
      check={check}
      onRecheck={recheck}
      checkedFactionLimit={linked?.hasMore ? linked.factions.length : undefined}
    />
  );
}

/* One problem as a line: what it is about, then what is wrong with it. */
function problemLine({ subject, reason }: { subject: string; reason: string }) {
  return `${subject[0]?.toUpperCase() ?? ''}${subject.slice(1)}: ${reason}`;
}

/* What stops the ruleset and what sets each faction aside in the draft, with the ready factions named in one line rather than a row each. */
function PlayReadinessReport({
  check,
  onRecheck,
  checkedFactionLimit,
}: {
  check: PlayReadinessCheck;
  onRecheck: () => void;
  /* How many linked factions were checked, when the ruleset links more than that. */
  checkedFactionLimit: number | undefined;
}) {
  const entries = check.status === 'checked' ? check.entries : [];
  const blocked = entries.filter((entry) => entry.problems.length > 0);
  const ready = entries.filter((entry) => entry.kind === 'faction' && entry.problems.length === 0);
  const rulesetBlocked = blocked.some((entry) => entry.kind === 'ruleset');

  return (
    <Section
      id="play-readiness"
      title="Ready for Play"
      action={
        <LabeledAction
          size="compact-sm"
          icon={<RefreshCw size={14} />}
          busy={check.status === 'checking'}
          onClick={onRecheck}
        >
          Check again
        </LabeledAction>
      }
    >
      <Surface padding="lg">
        <Stack gap="md" aria-busy={check.status === 'checking'}>
          <Text size="sm" c="dimmed" role="status">
            {summary(check, rulesetBlocked, blocked.length, checkedFactionLimit)}
          </Text>
          {blocked.length ? (
            <Bullets>
              {blocked.map((entry) => (
                <Bullets.Item
                  key={`${entry.kind}:${entry.id}`}
                  icon={<CircleAlert size={18} />}
                  title={entry.kind === 'ruleset' ? `Ruleset ${entry.name}` : entry.name}
                  detail={
                    <Stack component="span" gap={2}>
                      {entry.problems.map((problem, index) => (
                        <span key={index}>{problemLine(problem)}</span>
                      ))}
                    </Stack>
                  }
                />
              ))}
            </Bullets>
          ) : null}
          {ready.length ? (
            <Bullets>
              <Bullets.Item
                icon={<CircleCheck size={18} />}
                title={ready.length === 1 ? '1 faction ready' : `${ready.length} factions ready`}
                detail={ready.map((entry) => entry.name).join(', ')}
              />
            </Bullets>
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

function summary(check: PlayReadinessCheck, rulesetBlocked: boolean, blocked: number, limit: number | undefined) {
  const verdict = judgement(check, rulesetBlocked, blocked, limit !== undefined);
  return check.status === 'checked' && limit !== undefined
    ? `${verdict} Only the first ${limit} linked factions were checked; the draft checks the rest when it deals them.`
    : verdict;
}

function judgement(check: PlayReadinessCheck, rulesetBlocked: boolean, blocked: number, truncated: boolean) {
  switch (check.status) {
    case 'checking':
      return 'Checking the ruleset and its factions the way a new game does…';
    case 'failed':
      return `The check could not finish: ${check.reason}`;
    case 'checked':
      if (rulesetBlocked) {
        return 'A game cannot start with this ruleset yet. Fix the ruleset problems below.';
      }
      if (blocked) {
        return `A game can start. The draft sets aside ${blocked === 1 ? 'the faction below until it is' : `the ${blocked} factions below until they are`} fixed.`;
      }
      return truncated
        ? 'A game can start with this ruleset and deal every faction checked.'
        : 'A game can start with this ruleset and deal every faction.';
  }
}

/* The Factions list's first load and each "Load more": a ruleset seldom has more, and dragging only reorders what is loaded. */
const FACTION_LIST_STEP = 50;

/**
 * The ruleset's factions in its own order, as plain links: drag one to move it, remove one with its button, and add one from the picker.
 * The ruleset's page shows the first few in this order, so this is where the order is set.
 * A drag saves at once and the list keeps the new order until the saved one arrives;
 * dragging among the loaded factions leaves the unloaded ones after them.
 */
/** What a screen reader hears while a faction is dragged: its name and places, never its id. */
function factionAnnouncements(factions: { _id: string; name: string }[]): Announcements {
  const name = (id: string | number) => factions.find((faction) => faction._id === id)?.name ?? 'Faction';
  const place = (id: string | number) =>
    `position ${factions.findIndex((faction) => faction._id === id) + 1} of ${factions.length}`;
  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, at ${place(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} is over ${place(over.id)}.` : `${name(active.id)} is no longer over the list.`,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} was dropped at ${place(over.id)}.` : `${name(active.id)} was dropped.`,
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };
}

/*
 * The ruleset's linked factions as the page reads them once, for the Factions list and the readiness check alike, so the editor holds one subscription for them.
 * The last answer stays while Load more asks for a longer list, so the list and the button keep their place and focus.
 */
function useLinkedFactions(rulesetId: RulesetEntry['_id']) {
  const [limit, setLimit] = useState(FACTION_LIST_STEP);
  const answered = useOrderedRulesetFactions(rulesetId, limit);
  const [lastAnswered, setLastAnswered] = useState(answered);
  if (answered !== undefined && answered !== lastAnswered) {
    setLastAnswered(answered);
  }
  return {
    ordered: answered ?? lastAnswered,
    loadMore: () => setLimit((current) => (answered === undefined ? current : current + FACTION_LIST_STEP)),
  };
}

/*
 * Spelled out rather than `ReturnType<typeof useLinkedFactions>`: the route splitter keeps any local function a type names in the
 * route definition every page loads, and with it this page's whole data module.
 */
type LinkedFactions = { ordered: ReturnType<typeof useOrderedRulesetFactions>; loadMore: () => void };

function RulesetFactions({
  rulesetId,
  rulesetName,
  linked: { ordered, loadMore },
}: {
  rulesetId: RulesetEntry['_id'];
  rulesetName: string;
  linked: LinkedFactions;
}) {
  const addFaction = useAddRulesetFaction();
  const removeFaction = useRemoveRulesetFaction();
  const reorder = useReorderRulesetFactions();
  /* The order a drag asked for, shown until the query answers with a new list; keyed by that list so a fresh answer replaces it. */
  const [draftOrder, setDraftOrder] = useState<{
    basis: unknown;
    ids: string[];
  } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  const saved = ordered?.factions ?? [];
  const byId = new Map(saved.map((faction) => [faction._id as string, faction]));
  const factions =
    draftOrder && draftOrder.basis === ordered ? draftOrder.ids.flatMap((id) => byId.get(id) ?? []) : saved;
  const error = addFaction.error ?? removeFaction.error ?? reorder.error;
  const pending = addFaction.isPending || removeFaction.isPending;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const from = factions.findIndex((faction) => faction._id === active.id);
    const to = over ? factions.findIndex((faction) => faction._id === over.id) : -1;
    if (from < 0 || to < 0 || from === to) {
      return;
    }
    const ids = arrayMove(factions, from, to).map((faction) => faction._id);
    setDraftOrder({ basis: ordered, ids });
    /* A refused save drops its own draft, so the list shows the saved order again; a later drag's draft stays. */
    reorder.mutate(
      { rulesetId, factionIds: ids },
      {
        onError: () => setDraftOrder((current) => (current?.ids === ids ? null : current)),
      }
    );
  };

  return (
    <Section id="factions" title="Factions" icon={<Layers3 size={20} aria-hidden />}>
      <Surface padding="lg">
        <Stack gap="md">
          <ActionError subject="Factions" verb="update" error={error} />
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm" c="dimmed">
              {ordered === undefined ? 'Loading factions…' : 'Drag a faction to change its place.'}
            </Text>
            <AddFactionPopover
              disabled={pending}
              linkedSlugs={saved.map((faction) => faction.slug)}
              rulesetName={rulesetName}
              onAdd={(factionId) => addFaction.mutate({ rulesetId, factionId })}
            />
          </Group>
          {ordered && factions.length === 0 ? (
            <EmptyNote>No factions have been added to this ruleset yet.</EmptyNote>
          ) : null}
          {factions.length > 0 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              accessibility={{ announcements: factionAnnouncements(factions) }}
            >
              <SortableContext items={factions.map((faction) => faction._id)} strategy={verticalListSortingStrategy}>
                <Stack component="ol" aria-label="Factions" gap="xs" m={0} p={0} style={{ listStyle: 'none' }}>
                  {factions.map((faction) => (
                    <SortableItem as="li" key={faction._id} id={faction._id}>
                      {(handle) => (
                        <Group gap="sm" wrap="nowrap">
                          <SortableReorderHandle label={`Move ${faction.name}`} {...handle} />
                          <FactionLink
                            slug={faction.slug}
                            name={faction.name}
                            emblem={faction.emblem}
                            background={faction.background}
                            style={{ flex: 1, minWidth: 0 }}
                          />
                          <IconAction
                            label={`Remove ${faction.name} from ${rulesetName}`}
                            intent="neutral"
                            emphasis="quiet"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              removeFaction.mutate({
                                rulesetId,
                                factionId: faction._id,
                              })
                            }
                            icon={<Link2Off size={16} aria-hidden />}
                          />
                        </Group>
                      )}
                    </SortableItem>
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
          ) : null}
          {ordered?.hasMore ? <LoadMoreButton loading={false} onLoadMore={loadMore} /> : null}
          <Text size="xs" c="dimmed">
            Changes save immediately. The ruleset page shows the first three. Removing a faction only takes it out of
            this ruleset.
          </Text>
        </Stack>
      </Surface>
    </Section>
  );
}

/**
 * The Factions section's affordance that adds a faction to this ruleset.
 * It owns the open state and nothing else: the picker is mounted only while the popover is open, so its subscription lives exactly that long, which is the contract `AGENTS.md` sets for a Picker's container.
 * The commit is the caller's;
 * this reports the chosen faction's id and closes.
 */
function AddFactionPopover({
  disabled,
  linkedSlugs,
  rulesetName,
  onAdd,
}: {
  disabled: boolean;
  /** The loaded linked factions, which the picker leaves out; adding an unloaded one again changes nothing. */
  linkedSlugs: string[];
  rulesetName: string;
  onAdd: (factionId: string) => void;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-end"
      width={440}
      shadow="md"
      withArrow
      /* A 440px pane over a 40px trigger is slid by `shift` to fit, and a side-anchored arrow goes with the pane rather than staying on the control that opened it (#715). */
      arrowPosition="center"
      trapFocus
      returnFocus
    >
      <Popover.Target>
        <IconAction
          label="Add a faction"
          emphasis="standard"
          intent="neutral"
          size="sm"
          disabled={disabled}
          onClick={() => setOpened((current) => !current)}
          icon={<Link2 size={17} aria-hidden />}
        />
      </Popover.Target>
      <Popover.Dropdown>
        {opened ? (
          <FactionPicker
            excludeSlugs={linkedSlugs}
            copy={{
              title: 'Add a faction',
              intro: `Choose a faction to add to ${rulesetName}. Factions already in it are not listed.`,
              errorTitle: 'Faction could not be added',
              emptyMessage: 'Every faction is already in this ruleset.',
              confirmTitle: `Add this faction to ${rulesetName}?`,
              /* No warning: nothing is overwritten, and the list's remove button takes it straight back out. */
              confirmLabel: 'Add faction',
              confirmIntent: 'positive',
            }}
            onCancel={() => setOpened(false)}
            onPick={(picked) => {
              onAdd(picked.id);
              setOpened(false);
            }}
          />
        ) : null}
      </Popover.Dropdown>
    </Popover>
  );
}

function RulesetRulebooks({
  rulebooks,
  rulesetSlug,
  rulesetId,
  canDelete,
}: {
  rulebooks: RulebookMetadata[];
  rulesetSlug: string;
  rulesetId: RulebookMetadata['ruleset_id'];
  canDelete: boolean;
}) {
  const reorder = useReorderRulebooks();
  const remove = useSoftDeleteRulebook();
  const pending = reorder.isPending || remove.isPending;
  const error = reorder.error ?? remove.error;
  function move(index: number, direction: -1 | 1) {
    const ids = rulebooks.map((book) => book._id);
    const target = index + direction;
    if (pending || target < 0 || target >= ids.length) {
      return;
    }
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate({ rulesetId, rulebookIds: ids });
  }
  return (
    <Section id="rulebooks" title="Rulebooks" icon={<TopicIcon topic="rules" size={20} />}>
      <Surface padding="lg">
        <Stack gap="md">
          <ActionError subject="Rulebooks" verb="update" error={error} />
          {rulebooks.length === 0 ? <EmptyNote>No Rulebooks yet.</EmptyNote> : null}
          <Stack component="ol" aria-label="Rulebooks" gap="sm" m={0} p={0} style={{ listStyle: 'none' }}>
            {rulebooks.map((book, index) => (
              <Group component="li" key={book._id} gap="sm" wrap="nowrap">
                <Text fw={600} miw={0} style={{ flex: 1, overflowWrap: 'anywhere' }}>
                  {book.name}
                </Text>
                <Group gap="xs" wrap="nowrap">
                  <IconAction
                    label={`Edit ${book.name}`}
                    intent="neutral"
                    emphasis="quiet"
                    size="sm"
                    icon={<Pencil size={16} aria-hidden />}
                    renderRoot={(props) => (
                      <Link
                        {...props}
                        to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/edit"
                        params={{ rulesetSlug, rulebookSlug: book.slug }}
                      />
                    )}
                  />
                  <IconAction
                    label={`Move ${book.name} up`}
                    intent="neutral"
                    emphasis="quiet"
                    size="sm"
                    disabled={pending || index === 0}
                    onClick={() => move(index, -1)}
                    icon={<ArrowUp size={16} aria-hidden />}
                  />
                  <IconAction
                    label={`Move ${book.name} down`}
                    intent="neutral"
                    emphasis="quiet"
                    size="sm"
                    disabled={pending || index === rulebooks.length - 1}
                    onClick={() => move(index, 1)}
                    icon={<ArrowDown size={16} aria-hidden />}
                  />
                  {canDelete ? (
                    <HoldAction
                      label={`Delete ${book.name}`}
                      size="sm"
                      pending={remove.isPending}
                      disabled={reorder.isPending}
                      onConfirm={() => remove.mutate({ rulebookId: book._id })}
                    />
                  ) : null}
                </Group>
              </Group>
            ))}
          </Stack>
          {rulebooks.length > 0 ? (
            <Text size="xs" c="dimmed">
              Order changes save immediately. Rename a Rulebook in its editor.
              {canDelete
                ? ' Hold Delete for five seconds to remove it and break its reader links. Contents and Editions remain stored for administrator recovery.'
                : ''}
            </Text>
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

const STORM_FALLBACK_HELP =
  'Every game gets a storm deck.\nWith this slot empty, a game uses a custom deck of storm cards if there is one,\nand otherwise the standard Storm Deck.';

/**
 * A ruleset's asset slots.
 *
 * Slots are curatorial labels, so a slot demands only the kind it holds and an empty slot is a legal state rather than a warning.
 * The single-asset slots replace rather than refuse: choosing a second deck for `treachery` swaps it, which is what "at most one" means to someone filling it in.
 */
function RulesetAssetSlots({
  rulesetId,
  slots,
}: {
  rulesetId: string;
  slots: { slot: string; asset: SlottedAsset }[];
}) {
  const setSlot = useSetRulesetAssetSlot();
  const clearSlot = useClearRulesetAssetSlot();
  const [openSlot, setOpenSlot] = useState<RulesetAssetSlot | null>(null);

  return (
    <Section
      title="Board, decks and bundles"
      help={
        'What this ruleset puts on the table.\nChoose a board to make it available for Play. Any deck may fill any deck slot.\nThe Storm deck holds storm cards only.\nDiscovery tokens start face down in the game box, one pile per back.\nTroops can stand on them.'
      }
    >
      <ActionError subject="Slot" verb="fill" error={setSlot.error} />
      <ActionError subject="Slot" verb="clear" error={clearSlot.error} />
      {RULESET_ASSET_SLOT_ORDER.map((slot) => {
        const rule = RULESET_ASSET_SLOTS[slot];
        const held = slots.filter((entry) => entry.slot === slot).map((entry) => entry.asset);
        return (
          <Stack key={slot} gap="xs">
            <Group justify="space-between" align="center" wrap="nowrap">
              <Text size="sm" fw={600}>
                {rule.label}
              </Text>
              {/* Gated by the popover: the picker subscribes on mount, so it must not mount until asked for. */}
              <Popover
                opened={openSlot === slot}
                onChange={(opened) => setOpenSlot(opened ? slot : null)}
                width={340}
                position="bottom-end"
                withinPortal
              >
                <Popover.Target>
                  <LabeledAction
                    size="compact-sm"
                    intent={rule.single && held.length > 0 ? 'neutral' : 'positive'}
                    icon={rule.single && held.length > 0 ? <Replace size={14} /> : <Plus size={14} />}
                    onClick={() => setOpenSlot(openSlot === slot ? null : slot)}
                  >
                    {rule.single && held.length > 0 ? 'Change' : 'Add'}
                  </LabeledAction>
                </Popover.Target>
                <Popover.Dropdown>
                  <AssetPicker
                    types={[rule.holds]}
                    excludeIds={held.map((asset) => asset.id)}
                    copy={{
                      searchLabel: `Search ${rule.noun}`,
                      searchPlaceholder: 'Type a name, slug or owner…',
                      emptyMessage: `No ${rule.noun} exist yet.`,
                    }}
                    onPick={(picked) => {
                      setOpenSlot(null);
                      setSlot.mutate({ rulesetId, assetId: picked.id, slot });
                    }}
                    onCancel={() => setOpenSlot(null)}
                  />
                </Popover.Dropdown>
              </Popover>
            </Group>
            {held.length === 0 && slot === 'storm' ? (
              /* An empty storm slot is not missing: a game still lays out a storm deck (#3048). */
              <Group gap={6} wrap="nowrap">
                <Text size="sm" c="dimmed">
                  Uses the standard Storm Deck.
                </Text>
                <HelpMark text={STORM_FALLBACK_HELP} />
              </Group>
            ) : held.length === 0 ? (
              <Text size="sm" c="dimmed">
                Empty.
              </Text>
            ) : (
              <Stack gap={4}>
                {held.map((asset) => (
                  <Group key={asset.id} gap="xs" wrap="nowrap">
                    <Anchor
                      size="sm"
                      style={{ flex: 1, minWidth: 0 }}
                      renderRoot={(rootProps) => (
                        <Link {...rootProps} to="/assets/$type/$slug" params={{ type: asset.type, slug: asset.slug }} />
                      )}
                    >
                      {asset.name}
                    </Anchor>
                    <IconAction
                      label={`Remove ${asset.name} from ${rule.label}`}
                      emphasis="quiet"
                      intent="negative"
                      size="sm"
                      onClick={() => clearSlot.mutate({ rulesetId, assetId: asset.id, slot })}
                      icon={<X size={15} aria-hidden />}
                    />
                  </Group>
                ))}
              </Stack>
            )}
          </Stack>
        );
      })}
    </Section>
  );
}
