/* oxlint-disable-next-line no-restricted-imports -- The edition number is printed on the cover thumbnail, not a status. */
import { Anchor, Badge, Box, Menu, Select, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { parseFaqCatalogueSearch } from '@shared/faq/catalogueSearch';
import { FAQ_TAG_VALUES } from '@shared/faq/tags';
import type { FaqTag } from '@shared/faq/tags';
import { isRouteNoticeCode } from '@shared/routeNotices';
import type { RouteNoticeCode } from '@shared/routeNotices';
import { getRulebookSize } from '@shared/rulebooks/settings';
import { isSearchFixture } from '@shared/searchEligibility';
import { Link, createFileRoute, notFound, redirect, useNavigate } from '@tanstack/react-router';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { FactionCard } from '@ui/block/FactionCard';
import { Notice } from '@ui/block/Notice';
import { PageIdentity } from '@ui/block/PageIdentity';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EmptyNote } from '@ui/content/EmptyNote';
import { FAQ_TAG_LABELS } from '@ui/content/faqTagLabels';
import { FormattedTextSource } from '@ui/content/FormattedText';
import { NameDisc } from '@ui/content/NameDisc';
import { RulebookPreview } from '@ui/content/RulebookPreview';
import { TopicIcon } from '@ui/content/TopicIcon';
import { AssignOptions, AssignPopover } from '@ui/control/AssignPopover';
import { HoldAction } from '@ui/control/HoldAction';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { ColumnsWithRailLayout } from '@ui/layout/ColumnsWithRailLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { FaqList } from '@ui/list/FaqList';
import { Surface } from '@ui/surface';
import { Toolbar } from '@ui/surface/Toolbar';
import {
  ArrowRight,
  EllipsisVertical,
  FileDown,
  FileText,
  History,
  Layers3,
  MessageCircleQuestion,
  MessageCircleQuestionMark,
  Pencil,
  RefreshCw,
  Search,
  UserRoundMinus,
  UsersRound,
  Video,
} from 'lucide-react';
import { useState } from 'react';

import type { FaqItemWithDetails } from '@db/faq';
import { useCurrentProfile } from '@db/profiles';
import { useRetryRulebookFirstPagePreview } from '@db/rulebooks';
import type { RulebookListEntry } from '@db/rulebooks';
import { loadRulesetDetailPage, useDeleteRuleset, useRulesetDetailPage, useSetRulesetGroup } from '@db/rulesets';
import type { RulesetDetailPublicPage } from '@db/rulesets';
import { redirectFromFormerAddress } from '@app/routes/formerAddress';
import { profileLink, publicDescription, publicPageHead, useLivePageTitle } from '@app/routes/publicPage';
import { resolveRouteNotice } from '@app/routes/routeNotices';
import { RouteLoadError, RouteNotFound } from '@app/routes/routeStates';
import { AssetFace } from '@app/widgets/asset-face/AssetFace';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RoutePending } from '@app/widgets/page-message/RoutePending';
import { VideoShelf } from '@app/widgets/video/VideoShelf';

import { rulesetFaqStats } from './faqStats';
import styles from './index.module.css';

