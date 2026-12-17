import { Group, Stack, Text, TextInput } from '@mantine/core';
import { ASSET_TYPES, isAssetType } from '@shared/assets/types';
import { ActionError } from '@ui/block/ActionError';
import { PageState } from '@ui/block/PageState';
import { HoldAction } from '@ui/control/HoldAction';
import type { ReactNode } from 'react';
import type { z } from 'zod';

import type { AssetPageData } from '@app/db/assets';
import { LoginGate } from '@app/widgets/page-message/LoginGate';
import { NotFoundState } from '@app/widgets/page-message/NotFoundState';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { BackgroundLibrary } from '@game/assets/utils/BackgroundLibrary';

import { useAssetDeletion } from './assetActions';

/**
 * The words `PageMessage` wears on an asset editor route, and the destination its way back points at.
 *
 * It used to be the frame itself, built independently of the widget and predating it: its own `PageLayout`, its own compact header, its own `Surface`, its own anchor below the words.
 * The frame is `PageMessage`'s now, so what is left here is the part that is genuinely this feature's: a known type goes back to its own browse page and anything else to the landing, which is a fact about the asset registry rather than about message frames.
 * `AssetDetailMessage` on the detail route is the same shape for the same reason, so the two siblings now differ only in which browse page they name.
 */
export function AssetEditorMessage({
  title,
  type,
  children,
}: {
  title: string;
  /** Where "back" goes. A known type returns to its browse page, anything else to the landing. */
  type: string;
  children: ReactNode;
}) {
  return (
    <PageMessage
      size="compact"
      title={title}
      back={
        isAssetType(type) ? (
          <PageMessage.Back to="/assets/$type" params={{ type }}>
            {`Back to ${ASSET_TYPES[type].label.toLowerCase()}`}
          </PageMessage.Back>
        ) : (
          <PageMessage.Back to="/assets">Back to assets</PageMessage.Back>
        )
      }
    >
      {children}
    </PageMessage>
  );
}

/** What an asset editor shows while it learns who the viewer is, so a signed-in owner never sees the sign-in gate first. */
function AssetEditorViewerPending({ name, type }: { name: string; type: string }) {
  return (
    <AssetEditorMessage title={`Edit ${name}`} type={type}>
      <PageState kind="pending" title="Loading">
        Checking what you can edit.
      </PageState>
    </AssetEditorMessage>
  );
}

/**
 * An asset whose stored data no longer satisfies its type's schema, reachable whenever a schema tightens ahead of a backfill.
 * The editor cannot open it, but deletion never reads the data, so the owner keeps the one action that still applies rather than needing the database to be rid of it.
 * The message stays the caller's, because the schema is named more narrowly than the noun: "this card" fails "the spice card schema".
 * The delete affordance is what every drifted asset shares.
 *
 * This is the one state here that is not one of the four bodies, because it ends in an action rather than in words: the heading and sentence are an absent `PageState`, and the offer to delete sits beside it in the same slot.
 */
function DriftedAssetPage({
  asset,
  noun,
  canDelete,
  children,
}: {
  asset: NonNullable<AssetPageData>['asset'];
  /** The word on the delete control and in the heading: "Delete card", "This card cannot be edited". */
  noun: string;
  canDelete: boolean;
  /** Why this one cannot open, naming the schema the editor actually parses against. */
  children: string;
}) {
  const deletion = useAssetDeletion(asset);

  return (
    <AssetEditorMessage title={`Edit ${asset.name}`} type={asset.type}>
      <PageState kind="absent" title={`This ${noun} cannot be edited`}>
        {children}
      </PageState>
      {canDelete ? (
        <>
          <Text size="sm" c="dimmed">
            Deleting it is still open to you. The drifted data blocks the editor, not the delete.
          </Text>
          <ActionError subject={noun} verb="delete" error={deletion.error} />
          <Group>
            <HoldAction label={`Delete ${noun}`} pending={deletion.pending} onConfirm={deletion.confirm} />
          </Group>
        </>
      ) : null}
    </AssetEditorMessage>
  );
}

/**
 * A type the registry knows but nothing can author yet.
 * The same honest shape the browse page already uses for planned types, rather than a 404 that would claim the type does not exist.
 */
