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
  const remove = useRemovePlayFeedback();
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
          lede="What players sent from the feedback Panel in Play, newest first. Bug reports are on GitHub."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="md">
          <ActionError subject="the feedback" verb="delete" error={remove.error} />
          {feedback.length === 0 && (
            <Surface padding="xl">
              <EmptyResults title="No feedback yet">Players send it from the game menu in Play.</EmptyResults>
            </Surface>
          )}
          {feedback.map((entry) => (
            <Surface key={entry.id} padding="lg">
              <FeedbackEntry
                entry={entry}
                removing={remove.isPending}
                onRemove={() => remove.mutate({ feedbackId: entry.id })}
              />
            </Surface>
          ))}
          {hasMore && <LoadMoreButton loading={loadingMore} onLoadMore={loadMore} />}
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

function FeedbackEntry({
  entry,
  removing,
  onRemove,
}: Readonly<{ entry: PlayFeedback; removing: boolean; onRemove: () => void }>) {
  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Group gap="sm">
          <StatusBadge>{FEEDBACK_KIND_LABELS[entry.kind]}</StatusBadge>
          <Text size="sm" c="dimmed">
            <Sender sender={entry.sentBy} /> · {formatRelativeDate(new Date(entry.sentAt).toISOString())}
          </Text>
        </Group>
        <HoldAction label="Delete feedback" verb="delete" disabled={removing} onConfirm={onRemove} />
      </Group>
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
