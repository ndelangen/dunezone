/** @vitest-environment jsdom */

import { MantineProvider } from '@mantine/core';
import { assetAccessForViewer } from '@shared/access/collaborativeAccess';
import type { AccessViewer } from '@shared/access/collaborativeAccess';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { stubMatchMedia } from '@ui/jsdom.test.fixture';
import { appContentTheme } from '@ui/theme';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { AssetListEntry } from '@app/db/assets';
import type { AssignedGroupSummary } from '@app/db/groups';

import { useAssetGroupActions } from './assetActions';

const pickerLoaded = vi.hoisted(() => vi.fn());
vi.mock('@ui/control/AssignPopover', async (original) => {
  pickerLoaded();
  return await original();
});

const assign = vi.fn(async () => {});
const remove = vi.fn();
vi.mock('@app/db/assets', () => ({
  useSetAssetGroup: () => ({ isPending: false, mutate: remove, mutateAsync: assign }),
}));

stubMatchMedia();
/* jsdom has no layout. The group list measures its width and scrolls the first match into view. */
HTMLElement.prototype.scrollIntoView = vi.fn();
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
afterEach(cleanup);

const asset = { id: 'card' as AssetListEntry['id'] };
const group = { id: 'group' as AssignedGroupSummary['id'], name: 'Sietch', slug: 'sietch' };
const owner: AccessViewer = { kind: 'authenticated', userId: 'owner', membership: 'active' };

function Actions({ viewer, assigned }: { viewer: AccessViewer; assigned: boolean }) {
  const viewerAccess = assetAccessForViewer(
    { kind: 'asset', available: true, ownerId: 'owner', assignedGroup: assigned ? group : null },
    viewer
  );
  return useAssetGroupActions({ asset, access: { viewerAccess, assignableGroups: [group] } }).accessActions;
}

function toolbar(viewer: AccessViewer, assigned: boolean) {
  return (
    <MantineProvider env="test" theme={appContentTheme}>
      <Actions viewer={viewer} assigned={assigned} />
    </MantineProvider>
  );
}

test('the group picker loads only when an owner can assign the asset', async () => {
  const { rerender } = render(toolbar({ kind: 'anonymous' }, false));
  expect(screen.queryByRole('button')).toBeNull();

  rerender(toolbar({ kind: 'authenticated', userId: 'member', membership: 'active' }, true));
  expect(screen.queryByRole('button')).toBeNull();

  rerender(toolbar(owner, true));
  fireEvent.click(screen.getByRole('button', { name: 'Remove group' }));
  expect(remove).toHaveBeenCalledWith({ id: asset.id, group_id: null });
  expect(pickerLoaded).not.toHaveBeenCalled();

  rerender(toolbar(owner, false));
  const trigger = await screen.findByRole('button', { name: 'Assign group', expanded: false });
  expect(pickerLoaded).toHaveBeenCalledOnce();
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('option', { name: 'Sietch (sietch)' }));
  await waitFor(() => expect(assign).toHaveBeenCalledWith({ id: asset.id, group_id: group.id }));
});