function RulesetRulebooks({
  rulebooks,
  rulesetSlug,
  canEdit,
}: {
  rulebooks: RulebookListEntry[];
  rulesetSlug: string;
  canEdit: boolean;
}) {
  const retryPreview = useRetryRulebookFirstPagePreview();
  return (
    <Section id="rulebooks" title="Rulebooks" icon={<TopicIcon topic="rules" size={20} />}>
      {rulebooks.length === 0 ? (
        <EmptyNote>{canEdit ? 'No Rulebooks yet. Add one from the toolbar.' : 'No Rulebooks yet.'}</EmptyNote>
      ) : (
        <Box className={styles.rulebooks} role="list" aria-label="Rulebooks">
          {rulebooks.map((rulebook) => {
            const dimensions = getRulebookSize(rulebook.settings.size);
            return (
              <Box
                key={rulebook._id}
                role="listitem"
                pos="relative"
                className={styles.rulebookItem}
                style={{ '--rulebook-aspect': dimensions.widthMm / dimensions.heightMm }}
              >
                <Surface
                  className={styles.rulebookCard}
                  withBorder={false}
                  interactive
                  aria-label={`Read ${rulebook.name}`}
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug"
                      params={{ rulesetSlug, rulebookSlug: rulebook.slug }}
                    />
                  )}
                >
                  <Box pos="relative" className={styles.rulebookCover}>
                    <RulebookPreview
                      name={rulebook.name}
                      size={rulebook.settings.size}
                      imageUrl={rulebook.first_page_image_url}
                      status={rulebook.first_page_capture_status}
                    />
                    <Box pos="absolute" bottom={8} right={8}>
                      <Tooltip label={`Edition ${rulebook.current_edition_number}`}>
                        <Badge
                          color="dark"
                          variant="filled"
                          radius="sm"
                          tt="none"
                          role="img"
                          aria-label={`Edition ${rulebook.current_edition_number}`}
                        >
                          v{rulebook.current_edition_number}
                        </Badge>
                      </Tooltip>
                    </Box>
                  </Box>
                  <Stack gap="xs" p="sm">
                    <Text fw={600} size="sm" ta="center" lineClamp={2}>
                      {rulebook.name}
                    </Text>
                    <Text size="xs" c="dimmed" ta="center">
                      {rulebook.edition_published_at ? (
                        <>
                          Updated{' '}
                          <time dateTime={rulebook.edition_published_at}>
                            {formatStableDate(rulebook.edition_published_at)}
                          </time>
                        </>
                      ) : (
                        'Publication date unavailable'
                      )}
                    </Text>
                  </Stack>
                </Surface>
                {/* The menu is every viewer's, because Edition history is a read path; editing joins it for those who may edit. */}
                <Box pos="absolute" top={8} left={8}>
                  <Menu position="bottom-end" shadow="md" withinPortal>
                    <Menu.Target>
                      <IconAction
                        label={`Actions for ${rulebook.name}`}
                        emphasis="standard"
                        intent="neutral"
                        size="sm"
                        icon={<EllipsisVertical size={15} aria-hidden />}
                      />
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<History size={15} aria-hidden />}
                        renderRoot={(props) => (
                          <Link
                            {...props}
                            to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/editions"
                            params={{ rulesetSlug, rulebookSlug: rulebook.slug }}
                          />
                        )}
                      >
                        Editions
                      </Menu.Item>
                      {/* A file entry appears only once its bytes are ready, so the menu never links to a 404. */}
                      {rulebook.html.status === 'ready' && rulebook.html.href ? (
                        <Menu.Item
                          leftSection={<FileText size={15} aria-hidden />}
                          renderRoot={(props) => (
                            <a {...props} href={rulebook.html.href ?? undefined} target="_blank" rel="noreferrer">
                              {props.children}
                            </a>
                          )}
                        >
                          Open HTML
                        </Menu.Item>
                      ) : null}
                      {rulebook.pdf.status === 'ready' && rulebook.pdf.href ? (
                        <Menu.Item
                          leftSection={<FileDown size={15} aria-hidden />}
                          renderRoot={(props) => (
                            <a {...props} href={rulebook.pdf.href ?? undefined} target="_blank" rel="noreferrer">
                              {props.children}
                            </a>
                          )}
                        >
                          Open PDF
                        </Menu.Item>
                      ) : null}
                      {canEdit ? (
                        <Menu.Item
                          leftSection={<Pencil size={15} aria-hidden />}
                          renderRoot={(props) => (
                            <Link
                              {...props}
                              to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/edit"
                              params={{ rulesetSlug, rulebookSlug: rulebook.slug }}
                            />
                          )}
                        >
                          Edit
                        </Menu.Item>
                      ) : null}
                      {canEdit && rulebook.first_page_capture_status === 'failed' ? (
                        <Menu.Item
                          leftSection={<RefreshCw size={15} aria-hidden />}
                          disabled={retryPreview.isPending}
                          onClick={() => retryPreview.mutate({ rulebookId: rulebook._id })}
                        >
                          Retry preview
                        </Menu.Item>
                      ) : null}
                    </Menu.Dropdown>
                  </Menu>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </Section>
  );
}

/** The first factions made for this ruleset, with a way to the rest. */
function RulesetFactions({
  rulesetSlug,
  factions,
  count,
}: {
  rulesetSlug: string;
  factions: RulesetDetailPublicPage['factionPreview'];
  count: number;
}) {
  return (
    <Section id="factions" icon={<Layers3 size={20} aria-hidden />} title="Factions">
      {count > 0 ? (
        <Stack gap="md">
          {factions.map((faction) => (
            <FactionCard key={faction._id} faction={faction} />
          ))}
          {count > factions.length ? (
            <LabeledAction
              icon={<TopicIcon topic="factions" size={16} />}
              renderRoot={(props) => <Link {...props} to="/factions" search={{ ruleset: rulesetSlug }} />}
            >
              {`All ${count} factions`}
            </LabeledAction>
          ) : null}
        </Stack>
      ) : (
        <EmptyNote>No factions have been added to this ruleset yet.</EmptyNote>
      )}
    </Section>
  );
}

/** The videos that teach this ruleset, latest recording first; a ruleset nobody has taught on video has no such section. */
function RulesetTeachings({ videos }: { videos: RulesetDetailPublicPage['teachings'] }) {
  return videos.length === 0 ? null : (
    <Section
      id="teachings"
      title="Learn it on video"
      icon={<Video size={20} aria-hidden />}
      help="Videos that teach these rules, the latest recording first."
      action={
        <Anchor
          renderRoot={(props) => <Link {...props} to="/videos" search={{ category: 'teaching' }} />}
          fw={700}
          size="sm"
        >
          All teaching videos <ArrowRight size={14} aria-hidden />
        </Anchor>
      }
    >
      <VideoShelf label="Learn it on video" videos={videos} />
    </Section>
  );
}

/**
 * The board this ruleset plays on, drawn as its published face and linking to its page.
 * An empty board slot draws the missing face as its placeholder, so the section keeps its shape whether or not a board was chosen.
 */
function RulesetBoard({
  board,
}: {
  board: { type: string; slug: string; name: string; previewHref: string | null } | null;
}) {
  return (
    <Section id="board" icon={<TopicIcon topic="assets" size={20} />} title="Board">
      <Stack gap="xs" align="center">
        {board ? (
          <Link
            to="/assets/$type/$slug"
            params={{ type: board.type, slug: board.slug }}
            className={styles.boardFace}
            aria-label={board.name}
          >
            <AssetFace type="board" data={null} name={board.name} href={board.previewHref} />
          </Link>
        ) : (
          <div className={styles.boardFace}>
            <AssetFace type="board" data={null} name="No board chosen" href={null} />
          </div>
        )}
        <Text size="sm" c={board ? undefined : 'dimmed'}>
          {board ? board.name : 'This ruleset has no board yet.'}
        </Text>
      </Stack>
    </Section>
  );
}

/**
 * The ruleset's newest questions and a way to the rest.
 * Searching or narrowing happens on the FAQ's own page, so the search here opens it on Enter and the tag opens it at once.
 */
function RulesetFaqPreview({
  rulesetSlug,
  items,
  questionCount,
}: {
  rulesetSlug: string;
  items: FaqItemWithDetails[];
  questionCount: number;
}) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');
  const openFaq = (patch: { tag?: FaqTag }) => {
    void navigate({
      to: '/rulesets/$rulesetSlug/faq',
      params: { rulesetSlug },
      search: parseFaqCatalogueSearch({ q: draft, ...patch }),
    });
  };
  return (
    <Section
      id="faq"
      icon={<TopicIcon topic="faq" size={20} />}
      title="Community FAQ"
      help="Browse community questions and accepted answers."
    >
      <form
        role="search"
        aria-label="Search this ruleset's FAQ"
        onSubmit={(event) => {
          event.preventDefault();
          openFaq({});
        }}
      >
        <TextInput
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              openFaq({});
            }
          }}
          placeholder="Search questions…"
          aria-label="Search FAQ questions"
          leftSection={<Search size={16} aria-hidden />}
          leftSectionPointerEvents="none"
          rightSectionWidth="8rem"
          rightSectionPointerEvents="all"
          size="sm"
          radius="sm"
          classNames={{ wrapper: styles.faqFilterWrapper }}
          rightSection={
            <Select
              value="__all__"
              onChange={(value) =>
                openFaq({ tag: value === '__all__' || value == null ? undefined : (value as FaqTag) })
              }
              data={[
                { value: '__all__', label: 'All tags' },
                ...FAQ_TAG_VALUES.map((tag) => ({
                  value: tag,
                  label: FAQ_TAG_LABELS[tag],
                })),
              ]}
              aria-label="Filter FAQ by tag"
              allowDeselect={false}
              variant="unstyled"
              size="sm"
              rightSectionWidth="2rem"
              comboboxProps={{ shadow: 'md' }}
              classNames={{
                root: styles.faqTagSelect,
                wrapper: styles.faqTagSelectWrapper,
                input: styles.faqTagSelectInput,
              }}
            />
          }
        />
      </form>
      <FaqList
        emptyLabel="No FAQ items yet."
        items={items}
        rulesetSlug={rulesetSlug}
        onOpenQuestion={(questionSlug) =>
          navigate({
            to: '/rulesets/$rulesetSlug/faq/$questionSlug',
            params: { rulesetSlug, questionSlug },
          })
        }
      />
      {questionCount > items.length ? (
        <Box>
          <LabeledAction
            icon={<MessageCircleQuestion size={16} />}
            renderRoot={(props) => <Link {...props} to="/rulesets/$rulesetSlug/faq" params={{ rulesetSlug }} />}
          >
            {`All ${questionCount} questions`}
          </LabeledAction>
        </Box>
      ) : null}
    </Section>
  );
}

