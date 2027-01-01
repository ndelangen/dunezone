import { Divider, Group, Popover, Radio, Stack, Text, Tooltip } from '@mantine/core';
import { videoPageSearch } from '@shared/videos/videoPages';
import {
  PLAYERS_CATEGORY,
  VIDEO_FLAG_REASONS,
  VIDEO_LANGUAGES,
  VIDEO_TAGS_MAX,
  videoSourceUrl,
} from '@shared/videos/videos';
import type { VideoSuggestionKind } from '@shared/videos/videos';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { BackToolbar } from '@ui/block/BackToolbar';
import { EmptyResults } from '@ui/block/EmptyResults';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { Pending } from '@ui/content/Pending';
import { ProfileLink } from '@ui/content/ProfileLink';
import { StatusBadge } from '@ui/content/StatusBadge';
import { AssignOptions, AssignPopover, AssignSeveral } from '@ui/control/AssignPopover';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { ChipList } from '@ui/list/ChipList';
import { Stats } from '@ui/list/Stats';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { Toolbar } from '@ui/surface/Toolbar';
import { CalendarDays, Clock, ExternalLink, Flag, Hourglass, Pencil, Plus, Send } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';

import {
  loadVideoPage,
  useFlagVideo,
  useSuggestVideoDetail,
  useVideoPage,
  useViewerFlaggedVideo,
  videoRefusal,
} from '@db/videos';
import type { Video, VideoFactionTag, VideoPage, VideoPoster } from '@db/videos';
import { useViewerUserId } from '@app/db/viewerAccess';
import { FactionsPicker } from '@app/pickers/FactionsPicker';
import { PlayersPicker } from '@app/pickers/PlayersPicker';
import { RulesetsPicker } from '@app/pickers/RulesetsPicker';
import type { PickedTag, TagPicks } from '@app/pickers/tagPicks';
import { clipExcerpt, publicPageHead } from '@app/routes/publicPage';
import { CategoryMark, FactionTokens, VideoPlayer, VideoRow } from '@app/widgets/video/videoParts';
import { categoryOf, lengthOf, sourceName, VIDEOS_CRUMB } from '@app/widgets/video/videoWords';

import styles from './watch.module.css';

/*
 * One video's page: an extra-wide screen, then one pane with everything about it.
 * A video shows as soon as it is posted and is marked until an admin has looked;
 * a signed-in viewer can flag it, suggest a related faction or Ruleset, and correct its language.
 * `v` names the video by its id at its source.
 */

/* A video that is not listed answers 404 and names nothing for search. */
const MISSING = { name: 'Video', pathname: '/videos/watch', description: '', noindex: true };

/* "A strategy video": how a sentence about one video names its kind. */
const KIND_IN_WORDS: Record<Video['category'], string> = {
  teaching: 'tutorial',
  analysis: 'strategy video',
  play: 'playthrough',
  announcement: 'news video',
};

/**
 * What a search result says about one video: its own title, and a description that names the game, which a video's title and summary may leave out.
 * Only a video an admin has reviewed is offered to search, since anyone signed in can post one.
 */
function watchHead(video: Video) {
  const length = video.minutes === null ? '' : `, ${lengthOf(video.minutes)}`;
  const lead = `Dune board game ${KIND_IN_WORDS[video.category]} by ${video.channel} on ${sourceName(video.source)}${length}.`;
  return publicPageHead({
    name: video.title,
    kind: /dune/i.test(video.title) ? undefined : 'Dune board game',
    pathname: `/videos/watch?v=${encodeURIComponent(video.sourceId)}`,
    description: clipExcerpt([lead, video.summary].filter(Boolean).join(' ')),
    noindex: video.review !== 'reviewed',
    image: video.thumbnailUrl,
    social: { kind: 'Video', shape: 'landscape' },
    trail: [VIDEOS_CRUMB],
  });
}

