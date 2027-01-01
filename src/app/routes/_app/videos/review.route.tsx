import { Group, Stack, Text } from '@mantine/core';
import type { VideoSuggestionKind } from '@shared/videos/videos';
import { createFileRoute, Link } from '@tanstack/react-router';
import { EmptyResults } from '@ui/block/EmptyResults';
import { FormError } from '@ui/block/FormError';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { ChannelLink } from '@ui/content/ChannelLink';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Pending } from '@ui/content/Pending';
import { StatusBadge } from '@ui/content/StatusBadge';
import { HoldAction } from '@ui/control/HoldAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Check, Flag, Hourglass, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useAddStarterChannels, useApproveChannel, useRemoveChannel } from '@db/videoChannels';
import {
  useAddStarterVideos,
  useAnswerVideoSuggestion,
  useKeepVideo,
  useRemoveVideo,
  useVideoReviewQueue,
  videoRefusal,
} from '@db/videos';
import type { Video, VideoPoster } from '@db/videos';
import { useViewerIsAdmin, useViewerUserId } from '@app/db/viewerAccess';
import { pageHead } from '@app/routes/pageTitle';
import { AwaitingReview, VideoRow } from '@app/widgets/video/videoParts';

import styles from './review.module.css';

/*
 * The admin's page for everything the community posted that no admin has looked at yet.
 * Flags first, since those are the most pressing, then new videos, then suggested tags and language corrections.
 * Everything listed is already live; deciding only takes the mark off, or takes the thing off the site.
 */

export const Route = createFileRoute('/_app/videos/review')({
  head: () => pageHead('Videos to review', { noindex: true }),
  component: ReviewPage,
});

type Entry = Readonly<{
  id: string;
  /** What is under review, as the site lists it. */
  subject: ReactNode;
  note: ReactNode;
  by: string;
  keep: () => void;
  /** Why the entry's actions wait, while an answer about it is on its way. */
  waiting?: string;
  /** Taking the thing off: a video is removed for good, so that asks to be held; a suggestion is only declined. */
  drop: ReactNode;
}>;

/* A video in a queue: its mark and category are left to the entry's own note. */
const asRow = (video: Video) => <VideoRow video={video} summary={false} mark={false} review={false} />;

const SUGGESTED: Record<VideoSuggestionKind, string> = {
  language: 'Language',
  ruleset: 'Related Ruleset',
  faction: 'Related faction',
  player: 'Player',
};

const by = (poster: VideoPoster) => poster?.username ?? 'a member';

function ReviewPage() {
  const userId = useViewerUserId();
  const admin = useViewerIsAdmin();
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title="Videos to review"
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede="Everything the community posted that no admin has looked at yet. It is all live already."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        {admin ? (
          <Queues />
        ) : (
          <Surface padding="xl">
            {userId === undefined ? (
              <Pending>Checking who you are</Pending>
            ) : (
              <EmptyResults title="Only admins review videos">
                Flag a video on its own page and an admin will have a look.
              </EmptyResults>
            )}
          </Surface>
        )}
      </PageLayout.Content>
    </PageLayout>
  );
}

type Suggestion = NonNullable<ReturnType<typeof useVideoReviewQueue>['data']>['suggestions'][number];

