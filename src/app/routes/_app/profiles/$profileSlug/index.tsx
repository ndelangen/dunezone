import { useAuthActions } from '@convex-dev/auth/react';
import { Anchor, Box, Group, Pagination, Stack, Text } from '@mantine/core';
import { parseProfileFaqPages } from '@shared/profiles/faqActivity';
import type { ProfileFaqPages } from '@shared/profiles/faqActivity';
import { createFileRoute, notFound, redirect, Link, useNavigate } from '@tanstack/react-router';
import { FactionCard } from '@ui/block/FactionCard';
import { PageIdentity } from '@ui/block/PageIdentity';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { EmptyNote } from '@ui/content/EmptyNote';
import { GroupLink } from '@ui/content/GroupLink';
import { NameDisc } from '@ui/content/NameDisc';
import { StatusBadge } from '@ui/content/StatusBadge';
import { TopicIcon } from '@ui/content/TopicIcon';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { EntityLinkList } from '@ui/list/EntityLinkList';
import { FaqList } from '@ui/list/FaqList';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';
import { Toolbar } from '@ui/surface/Toolbar';
import {
  CheckCircle2,
  Link2,
  LogOut,
  MessageCircleReply,
  Pencil,
  Shield,
  UserPlus,
  UsersRound,
  Video,
} from 'lucide-react';

import { isPublicPageNotFound, loadPublicPage } from '@db/core/publicPage';
import { forgetStoredPlayTables } from '@db/playTables';
import type { ProfileEntry, ProfilePageData } from '@db/profiles';
import { loadProfileBySlug, profileAvatarUrl, useCurrentProfile, useProfileBySlug } from '@db/profiles';
import type { Video as VideoCard } from '@db/videos';
import { publicPageHead, useLivePageTitle } from '@app/routes/publicPage';
import { detailError, RouteNotFound } from '@app/routes/routeStates';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { VideoTile } from '@app/widgets/video/videoParts';

import styles from './index.module.css';
import { profileDescription } from './profileDescription';
import { ProfileEmptyFactions } from './ProfileEmptyFactions';
import { ProfileInvitations } from './ProfileInvitations';

const backToProfiles = <PageMessage.Back to="/profiles">Back to profiles</PageMessage.Back>;

export const Route = createFileRoute('/_app/profiles/$profileSlug/')({
  ssr: true,
  validateSearch: parseProfileFaqPages,
  loaderDeps: ({ search }) => parseProfileFaqPages(search),
  loader: async ({ params, deps }) => {
    const profilePage = await loadPublicPage(loadProfileBySlug(params.profileSlug, deps));
    if (!profilePage) {
      throw notFound();
    }
    if (profilePage.profile.slug !== params.profileSlug) {
      throw redirect({
        to: '/profiles/$profileSlug',
        params: { profileSlug: profilePage.profile.slug },
        search: deps,
        replace: true,
        statusCode: 301,
      });
    }
    return { profilePage };
  },
  errorComponent: detailError({ noun: 'profile', isMissing: isPublicPageNotFound, back: backToProfiles, recent: true }),
  head: ({ loaderData, params, match }) =>
    publicPageHead({
      name: loaderData?.profilePage.profile.username ?? 'Profile',
      noindex: loaderData?.profilePage.noindex,
      kind: loaderData ? 'Profile' : undefined,
      pathname: `/profiles/${encodeURIComponent(params.profileSlug)}`,
      description: loaderData
        ? profileDescription({
            username: loaderData.profilePage.profile.username,
            factions: loaderData.profilePage.factionCount,
            groups: loaderData.profilePage.groupSummaries.length,
            faqContributions: loaderData.profilePage.faqAsked.length + loaderData.profilePage.faqAnswers.length,
          })
        : '',
      /* Only a stored avatar, on our own host; a pending one is still an external URL, which the share card does not hot-link. */
      image: storedAvatarUrl(loaderData?.profilePage.profile.avatar),
      social: { shape: 'round' },
      trail: [{ name: 'Profiles', pathname: '/profiles' }],
      entity: { type: 'person' },
      match,
    }),
  component: ProfileDetailPage,
});

/** The stored avatar's delivery URL, or nothing while the avatar is pending or absent. */
function storedAvatarUrl(avatar: ProfileEntry['avatar']): string | undefined {
  return avatar && 'url' in avatar ? avatar.url : undefined;
}

/**
 * The member's newest factions and, when they have more, the way to the rest: the catalogue narrowed to them, in the same newest-first order.
 * The server counts the whole list and never fewer than the cards it sends.
 * The link appears only when the catalogue lists more than the cards shown, so it never opens an empty list.
 * On the viewer's own profile the section ends with their factions left without a variant, which no card shows.
 */
