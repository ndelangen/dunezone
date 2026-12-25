import { Image, Stack, TextInput } from '@mantine/core';
import type { CustomSkin } from '@shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from '@shared/boards/skins/skinBasics';
import type { BoardSkinTexture } from '@shared/boards/skinTexture';
import { boardSkinTextureSourceUrlSchema } from '@shared/user-images/contract';
import { StatusBadge } from '@ui/content/StatusBadge';
import { ControlBlock } from '@ui/control/ControlBlock';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { Surface } from '@ui/surface/Surface';
import type { ReactNode } from 'react';

import { SkinBoardPreview } from '@app/widgets/asset-face/SkinBoardPreview';
import type { SkinTerrain } from '@app/widgets/asset-face/skinPreviewPixels';

/** One texture slot while it is edited. */
export type SkinTextureSlot = {
  /** The image address as typed or pasted. */
  address: string;
  /** Our stored copy of the image at `address`, once there is one; only a stored texture is drawn or saved. */
  stored: BoardSkinTexture | null;
  /** Whether the copy is being stored right now. */
  storing: boolean;
  /** Why the last attempt to store it was refused. */
  failure: string | null;
};

export type SkinDraft = { name: string; textures: Record<SkinTerrain, SkinTextureSlot> };

const EMPTY_SLOT: SkinTextureSlot = { address: '', stored: null, storing: false, failure: null };

export const EMPTY_SKIN_DRAFT: SkinDraft = {
  name: '',
  textures: { sand: EMPTY_SLOT, rock: EMPTY_SLOT, stronghold: EMPTY_SLOT, polar: EMPTY_SLOT },
};

/** A saved skin as the draft an editor opens on. */
export function skinDraftOf(skin: CustomSkin): SkinDraft {
  const slot = (stored: BoardSkinTexture | undefined): SkinTextureSlot =>
    stored ? { ...EMPTY_SLOT, address: stored.source_url, stored } : EMPTY_SLOT;
  return {
    name: skin.name,
    textures: {
      sand: slot(skin.textures.sand),
      rock: slot(skin.textures.rock),
      stronghold: slot(skin.textures.stronghold),
      polar: slot(skin.textures.polar),
    },
  };
}

/** What is wrong with an address as typed, or nothing while the field is empty or holds an address we could fetch. */
export function skinAddressError(address: string): string | undefined {
  if (!address.trim()) {
    return undefined;
  }
  const checked = boardSkinTextureSourceUrlSchema.safeParse(address);
  return checked.success ? undefined : (checked.error.issues[0]?.message ?? 'Invalid texture image URL');
}

const TERRAIN_LABEL: Record<SkinTerrain, string> = {
  sand: 'Sand',
  rock: 'Rock',
  stronghold: 'Stronghold',
  polar: 'Polar',
};

const TILING_HELP = `It repeats from the board's top-left corner, so an image ${SKIN_IMAGE_SIZE} pixels wide and tall covers the board once.`;

const TERRAIN_HELP: Record<SkinTerrain, string> = {
  sand: `Paste an https:// image address. A copy is stored when you leave the field.\nThe image is the sand itself, in its own colours.\n${TILING_HELP}`,
  rock: `Paste an https:// image address. A copy is stored when you leave the field.\nThe image is the rock itself, in its own colours.\n${TILING_HELP}`,
  stronghold: `Paste an https:// image address. A copy is stored when you leave the field.\nThe image is the stronghold ground itself, in its own colours.\n${TILING_HELP}`,
  polar: `Optional. Paste an https:// image address. A copy is stored when you leave the field.\nLeft empty, the polar sink uses the sand texture.\n${TILING_HELP}`,
};

/**
 * The custom board skin editor: the skin's name and its four texture addresses beside a large board that wears them.
 * Callers own the draft, storing a pasted image and saving;
 * this owns the form's arrangement and the preview, which draws a terrain once its image is stored.
 */
export function BoardSkinEditor({
  nameField,
  draft,
  onAddressChange,
  onAddressSettle,
}: {
  /** The name's own control, which the page builds so it can lock a rename the viewer may not make. */
  nameField: ReactNode;
  draft: SkinDraft;
  onAddressChange: (terrain: SkinTerrain, address: string) => void;
  /** The author left a texture field, which is when the page stores a copy of its image. */
  onAddressSettle: (terrain: SkinTerrain) => void;
}) {
  return (
    <AsymmetricSplitLayout narrowSide="start">
      <AsymmetricSplitLayout.Wide>
        <Surface padding="md" as="section" aria-label="Preview">
          <SkinBoardPreview
            name={draft.name.trim() || 'New skin'}
            textures={{
              sand: draft.textures.sand.stored?.url,
              rock: draft.textures.rock.stored?.url,
              stronghold: draft.textures.stronghold.stored?.url,
              polar: draft.textures.polar.stored?.url,
            }}
          />
        </Surface>
      </AsymmetricSplitLayout.Wide>
      <AsymmetricSplitLayout.Narrow>
        <Surface padding="md">
          <Stack gap="md">
            <ControlBlock title="Name" description="Determines the skin's URL." input={nameField} />
            {TERRAIN_TYPES.map((terrain) => {
              const slot = draft.textures[terrain];
              return (
                <ControlBlock
                  key={terrain}
                  title={TERRAIN_LABEL[terrain]}
                  description={TERRAIN_HELP[terrain]}
                  tool={
                    slot.storing ? (
                      <StatusBadge tone="progress" live>
                        Storing a copy
                      </StatusBadge>
                    ) : undefined
                  }
                  input={(fieldProps) => (
                    <TextInput
                      {...fieldProps}
                      type="url"
                      autoComplete="off"
                      placeholder={terrain === 'polar' ? 'Uses the sand texture' : 'https://…'}
                      leftSection={
                        slot.stored ? <Image src={slot.stored.url} alt="" w={20} h={20} radius="xs" /> : undefined
                      }
                      error={skinAddressError(slot.address) ?? slot.failure ?? undefined}
                      value={slot.address}
                      onChange={(event) => onAddressChange(terrain, event.currentTarget.value)}
                      onBlur={() => onAddressSettle(terrain)}
                    />
                  )}
                />
              );
            })}
          </Stack>
        </Surface>
      </AsymmetricSplitLayout.Narrow>
    </AsymmetricSplitLayout>
  );
}