function Queues() {
  const { data } = useVideoReviewQueue();
  const keep = useKeepVideo();
  const remove = useRemoveVideo();
  const answer = useAnswerVideoSuggestion();
  const starter = useAddStarterVideos();
  const [refusal, setRefusal] = useState<string | null>(null);
  if (!data) {
    return <Pending>Loading what waits for review</Pending>;
  }
  /* Every action starts by forgetting the last refusal, so one that then works leaves no stale message. */
  const onError = (error: Error) => setRefusal(videoRefusal(error));
  const keepVideo = (videoId: Video['id'], seen: number) => {
    setRefusal(null);
    keep.mutate({ videoId, seen }, { onError });
  };
  const removeVideo = (videoId: Video['id']) => {
    setRefusal(null);
    remove.mutate({ videoId }, { onError });
  };
  const answerSuggestion = (suggestionId: Suggestion['id'], accept: boolean) => {
    setRefusal(null);
    answer.mutate({ suggestionId, accept }, { onError });
  };
  /*
   * Every action waits while any answer is on its way.
   * So a second press cannot repeat the first, and the opposite press cannot race it.
   */
  const addStarter = () => {
    setRefusal(null);
    starter.mutate({}, { onError });
  };
  const busy = [keep, remove, answer, starter].some((action) => action.isPending);
  const waiting = busy ? 'Sending your answer' : undefined;
  const removal = (video: Video) => (
    <HoldAction
      label="Remove video"
      verb="remove"
      pending={remove.isPending}
      disabledReason={remove.isPending ? undefined : waiting}
      onConfirm={() => removeVideo(video.id)}
    />
  );
  const flagged: Entry[] = data.flagged.map(({ video, postedBy, reasons, seen }) => ({
    id: video.id,
    subject: asRow(video),
    note: (
      <>
        <StatusBadge tone="negative" icon={<Flag size={12} aria-hidden />}>
          Flagged
        </StatusBadge>
        <Text size="sm">{reasons.join(', ')}</Text>
      </>
    ),
    by: `Posted by ${by(postedBy)}`,
    keep: () => keepVideo(video.id, seen),
    waiting,
    drop: removal(video),
  }));
  const fresh: Entry[] = data.fresh.map(({ video, postedBy, seen }) => ({
    id: video.id,
    subject: asRow(video),
    note: <AwaitingReview />,
    by: `Posted by ${by(postedBy)}`,
    keep: () => keepVideo(video.id, seen),
    waiting,
    drop: removal(video),
  }));
  const suggestions: Entry[] = data.suggestions.map((suggestion) => ({
    id: suggestion.id,
    subject: asRow(suggestion.video),
    note: (
      <>
        <Text size="sm" c="dimmed">
          {SUGGESTED[suggestion.kind]}
        </Text>
        <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
          {suggestion.kind === 'language' ? `${suggestion.value}, was ${suggestion.video.language}` : suggestion.value}
        </StatusBadge>
      </>
    ),
    by: `Suggested by ${by(suggestion.suggestedBy)}`,
    keep: () => answerSuggestion(suggestion.id, true),
    waiting,
    drop: (
      <LabeledAction
        intent="negative"
        icon={<X size={16} />}
        disabledReason={waiting}
        onClick={() => answerSuggestion(suggestion.id, false)}
      >
        Decline
      </LabeledAction>
    ),
  }));
  return (
    <Stack gap="xl" className={styles.column}>
      {refusal ? <FormError title="That did not go through">{refusal}</FormError> : null}
      {data.starter > 0 ? (
        <Starters
          title={`Starter videos (${data.starter})`}
          help={'Videos we picked to open the section with.\nAdding posts them as you, already reviewed.'}
          busy={starter.isPending}
          waiting={waiting}
          onAdd={addStarter}
        />
      ) : null}
      <Queue
        title="Flagged"
        help={'A viewer flagged these.\nThe video stays up, marked as flagged, until you decide.'}
        entries={flagged}
        keep="Keep it"
        done="No flags left."
      />
      <Queue
        title="New videos"
        help={'Posted and live, marked as awaiting review.\nApproving takes the mark off.'}
        entries={fresh}
        keep="Approve"
        done="No new videos left."
      />
      <Queue
        title="Suggested details"
        help={'Tags and corrections from viewers, live and marked as suggested.\nAccepting makes them ordinary.'}
        entries={suggestions}
        keep="Accept"
        done="No suggestions left."
      />
      <ChannelQueues channels={data.channels} />
    </Stack>
  );
}