export const Route = createFileRoute('/_app/rulesets/$rulesetSlug/')({
  ssr: true,
  codeSplitGroupings: [['loader'], ['component', 'pendingComponent', 'errorComponent']],
  validateSearch: (params: Record<string, unknown>): { q?: string; tag?: FaqTag; notice?: RouteNoticeCode } => {
    const notice = params?.notice;
    const { q, tag } = parseFaqCatalogueSearch(params);
    return { ...(q ? { q } : {}), ...(tag ? { tag } : {}), ...(isRouteNoticeCode(notice) ? { notice } : {}) };
  },
  /* The FAQ's search moved to its own page; an older link that searched here lands there. */
  beforeLoad: ({ search, params }) => {
    if (search.q != null || search.tag != null) {
      throw redirect({
        to: '/rulesets/$rulesetSlug/faq',
        params,
        search: { q: search.q, tag: search.tag },
        replace: true,
      });
    }
  },
  loader: async ({ params, location }) => {
    const detailPage = await loadRulesetDetailPage(params.rulesetSlug);
    if (!detailPage) {
      await redirectFromFormerAddress({ kind: 'ruleset', slug: params.rulesetSlug }, location);
      throw notFound();
    }
    return detailPage;
  },
  pendingComponent: RulesetDetailPending,
  errorComponent: RulesetDetailError,
  head: ({ loaderData, params, match }) =>
    publicPageHead({
      name: loaderData?.ruleset.name ?? 'Ruleset',
      noindex: isSearchFixture(loaderData?.ruleset._id),
      kind: loaderData ? 'Ruleset' : undefined,
      pathname: `/rulesets/${encodeURIComponent(loaderData?.ruleset.slug ?? params.rulesetSlug)}`,
      description: loaderData
        ? publicDescription(loaderData.ruleset.about) || 'Read its published Rulebooks and rules questions.'
        : '',
      image: loaderData?.ruleset.coverThumbUrl,
      social: { shape: 'portrait' },
      trail: [{ name: 'Rulesets', pathname: '/rulesets' }],
      entity: { type: 'work', author: profileLink(loaderData?.owner) },
      match,
    }),
  component: RulesetDetailPage,
});

