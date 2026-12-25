import { Group, Menu, Stack, Text } from '@mantine/core';
import type { BoardSkinCapture } from '@shared/play/capture';
import { NameDisc } from '@ui/content/NameDisc';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

import { boardSkinChoice, tableSkinName } from '../../widgets/tabletop/boardSkinPreference';
import type { TableSkin } from '../../widgets/tabletop/boardSkinPreference';
import { BOARD_SKINS } from '../../widgets/tabletop/boardSkins';
import type { BoardSkin } from '../../widgets/tabletop/boardSkins';
import fancy from './skin-swatches/fancy.webp?url';
import gf9 from './skin-swatches/gf9.webp?url';
import none from './skin-swatches/none.webp?url';
import treachery from './skin-swatches/treachery.webp?url';

/*
 * The game menu's board skins, on two levels (Norbert, 2026-12-25):
 * the menu keeps one "Board skin" line showing the current skin, and pressing it swaps the menu for the skins as a list.
 * The list holds the built-in skins and, under their own label, the custom ones this game's ruleset offers, each with who made it.
 */

const BUILT_IN_SWATCH: Record<BoardSkin, string> = { none, gf9, fancy, treachery };

/** A skin's small picture: a built-in skin's own, or a custom skin's sand, the ground most of the board wears. */
function Swatch({ skin, size }: Readonly<{ skin: TableSkin; size: number }>) {
  const src = typeof skin === 'string' ? BUILT_IN_SWATCH[skin] : skin.textures.sand.url;
  return <NameDisc name={tableSkinName(skin)} src={src} size={size} shape="tile" />;
}

/** The first level's line: the current skin's picture and name, and the way into the list. */
export function BoardSkinLine({ current, onOpen }: Readonly<{ current: TableSkin; onOpen: () => void }>) {
  return (
    <Menu.Item
      closeMenuOnClick={false}
      rightSection={
        <Group gap="xs" wrap="nowrap">
          <Swatch skin={current} size={20} />
          <Text size="xs" c="dimmed">
            {tableSkinName(current)}
          </Text>
          <ChevronRight size={16} aria-hidden />
        </Group>
      }
      onClick={onOpen}
    >
      Board skin
    </Menu.Item>
  );
}

/** One skin as a radio item: the mark, its picture, its name, and under the name who made it. */
function SkinItem({ skin }: Readonly<{ skin: TableSkin }>) {
  const creator = typeof skin === 'string' ? null : skin.creator;
  return (
    <Menu.RadioItem
      value={boardSkinChoice(skin)}
      /* The check the menu's other settings carry, in place of the radio's dot. */
      checkIcon={<Check size={16} aria-hidden />}
    >
      <Group gap="xs" wrap="nowrap">
        <Swatch skin={skin} size={40} />
        <Stack gap={0}>
          <Text size="sm">{tableSkinName(skin)}</Text>
          {creator && (
            <Text size="xs" c="dimmed">
              by {creator}
            </Text>
          )}
        </Stack>
      </Group>
    </Menu.RadioItem>
  );
}

/**
 * The second level: every skin this table can wear, the current one marked, and the way back to the menu.
 * Callers own the choice and where it is kept;
 * this owns the list.
 */
export function BoardSkinList({
  offered = [],
  current,
  onPick,
  onBack,
}: Readonly<{
  /** The custom skins this game's ruleset offers; none for a game without. */
  offered?: readonly BoardSkinCapture[];
  current: TableSkin;
  onPick: (skin: TableSkin) => void;
  onBack: () => void;
}>) {
  const skins: readonly TableSkin[] = [...BOARD_SKINS, ...offered];
  return (
    <>
      <Menu.Item closeMenuOnClick={false} leftSection={<ChevronLeft size={16} aria-hidden />} onClick={onBack}>
        Board skin
      </Menu.Item>
      <Menu.Divider />
      <Menu.RadioGroup
        value={boardSkinChoice(current)}
        onChange={(choice) => onPick(skins.find((skin) => boardSkinChoice(skin) === choice) ?? 'none')}
      >
        {BOARD_SKINS.map((skin) => (
          <SkinItem key={skin} skin={skin} />
        ))}
        {offered.length > 0 && <Menu.Label>This game's skins</Menu.Label>}
        {offered.map((skin) => (
          <SkinItem key={skin.id} skin={skin} />
        ))}
      </Menu.RadioGroup>
    </>
  );
}