function ProfileFactions({ page, isSelf }: { page: ProfilePageData; isSelf: boolean }) {
  const { factionCount } = page;
  if (factionCount === 0) {
    const none = <EmptyNote>No factions created yet.</EmptyNote>;
    return isSelf ? <ProfileEmptyFactions whenNone={none} /> : none;
  }
  return (
    <Stack gap="md">
      <TileGrid size="card">
        {page.factions.map((faction) => (
          <FactionCard key={faction._id} faction={faction} />
        ))}
      </TileGrid>
      {page.listedFactionCount > page.factions.length ? (
        <Box>
          <LabeledAction
            icon={<TopicIcon topic="factions" size={16} />}
            renderRoot={(props) => (
              <Link {...props} to="/factions" search={{ owner: page.profile.slug, sort: 'created' }} />
            )}
          >
            {`All ${factionCount} factions`}
          </LabeledAction>
        </Box>
      ) : null}
      {isSelf ? <ProfileEmptyFactions /> : null}
    </Stack>
  );
}

/** Both activity sections compose the standard question list and independent page controls. */
function ProfileFaqActivity({
  lists,
  profileSlug,
  search,
  onOpenQuestion,
  onPageChange,
}: {
  lists: ProfilePageData['faqLists'];
  profileSlug: string;
  search: ProfileFaqPages;
  onOpenQuestion: (questionSlug: string, rulesetSlug: string) => void;
  onPageChange: (key: keyof ProfileFaqPages, page: number) => void;
}) {
  const sections = [
    {
      key: 'answered' as const,
      searchKey: 'answeredPage' as const,
      title: 'Questions answered',
      icon: <MessageCircleReply size={20} aria-hidden />,
      emptyLabel: 'No FAQ answers yet.',
    },
    {
      key: 'asked' as const,
      searchKey: 'askedPage' as const,
      title: 'Questions asked',
      icon: <TopicIcon topic="faq" size={20} />,
      emptyLabel: 'No questions asked yet.',
    },
  ];
  return sections.map(({ key, searchKey, title, icon, emptyLabel }) => {
    const activity = lists[key];
    return (
      <Section key={key} icon={icon} title={title}>
        <FaqList items={activity.items} emptyLabel={emptyLabel} onOpenQuestion={onOpenQuestion} />
        {activity.pageCount > 1 ? (
          <Pagination
            value={activity.page}
            total={activity.pageCount}
            aria-label={`${title} pages`}
            onChange={(page) => onPageChange(searchKey, page)}
            getItemProps={(page) => ({
              component: Link,
              to: '/profiles/$profileSlug',
              params: { profileSlug },
              search: parseProfileFaqPages({ ...search, [searchKey]: page }),
            })}
          />
        ) : null}
      </Section>
    );
  });
}

/** The side column: the viewer's own invitations, the BoardGameGeek link, the proposed bio, and the Groups the person belongs to. */
function ProfileSidebar({ page, isSelf }: { page: ProfilePageData; isSelf: boolean }) {
  return (
    <aside className={styles.sidebar} aria-label="Profile details">
      <Stack gap="sm">
        {isSelf ? <ProfileInvitations /> : null}
        {page.profile.bgg_profile_url ? (
          <Card icon={<Link2 size={20} aria-hidden />} title="BoardGameGeek">
            <Group gap="sm">
              <Anchor href={page.profile.bgg_profile_url} target="_blank" rel="noopener noreferrer">
                View BGG profile
              </Anchor>
              <StatusBadge>Unverified</StatusBadge>
            </Group>
          </Card>
        ) : null}
        <Card icon={<UsersRound size={20} aria-hidden />} title="Groups">
          {page.groupSummaries.length === 0 ? (
            <EmptyNote>Not a member of any groups.</EmptyNote>
          ) : (
            <EntityLinkList>
              {page.groupSummaries.map((group) => (
                <GroupLink key={group.id} slug={group.slug} name={group.name} />
              ))}
            </EntityLinkList>
          )}
        </Card>
      </Stack>
    </aside>
  );
}

/* The videos of games the person plays in; nobody is told that there are none. */
function PlayedVideos({ videos }: Readonly<{ videos: readonly VideoCard[] }>) {
  return videos.length === 0 ? null : (
    <Section icon={<Video size={20} aria-hidden />} title="Videos played in">
      <TileGrid size="wide" aria-label="Videos played in">
        {videos.map((video) => (
          <VideoTile key={video.id} video={video} tokens />
        ))}
      </TileGrid>
    </Section>
  );
}

