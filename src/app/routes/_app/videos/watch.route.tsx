import { Divider, Group, Popover, Radio, Stack, Text, Tooltip } from '@mantine/core';
import {
  VIDEO_FACTIONS,
  VIDEO_FLAG_REASONS,
  VIDEO_LANGUAGES,
  VIDEO_RULESETS,
  videoSourceUrl,
} from '@shared/videos/videos';
import type { VideoSuggestionKind } from '@shared/videos/videos';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BackToolbar } from '@ui/block/BackToolbar';
import { EmptyResults } from '@ui/block/EmptyResults';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { Pending } from '@ui/content/Pending';
import { StatusBadge } from '@ui/content/StatusBadge';
import { ControlBlock } from '@ui/control/ControlBlock';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { ChipList } from '@ui/list/ChipList';
import { Stats } from '@ui/list/Stats';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { Toolbar } from '@ui/surface/Toolbar';
import { CalendarDays, Clock, ExternalLink, Flag, Hourglass, Pencil, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useFlagVideo, useSuggestVideoDetail, useVideoPage, useViewerFlaggedVideo, videoRefusal } from '@db/videos';
import type { Video, VideoPage, VideoPoster } from '@db/videos';
import { useViewerUserId } from '@app/db/viewerAccess';
import { pageHead } from '@app/routes/pageTitle';

import { CategoryMark, FactionTokens, VideoPlayer, VideoRow } from './videoParts';
import { categoryOf, lengthOf, sourceName } from './videos';
import styles from './watch.module.css';

/*
 * One video's page: an extra-wide screen, then one pane with everything about it.
 * A video shows as soon as it is posted and is marked until an admin has looked;
 * a signed-in viewer can flag it, suggest a related faction or Ruleset, and correct its language.
 * `v` names the video by its id at its source.
 */

export const Route = createFileRoute('/_app/videos/watch')({
  validateSearch: (search: Record<string, unknown>): { v?: string } =>
    typeof search.v === 'string' ? { v: search.v } : {},
  head: () => pageHead('Video'),
  component: WatchPage,
});

const SIGN_IN = 'Sign in to help';
const PENDING = 'Suggested by a viewer.\nAn admin will review this.';

type Tag = Readonly<{ name: string; pending: boolean }>;

/* Spelled out rather than read off the hook below: a type that names a local function keeps that function, and the data module it calls, in the route definition every page loads. */
type Edits = Readonly<{
  language: Tag;
  rulesets: readonly Tag[];
  factions: readonly Tag[];
  flagged: boolean;
  flaggedByViewer: boolean;
  refusal: string | null;
  correctLanguage: (value: string) => void;
  addRuleset: (value: string) => void;
  addFaction: (value: string) => void;
  flag: (reason: string) => void;
}>;

/**
 * What the page shows of a video's language, Rulesets and factions, and the ways to change them.
 * A suggestion is saved at once and comes back from the backend marked as waiting, so everyone sees it, not only who made it.
 */
function useVideoEdits({ video, suggested }: VideoPage): Edits {
  const suggest = useSuggestVideoDetail();
  const flag = useFlagVideo();
  const mine = useViewerFlaggedVideo(video.sourceId);
  const [refusal, setRefusal] = useState<string | null>(null);
  const waiting = (kind: VideoSuggestionKind) => suggested.filter((entry) => entry.kind === kind);
  const tags = (settled: readonly string[], kind: VideoSuggestionKind): Tag[] => [
    ...settled.map((name) => ({ name, pending: false })),
    ...waiting(kind).map(({ value }) => ({ name: value, pending: true })),
  ];
  const send = (kind: VideoSuggestionKind) => (value: string) => {
    setRefusal(null);
    suggest.mutate({ videoId: video.id, kind, value }, { onError: (error) => setRefusal(videoRefusal(error)) });
  };
  const language = waiting('language').at(-1);
  return {
    language: language ? { name: language.value, pending: true } : { name: video.language, pending: false },
    rulesets: tags(video.rulesets, 'ruleset'),
    factions: tags(video.factions, 'faction'),
    flagged: video.review === 'flagged',
    flaggedByViewer: mine,
    refusal,
    correctLanguage: send('language'),
    addRuleset: send('ruleset'),
    addFaction: send('faction'),
    flag: (reason: string) => {
      setRefusal(null);
      flag.mutate({ videoId: video.id, reason }, { onError: (error) => setRefusal(videoRefusal(error)) });
    },
  };
}