export const Route = createFileRoute('/_app/videos/watch')({
  validateSearch: (search: Record<string, unknown>): { v?: string | number } =>
    typeof search.v === 'string' || typeof search.v === 'number' ? videoPageSearch(String(search.v)) : {},
  ssr: true,
  codeSplitGroupings: [['loader'], ['component', 'notFoundComponent']],
  loaderDeps: ({ search }) => ({ v: String(search.v ?? '') }),
  loader: async ({ deps: { v } }) => {
    const page = await loadVideoPage(v);
    if (!page) {
      throw notFound();
    }
    return page;
  },
  notFoundComponent: Missing,
  head: ({ loaderData, match }) => (loaderData ? watchHead(loaderData.video) : publicPageHead({ ...MISSING, match })),
  component: WatchPage,
});

const SIGN_IN = 'Sign in to help';
const PENDING = 'Suggested by a viewer.\nAn admin will review this.';

type Tag = Readonly<{ id: string; name: string; pending: boolean; figure?: ReactNode; link?: ReactNode }>;

/* Spelled out rather than read off the hook below: a type that names a local function keeps that function, and the data module it calls, in the route definition every page loads. */
type Edits = Readonly<{
  language: Tag;
  rulesets: readonly Tag[];
  factions: readonly Tag[];
  players: readonly Tag[];
  flagged: boolean;
  flaggedByViewer: boolean;
  refusal: string | null;
  correctLanguage: (value: string) => Promise<void>;
  addRulesets: (ids: string[]) => Promise<void>;
  addFactions: (ids: string[]) => Promise<void>;
  addPlayers: (ids: string[]) => Promise<void>;
  flag: (reason: string) => void;
}>;

/**
 * What the page shows of a video's language, Rulesets and factions, and the ways to change them.
 * A suggestion is saved at once and comes back from the backend marked as waiting, so everyone sees it, not only who made it.
 */
function useVideoEdits({ video, players, suggested }: VideoPage): Edits {
  const suggest = useSuggestVideoDetail();
  const flag = useFlagVideo();
  const mine = useViewerFlaggedVideo(video.sourceId);
  const [refusal, setRefusal] = useState<string | null>(null);
  const waiting = (kind: VideoSuggestionKind) => suggested.filter((entry) => entry.kind === kind);
  const tags = (settled: readonly Omit<Tag, 'pending'>[], kind: VideoSuggestionKind): Tag[] => [
    ...settled.map((tag) => ({ ...tag, pending: false })),
    ...waiting(kind).map(({ id, value }) => ({ id, name: value, pending: true })),
  ];
  /* A refusal is thrown back in words, for the popover it was sent from to show beside the choice. */
  const send = (kind: VideoSuggestionKind) => async (value: string | string[]) => {
    try {
      await suggest.mutateAsync({ videoId: video.id, kind, value });
    } catch (error) {
      throw new Error(videoRefusal(error), { cause: error });
    }
  };
  const language = waiting('language').at(-1);
  return {
    language: language
      ? { id: language.value, name: language.value, pending: true }
      : { id: video.language, name: video.language, pending: false },
    rulesets: tags(video.rulesetTags, 'ruleset'),
    factions: tags(video.factionTags.map(pictured), 'faction'),
    players: tags(players.map(linked), 'player'),
    flagged: video.review === 'flagged',
    flaggedByViewer: mine,
    refusal,
    correctLanguage: send('language'),
    addRulesets: send('ruleset'),
    addFactions: send('faction'),
    addPlayers: send('player'),
    flag: (reason: string) => {
      setRefusal(null);
      flag.mutate({ videoId: video.id, reason }, { onError: (error) => setRefusal(videoRefusal(error)) });
    },
  };
}

function WatchPage() {
  const { v } = Route.useLoaderDeps();
  const { data } = useVideoPage(v, { initialData: Route.useLoaderData() });
  const signedIn = useViewerUserId() != null;
  if (data === undefined) {
    return (
      <PageLayout>
        <PageLayout.Content>
          <Pending>Loading the video</Pending>
        </PageLayout.Content>
      </PageLayout>
    );
  }
  return data === null ? <Missing /> : <Theatre key={data.video.id} page={data} signedIn={signedIn} />;
}

