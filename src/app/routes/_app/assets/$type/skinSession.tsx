import { CustomSkinAsset } from '@shared/boards/skins/customSkin';
import type { CustomSkin } from '@shared/boards/skins/customSkin';
import { TERRAIN_TYPES } from '@shared/boards/skins/skinBasics';
import type { BoardSkinTexture } from '@shared/boards/skinTexture';
import { useNavigate } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { PageState } from '@ui/block/PageState';
import type { AuthoringSaveState } from '@ui/content/assetPublishingStatus';
import { HoldAction } from '@ui/control/HoldAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { WorkbenchLayout } from '@ui/layout/WorkbenchLayout';
import { useReducer, useState } from 'react';
import type { ReactNode } from 'react';

import { useAuthoringAccountKey } from '@db/authoring';
import { useSessionViewer } from '@db/profiles';
import { useAssetPage, useCreateAsset, useRehostBoardSkinTexture, useUpdateAsset } from '@app/db/assets';
import type { AssetPublicPage } from '@app/db/assets';
import type { SkinTerrain } from '@app/widgets/asset-face/skinPreviewPixels';
import { AuthoringToolbar } from '@app/widgets/authoring/AuthoringToolbar';
import { useEditPageHeader } from '@app/widgets/authoring/useEditPageHeader';
import {
  BoardSkinEditor,
  EMPTY_SKIN_DRAFT,
  skinAddressError,
  skinDraftOf,
  skinDraftWarnings,
} from '@app/widgets/board-skin-editor/BoardSkinEditor';
import type { SkinChapter, SkinDraft, SkinTextureSlot } from '@app/widgets/board-skin-editor/BoardSkinEditor';
import { LoginGate } from '@app/widgets/page-message/LoginGate';

import { useAssetDeletion, useAssetGroupActions } from '../assetActions';
import { AssetEditChecks, AssetEditorMessage, assetNameField } from '../assetEditorStates';
import type { AssetEditSessionProps } from '../assetEditorStates';

/*
 * The board skin create and edit pages, which share one draft and differ only in the save they run and the actions an existing skin adds.
 * A texture is stored the moment its field is left, so by the time Save is pressed every slot already holds our own copy.
 */

type SkinState = { draft: SkinDraft; baseline: SkinDraft };

type SkinEvent =
  | { kind: 'name'; name: string }
  | { kind: 'address'; terrain: SkinTerrain; address: string }
  | { kind: 'storing'; terrain: SkinTerrain }
  /* The image at `sourceUrl` was stored, or refused: either is dropped when the field has moved on to another address since. */
  | { kind: 'stored'; terrain: SkinTerrain; sourceUrl: string; texture: BoardSkinTexture }
  | { kind: 'refused'; terrain: SkinTerrain; sourceUrl: string; failure: string }
  | { kind: 'reset' }
  /* The draft as it was posted, so an edit made while the save was on its way still counts as unsaved. */
  | { kind: 'saved'; draft: SkinDraft };

function withSlot(state: SkinState, terrain: SkinTerrain, slot: SkinTextureSlot): SkinState {
  return { ...state, draft: { ...state.draft, textures: { ...state.draft.textures, [terrain]: slot } } };
}

function reduce(state: SkinState, event: SkinEvent): SkinState {
  switch (event.kind) {
    case 'name':
      return { ...state, draft: { ...state.draft, name: event.name } };
    case 'address': {
      /* Typing the saved address back restores its stored copy, so undoing an edit by hand never stores the same image twice. */
      const saved = state.baseline.textures[event.terrain].stored;
      const stored = saved?.source_url === event.address.trim() ? saved : null;
      return withSlot(state, event.terrain, { address: event.address, stored, storing: false, failure: null });
    }
    case 'storing':
      return withSlot(state, event.terrain, { ...state.draft.textures[event.terrain], storing: true, failure: null });
    case 'stored':
    case 'refused': {
      const slot = state.draft.textures[event.terrain];
      if (slot.address.trim() !== event.sourceUrl) {
        return state;
      }
      return withSlot(
        state,
        event.terrain,
        event.kind === 'stored'
          ? { ...slot, stored: event.texture, storing: false }
          : { ...slot, storing: false, failure: event.failure }
      );
    }
    case 'reset':
      return { ...state, draft: state.baseline };
    case 'saved':
      return { ...state, baseline: event.draft };
  }
  throw new Error('Unreachable');
}