/* A list we prepared, which an admin puts on the site in one go. */
function Starters({
  title,
  help,
  busy,
  waiting,
  onAdd,
}: Readonly<{ title: string; help: string; busy: boolean; waiting?: string; onAdd: () => void }>) {
  return (
    <Section title={title} help={help}>
      <Group>
        <LabeledAction
          icon={<Plus size={16} />}
          busy={busy}
          disabledReason={busy ? undefined : waiting}
          onClick={onAdd}
        >
          Add them all
        </LabeledAction>
      </Group>
    </Section>
  );
}

type ReviewChannels = NonNullable<ReturnType<typeof useVideoReviewQueue>['data']>['channels'];

/* The channels people added to subscribe to, and the ones we prepared; like the videos, every action waits for the last. */
function ChannelQueues({ channels }: Readonly<{ channels: ReviewChannels }>) {
  const approve = useApproveChannel();
  const remove = useRemoveChannel();
  const starter = useAddStarterChannels();
  const waiting = [approve, remove, starter].some((action) => action.isPending) ? 'Sending your answer' : undefined;
  const failed = [approve, remove, starter].find((action) => action.error)?.error;
  const entries = channels.fresh.map(({ channel, addedBy }): Entry => {
    const channelId = channel.id;
    return {
      id: channelId,
      subject: <ChannelLink name={channel.name} href={channel.url} picture={channel.avatarUrl} />,
      note: <AwaitingReview />,
      by: `Added by ${addedBy ?? 'a member'}${channel.person ? `, as the channel of ${channel.person.name}` : ''}`,
      keep: () => approve.mutate({ channelId }),
      waiting,
      drop: (
        <>
          <LabeledAction
            icon={<Pencil size={16} />}
            renderRoot={(props) => <Link {...props} to="/videos/add-channel" search={{ channel: channelId }} />}
          >
            Edit
          </LabeledAction>
          <HoldAction
            label="Remove channel"
            verb="remove"
            pending={remove.isPending}
            disabledReason={remove.isPending ? undefined : waiting}
            onConfirm={() => remove.mutate({ channelId })}
          />
        </>
      ),
    };
  });
  return (
    <>
      {failed ? <FormError title="That did not go through">{videoRefusal(failed)}</FormError> : null}
      {channels.starter > 0 ? (
        <Starters
          title={`Starter channels (${channels.starter})`}
          help={'Channels we picked to subscribe to.\nAdding lists them as you, already reviewed.'}
          busy={starter.isPending}
          waiting={waiting}
          onAdd={() => starter.mutate({})}
        />
      ) : null}
      <Queue
        title="New channels"
        help={
          'People to subscribe to, added and live, marked as awaiting review.\nEdit one to say it is devoted to Dune.'
        }
        entries={entries}
        keep="Approve"
        done="No new channels left."
      />
    </>
  );
}

/* One kind of thing to review, as a list; a decided entry leaves the list when the backend says so. */
function Queue({
  title,
  help,
  entries,
  keep,
  done,
}: Readonly<{ title: string; help: string; entries: readonly Entry[]; keep: string; done: string }>) {
  return (
    <Section title={`${title} (${entries.length})`} help={help}>
      {entries.length === 0 ? (
        <EmptyNote>{done}</EmptyNote>
      ) : (
        <Stack gap="md">
          {entries.map((entry) => (
            <Surface key={entry.id} padding="sm" className={styles.entry}>
              <div>{entry.subject}</div>
              <Stack gap="xs" className={styles.entryNote}>
                <Group gap="xs">{entry.note}</Group>
                <Text size="xs" c="dimmed">
                  {entry.by}
                </Text>
              </Stack>
              <Group gap="sm" className={styles.entryActions}>
                <LabeledAction
                  intent="positive"
                  icon={<Check size={16} />}
                  disabledReason={entry.waiting}
                  onClick={entry.keep}
                >
                  {keep}
                </LabeledAction>
                {entry.drop}
              </Group>
            </Surface>
          ))}
        </Stack>
      )}
    </Section>
  );
}
