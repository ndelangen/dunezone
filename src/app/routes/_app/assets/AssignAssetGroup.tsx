import { AssignOptions, AssignPopover } from '@ui/control/AssignPopover';
import { UsersRound } from 'lucide-react';

import type { AssetPageData } from '@app/db/assets';

export default function AssignAssetGroup({
  groups,
  disabled,
  onAssign,
}: {
  groups: NonNullable<AssetPageData>['assignableGroups'];
  disabled: boolean;
  onAssign: (groupId: string) => Promise<void>;
}) {
  return (
    <AssignPopover
      noun="group"
      triggerLabel="Assign group"
      icon={<UsersRound size={17} aria-hidden />}
      title="Assign Group"
      disabled={disabled}
    >
      <AssignOptions
        options={groups.map((group) => ({ value: group.id, label: `${group.name} (${group.slug})` }))}
        onAssign={onAssign}
      />
    </AssignPopover>
  );
}
