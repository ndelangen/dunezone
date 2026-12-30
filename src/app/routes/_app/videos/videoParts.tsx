import { Group, Stack, Text, Tooltip } from '@mantine/core';
import { resolveAsset } from '@shared/media/resolveAsset';
import type { VideoCategory } from '@shared/videos/videos';
import { Link } from '@tanstack/react-router';
import { formatStableDate } from '@ui/content/dates';
import { StatusBadge } from '@ui/content/StatusBadge';
import type { StatusBadgeTone } from '@ui/content/StatusBadge';
import { IconAction } from '@ui/control/IconAction';
import { Surface } from '@ui/surface';
import clsx from 'clsx';
import { Clock, Flag, GraduationCap, Hourglass, Languages, Megaphone, Microscope, Play, Swords } from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';

import type { Video } from '@db/videos';
import { Token } from '@game/assets/faction/token/Token';
import type { FactionTokenData } from '@game/fixtures/factionTokens';

import { BASE_FACTION_TOKENS } from '../baseFactionTokens';
import styles from './videoParts.module.css';
import { categoryOf, lengthOf, sourceName } from './videos';

/* The parts the videos pages share: the picture frame, the marks, and the two shapes a video takes in a list. */

const CATEGORY_TONE: Record<VideoCategory, StatusBadgeTone> = {
  teaching: 'positive',
  analysis: 'progress',
  play: 'brand',
  announcement: 'pending',
};

const CATEGORY_ICON: Record<VideoCategory, typeof Play> = {
  teaching: GraduationCap,
  analysis: Microscope,
  play: Swords,
  announcement: Megaphone,
};

export function CategoryIcon({ category, size = 16 }: Readonly<{ category: VideoCategory; size?: number }>) {
  const Icon = CATEGORY_ICON[category];
  return <Icon size={size} aria-hidden />;
}

export function CategoryMark({ video }: Readonly<{ video: Video }>) {
  return (
    <StatusBadge tone={CATEGORY_TONE[video.category]} icon={<CategoryIcon category={video.category} size={12} />}>
      {categoryOf(video).one}
    </StatusBadge>
  );
}

/** Where a video stands with the admins, said only when it is not settled: posted and not yet looked at, or flagged by a viewer. */
export function ReviewMark({ video }: Readonly<{ video: Video }>) {
  if (video.review === 'new') {
    return (
      <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
        Awaiting review
      </StatusBadge>
    );
  }
  return video.review === 'flagged' ? (
    <StatusBadge tone="negative" icon={<Flag size={12} aria-hidden />}>
      Flagged
    </StatusBadge>
  ) : null;
}

/** Where a video opens: its own page, addressed by the video's id at its source. */
function WatchLink({
  video,
  className,
  children,
  id,
}: Readonly<{ video: Video; className?: string; children: ReactNode; id?: string }>) {
  return (
    <Link to="/videos/watch" search={{ v: video.sourceId }} className={className} id={id}>
      {children}
    </Link>
  );
}

/**
 * The picture of a video at 16:9, with its length when known and its language when not English.
 * A YouTube video shows its picture from our own storage, copied when it was posted, so no page asks YouTube for anything before the reader presses play;
 * a Twitch recording, or a video whose picture is not copied yet, shows a dark frame with a play mark.
 */
export function VideoFrame({
  video,
  large = false,
  bare = false,
}: Readonly<{ video: Video; large?: boolean; bare?: boolean }>) {
  /* The address that failed, not a flag: the frame can be handed another video, whose picture deserves its own try. */
  const [failed, setFailed] = useState<string | null>(null);
  const picture = video.thumbnailUrl === failed ? null : video.thumbnailUrl;
  return (
    <div className={styles.frame}>
      {picture ? (
        <img src={picture} alt="" loading="lazy" onError={() => setFailed(picture)} />
      ) : (
        <div className={styles.noPicture} aria-hidden>
          <Play size={large ? 44 : 26} />
          <Text size="xs">{sourceName(video.source)}</Text>
        </div>
      )}
      {bare ? null : (
        <span className={styles.frameMarks}>
          {video.language === 'English' ? null : (
            <StatusBadge icon={<Languages size={12} aria-hidden />}>{video.language}</StatusBadge>
          )}
          {video.minutes === null ? null : (
            <StatusBadge icon={<Clock size={12} aria-hidden />}>{lengthOf(video.minutes)}</StatusBadge>
          )}
        </span>
      )}
    </div>
  );
}

/** Two quiet lines under a title, each kept to one line so tiles in a row stay level: who made it, then when it was recorded. */
export function VideoByline({ video, withDate = true }: Readonly<{ video: Video; withDate?: boolean }>) {
  return (
    <Stack gap={0}>
      <Text size="sm" c="dimmed" lh={1.4} lineClamp={1}>
        {video.channel}
        {video.source === 'twitch' ? ` on ${sourceName(video.source)}` : null}
      </Text>
      {withDate ? (
        <Text size="xs" c="dimmed" lh={1.4} lineClamp={1}>
          {video.recordedOn === null
            ? `Added ${formatStableDate(new Date(video.addedAt).toISOString())}`
            : `Recorded ${formatStableDate(video.recordedOn)}`}
        </Text>
      ) : null}
    </Stack>
  );
}

const smallTexture = (background: FactionTokenData['background']): FactionTokenData['background'] => ({
  ...background,
  image: resolveAsset(background.image, 'small') as FactionTokenData['background']['image'],
});