function WatchPage() {
  const { v } = Route.useSearch();
  const { data } = useVideoPage(v ?? '');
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
              {edits.refusal ? (
                <Notice tone="caution" live>
                  {edits.refusal}
                </Notice>
              ) : null}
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

const factionFigure = (name: string) => <FactionTokens factions={[name]} />;

/**
 * One line of tags, all from the kit: the settled ones as a chip list, and each suggested one as a pending badge that says on hover that an admin will review it.
 * `figures` draws a settled faction's token beside its name.
 * A suggested one stays a plain pending badge until an admin accepts it.
 */
function Tags({ tags, figures = false, empty }: Readonly<{ tags: readonly Tag[]; figures?: boolean; empty: string }>) {
  const settled = tags.filter((tag) => !tag.pending);
  const pending = tags.filter((tag) => tag.pending);
  if (tags.length === 0) {
    return <EmptyNote>{empty}</EmptyNote>;
  }
  return (
    <Group gap="sm">
      <ChipList
        items={settled.map((tag) => ({
          key: tag.name,
          label: tag.name,
          ...(figures ? { figure: factionFigure(tag.name) } : {}),
        }))}
      />
      {pending.map((tag) => (
        <Tooltip key={tag.name} label={PENDING} multiline withArrow>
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

/* The form behind every "suggest" button: one choice and a send. It closes itself once sent. */
function SuggestPopover({
  trigger,
  title,
  options,
  send = 'Suggest',
  onSend,
}: Readonly<{
  trigger: (toggle: () => void) => ReactNode;
  title: string;
  options: readonly string[];
  send?: string;
  onSend: (value: string) => void;
}>) {
  const [opened, setOpened] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-start" withArrow trapFocus>
      <Popover.Target>{trigger(() => setOpened((open) => !open))}</Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm" className={styles.popover}>
          <ControlBlock
            title={title}
            input={
              <Radio.Group aria-label={title} value={value} onChange={setValue}>
                <Stack gap="xs">
                  {options.map((option) => (
                    <Radio key={option} value={option} label={option} color="selected" />
                  ))}
                </Stack>
              </Radio.Group>
            }
          />
          <Group justify="flex-end">
            <LabeledAction
              emphasis="strong"
              icon={<Send size={16} />}
              disabledReason={value ? undefined : 'Pick one first'}
              onClick={() => {
                if (value) {
                  onSend(value);
                  setValue(null);
                  setOpened(false);
                }
              }}
            >
              {send}
            </LabeledAction>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

/* A small plus or pencil beside a line of tags, which opens the form to suggest one. */
function SuggestIcon({
  label,
  icon,
  signedIn,
  ...form
}: Readonly<{
  label: string;
  icon: ReactNode;
  signedIn: boolean;
  title: string;
  options: readonly string[];
  send?: string;
  onSend: (value: string) => void;
}>) {
  return signedIn ? (
    <SuggestPopover
      {...form}
      trigger={(toggle) => <IconAction label={label} icon={icon} size="sm" emphasis="quiet" onClick={toggle} />}
    />
  ) : (
    <IconAction label={label} icon={icon} size="sm" emphasis="quiet" disabledReason={SIGN_IN} />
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

/* The three lines a viewer can add to: the language, the Rulesets and the factions, each a kit field block with its way to suggest beside its name. */
function Related({ edits, signedIn }: Readonly<{ edits: Edits; signedIn: boolean }>) {
  return (
    <div className={styles.related}>
      <ControlBlock
        title="Language"
        description={'Guessed from the title, or picked by the poster.\nCorrect it if it is wrong.'}
        input={
          <Group gap="sm">
            <Tags tags={[edits.language]} empty="Not known yet." />
            <SuggestIcon
              label="Correct the language"
              icon={<Pencil size={14} />}
              signedIn={signedIn}
              title="What language is spoken?"
              options={VIDEO_LANGUAGES}
              send="Correct"
              onSend={edits.correctLanguage}
            />
          </Group>
        }
      />
      <ControlBlock
        title="Rulesets"
        description={'The rules the video teaches,\nor the table plays by.'}
        input={
          <Group gap="sm">
            <Tags tags={edits.rulesets} empty="No Ruleset tagged yet." />
            <SuggestIcon
              label="Suggest a related Ruleset"
              icon={<Plus size={14} />}
              signedIn={signedIn}
              title="Which Ruleset is related?"
              options={VIDEO_RULESETS}
              onSend={edits.addRuleset}
            />
          </Group>
        }
      />
      <ControlBlock
        title="Factions"
        description={'The factions the video is about,\nor the ones at its table.'}
        input={
          <Group gap="sm">
            <Tags tags={edits.factions} figures empty="No faction tagged yet." />
            <SuggestIcon
              label="Suggest a related faction"
              icon={<Plus size={14} />}
              signedIn={signedIn}
              title="Which faction is related?"
              options={VIDEO_FACTIONS}
              onSend={edits.addFaction}
            />
          </Group>
        }
      />
    </div>
  );
}

/**
 * Everything about the video on one pane under the screen, the layout Norbert picked (2026-12-30).
 * Left, what it is: its kind and the facts that tell videos apart (length, when it was recorded), the summary, who made and posted it, then the language, Rulesets and factions with the way to suggest one.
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
          <Related edits={edits} signedIn={signedIn} />
        </Stack>
        <Stack gap="xs">
          <Eyebrow tone="accent">{`More ${categoryOf(video).label.toLowerCase()}`}</Eyebrow>
          {more.length === 0 ? (
            <EmptyNote>Nothing else here yet.</EmptyNote>
          ) : (
            <Stack gap={0}>
              {more.map((other) => (
                <VideoRow key={other.id} video={other} plain summary={false} mark={false} />
              ))}
            </Stack>
          )}
        </Stack>
      </div>
    </Card>
  );
}