/* The five counts the header carries, in place of the old "At a glance" card; each is its list's whole count, not the slice shown. */
function profileStats(page: ProfilePageData) {
  const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
  const { factionCount, acceptedAnswerCount } = page;
  return [
    {
      key: 'factions',
      icon: <Shield size={17} aria-hidden />,
      value: factionCount,
      label: count(factionCount, 'faction', 'factions'),
    },
    {
      key: 'groups',
      icon: <UsersRound size={17} aria-hidden />,
      value: page.groupSummaries.length,
      label: count(page.groupSummaries.length, 'group', 'groups'),
    },
    {
      key: 'answers',
      icon: <MessageCircleReply size={17} aria-hidden />,
      value: page.faqAnswers.length,
      label: count(page.faqAnswers.length, 'answer', 'answers'),
    },
    {
      key: 'picked',
      icon: <CheckCircle2 size={17} aria-hidden />,
      value: acceptedAnswerCount,
      label: count(acceptedAnswerCount, 'picked answer', 'picked answers'),
    },
    {
      key: 'questions',
      icon: <TopicIcon topic="faq" size={17} />,
      value: page.faqAsked.length,
      label: count(page.faqAsked.length, 'question', 'questions'),
    },
  ];
}

function ProfileDetailPage() {
  const { profileSlug } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const search = Route.useSearch();
  const profileQuery = useProfileBySlug(profileSlug, { initialData: loaderData.profilePage, pages: search });
  const page = profileQuery.data;
  useLivePageTitle(page?.profile.username ?? undefined, 'Profile');
  const currentProfile = useCurrentProfile();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();

  if (!page) {
    return <RouteNotFound title="Profile" back={backToProfiles} noun="profile" recent />;
  }

  const isSelf = currentProfile.data?._id === page.profile._id;
  const bandAvatarUrl = profileAvatarUrl(page.profile);

  const handleSignOut = async () => {
    forgetStoredPlayTables();
    await signOut();
    await navigate({ to: '/auth/login' });
  };

  const toolbar = (
    <Toolbar>
      <Toolbar.Left label="Navigation">
        {isSelf ? (
          <IconAction
            label="Edit profile"
            emphasis="standard"
            intent="neutral"
            size="lg"
            renderRoot={(rootProps) => (
              <Link {...rootProps} to="/profiles/$profileSlug/edit" params={{ profileSlug }} />
            )}
            icon={<Pencil size={17} aria-hidden />}
          />
        ) : null}
      </Toolbar.Left>
      {isSelf ? (
        <Toolbar.Right label="Profile actions">
          <Toolbar.Cluster kind="content">
            <IconAction
              label="Start group"
              emphasis="strong"
              intent="positive"
              size="lg"
              renderRoot={(rootProps) => <Link {...rootProps} to="/groups/create" />}
              icon={<UserPlus size={17} aria-hidden />}
            />
          </Toolbar.Cluster>
          <Toolbar.Cluster kind="access">
            <IconAction
              label="Log out"
              emphasis="standard"
              intent="neutral"
              size="lg"
              onClick={() => void handleSignOut()}
              icon={<LogOut size={17} aria-hidden />}
            />
          </Toolbar.Cluster>
        </Toolbar.Right>
      ) : null}
    </Toolbar>
  );

  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageIdentity
          title={page.profile.username ?? 'Unknown'}
          media={
            <NameDisc name={page.profile.username ?? '?'} src={bandAvatarUrl} size="fill" className={styles.avatar} />
          }
          breadcrumb={<Breadcrumb to="/profiles">Profiles</Breadcrumb>}
          standing={isSelf ? { tone: 'brand', label: 'You' } : null}
          stats={profileStats(page)}
        >
          <Text size="sm" c="dimmed">
            Member since{' '}
            <time dateTime={page.profile.created_at}>
              {new Intl.DateTimeFormat('en', {
                month: 'short',
                year: 'numeric',
                timeZone: 'UTC',
              }).format(new Date(page.profile.created_at))}
            </time>
          </Text>
        </PageIdentity>
      </PageLayout.Header>
      <PageLayout.Toolbar>{toolbar}</PageLayout.Toolbar>
      <PageLayout.Content>
        <div className={styles.contentColumns}>
          <Stack gap="md" className={styles.mainColumn}>
            <Section icon={<Shield size={20} aria-hidden />} title="Factions created">
              <ProfileFactions page={page} isSelf={isSelf} />
            </Section>

            <PlayedVideos videos={page.playedVideos} />

            <ProfileFaqActivity
              lists={page.faqLists}
              profileSlug={profileSlug}
              search={search}
              onOpenQuestion={(questionSlug, rulesetSlug) =>
                void navigate({
                  to: '/rulesets/$rulesetSlug/faq/$questionSlug',
                  params: { questionSlug, rulesetSlug },
                })
              }
              onPageChange={(key, page) =>
                void navigate({
                  to: '/profiles/$profileSlug',
                  params: { profileSlug },
                  search: parseProfileFaqPages({ ...search, [key]: page }),
                })
              }
            />
          </Stack>

          <ProfileSidebar page={page} isSelf={isSelf} />
        </div>
      </PageLayout.Content>
    </PageLayout>
  );
}
