import { Stack, Text } from '@mantine/core';
import { FormError } from '@ui/block/FormError';
import { NameDisc } from '@ui/content/NameDisc';
import { useAssignPane } from '@ui/control/AssignPopover';
import { SearchList } from '@ui/control/SearchList';
import { useState } from 'react';

import { useInviteCandidates } from '@db/members';
import type { InviteCandidate } from '@db/members';

import { searchStatus } from './tagPicks';

export type GroupInvitePickerProps = {
  /** The Group being invited into; the query lists only people with no open membership of it. */
  groupId: string;
  /**
   * Reports the choice.
   * The page sends the invitation;
   * rejecting shows the error here and leaves the pane open, resolving closes it.
   */
  onPick: (candidate: InviteCandidate) => Promise<void>;
};

/**
 * The commit: hands the chosen candidate to the page, closing the pane when the page resolves and keeping its refusal when it rejects.
 * One invitation at a time, since a second pick while the first is in flight would race it.
 */
function useInviteCommit(candidates: InviteCandidate[], onPick: GroupInvitePickerProps['onPick'], close: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const invite = async (userId: string) => {
    const candidate = candidates.find((row) => row.userId === userId);
    if (!candidate || isInviting) {
      return;
    }
    setIsInviting(true);
    setError(null);
    try {
      await onPick(candidate);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the invitation. Try again.');
    }
    setIsInviting(false);
  };
  return { invite, isInviting, error };
}

/**
 * The people an active member may invite, searched on the server by slug prefix and offered inline.
 * Mounted inside an `AssignPopover`, so the read starts when the reader opens the pane and ends when they leave it.
 * Choosing someone is the commit, `AssignOptions`' rule;
 * it is not `AssignOptions` because the choices arrive by search rather than all at once, so the field has to reach the server.
 */
export function GroupInvitePicker({ groupId, onPick }: GroupInvitePickerProps) {
  const { disabled, close } = useAssignPane();
  const [search, setSearch] = useState('');
  const picker = useInviteCandidates(groupId, search.trim());
  const { invite, isInviting, error } = useInviteCommit(picker.data, onPick, close);

  return (
    <Stack gap="xs">
      <Text size="sm" c="dimmed">
        They join once they accept the invitation.
      </Text>
      {error ? <FormError title="Could not send the invitation">{error}</FormError> : null}
      <SearchList
        searchLabel="Search people"
        placeholder="Type a name…"
        listLabel="People"
        query={search}
        onQuery={setSearch}
        rows={picker.data.map(({ userId, username, slug, avatarUrl }) => ({
          id: userId,
          name: username,
          note: `/profiles/${slug}`,
          figure: <NameDisc name={username} src={avatarUrl} size={28} />,
        }))}
        status={searchStatus(picker.status)}
        onMore={picker.loadMore}
        loading="Loading people…"
        empty="No one to invite matches"
        disabled={disabled || isInviting}
        onToggle={(userId) => void invite(userId)}
      />
    </Stack>
  );
}
