import { Group, Popover, Radio, Select, Stack, Text, Tooltip } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BackToolbar } from '@ui/block/BackToolbar';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { StatusBadge } from '@ui/content/StatusBadge';
import { ControlBlock } from '@ui/control/ControlBlock';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SelectableRow } from '@ui/control/SelectableRow';
import { PageLayout } from '@ui/layout/PageLayout';
import { ChipList } from '@ui/list/ChipList';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';
import { ExternalLink, Flag, Hourglass, Pencil, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { CategoryMark, FactionTokens, VideoPlayer, VideoTile } from './videoParts';
import { categoryOf, lengthOf, newestFirst, sourceName, videoBySlug, videosIn } from './videos';
import type { BaseFaction, Video } from './videos';
import styles from './watch.module.css';

/*
 * PROTOTYPE (design round two, 2026-12-30): one video's page, the extra-wide theatre Norbert picked, with what he asked for added.
 * A video is posted at once and marked until an admin has looked; a viewer can flag it, suggest a related faction or Ruleset, and correct its language.
 * `v` names the video, `details` picks how the details are drawn, `viewer=out` shows it signed out. Nothing is sent anywhere.
 */

const DETAILS = ['row', 'card'] as const;
type Details = (typeof DETAILS)[number];

export const Route = createFileRoute('/_app/videos/watch')({
  validateSearch: (search: Record<string, unknown>): { v?: string; details?: Details; viewer?: 'out' } => {
    const details = DETAILS.find((name) => name === search.details);
    return {
      ...(typeof search.v === 'string' ? { v: search.v } : {}),
      ...(details ? { details } : {}),
      ...(search.viewer === 'out' ? { viewer: 'out' as const } : {}),
    };
  },
  component: WatchPage,
});

const FACTIONS: readonly BaseFaction[] = [
  'Atreides',
  'Harkonnen',
  'Emperor',
  'Spacing Guild',
  'Fremen',
  'Bene Gesserit',
];
const RULESETS = ['GF9', 'Dreamrules', 'KISS'];
const LANGUAGES = ['English', 'German', 'French', 'Spanish', 'Italian', 'Polish', 'Dutch', 'Another language'];
const FLAG_REASONS = [
  'Not about the Dune board game',
  'Its details are wrong',
  'Offensive or spam',
  'The video is gone',
];

const SIGN_IN = 'Sign in to help';
const PENDING = 'Suggested by a viewer.\nAn admin will review this.';

type Tag = Readonly<{ name: string; pending: boolean }>;

/* What a viewer has changed on this page: every suggestion shows at once, marked until an admin has looked. */
function useVideoEdits(video: Video) {
  const [language, setLanguage] = useState<Tag>({ name: video.language, pending: false });
  const [rulesets, setRulesets] = useState<readonly Tag[]>([
    ...(video.ruleset ? [{ name: video.ruleset, pending: false }] : []),
    ...(video.suggested?.rulesets ?? []).map((name) => ({ name, pending: true })),
  ]);
  const [factions, setFactions] = useState<readonly Tag[]>([
    ...(video.factions ?? []).map((name) => ({ name, pending: false })),
    ...(video.suggested?.factions ?? []).map((name) => ({ name, pending: true })),
  ]);
  const [flagged, setFlagged] = useState(video.review === 'flagged');
  const add = (list: readonly Tag[], name: string) =>
    list.some((tag) => tag.name === name) ? list : [...list, { name, pending: true }];
  return {
    language,
    rulesets,
    factions,
    flagged,
    correctLanguage: (name: string) => setLanguage({ name, pending: name !== video.language }),
    addRuleset: (name: string) => setRulesets((list) => add(list, name)),
    addFaction: (name: string) => setFactions((list) => add(list, name)),
    flag: () => setFlagged(true),
  };
}

type Edits = ReturnType<typeof useVideoEdits>;

function WatchPage() {
  const { v, details = 'row', viewer } = Route.useSearch();
  const video = videoBySlug(v);
  /* Keyed by the video, so one video's suggestions never show on the next. */
  return <Theatre key={video.slug} video={video} details={details} signedIn={viewer !== 'out'} />;
}

function Theatre({ video, details, signedIn }: Readonly<{ video: Video; details: Details; signedIn: boolean }>) {
  const edits = useVideoEdits(video);
  const others = newestFirst(videosIn(video.category)).filter((other) => other.slug !== video.slug);
  return (
    <PageLayout>
      <PageLayout.Header size="collapsed">
        <PageTitle title={video.title} breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>} />
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <BackToolbar label="All videos" renderRoot={(props) => <Link {...props} to="/videos" />} />
      </PageLayout.Toolbar>
      <PageLayout.Content width="viewport">
        <Stack gap="xl">
          <div className={styles.screen}>
            <div className={styles.screenPlayer}>
              <VideoPlayer video={video} />
            </div>
          </div>
          <div className={styles.column}>
            <Stack gap="xl">
              <ReviewNotice video={video} flagged={edits.flagged} />
              {details === 'row' ? (
                <DetailsRow video={video} edits={edits} signedIn={signedIn} />
              ) : (
                <DetailsCards video={video} edits={edits} signedIn={signedIn} />
              )}
              <Section title={`More ${categoryOf(video).label.toLowerCase()}`}>
                <TileGrid size="wide">
                  {others.slice(0, 3).map((other) => (
                    <VideoTile key={other.slug} video={other} />
                  ))}
                </TileGrid>
              </Section>
            </Stack>
          </div>
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Above the details, only when the video is not settled: it was flagged, or it was posted and no admin has looked yet. */
function ReviewNotice({ video, flagged }: Readonly<{ video: Video; flagged: boolean }>) {
  if (flagged) {
    return (
      <Notice tone="caution" title="This video has been flagged">
        An admin will have a look soon.
      </Notice>
    );
  }
  return video.review === 'new' ? (
    <Notice tone="neutral" title="New on Dune Zone">
      {`${video.postedBy} posted this video on ${formatStableDate(video.added)}. An admin will review it.`}
    </Notice>
  ) : null;
}

const factionFigure = (name: string) => <FactionTokens factions={[name as BaseFaction]} />;

/**
 * One line of tags, all from the kit: the settled ones as a chip list, and each suggested one as a pending badge that says on hover that an admin will review it.
 * `figures` draws a faction's token beside its name.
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
            <StatusBadge tone="pending" icon={figures ? factionFigure(tag.name) : <Hourglass size={12} aria-hidden />}>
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
  placeholder,
  send = 'Suggest',
  onSend,
}: Readonly<{
  trigger: (toggle: () => void) => ReactNode;
  title: string;
  options: readonly string[];
  placeholder: string;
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
            input={(field) => (
              <Select
                {...field}
                placeholder={placeholder}
                data={[...options]}
                value={value}
                onChange={setValue}
                comboboxProps={{ withinPortal: false }}
              />
            )}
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
  placeholder: string;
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
  const [reason, setReason] = useState(FLAG_REASONS[0]);
  if (edits.flagged || !signedIn) {
    return (
      <LabeledAction icon={<Flag size={16} />} disabledReason={edits.flagged ? 'Already flagged' : SIGN_IN}>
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
                  {FLAG_REASONS.map((entry) => (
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
                edits.flag();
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
      href={
        video.source === 'youtube'
          ? `https://www.youtube.com/watch?v=${video.sourceId ?? ''}`
          : 'https://www.twitch.tv/'
      }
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
    <Stack gap="md">
      <ControlBlock
        title="Language"
        description={'Detected from the video.\nCorrect it if it is wrong.'}
        input={
          <Group gap="sm">
            <Tags tags={[edits.language]} empty="Not known yet." />
            <SuggestIcon
              label="Correct the language"
              icon={<Pencil size={14} />}
              signedIn={signedIn}
              title="What language is spoken?"
              options={LANGUAGES}
              placeholder="Pick a language"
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
              options={RULESETS}
              placeholder="Pick a Ruleset"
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
              options={FACTIONS}
              placeholder="Pick a faction"
              onSend={edits.addFaction}
            />
          </Group>
        }
      />
    </Stack>
  );
}

/* A video's chapters as a list of moments; pressing one would move the player there. */
function Chapters({ video }: Readonly<{ video: Video }>) {
  return (
    <ol className={styles.chapters}>
      {(video.chapters ?? []).map((chapter) => (
        <li key={chapter.at}>
          <SelectableRow onSelect={() => undefined}>
            <span className={styles.chapterAt}>{chapter.at}</span>
            {chapter.label}
          </SelectableRow>
        </li>
      ))}
    </ol>
  );
}

function Facts({ video }: Readonly<{ video: Video }>) {
  return (
    <Text size="sm" c="dimmed" lh={1.5}>
      {`Recorded ${formatStableDate(video.recorded)} · ${video.channel} on ${sourceName(video.source)} · `}
      {`Added ${formatStableDate(video.added)} by ${video.postedBy}`}
    </Text>
  );
}

/**
 * Details A: one pane.
 * Everything about the video on one pane under the screen: what it is, when it was recorded, then the language, Rulesets and factions as lines of tags with a small plus at the end of each.
 * Suggesting is always in view, and a suggested tag sits among the others with a dashed edge.
 */
function DetailsRow({ video, edits, signedIn }: Readonly<{ video: Video; edits: Edits; signedIn: boolean }>) {
  return (
    <Card title={video.title} padding="lg">
      <div className={styles.split} data-chapters={video.chapters ? true : undefined}>
        <Stack gap="md" align="flex-start">
          <Group gap="xs">
            <CategoryMark video={video} />
            <Text size="sm" c="dimmed">
              {lengthOf(video.minutes)}
            </Text>
          </Group>
          <Text lh={1.5}>{video.summary}</Text>
          <Facts video={video} />
          <Related edits={edits} signedIn={signedIn} />
          <Group gap="sm">
            <SourceLink video={video} />
            <FlagAction edits={edits} signedIn={signedIn} />
          </Group>
        </Stack>
        {video.chapters ? (
          <Stack gap="xs">
            <Eyebrow>Chapters</Eyebrow>
            <Chapters video={video} />
          </Stack>
        ) : null}
      </div>
    </Card>
  );
}

/**
 * Details B: three cards.
 * The video in words on the first card, its tags on a card of their own named for what a viewer can do there, and the chapters on a third.
 * Helping out is set apart from reading, and says in words that suggestions show at once and get reviewed.
 */
function DetailsCards({ video, edits, signedIn }: Readonly<{ video: Video; edits: Edits; signedIn: boolean }>) {
  return (
    <div className={styles.cards} data-chapters={video.chapters ? true : undefined}>
      <Card title={video.title} padding="lg">
        <Stack gap="md" align="flex-start">
          <Group gap="xs">
            <CategoryMark video={video} />
            <Text size="sm" c="dimmed">
              {lengthOf(video.minutes)}
            </Text>
          </Group>
          <Text lh={1.5}>{video.summary}</Text>
          <Facts video={video} />
          <SourceLink video={video} />
        </Stack>
      </Card>
      <Card title="Help sort this video" padding="lg">
        <Stack gap="md" align="flex-start">
          <Text size="sm" c="dimmed" lh={1.5}>
            Your suggestions show right away. An admin will review them.
          </Text>
          <Related edits={edits} signedIn={signedIn} />
          <FlagAction edits={edits} signedIn={signedIn} />
        </Stack>
      </Card>
      {video.chapters ? (
        <Card title="Chapters" padding="lg">
          <Chapters video={video} />
        </Card>
      ) : null}
    </div>
  );
}
