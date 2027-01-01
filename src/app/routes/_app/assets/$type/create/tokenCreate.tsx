import { Select } from '@mantine/core';
import { TokenAsset } from '@shared/assets/schema';
import { ASSET_TYPES, isAssetType } from '@shared/assets/types';
import type { AssetType } from '@shared/assets/types';
import { useNavigate } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { Notice } from '@ui/block/Notice';
import { PageState } from '@ui/block/PageState';
import type { AuthoringSaveState } from '@ui/content/assetPublishingStatus';
import { ControlBlock } from '@ui/control/ControlBlock';
import { PageLayout } from '@ui/layout/PageLayout';
import { WorkbenchLayout } from '@ui/layout/WorkbenchLayout';
import { useReducer, useState } from 'react';

import { useAuthoringAccountKey } from '@db/authoring';
import { useAuthoringPresets } from '@db/backgroundPresets';
import { useSessionViewer } from '@db/profiles';
import { useCreateAsset } from '@app/db/assets';
import { postedPayload } from '@app/widgets/authoring/authoringEnvelope';
import { AuthoringToolbar } from '@app/widgets/authoring/AuthoringToolbar';
import { useEditPageHeader } from '@app/widgets/authoring/useEditPageHeader';
import { LoginGate } from '@app/widgets/page-message/LoginGate';
import {
  initialTokenMemory,
  initialTokenDraft,
  TokenEditor,
  TokenProof,
  tokenDraftWarnings,
} from '@app/widgets/token-editor/TokenEditor';
import type { TokenChapter, TokenDraft, TokenMemory } from '@app/widgets/token-editor/TokenEditor';
import { BackgroundLibrary } from '@game/assets/utils/BackgroundLibrary';

import { referencedTokenBackFace } from '../$slug/edit/referencedBackFace';
import { CreateBackNote, referencedBackProof } from '../$slug/edit/ReferencedBackProof';
import { AssetEditorMessage, assetNameField } from '../../assetEditorStates';
import { LoadedTokenDraft, tokenLoad } from '../../loadedDrafts';

/**
 * This page's authoring state, and the four things that happen to it.
 *
 * Written here rather than on the shared card session (`$type/cardSession.tsx`), because this page keeps side-state the card config has no slot for.
 * `memory` is what the session needs and the stored token has no room for (D3): the face and target kept across mode flips, the declared Custom intents, and whether a save has already complained.
 * `baseline` is what a reset returns to, and rebuilding the whole state on `replace` is what makes a discarded pick actually discarded.
 */
type PageMemory = TokenMemory & { pickedBack: { name: string; data: unknown } | null; pickBlocked: boolean };

type PageState = { data: TokenDraft; memory: PageMemory; baseline: TokenDraft };

type PageEvent =
  | { kind: 'patch'; update: Partial<TokenDraft> }
  | { kind: 'remember'; update: Partial<PageMemory> }
  | { kind: 'replace'; data: TokenDraft; pick: { name: string; data: unknown } | null }
  | { kind: 'saved'; data: TokenDraft };

function openingState(data: TokenDraft, baseline: TokenDraft, pick: { name: string; data: unknown } | null): PageState {
  return { data, memory: { ...initialTokenMemory(data.back), pickedBack: pick, pickBlocked: false }, baseline };
}

function reduce(state: PageState, event: PageEvent): PageState {
  switch (event.kind) {
    case 'patch':
      return { ...state, data: { ...state.data, ...event.update } };
    case 'remember':
      return { ...state, memory: { ...state.memory, ...event.update } };
    /* A reset rebuilds the whole state rather than assigning a field at a time, so a piece added here later cannot be the one a reset forgets; the seed pick rides on the event because the reducer holds no closure. */
    case 'replace':
      return openingState(event.data, state.baseline, event.pick);
    case 'saved':
      return { ...state, baseline: event.data };
  }
  throw new Error('Unreachable');
}

/**
 * The create page for every token shape.
 * A referenced backside cannot be set here: the relation needs an asset id, and there is none until the first save, so creation always starts from a custom back and the edit page offers the choice.
 */
