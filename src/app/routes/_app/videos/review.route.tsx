import { Group, Stack, Text } from '@mantine/core';
import type { VideoSuggestionKind } from '@shared/videos/videos';
import { createFileRoute } from '@tanstack/react-router';
import { EmptyResults } from '@ui/block/EmptyResults';
import { FormError } from '@ui/block/FormError';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Pending } from '@ui/content/Pending';
import { StatusBadge } from '@ui/content/StatusBadge';
import { HoldAction } from '@ui/control/HoldAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Check, Flag, Hourglass, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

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
import { VideoRow } from '@app/widgets/video/videoParts';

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
  video: Video;
  note: ReactNode;
  by: string;
  keep: () => void;
  /** Why the entry's actions wait, while an answer about it is on its way. */
  waiting?: string;
  /** Taking the thing off: a video is removed for good, so that asks to be held; a suggestion is only declined. */
  drop: ReactNode;
}>;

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
    video,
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
    video,
    note: (
      <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
        Awaiting review
      </StatusBadge>
    ),
    by: `Posted by ${by(postedBy)}`,
    keep: () => keepVideo(video.id, seen),
    waiting,
    drop: removal(video),
  }));
  const suggestions: Entry[] = data.suggestions.map((suggestion) => ({
    id: suggestion.id,
    video: suggestion.video,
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
        <Section
          title={`Starter videos (${data.starter})`}
          help={'Videos we picked to open the section with.\nAdding posts them as you, already reviewed.'}
        >
          <Group>
            <LabeledAction
              icon={<Plus size={16} />}
              busy={starter.isPending}
              disabledReason={starter.isPending ? undefined : waiting}
              onClick={addStarter}
            >
              Add them all
            </LabeledAction>
          </Group>
        </Section>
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
    </Stack>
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
              <div>
                <VideoRow video={entry.video} summary={false} mark={false} review={false} />
              </div>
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
