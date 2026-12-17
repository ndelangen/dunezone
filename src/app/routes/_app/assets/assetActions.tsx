import { useNavigate } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { IconAction } from '@ui/control/IconAction';
import type { StatusInfoItem } from '@ui/control/StatusInfo';
import { UserRoundMinus, UsersRound } from 'lucide-react';
import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';

import { useDeleteAsset, useSetAssetGroup } from '@app/db/assets';
import type { AssetPageData } from '@app/db/assets';
import { groupAccessStatus } from '@app/widgets/authoring/groupAccessStatus';

/* Only an owner who can assign a group needs the searchable list. */
const AssignAssetGroup = lazy(() => import('./AssignAssetGroup'));

/** After deletion the asset's address is gone, so return to its catalogue. */
export function useAssetDeletion(asset: Pick<NonNullable<AssetPageData>['asset'], 'id' | 'type'>) {
  const navigate = useNavigate();
  const deleteAsset = useDeleteAsset();
  return {
    pending: deleteAsset.isPending,
    error: deleteAsset.error,
    confirm: () =>
      deleteAsset.mutate(
        { id: asset.id },
        { onSuccess: () => void navigate({ to: '/assets/$type', params: { type: asset.type } }) }
      ),
  };
}

/* The editor and the detail page use the same permission check and report errors beside their content. */
export function useAssetGroupActions({
  asset,
  access,
}: {
  asset: Pick<NonNullable<AssetPageData>['asset'], 'id'>;
  access: Pick<NonNullable<AssetPageData>, 'viewerAccess' | 'assignableGroups'>;
}): { accessActions: ReactNode; status: StatusInfoItem; error: ReactNode } {
  const setAssetGroup = useSetAssetGroup();
  const { assignedGroup, capabilities } = access.viewerAccess;

  const accessActions = !capabilities.changeGroup ? null : assignedGroup ? (
    <IconAction
      label="Remove group"
      tooltip={`Remove group access (${assignedGroup.name})`}
      emphasis="standard"
      intent="neutral"
      size="lg"
      disabled={setAssetGroup.isPending}
      onClick={() => setAssetGroup.mutate({ id: asset.id, group_id: null })}
      icon={<UserRoundMinus size={17} aria-hidden />}
    />
  ) : (
    <Suspense
      fallback={
        <IconAction
          label="Assign group"
          emphasis="standard"
          intent="neutral"
          size="lg"
          disabled
          icon={<UsersRound size={17} aria-hidden />}
        />
      }
    >
      <AssignAssetGroup
        groups={access.assignableGroups}
        disabled={setAssetGroup.isPending}
        onAssign={(groupId) => setAssetGroup.mutateAsync({ id: asset.id, group_id: groupId })}
      />
    </Suspense>
  );

  return {
    accessActions,
    status: groupAccessStatus(assignedGroup?.name ?? null),
    error: <ActionError subject="Group assignment" verb="change" error={setAssetGroup.error} />,
  };
}