export function TokenCreatePage({ type }: { type: AssetType }) {
  const authoringAccountKey = useAuthoringAccountKey();
  const navigate = useNavigate();
  const viewer = useSessionViewer();
  const createAsset = useCreateAsset();
  const standards = useAuthoringPresets();
  const initialDraft = initialTokenDraft(type);
  const [chapter, setChapter] = useState<TokenChapter>('identity');
  const label = isAssetType(type) ? ASSET_TYPES[type].shortLabel.toLowerCase() : 'token';
  const [state, dispatch] = useReducer(reduce, undefined, () => openingState(initialDraft, initialDraft, null));
  const patch = (update: Partial<TokenDraft>) => dispatch({ kind: 'patch', update });
  const pickless = state.data.back.mode === 'reference' && state.data.back.asset_id === null;
  const nameField = assetNameField({
    /* The viewer is this asset's owner-to-be, so there is nobody to lock out. */
    canRename: true,
    name: state.data.name,
    onName: (name) => patch({ name }),
  });
  const warnings: (
    | ReturnType<typeof tokenDraftWarnings>[number]
    | { source: string; complaint: string; chapter: TokenChapter }
  )[] = [...tokenDraftWarnings(state.data, type)];
  /* Dirty reads the draft alone and never the memory beside it (D6): memory is never posted, so counting it would arm a Save that writes an identical payload. */
  const isDirty = JSON.stringify(state.data) !== JSON.stringify(state.baseline);
  const isNameBlank = !state.data.name.trim();
  const saveState: AuthoringSaveState = createAsset.isPending
    ? 'saving'
    : createAsset.error
      ? 'error'
      : createAsset.data !== undefined
        ? 'saved'
        : 'idle';
  const header = useEditPageHeader({
    warnings,
    onFocusWarning: (warning) => setChapter(warning.chapter),
  });

  switch (viewer.kind) {
    case 'pending':
      return (
        <AssetEditorMessage title={`New ${label} token`} type={type}>
          <PageState kind="pending" title="Loading your profile">
            Checking whether you are signed in.
          </PageState>
        </AssetEditorMessage>
      );
    case 'signed-out':
      return (
        <AssetEditorMessage title={`New ${label} token`} type={type}>
          <LoginGate action="create tokens" />
        </AssetEditorMessage>
      );
    default:
      break;
  }

  const save = () => {
    /* A pickless save stops before the write, so it clears the previous write's failure itself rather than showing it beside its own. */
    createAsset.reset();
    /* The reference tile can be chosen here but not filled (picking waits for the edit page), so the save says so with words rather than a Zod error. */
    dispatch({ kind: 'remember', update: { pickBlocked: pickless } });
    if (pickless) {
      return;
    }
    /* The stored schema's own keys decide what is posted, so the session's memory can never ride along (D3). */
    const payload = postedPayload(TokenAsset, state.data);
    createAsset.mutate(
      { type, data: payload },
      {
        onSuccess: ({ slug }) => {
          dispatch({ kind: 'saved', data: payload });
          void navigate({ to: '/assets/$type/$slug/edit', params: { type, slug }, replace: true });
        },
      }
    );
  };

  return (
    <BackgroundLibrary presets={standards?.backgrounds ?? []} fronts={standards?.fronts}>
      <PageLayout>
        {header.slot}
        <PageLayout.Toolbar>
          <AuthoringToolbar
            scopeKey={authoringAccountKey}
            load={tokenLoad({ type, schema: LoadedTokenDraft, saveState, header, dispatch })}
            status={{ isDirty, isNameBlank, saveState }}
            copy={{
              saveLabel: 'Save token',
              nameBlankMessage: 'Add a token name before saving; it determines the token URL.',
            }}
            actions={{
              onSave: save,
              onReset: header.releasing(() => dispatch({ kind: 'replace', data: state.baseline, pick: null })),
              onBack: () => void navigate({ to: '/assets/$type', params: { type } }),
            }}
          />
        </PageLayout.Toolbar>
        <PageLayout.Content>
          <WorkbenchLayout gap="sm">
            <ActionError subject="token" verb="create" error={createAsset.error} />
            {state.memory.pickBlocked && pickless ? (
              <Notice tone="caution" title="No token picked" live>
                Picking a token's back happens on the edit page; save with another back mode first.
              </Notice>
            ) : null}
            {type === 'token-disc' ? (
              <ControlBlock
                title="Discovery preset"
                input={(fieldProps) => (
                  <Select
                    {...fieldProps}
                    placeholder="Choose a standard"
                    value={null}
                    data={(standards?.discovery ?? []).map((preset) => ({ value: preset.key, label: preset.label }))}
                    onChange={(key) => {
                      const preset = standards?.discovery.find((entry) => entry.key === key);
                      if (preset) {
                        dispatch({
                          kind: 'replace',
                          data: {
                            ...state.data,
                            front: { ...preset.front, image: state.data.front.image },
                            back: { mode: 'custom', face: preset.back },
                          },
                          pick: null,
                        });
                      }
                    }}
                  />
                )}
              />
            ) : null}
            <TokenEditor
              nameField={nameField}
              draft={state.data}
              patch={patch}
              memory={state.memory}
              remember={(update) => dispatch({ kind: 'remember', update })}
              type={type}
              chapter={chapter}
              onChapterChange={setChapter}
              onSettle={header.settle}
              backPicker={() => <CreateBackNote picked={state.memory.pickedBack} />}
              backProof={referencedBackProof(state.memory.pickedBack, referencedTokenBackFace, (face) => (
                <TokenProof face={face} type={type} />
              ))}
            />
          </WorkbenchLayout>
        </PageLayout.Content>
      </PageLayout>
    </BackgroundLibrary>
  );
}
