import { Anchor, Group, Stack, Text } from '@mantine/core';
import { FEEDBACK_KIND_LABELS } from '@shared/play/feedback';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { EmptyResults } from '@ui/block/EmptyResults';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatRelativeDate } from '@ui/content/dates';
import { StatusBadge } from '@ui/content/StatusBadge';
import { HoldAction } from '@ui/control/HoldAction';
import { LoadMoreButton } from '@ui/control/LoadMoreButton';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';

import { usePlayFeedbackList, useRemovePlayFeedback } from '@db/playFeedbackAdmin';
import type { PlayFeedback } from '@db/playFeedbackAdmin';
import { pageHead } from '@app/routes/pageTitle';
import { AdminPageLoading } from '@app/widgets/page-message/AdminGate';

export const Route = createFileRoute('/_app/admin/feedback')({
  codeSplitGroupings: [['component']],
  head: () => pageHead('Player feedback'),
  component: FeedbackPage,
});

/** Mounted only for an administrator, so the admin-only query is never asked by anyone else. */
function FeedbackPage() {
  const { feedback, hasMore, loadingMore, loadMore } = usePlayFeedbackList();
  if (!feedback) {
    return (
      <AdminPageLoading size="compact" title="Player feedback">
        What players sent is still loading.
      </AdminPageLoading>
    );
  }
  return (
    <PageLayout>
      <PageLayout.Header size="compact" align="start">
        <PageTitle
          breadcrumb={<Breadcrumb to="/admin">Admin tools</Breadcrumb>}
          title="Player feedback"
          lede="What players sent from the feedback Panel in Play, newest first. Each message is also a public GitHub issue without the player's name. Deleting it here leaves the issue as it is."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="md">
          {feedback.length === 0 && !hasMore && (
            <Surface padding="xl">
              <EmptyResults title="No feedback yet">Players send it from the game menu in Play.</EmptyResults>
            </Surface>
          )}
          {feedback.map((entry) => (
            <Surface key={entry.id} padding="lg">
              <FeedbackEntry entry={entry} />
            </Surface>
          ))}
          {hasMore && <LoadMoreButton loading={loadingMore} onLoadMore={loadMore} />}
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Each entry deletes itself, so a failed delete says so on that entry and can be held again. */
function FeedbackEntry({ entry }: Readonly<{ entry: PlayFeedback }>) {
  const remove = useRemovePlayFeedback();
  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Group gap="sm">
          <StatusBadge>{FEEDBACK_KIND_LABELS[entry.kind]}</StatusBadge>
          <Text size="sm" c="dimmed">
            <Sender sender={entry.sentBy} /> · {formatRelativeDate(new Date(entry.sentAt).toISOString())}
            {' · '}
            <IssueLink url={entry.issueUrl} />
          </Text>
        </Group>
        <HoldAction
          label="Delete feedback"
          verb="delete"
          pending={remove.isPending}
          onConfirm={() => remove.mutate({ feedbackId: entry.id })}
        />
      </Group>
      <ActionError subject="the feedback" verb="delete" error={remove.error} />
      <Text style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{entry.text}</Text>
    </Stack>
  );
}

function Sender({ sender }: Readonly<{ sender: PlayFeedback['sentBy'] }>) {
  if (!sender) {
    return 'A closed account';
  }
  return (
    <Anchor
      inherit
      renderRoot={(props) => <Link {...props} to="/profiles/$profileSlug" params={{ profileSlug: sender.slug }} />}
    >
      {sender.username ?? sender.slug}
    </Anchor>
  );
}

/* The link appears once GitHub confirmed the issue, usually seconds after the message. */
function IssueLink({ url }: Readonly<{ url: string | null }>) {
  if (!url) {
    return 'No GitHub issue yet';
  }
  return (
    <Anchor inherit href={url} target="_blank" rel="noopener noreferrer">
      GitHub issue
    </Anchor>
  );
}
