import { Group, Stack, Text } from '@mantine/core';
import { EmptyNote } from '@ui/content/EmptyNote';
import { NameDisc } from '@ui/content/NameDisc';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchList } from '@ui/control/SearchList';
import { Check, X } from 'lucide-react';
import { useState } from 'react';

import { useAdminReplacementProfiles, useReplacementProfiles } from '@db/accountDeletion';
import type { ReplacementProfile } from '@db/accountDeletion';

import { searchStatus } from './tagPicks';

export interface ProfilePickerProps {
  readonly onPick: (profile: ReplacementProfile) => void;
  readonly onCancel: () => void;
  readonly adminSourceUserId?: string;
}

/**
 * Replacement-owner Picker: self-service offers co-members;
 * administrators may choose any active profile.
 * The caller mounts it while open and receives the chosen profile.
 */
export function ProfilePicker(props: ProfilePickerProps) {
  return props.adminSourceUserId ? (
    <AdminProfilePicker {...props} adminSourceUserId={props.adminSourceUserId} />
  ) : (
    <OwnProfilePicker {...props} />
  );
}

function OwnProfilePicker(props: ProfilePickerProps) {
  const [search, setSearch] = useState('');
  const picker = useReplacementProfiles(search.trim());
  return <ProfilePickerView {...props} search={search} onSearch={setSearch} picker={picker} />;
}

function AdminProfilePicker(props: ProfilePickerProps & { readonly adminSourceUserId: string }) {
  const [search, setSearch] = useState('');
  const picker = useAdminReplacementProfiles(search.trim(), props.adminSourceUserId);
  return <ProfilePickerView {...props} search={search} onSearch={setSearch} picker={picker} />;
}

function ProfilePickerView({
  onPick,
  onCancel,
  adminSourceUserId,
  search,
  onSearch,
  picker,
}: ProfilePickerProps & {
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly picker: ReturnType<typeof useReplacementProfiles>;
}) {
  const [selectedUserId, setSelectedUserId] = useState<ReplacementProfile['userId'] | ''>('');

  const selected = picker.data.find((profile) => profile.userId === selectedUserId);

  return (
    <Stack gap="md">
      <div>
        <Text fw={700}>Choose the new owner</Text>
        <Text size="sm" c="dimmed">
          {adminSourceUserId
            ? "Choose an active profile to receive this account's content."
            : 'Only people who share a group with you can receive your direct ownership.'}
        </Text>
      </div>
      <ProfilePickerResults
        adminSourceUserId={adminSourceUserId}
        search={search}
        onSearch={onSearch}
        picker={picker}
        selectedUserId={selectedUserId}
        onSelect={setSelectedUserId}
      />
      <Group justify="flex-end">
        <LabeledAction icon={<X size={16} />} onClick={onCancel}>
          Cancel
        </LabeledAction>
        <LabeledAction
          intent="positive"
          emphasis="strong"
          icon={<Check size={16} />}
          disabledReason={selected ? undefined : 'Pick a profile first.'}
          onClick={() => selected && onPick(selected)}
        >
          Use this profile
        </LabeledAction>
      </Group>
    </Stack>
  );
}

function ProfilePickerResults({
  adminSourceUserId,
  search,
  onSearch,
  picker,
  selectedUserId,
  onSelect,
}: Readonly<{
  adminSourceUserId?: string;
  search: string;
  onSearch: (search: string) => void;
  picker: ReturnType<typeof useReplacementProfiles>;
  selectedUserId: string;
  onSelect: (userId: ReplacementProfile['userId']) => void;
}>) {
  /* Only an unsearched list speaks for everyone; a search that matches nobody keeps its field so the reader can change it. */
  const unsearched = search.trim() === '';
  if (unsearched && picker.data.length === 0 && picker.status === 'Exhausted') {
    return (
      <EmptyNote>
        {adminSourceUserId
          ? 'No active replacement profiles are available.'
          : 'Nobody shares a group with you yet. Join a group, or invite someone to one of yours, to choose them here.'}
      </EmptyNote>
    );
  }
  return (
    <SearchList
      searchLabel="Search profiles"
      listLabel="Profiles"
      query={search}
      onQuery={onSearch}
      rows={picker.data.map((profile) => ({
        id: profile.userId,
        name: profile.username,
        note: `/profiles/${profile.slug}`,
        figure: <NameDisc src={profile.avatarUrl} name={profile.username} size={28} />,
        state: profile.userId === selectedUserId ? 'picked' : undefined,
      }))}
      onToggle={(userId) => onSelect(userId as ReplacementProfile['userId'])}
      status={searchStatus(picker.status)}
      onMore={picker.loadMore}
      loading="Loading profiles"
      empty="No matching profiles"
    />
  );
}