const backToRulesets = <PageMessage.Back to="/rulesets">Back to rulesets</PageMessage.Back>;

function RulesetDetailPending() {
  return (
    <RoutePending size="compact" title="Ruleset" back={backToRulesets} loading="Loading ruleset">
      The ruleset details are still loading.
    </RoutePending>
  );
}

function RulesetDetailError({ error }: ErrorComponentProps) {
  return (
    <RouteLoadError
      size="compact"
      title="Ruleset"
      back={backToRulesets}
      what="Ruleset could not be loaded"
      error={error}
    />
  );
}

function RulesetDetailPage() {
  const { rulesetSlug } = Route.useParams();
  const search = Route.useSearch();
  const loaderData = Route.useLoaderData();
  const navigate = useNavigate();
  const pageQuery = useRulesetDetailPage(rulesetSlug, { initialData: loaderData });
  const page = pageQuery.data;
  const profile = useCurrentProfile();
  const deleteRuleset = useDeleteRuleset();
  const setRulesetGroup = useSetRulesetGroup();
  const routeNotice = resolveRouteNotice(search.notice);

  useLivePageTitle(page?.ruleset.name, 'Ruleset');

  if (!page) {
    return <RouteNotFound title="Ruleset" back={backToRulesets} noun="ruleset" recent />;
  }

  /* The page is the same for everyone and usually settles first; controls wait for the viewer, as the anonymous capabilities grant none. */
  const viewerAccess = page.viewerAccess;

  const r = page.ruleset;
  const assignedGroup = viewerAccess.assignedGroup;
  const membershipStatus = viewerAccess.viewer.kind === 'authenticated' ? viewerAccess.viewer.membership : 'none';
  /* The counts come from the FAQ's lists, which are empty while their backfill runs; the preview is never more than there are. */
  const faqCount = Math.max(page.faqCounts.questions, page.faqPreview.length);
  /* Likewise the faction count, from the catalogue's list for this ruleset. */
  const factionCount = Math.max(page.factionCount, page.factionPreview.length);
  const answeredFaqCount = page.faqCounts.answered;
  const mutationError = deleteRuleset.error?.message ?? setRulesetGroup.error?.message;
  const dismissRouteNotice = () =>
    navigate({
      to: '.',
      search: (previous) => ({ ...previous, notice: undefined }),
      replace: true,
    });
  /**
   * Standing beside the maintaining group, and only when the viewer has a standing worth naming.
   * "Not a member" is the default state of every reader, so saying it would be noise;
   * acting on it belongs to the group's own page.
   */
  const membershipBadge =
    membershipStatus === 'active'
      ? ({ tone: 'positive', label: 'Member' } as const)
      : membershipStatus === 'pending'
        ? ({ tone: 'pending', label: 'Pending' } as const)
        : null;
  /** The three counts the header carries. There is no version field, so no version stat. */
  const headerStats = [
    {
      key: 'factions',
      icon: <Layers3 size={17} aria-hidden />,
      value: factionCount,
      label: `${factionCount} ${factionCount === 1 ? 'faction' : 'factions'}`,
    },
    ...rulesetFaqStats({ questions: faqCount, answered: answeredFaqCount }),
  ];
  const canChangeGroup = viewerAccess.capabilities.changeGroup;
  const hasAssignment = r.group_id != null;
  const actionVisibility = {
    askQuestion: Boolean(profile.data?._id),
    canDelete: viewerAccess.capabilities.delete,
    /** Offer assignment only when the ruleset carries no assignment at all. */
    assignGroup: canChangeGroup && !hasAssignment,
    /** Removal stays available for dangling assignments (row assigned, group unresolvable). */
    removeGroup: canChangeGroup && hasAssignment,
  };

  const handleDelete = () => {
    deleteRuleset.mutate(r._id, {
      onSuccess: () => navigate({ to: '/rulesets' }),
    });
  };

  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageIdentity
          title={r.name}
          media={<NameDisc name={r.name} src={r.coverThumbUrl} shape="tile" size="fill" />}
          breadcrumb={<Breadcrumb to="/rulesets">Rulesets</Breadcrumb>}
          maintainers={{
            owner: page.owner
              ? { slug: page.owner.slug, name: page.owner.username, image: page.owner.avatar_url }
              : null,
            group: assignedGroup ? { slug: assignedGroup.slug, name: assignedGroup.name } : null,
          }}
          standing={membershipBadge}
          stats={headerStats}
        />
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <Toolbar>
          <Toolbar.Left label="Navigation">
            {viewerAccess.capabilities.edit ? (
              <IconAction
                label="Edit ruleset"
                emphasis="standard"
                intent="neutral"
                size="lg"
                renderRoot={(rootProps) => (
                  <Link {...rootProps} to="/rulesets/$rulesetSlug/edit" params={{ rulesetSlug: r.slug }} />
                )}
                icon={<Pencil size={17} aria-hidden />}
              />
            ) : null}
          </Toolbar.Left>

          <Toolbar.Right label="Ruleset actions">
            <Toolbar.Cluster kind="content">
              {viewerAccess.capabilities.edit ? (
                <IconAction
                  label="Add Rulebook"
                  emphasis="strong"
                  intent="positive"
                  size="lg"
                  icon={<TopicIcon topic="rules" size={17} />}
                  renderRoot={(props) => (
                    <Link {...props} to="/rulesets/$rulesetSlug/rulebooks/create" params={{ rulesetSlug: r.slug }} />
                  )}
                />
              ) : null}
              {viewerAccess.capabilities.edit && assignedGroup ? (
                <IconAction
                  label="Import and export JSON"
                  emphasis="standard"
                  intent="neutral"
                  size="lg"
                  icon={<FileDown size={17} aria-hidden />}
                  renderRoot={(props) => (
                    <Link {...props} to="/imports" search={{ ruleset: r.slug, group: assignedGroup.slug }} />
                  )}
                />
              ) : null}
              {actionVisibility.askQuestion ? (
                <IconAction
                  label="Ask a question"
                  emphasis="strong"
                  intent="positive"
                  size="lg"
                  renderRoot={(props) => (
                    <Link {...props} to="/rulesets/$rulesetSlug/faq/create" params={{ rulesetSlug: r.slug }} />
                  )}
                  icon={<MessageCircleQuestionMark size={17} aria-hidden />}
                />
              ) : null}
            </Toolbar.Cluster>
            <Toolbar.Cluster kind="access">
              {actionVisibility.assignGroup ? (
                <AssignPopover
                  noun="group"
                  triggerLabel="Assign group"
                  icon={<UsersRound size={17} aria-hidden />}
                  disabled={setRulesetGroup.isPending}
                  title="Assign Group"
                >
                  <AssignOptions
                    options={page.assignableGroups.map((group) => ({
                      value: group.id,
                      label: `${group.name} (${group.slug})`,
                    }))}
                    onAssign={async (nextGroupId) => {
                      await setRulesetGroup.mutateAsync({ id: r._id, groupId: nextGroupId });
                    }}
                  />
                </AssignPopover>
              ) : null}
              {actionVisibility.removeGroup ? (
                <IconAction
                  label="Remove group"
                  intent="neutral"
                  emphasis="standard"
                  size="lg"
                  disabled={setRulesetGroup.isPending}
                  onClick={() => void setRulesetGroup.mutateAsync({ id: r._id, groupId: null }).catch(() => undefined)}
                  icon={<UserRoundMinus size={17} aria-hidden />}
                />
              ) : null}
            </Toolbar.Cluster>
            <Toolbar.Cluster kind="discard">
              {actionVisibility.canDelete ? (
                <HoldAction label="Delete ruleset" pending={deleteRuleset.isPending} onConfirm={handleDelete} />
              ) : null}
            </Toolbar.Cluster>
          </Toolbar.Right>
        </Toolbar>
      </PageLayout.Toolbar>
      <PageLayout.Content>
        <Stack gap="xl">
          <ColumnsWithRailLayout>
            <ColumnsWithRailLayout.Primary>
              <Stack gap="xl">
                {routeNotice ? (
                  <Notice tone={routeNotice.tone} title={routeNotice.title} live onDismiss={dismissRouteNotice}>
                    {routeNotice.message}
                  </Notice>
                ) : null}
                <ActionError subject="The change" verb="save" error={mutationError} />

                <Section id="overview" icon={<TopicIcon topic="about" size={20} />} title="About this ruleset">
                  {r.about.trim() ? (
                    <Surface padding="lg">
                      <FormattedTextSource source={r.about} />
                    </Surface>
                  ) : (
                    <EmptyNote>Nothing written about this yet.</EmptyNote>
                  )}
                </Section>

                <RulesetRulebooks
                  rulebooks={page.rulebooks}
                  rulesetSlug={r.slug}
                  canEdit={viewerAccess.capabilities.edit}
                />

                <RulesetBoard board={page.board} />
              </Stack>
            </ColumnsWithRailLayout.Primary>

            <ColumnsWithRailLayout.Secondary>
              <RulesetFaqPreview rulesetSlug={r.slug} items={page.faqPreview} questionCount={faqCount} />
            </ColumnsWithRailLayout.Secondary>

            <ColumnsWithRailLayout.Rail>
              <RulesetFactions rulesetSlug={r.slug} factions={page.factionPreview} count={factionCount} />
            </ColumnsWithRailLayout.Rail>
          </ColumnsWithRailLayout>
          <RulesetTeachings videos={page.teachings} />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