/* No video has this address: it was never posted, or an admin took it off. */
function Missing() {
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle title="Video not found" breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>} />
      </PageLayout.Header>
      <PageLayout.Content>
        <Surface padding="xl">
          <EmptyResults title="This video is not on Dune Zone">
            It may have been taken off, or the link is wrong.
          </EmptyResults>
        </Surface>
      </PageLayout.Content>
    </PageLayout>
  );
}

function Theatre({ page, signedIn }: Readonly<{ page: VideoPage; signedIn: boolean }>) {
  const { video } = page;
  const edits = useVideoEdits(page);
  return (
    <PageLayout>
      <PageLayout.Header size="collapsed">
        <PageTitle title={video.title} />
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <BackToolbar
          label="All videos"
          renderRoot={(props) => <Link {...props} to="/videos" />}
          right={
            <Toolbar.Right label="Video actions">
              <Toolbar.Cluster kind="content">
                <SourceLink video={video} />
                <FlagAction edits={edits} signedIn={signedIn} />
              </Toolbar.Cluster>
            </Toolbar.Right>
          }
        />
      </PageLayout.Toolbar>
      <PageLayout.Content width="viewport">
        <Stack gap="lg">
          <div className={styles.screen}>
            <div className={styles.screenPlayer}>
              <VideoPlayer video={video} />
            </div>
          </div>
          <div className={styles.column}>
            <Stack gap="lg">
              <ReviewNotice page={page} />
              {edits.refusal ? <FormError title="That did not go through">{edits.refusal}</FormError> : null}
              <About page={page} edits={edits} signedIn={signedIn} />
            </Stack>
          </div>
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Above the details, only when the video is not settled: it was flagged, or it was posted and no admin has looked yet. */
function ReviewNotice({ page: { video, postedBy } }: Readonly<{ page: VideoPage }>) {
  if (video.review === 'flagged') {
    return (
      <Notice tone="caution" title="This video has been flagged">
        An admin will have a look soon.
      </Notice>
    );
  }
  return video.review === 'new' ? (
    <Notice tone="neutral" title="New on Dune Zone">
      {`${posterName(postedBy)} posted this video on ${addedOn(video)}. An admin will review it.`}
    </Notice>
  ) : null;
}

const posterName = (poster: VideoPoster) => poster?.username ?? 'A member';
const addedOn = (video: Video) => formatStableDate(new Date(video.addedAt).toISOString());

const linked = ({ id, name, slug, image }: VideoPage['players'][number]) => ({
  id,
  name,
  link: <ProfileLink slug={slug} name={name} image={image} />,
});
const pictured = (tag: VideoFactionTag) => ({ id: tag.id, name: tag.name, figure: <FactionTokens factions={[tag]} /> });

/**
 * One line of tags, all from the kit: the settled ones as a chip list, and each suggested one as a pending badge that says on hover that an admin will review it.
 * A settled faction has its token beside its name, and a settled player is a link to their profile.
 * A suggested one stays a plain pending badge until an admin accepts it.
 */
function Tags({ tags, empty }: Readonly<{ tags: readonly Tag[]; empty: string }>) {
  const settled = tags.filter((tag) => !tag.pending);
  const pending = tags.filter((tag) => tag.pending);
  if (tags.length === 0) {
    return <EmptyNote>{empty}</EmptyNote>;
  }
  return (
    <Group gap="sm">
      {settled.map((tag) => (tag.link ? <Fragment key={tag.id}>{tag.link}</Fragment> : null))}
      <ChipList
        items={settled.filter((tag) => !tag.link).map(({ id, name, figure }) => ({ key: id, label: name, figure }))}
      />
      {pending.map((tag) => (
        <Tooltip key={tag.id} label={PENDING} multiline withArrow>
          <span>
            <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
              {`${tag.name}, suggested`}
            </StatusBadge>
          </span>
        </Tooltip>
      ))}
    </Group>
  );
}

/* The plus beside a line of tags: picks several more and suggests them together. */
function SuggestTags({
  noun,
  label,
  title,
  signedIn,
  picker: Picker,
  tags,
  onSuggest,
}: Readonly<{
  noun: string;
  label: string;
  title: string;
  signedIn: boolean;
  picker: ComponentType<TagPicks>;
  tags: readonly Tag[];
  onSuggest: (ids: string[]) => Promise<void>;
}>) {
  return (
    <AssignPopover
      noun={noun}
      verb="suggest"
      size="sm"
      emphasis="quiet"
      icon={<Plus size={14} />}
      triggerLabel={label}
      title={title}
      disabledReason={signedIn ? undefined : SIGN_IN}
    >
      <AssignSeveral<PickedTag>
        icon={<Send size={16} />}
        limit={VIDEO_TAGS_MAX}
        onAssign={(picked) => onSuggest(picked.map(({ id }) => id))}
      >
        {(picked, onChange) => <Picker picked={picked} settled={tags.map(({ id }) => id)} onChange={onChange} />}
      </AssignSeveral>
    </AssignPopover>
  );
}

/* The pencil beside the language: one pick from the fixed list is the correction. */
function CorrectLanguage({ edits, signedIn }: Readonly<{ edits: Edits; signedIn: boolean }>) {
  return (
    <AssignPopover
      noun="language"
      verb="suggest"
      size="sm"
      emphasis="quiet"
      icon={<Pencil size={14} />}
      triggerLabel="Correct the language"
      title="What language is spoken?"
      disabledReason={signedIn ? undefined : SIGN_IN}
    >
      <AssignOptions
        options={VIDEO_LANGUAGES.map((language) => ({
          value: language,
          label: language,
          state: language === edits.language.name ? 'settled' : undefined,
        }))}
        onAssign={edits.correctLanguage}
      />
    </AssignPopover>
  );
}

/* Flagging: a reason, then send. Once flagged the page says so on top, and the button says it is done. */
function FlagAction({ edits, signedIn }: Readonly<{ edits: Edits; signedIn: boolean }>) {
  const [opened, setOpened] = useState(false);
  const [reason, setReason] = useState<string>(VIDEO_FLAG_REASONS[0]);
  if (edits.flaggedByViewer || !signedIn) {
    return (
      <LabeledAction
        icon={<Flag size={16} />}
        disabledReason={edits.flaggedByViewer ? 'You flagged this video' : SIGN_IN}
      >
        Flag this video
      </LabeledAction>
    );
  }
  return (
    <Popover opened={opened} onChange={setOpened} position="top-start" withArrow trapFocus>
      <Popover.Target>
        <LabeledAction icon={<Flag size={16} />} onClick={() => setOpened((open) => !open)}>
          Flag this video
        </LabeledAction>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm" className={styles.popover}>
          <ControlBlock
            title="What is wrong with it?"
            input={
              <Radio.Group aria-label="What is wrong with it?" value={reason} onChange={setReason}>
                <Stack gap="xs">
                  {VIDEO_FLAG_REASONS.map((entry) => (
                    <Radio key={entry} value={entry} label={entry} color="selected" />
                  ))}
                </Stack>
              </Radio.Group>
            }
          />
          <Group justify="flex-end">
            <LabeledAction
              emphasis="strong"
              intent="negative"
              icon={<Flag size={16} />}
              onClick={() => {
                edits.flag(reason);
                setOpened(false);
              }}
            >
              Flag for an admin
            </LabeledAction>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function SourceLink({ video }: Readonly<{ video: Video }>) {
  return (
    <LabeledAction
      icon={<ExternalLink size={16} />}
      href={videoSourceUrl(video)}
      target="_blank"
      rel="noopener noreferrer"
    >
      {`Watch on ${sourceName(video.source)}`}
    </LabeledAction>
  );
}

/* The lines a viewer can add to: the language, the Rulesets, the factions and, for a game being played, its players, each a kit field block with its way to suggest beside its name. */
function Related({ edits, signedIn, played }: Readonly<{ edits: Edits; signedIn: boolean; played: boolean }>) {
  return (
    <div className={styles.related}>
      <ControlBlock
        title="Language"
        description={'Guessed from the title, or picked by the poster.\nCorrect it if it is wrong.'}
        input={
          <Group gap="sm">
            <Tags tags={[edits.language]} empty="Not known yet." />
            <CorrectLanguage edits={edits} signedIn={signedIn} />
          </Group>
        }
      />
      <ControlBlock
        title="Rulesets"
        description={'The rules the video teaches,\nor the table plays by.'}
        input={
          <Group gap="sm">
            <Tags tags={edits.rulesets} empty="No Ruleset tagged yet." />
            <SuggestTags
              noun="Ruleset"
              label="Suggest related Rulesets"
              title="Which Rulesets are related?"
              signedIn={signedIn}
              picker={RulesetsPicker}
              tags={edits.rulesets}
              onSuggest={edits.addRulesets}
            />
          </Group>
        }
      />
      <ControlBlock
        title="Factions"
        description={'The factions the video is about,\nor the ones at its table.'}
        input={
          <Group gap="sm">
            <Tags tags={edits.factions} empty="No faction tagged yet." />
            <SuggestTags
              noun="faction"
              label="Suggest related factions"
              title="Which factions are related?"
              signedIn={signedIn}
              picker={FactionsPicker}
              tags={edits.factions}
              onSuggest={edits.addFactions}
            />
          </Group>
        }
      />
      {played ? (
        <div className={styles.players}>
          <ControlBlock
            title="Players"
            description={
              'The people at the table who have a Dune Zone profile.\nThe video shows on their profile once an admin has reviewed it.'
            }
            input={
              <Group gap="sm">
                <Tags tags={edits.players} empty="No players named yet." />
                <SuggestTags
                  noun="player"
                  label="Suggest players"
                  title="Who is playing?"
                  signedIn={signedIn}
                  picker={PlayersPicker}
                  tags={edits.players}
                  onSuggest={edits.addPlayers}
                />
              </Group>
            }
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Everything about the video on one pane under the screen, the layout Norbert picked (2026-12-30).
 * Left, what it is: its kind and the facts that tell videos apart (length, when it was recorded), the summary, who made and posted it, then the language, Rulesets, factions and players with the way to suggest more.
 * Right, what to watch next: more of its kind.
 * The two actions, watching it at its source and flagging it, stand in the toolbar beside the way back.
 */
function About({ page, edits, signedIn }: Readonly<{ page: VideoPage; edits: Edits; signedIn: boolean }>) {
  const { video, postedBy, more } = page;
  const facts = [
    ...(video.minutes === null
      ? []
      : [
          {
            key: 'length',
            icon: <Clock size={16} />,
            value: lengthOf(video.minutes),
            label: `${lengthOf(video.minutes)} long`,
          },
        ]),
    ...(video.recordedOn === null
      ? []
      : [
          {
            key: 'recorded',
            icon: <CalendarDays size={16} />,
            value: `Recorded ${formatStableDate(video.recordedOn)}`,
            label: `Recorded on ${formatStableDate(video.recordedOn)}`,
          },
        ]),
  ];
  return (
    <Card title={video.title} padding="xl">
      <div className={styles.split}>
        <Stack gap="lg" align="flex-start">
          <Group gap="lg">
            <CategoryMark video={video} />
            {facts.length === 0 ? null : <Stats items={facts} />}
          </Group>
          {video.summary ? (
            <Text fz="lg" lh={1.5}>
              {video.summary}
            </Text>
          ) : null}
          <Text size="sm" c="dimmed" lh={1.5}>
            {`By ${video.channel} on ${sourceName(video.source)}. `}
            {`Added to Dune Zone on ${addedOn(video)} by ${posterName(postedBy)}.`}
          </Text>
          <Divider w="100%" />
          <Related edits={edits} signedIn={signedIn} played={video.category === PLAYERS_CATEGORY} />
        </Stack>
        <Stack gap="sm">
          <Eyebrow tone="accent">{`More ${categoryOf(video).label.toLowerCase()}`}</Eyebrow>
          {more.length === 0 ? (
            <EmptyNote>Nothing else here yet.</EmptyNote>
          ) : (
            <Stack gap="md">
              {more.map((other) => (
                <VideoRow key={other.id} video={other} summary={false} mark={false} />
              ))}
            </Stack>
          )}
        </Stack>
      </div>
    </Card>
  );
}
