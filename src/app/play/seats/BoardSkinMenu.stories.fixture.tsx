import { Menu } from '@mantine/core';
import type { BoardSkinCapture } from '@shared/play/capture';
import type { Decorator } from '@storybook/tanstack-react';
import { IconAction } from '@ui/control/IconAction';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { Settings } from 'lucide-react';
import { useState } from 'react';

import { boardSkinChoice, tableSkin } from '../../widgets/tabletop/boardSkinPreference';
import type { BoardSkinChoice } from '../../widgets/tabletop/boardSkinPreference';
import { BoardSkinLine, BoardSkinList } from './BoardSkinMenu';
import '../table/dune-play.css';

/** The table's dark ground, where the game menu opens. */
export const onTheTable: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div className="dune-play-shell" style={{ minHeight: '100vh', padding: 'var(--space-sm)' }}>
      <Story />
    </div>
  </DarkSchemeIsland>
);

/* A flat colour as an image, standing in for a creator's sand texture. */
const ground = (colour: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${colour}"/></svg>`)}`;

function customSkin(id: string, name: string, creator: string | null, colour: string): BoardSkinCapture {
  const texture = { url: ground(colour) };
  return { id, name, creator, textures: { sand: texture, rock: texture, stronghold: texture } };
}

export const THREE_SKINS: readonly BoardSkinCapture[] = [
  customSkin('caladan', 'Caladan tides', 'Gurney', '#2f6f8f'),
  customSkin('salusa', 'Salusa Secundus', 'Count Fenring', '#7a3b2e'),
  customSkin('parchment', 'Old parchment', null, '#d9c79a'),
];

/** The most a game offers, one of them with a name as long as a skin's may be. */
export const EIGHT_SKINS: readonly BoardSkinCapture[] = [
  ...THREE_SKINS,
  customSkin('blueprint', 'Blueprint', 'Gurney', '#1f3f7a'),
  customSkin('giedi', 'Giedi Prime', 'Piter', '#3a3a3a'),
  customSkin(
    'long',
    'The long shadows of the Shield Wall at dusk, painted from memory after the storm',
    'Princess Irulan of House Corrino',
    '#5b4a6e'
  ),
  customSkin('neon', 'Neon grid', 'Count Fenring', '#0f8f6f'),
  customSkin('watercolour', 'Watercolour', 'Chani', '#c98f6f'),
];

/**
 * The game menu's skin levels wired as the game menu wires them, with the choice held here rather than in the browser's storage.
 * It opens at once, on the level a story names.
 */
export function SkinMenu({
  offered = [],
  initial,
  level: startLevel,
}: Readonly<{ offered?: readonly BoardSkinCapture[]; initial: BoardSkinChoice; level: 'settings' | 'skins' }>) {
  const [choice, setChoice] = useState(initial);
  const [level, setLevel] = useState(startLevel);
  const current = tableSkin(choice, offered);
  return (
    <Menu
      position="bottom-start"
      shadow="md"
      withinPortal={false}
      defaultOpened
      closeOnItemClick={false}
      middlewares={{ size: { padding: 8 } }}
    >
      <Menu.Target>
        <IconAction
          label="Game menu"
          emphasis="quiet"
          intent="neutral"
          size="lg"
          icon={<Settings size={20} aria-hidden />}
        />
      </Menu.Target>
      <Menu.Dropdown style={{ overflowY: 'auto' }}>
        {level === 'skins' ? (
          <BoardSkinList
            offered={offered}
            current={current}
            onPick={(skin) => setChoice(boardSkinChoice(skin))}
            onBack={() => setLevel('settings')}
          />
        ) : (
          <BoardSkinLine current={current} onOpen={() => setLevel('skins')} />
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
