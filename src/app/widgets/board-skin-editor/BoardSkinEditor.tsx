import { Group, Image, Stack, Text, TextInput } from '@mantine/core';
import type { CustomSkin } from '@shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from '@shared/boards/skins/skinBasics';
import { SKIN_KIT_DOWNLOAD_LABEL, SKIN_KIT_URL, skinKitExampleUrl } from '@shared/boards/skins/skinKit';
import type { BoardSkinTexture } from '@shared/boards/skinTexture';
import { boardSkinTextureSourceUrlSchema } from '@shared/user-images/contract';
import { Eyebrow } from '@ui/content/Eyebrow';
import { StatusBadge } from '@ui/content/StatusBadge';
import { TopicIcon } from '@ui/content/TopicIcon';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { WorkbenchLayout } from '@ui/layout/WorkbenchLayout';
import { TileGrid } from '@ui/list/TileGrid';
import { ConnectedTabs } from '@ui/surface/ConnectedTabs';
import { Download } from 'lucide-react';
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

export type SkinChapter = 'identity' | 'textures';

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

export type SkinWarning = { source: string; chapter: SkinChapter } & ({ missing: string } | { complaint: string });

/** What the draft still lacks, for the page's warnings band; an address still being typed is its own field's to complain about. */
export function skinDraftWarnings(draft: SkinDraft): SkinWarning[] {
  const warnings: SkinWarning[] = [];
  if (!draft.name.trim()) {
    warnings.push({ source: 'Identity', missing: 'a name', chapter: 'identity' });
  }
  for (const terrain of TERRAIN_TYPES) {
    const slot = draft.textures[terrain];
    if (slot.failure) {
      warnings.push({ source: 'Textures', complaint: `its ${terrain} image could not be stored`, chapter: 'textures' });
    } else if (!slot.address.trim() && terrain !== 'polar') {
      warnings.push({ source: 'Textures', missing: `a ${terrain} texture`, chapter: 'textures' });
    }
  }
  return warnings;
}

/** The kit's four example pictures, each under the terrain it paints, over what the kit is and its download. */
const kitExamples = (
  <Stack gap="sm">
    <TileGrid size="compact" aria-label="Example textures in the skin kit">
      {TERRAIN_TYPES.map((terrain) => (
        <Stack key={terrain} gap={4}>
          <Eyebrow align="center">{TERRAIN_LABEL[terrain]}</Eyebrow>
          <Image src={skinKitExampleUrl(terrain)} alt="" radius="sm" style={{ aspectRatio: 1 }} />
        </Stack>
      ))}
    </TileGrid>
    <Group gap="sm" justify="space-between" wrap="wrap">
      <Text size="sm" c="dimmed" flex="1 1 16rem">
        A skin is four pictures like these. The kit has them at full size, to use as they are or paint over, and a guide
        to where each terrain sits on Arrakis.
      </Text>
      <LabeledAction icon={<Download size={16} />} href={SKIN_KIT_URL}>
        {SKIN_KIT_DOWNLOAD_LABEL}
      </LabeledAction>
    </Group>
  </Stack>
);

/* No padding here: ConnectedTabs' panel shell owns the panel inset. */
const panel = (children: ReactNode) => <Stack gap="lg">{children}</Stack>;

/**
 * The board skin workbench: the skin's name and its four texture addresses in chapters, beside the board that wears them.
 * Callers own the draft, storing a pasted image and saving;
 * this owns the chapters and the rail's board, which draws a terrain once its image is stored.
 */
export function BoardSkinEditor({
  nameField,
  draft,
  chapter,
  onChapterChange,
  onSettle,
  onAddressChange,
  onAddressSettle,
}: {
  /** The name's own control, which the page builds so it can lock a rename the viewer may not make. */
  nameField: ReactNode;
  draft: SkinDraft;
  chapter: SkinChapter;
  onChapterChange: (chapter: SkinChapter) => void;
  onSettle: () => void;
  onAddressChange: (terrain: SkinTerrain, address: string) => void;
  /** The author left a texture field, which is when the page stores a copy of its image. */
  onAddressSettle: (terrain: SkinTerrain) => void;
}) {
  return (
    <WorkbenchLayout.Workbench>
      <WorkbenchLayout.Chapters>
        {/* Settling on focus leaving the fields is the editors' idiom, not the layout's, so it rides an element this widget owns. */}
        <div onBlurCapture={onSettle}>
          <ConnectedTabs<SkinChapter>
            value={chapter}
            onValueChange={(next) => {
              onChapterChange(next);
              onSettle();
            }}
            ariaLabel="Board skin chapters"
            items={[
              {
                value: 'identity',
                label: 'Identity',
                icon: <TopicIcon topic="identity" size={21} />,
                panel: panel(<ControlBlock title="Name" description="Determines the skin's URL." input={nameField} />),
              },
              {
                value: 'textures',
                label: 'Textures',
                icon: <TopicIcon topic="face" size={21} />,
                panel: panel(
                  <>
                    {kitExamples}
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
                                slot.stored ? (
                                  <Image src={slot.stored.url} alt="" w={20} h={20} radius="xs" />
                                ) : undefined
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
                  </>
                ),
              },
            ]}
          />
        </div>
      </WorkbenchLayout.Chapters>
      <WorkbenchLayout.Rail>
        <Stack gap="md" align="center">
          <SkinBoardPreview
            name={draft.name.trim() || 'New skin'}
            textures={{
              sand: draft.textures.sand.stored?.url,
              rock: draft.textures.rock.stored?.url,
              stronghold: draft.textures.stronghold.stored?.url,
              polar: draft.textures.polar.stored?.url,
            }}
          />
          <Text size="xs" c="dimmed">
            How this skin paints the board
          </Text>
        </Stack>
      </WorkbenchLayout.Rail>
    </WorkbenchLayout.Workbench>
  );
}