/** What a draft would save, which is also what makes two drafts the same skin: the name and each slot's address and stored copy. */
function draftKey(draft: SkinDraft): string {
  return JSON.stringify([
    draft.name,
    TERRAIN_TYPES.map((terrain) => [draft.textures[terrain].address.trim(), draft.textures[terrain].stored?.url]),
  ]);
}

/** Why the draft cannot be saved yet, in the order the form reads; a blank name is the toolbar's own to state. */
function draftProblem(draft: SkinDraft): string | undefined {
  for (const terrain of TERRAIN_TYPES) {
    const slot = draft.textures[terrain];
    const empty = !slot.address.trim();
    if (empty && terrain !== 'polar') {
      return `Add a ${terrain} texture before saving.`;
    }
    if (slot.storing) {
      return `The ${terrain} texture is still being stored.`;
    }
    if (!empty && !slot.stored) {
      return `The ${terrain} texture image is not stored yet.`;
    }
  }
  return undefined;
}

/** The draft as the stored skin; only called once `draftProblem` is silent, so every filled slot holds its stored copy. */
function skinOf(draft: SkinDraft): CustomSkin {
  const { sand, rock, stronghold, polar } = draft.textures;
  return {
    name: draft.name.trim(),
    textures: {
      sand: sand.stored!,
      rock: rock.stored!,
      stronghold: stronghold.stored!,
      ...(polar.stored ? { polar: polar.stored } : {}),
    },
  };
}

/** The draft both pages edit, with the storing of a texture wired to leaving its field. */
function useSkinDraft(initial: SkinDraft) {
  const rehost = useRehostBoardSkinTexture();
  const [state, dispatch] = useReducer(reduce, { draft: initial, baseline: initial });
  const { draft } = state;
  const [chapter, setChapter] = useState<SkinChapter>('identity');
  const header = useEditPageHeader({
    warnings: skinDraftWarnings(draft),
    onFocusWarning: (warning) => setChapter(warning.chapter),
  });

  const settle = (terrain: SkinTerrain) => {
    const slot = draft.textures[terrain];
    const sourceUrl = slot.address.trim();
    if (!sourceUrl || slot.stored || slot.storing || skinAddressError(sourceUrl)) {
      return;
    }
    dispatch({ kind: 'storing', terrain });
    rehost(sourceUrl).then(
      (texture) => dispatch({ kind: 'stored', terrain, sourceUrl, texture }),
      (error: Error) => dispatch({ kind: 'refused', terrain, sourceUrl, failure: error.message })
    );
  };

  return {
    draft,
    dispatch,
    settle,
    chapter,
    setChapter,
    header,
    reset: header.releasing(() => dispatch({ kind: 'reset' })),
    isDirty: draftKey(draft) !== draftKey(state.baseline),
    isNameBlank: !draft.name.trim(),
    problem: draftProblem(draft),
  };
}

const COPY = {
  saveLabel: 'Save skin',
  nameBlankMessage: 'Add a skin name before saving; it determines the skin URL.',
};

function saveStateOf(saving: { isPending: boolean; error: Error | null; data: unknown }): AuthoringSaveState {
  return saving.isPending ? 'saving' : saving.error ? 'error' : saving.data !== undefined ? 'saved' : 'idle';
}

/** The page both sessions render: the warnings band, the toolbar, then any refusals over the editor. */
function SkinEditorPage({
  toolbar,
  errors,
  skin,
  canRename,
}: {
  toolbar: ReactNode;
  errors: ReactNode;
  skin: ReturnType<typeof useSkinDraft>;
  canRename: boolean;
}) {
  return (
    <PageLayout>
      {skin.header.slot}
      <PageLayout.Toolbar>{toolbar}</PageLayout.Toolbar>
      <PageLayout.Content>
        <WorkbenchLayout gap="sm">
          {errors}
          <BoardSkinEditor
            nameField={assetNameField({
              name: skin.draft.name,
              onName: (name) => skin.dispatch({ kind: 'name', name }),
              canRename,
              noun: 'skin',
            })}
            draft={skin.draft}
            chapter={skin.chapter}
            onChapterChange={skin.setChapter}
            onSettle={skin.header.settle}
            onAddressChange={(terrain, address) => skin.dispatch({ kind: 'address', terrain, address })}
            onAddressSettle={skin.settle}
          />
        </WorkbenchLayout>
      </PageLayout.Content>
    </PageLayout>
  );
}