export function NoEditorYet({ type }: { type: string }) {
  const label = isAssetType(type) ? ASSET_TYPES[type].label.toLowerCase() : 'assets of this type';
  return (
    <AssetEditorMessage title={isAssetType(type) ? ASSET_TYPES[type].label : 'Assets'} type={type}>
      <PageState kind="absent" title="No editor yet">
        {`There is no editor for ${label} yet. This type is on the roadmap and cannot hold assets so far.`}
      </PageState>
    </AssetEditorMessage>
  );
}

/** Asset names may repeat; the save mutation assigns each asset a unique URL. */
export function assetNameField({
  name,
  onName,
  canRename,
  noun = 'asset',
}: {
  name: string;
  onName: (name: string) => void;
  canRename: boolean;
  noun?: string;
}): ReactNode {
  return (
    <Stack gap={4}>
      <TextInput
        aria-label="Name"
        value={name}
        onChange={(event) => onName(event.currentTarget.value)}
        disabled={!canRename}
      />
      {canRename ? null : (
        <Text size="xs" c="dimmed">
          Only the {noun} owner can rename it.
        </Text>
      )}
    </Stack>
  );
}

/** What the editor toolbar needs to know about the viewer: what they may do, and which Groups they could hand the asset to. */
export type AssetEditAccess = {
  viewerAccess: NonNullable<AssetPageData>['viewerAccess'];
  assignableGroups: NonNullable<AssetPageData>['assignableGroups'];
};

export type AssetEditSessionProps<Draft> = {
  /** The whole read, for an editor that also needs its members, back or presets. */
  page: NonNullable<AssetPageData>;
  asset: NonNullable<AssetPageData>['asset'];
  initialDraft: Draft;
  access: AssetEditAccess;
};

/**
 * The checks every asset editor runs before its session opens: the asset exists, the viewer is known and may edit it, and its stored data still parses.
 * The page owns the live read, because a draft's unsaved choices (placed tokens) can decide that read's arguments.
 */
export type AssetEditChecksProps<Draft> = {
  type: string;
  /** How the messages name the asset: "card", "deck", "token". */
  noun: string;
  /** The asset type as a sentence names it, e.g. "spice card". */
  schemaName: string;
  schema: z.ZodType<Draft>;
  data: AssetPageData;
  session: (props: AssetEditSessionProps<Draft>) => ReactNode;
};

export function AssetEditChecks<Draft>({ type, noun, schemaName, schema, data, session }: AssetEditChecksProps<Draft>) {
  if (data === null) {
    return (
      <AssetEditorMessage type={type} title={`Edit ${noun}`}>
        <NotFoundState noun={schemaName} renamed />
      </AssetEditorMessage>
    );
  }

  if (!data.viewerResolved) {
    return <AssetEditorViewerPending name={data.asset.name} type={type} />;
  }

  if (data.viewerAccess.viewer.kind === 'anonymous') {
    return (
      <AssetEditorMessage type={type} title={`Edit ${data.asset.name}`}>
        <LoginGate action={`edit ${noun}s`} />
      </AssetEditorMessage>
    );
  }

  if (!data.viewerAccess.capabilities.edit) {
    return (
      <AssetEditorMessage type={type} title={`Edit ${data.asset.name}`}>
        <PageState kind="absent" title={`You cannot edit this ${noun}`}>
          {data.viewerAccess.assignedGroup
            ? `Only the ${noun} owner or an active member of its group can edit this ${noun}.`
            : `Only the ${noun} owner can edit this ${noun}.`}
        </PageState>
      </AssetEditorMessage>
    );
  }

  const parsed = schema.safeParse(data.asset.data);
  if (!parsed.success) {
    return (
      <DriftedAssetPage asset={data.asset} noun={noun} canDelete={data.viewerAccess.capabilities.delete}>
        {`This ${noun}'s stored data no longer matches the ${schemaName} schema, so it cannot be edited here.`}
      </DriftedAssetPage>
    );
  }

  /* Keyed on the asset, so moving to another one opens a fresh session rather than carrying this draft over. */
  return (
    <BackgroundLibrary key={data.asset.id} presets={data.backgrounds ?? []} fronts={data.cardFrontPresets}>
      {session({
        page: data,
        asset: data.asset,
        initialDraft: parsed.data,
        access: { viewerAccess: data.viewerAccess, assignableGroups: data.assignableGroups },
      })}
    </BackgroundLibrary>
  );
}