/** The factions at a video's table as small tokens, each named on hover. */
export function FactionTokens({
  factions,
  size = 'sm',
}: Readonly<{ factions: readonly string[]; size?: 'sm' | 'md' }>) {
  return (
    <span className={styles.tokens} data-size={size} role="list" aria-label="Factions at the table">
      {factions.map((name) => {
        const faction = BASE_FACTION_TOKENS.find((entry) => entry.name === name);
        return faction ? (
          <Tooltip key={name} label={name} withArrow>
            <span className={styles.token} role="listitem" aria-label={name}>
              <Token {...faction.token} background={smallTexture(faction.token.background)} />
            </span>
          </Tooltip>
        ) : null;
      })}
    </span>
  );
}

/**
 * A video as a tile: its picture above its title, and the whole tile opens it.
 * `detail` adds the category mark, `tokens` the factions at its table.
 */
export function VideoTile({
  video,
  detail = false,
  tokens = false,
  number,
  className,
}: Readonly<{ video: Video; detail?: boolean; tokens?: boolean; number?: number; className?: string }>) {
  const titleId = useId();
  return (
    <Surface as="article" padding="none" className={clsx(styles.tile, className)} aria-labelledby={titleId}>
      <VideoFrame video={video} />
      <div className={styles.tileWords} data-numbered={number === undefined ? undefined : true}>
        {number === undefined ? null : (
          <span className={styles.number} aria-hidden>
            {number}
          </span>
        )}
        <div className={styles.tileText}>
          {detail || video.review !== 'reviewed' ? (
            <Group gap="xs">
              {detail ? <CategoryMark video={video} /> : null}
              <ReviewMark video={video} />
            </Group>
          ) : null}
          <Text fw={700} lh={1.3} lineClamp={2}>
            <WatchLink video={video} className={styles.open} id={titleId}>
              {video.title}
            </WatchLink>
          </Text>
          <VideoByline video={video} />
          {tokens && video.factions.length > 0 ? <FactionTokens factions={video.factions} /> : null}
        </div>
      </div>
    </Surface>
  );
}

/* The marks above a row's title: its category, and its review state unless the place already says it. */
function RowMarks({ video, category, review }: Readonly<{ video: Video; category: boolean; review: boolean }>) {
  const unsettled = review && video.review !== 'reviewed';
  if (!category && !unsettled) {
    return null;
  }
  return (
    <Group gap="xs">
      {category ? <CategoryMark video={video} /> : null}
      {unsettled ? <ReviewMark video={video} /> : null}
    </Group>
  );
}

/**
 * A video as a row: a small picture beside its title, summary and byline, and the whole row opens it.
 * `plain` draws it without a pane of its own, for a row inside a pane.
 * `review` shows whether an admin has looked;
 * the admin's own queue turns it off because it says so itself.
 */
export function VideoRow({
  video,
  plain = false,
  summary = true,
  mark = true,
  review = true,
  tokens = false,
  current = false,
}: Readonly<{
  video: Video;
  plain?: boolean;
  summary?: boolean;
  mark?: boolean;
  review?: boolean;
  tokens?: boolean;
  current?: boolean;
}>) {
  const titleId = useId();
  const content = (
    <>
      <div className={styles.rowFrame}>
        <VideoFrame video={video} />
      </div>
      <div className={styles.rowWords}>
        <RowMarks video={video} category={mark} review={review} />
        <Text fw={700} lh={1.3} lineClamp={2}>
          <WatchLink video={video} className={styles.open} id={titleId}>
            {video.title}
          </WatchLink>
        </Text>
        {summary && video.summary ? (
          <Text size="sm" c="dimmed" lh={1.4} lineClamp={2}>
            {video.summary}
          </Text>
        ) : null}
        <VideoByline video={video} />
        {tokens && video.factions.length > 0 ? <FactionTokens factions={video.factions} /> : null}
      </div>
    </>
  );
  return plain ? (
    <article
      className={clsx(styles.row, styles.plainRow)}
      aria-labelledby={titleId}
      data-current={current || undefined}
    >
      {content}
    </article>
  ) : (
    <Surface as="article" padding="sm" className={styles.row} aria-labelledby={titleId}>
      {content}
    </Surface>
  );
}

/* The source's own player, started at once: the reader already pressed play on the picture. */
function embedAddress(video: Video): string {
  return video.source === 'youtube'
    ? `https://www.youtube-nocookie.com/embed/${video.sourceId}?autoplay=1`
    : `https://player.twitch.tv/?video=${video.sourceId}&parent=${window.location.hostname}&autoplay=true`;
}

/**
 * The player: the video's picture with a play button, and the source's own player only once the reader presses it, so nothing loads from YouTube or Twitch before then.
 */
export function VideoPlayer({ video }: Readonly<{ video: Video }>) {
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <div className={styles.player}>
      {playing === video.sourceId ? (
        <iframe
          className={styles.embed}
          src={embedAddress(video)}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <>
          <VideoFrame video={video} large bare />
          <div className={styles.playButton}>
            <IconAction
              label={`Play ${video.title}`}
              tooltip="Play"
              icon={<Play size={28} />}
              size="xl"
              emphasis="strong"
              onClick={() => setPlaying(video.sourceId)}
            />
          </div>
        </>
      )}
    </div>
  );
}