export function SkinCreatePage() {
  const authoringAccountKey = useAuthoringAccountKey();
  const navigate = useNavigate();
  const viewer = useSessionViewer();
  const saving = useCreateAsset();
  const skin = useSkinDraft(EMPTY_SKIN_DRAFT);

  if (viewer.kind === 'pending') {
    return (
      <AssetEditorMessage title="New board skin" type="skin">
        <PageState kind="pending" title="Loading your profile">
          Checking whether you are signed in.
        </PageState>
      </AssetEditorMessage>
    );
  }
  if (viewer.kind === 'signed-out') {
    return (
      <AssetEditorMessage title="New board skin" type="skin">
        <LoginGate action="create board skins" />
      </AssetEditorMessage>
    );
  }

  const save = () => {
    if (skin.problem) {
      return;
    }
    const { draft } = skin;
    saving.mutate(
      { type: 'skin', data: skinOf(draft) },
      {
        onSuccess: ({ slug }) => {
          skin.dispatch({ kind: 'saved', draft });
          void navigate({ to: '/assets/$type/$slug/edit', params: { type: 'skin', slug }, replace: true });
        },
      }
    );
  };

  return (
    <SkinEditorPage
      skin={skin}
      /* The viewer is this skin's owner-to-be, so there is nobody to lock out. */
      canRename
      errors={<ActionError subject="board skin" verb="create" error={saving.error} />}
      toolbar={
        <AuthoringToolbar
          scopeKey={authoringAccountKey}
          status={{
            isDirty: skin.isDirty,
            isNameBlank: skin.isNameBlank,
            saveState: saveStateOf(saving),
            invalid: skin.problem,
          }}
          copy={COPY}
          actions={{
            onSave: save,
            onReset: skin.reset,
            onBack: () => void navigate({ to: '/assets/$type', params: { type: 'skin' } }),
          }}
        />
      }
    />
  );
}

export function SkinEditPage({ slug, loaderData }: { slug: string; loaderData: AssetPublicPage }) {
  const query = useAssetPage('skin', slug, { initialData: loaderData });
  return (
    <AssetEditChecks
      type="skin"
      noun="board skin"
      schemaName="board skin"
      schema={CustomSkinAsset}
      data={query.data}
      session={(props) => <SkinEditSession {...props} />}
    />
  );
}

function SkinEditSession({ asset, initialDraft, access }: AssetEditSessionProps<CustomSkin>) {
  const authoringAccountKey = useAuthoringAccountKey();
  const navigate = useNavigate();
  const saving = useUpdateAsset();
  const deletion = useAssetDeletion(asset);
  const group = useAssetGroupActions({ asset, access });
  const skin = useSkinDraft(skinDraftOf(initialDraft));

  const save = () => {
    if (skin.problem) {
      return;
    }
    const { draft } = skin;
    saving.mutate(
      { id: asset.id, data: skinOf(draft) },
      {
        onSuccess: ({ slug }) => {
          skin.dispatch({ kind: 'saved', draft });
          if (slug !== asset.slug) {
            void navigate({ to: '/assets/$type/$slug/edit', params: { type: 'skin', slug }, replace: true });
          }
        },
      }
    );
  };

  return (
    <SkinEditorPage
      skin={skin}
      canRename={access.viewerAccess.capabilities.rename}
      errors={
        <>
          <ActionError subject="board skin" verb="save" error={saving.error} />
          <ActionError subject="Board skin" verb="delete" error={deletion.error} />
          {group.error}
        </>
      }
      toolbar={
        <AuthoringToolbar
          scopeKey={authoringAccountKey}
          status={{
            isDirty: skin.isDirty,
            isNameBlank: skin.isNameBlank,
            saveState: saveStateOf(saving),
            invalid: skin.problem,
          }}
          copy={COPY}
          actions={{
            onSave: save,
            onReset: skin.reset,
            onBack: () => void navigate({ to: '/assets/$type/$slug', params: { type: 'skin', slug: asset.slug } }),
          }}
          accessActions={group.accessActions}
          statuses={[group.status]}
          destructiveActions={
            access.viewerAccess.capabilities.delete ? (
              <HoldAction label="Delete board skin" pending={deletion.pending} onConfirm={deletion.confirm} />
            ) : null
          }
        />
      }
    />
  );
}
