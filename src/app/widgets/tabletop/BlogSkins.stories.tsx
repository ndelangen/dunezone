import preview from '@sb/preview';
import type { BoardSkinCapture } from '@shared/play/capture';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';

import { PreparedTable } from './PreparedTable.stories.fixture';

const meta = preview.meta({ component: PreparedTable, parameters: { layout: 'fullscreen' }, tags: ['!test'] });
const t = (name: string, terrain: string) => ({ url: `${location.origin}/user-images/${name}-${terrain}.jpg` });
const skin = (name: string, label: string): BoardSkinCapture => ({
  id: `blog-${name}`,
  name: label,
  creator: null,
  textures: { sand: t(name, 'sand'), rock: t(name, 'rock'), stronghold: t(name, 'stronghold'), polar: t(name, 'polar') },
});
export const Caladan = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('caladan', 'Caladan seas') } });
export const Synthwave = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('synthwave', 'Synthwave') } });
export const Blueprint = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('blueprint', 'Blueprint') } });
export const Forge = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('forge', 'Giedi forge') } });
export const Quilt = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('quilt', 'Knitted quilt') } });
export const Plain = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: 'none' } });
export const Fancy = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: 'fancy' } });
export const Water = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('water', 'Waterworld') } });
export const Hex = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('hex', 'Battlemap') } });
export const Space = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('space', 'Deep space') } });
const FREMEN = ['the_great_flat','the_greater_flat','wind_pass','plastic_basin','funeral_plain','habbanya_erg','false_wall_west','cielago_west','hagga_basin','wind_pass_north','polar_sink','tsimpo','broken_land','rock_outcroppings','bight_of_the_cliff','tabr'];
export const TintPresets = meta.story({
  args: {
    presentation: 'play', board: arrakisBoardCapture, skin: 'none',
    tints: [
      { id: 'tint-fremen', name: 'Fremen deployment', color: '#2f7fe0', territories: FREMEN },
      { id: 'tint-shield', name: 'Shield Wall destroyed', color: '#1b1b1b', stamps: ['explode'], territories: ['shield_wall'] },
    ],
  },
});
export const TintHomebrew = meta.story({
  args: {
    presentation: 'play', board: arrakisBoardCapture, skin: 'none',
    tints: [
      { id: 'tint-hive', name: 'Hive territory', color: '#9450d0', stamps: ['sietch'], territories: ['old_gap', 'sihaya_ridge', 'basin', 'harg_pass'] },
      { id: 'tint-terror', name: 'Terror', color: '#d63a2a', outline: true, stamps: ['explode'], territories: ['arrakeen', 'carthag'] },
      { id: 'tint-mines', name: 'Spice mines', color: '#e8b923', stamps: ['spice_mine'], territories: ['red_chasm', 'cielago_south', 'south_mesa'] },
      { id: 'tint-block', name: 'Closed by treaty', color: '#f2f2f2', stamps: ['block'], territories: ['the_minor_erg'] },
    ],
  },
});
import { archipelagoBoard } from './archipelagoBoard.blog';
export const ArchipelagoWater = meta.story({ args: { presentation: 'play', board: archipelagoBoard(), skin: skin('water', 'Waterworld') } });
export const ArchipelagoPlain = meta.story({ args: { presentation: 'play', board: archipelagoBoard(), skin: 'none' } });
export const SpacePlanet = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: skin('space', 'Deep space'), planet: true } });
export const Gf9 = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: 'gf9' } });
export const Treachery = meta.story({ args: { presentation: 'play', board: arrakisBoardCapture, skin: 'treachery' } });
export const SmugglersWater = meta.story({
  args: {
    presentation: 'play', board: arrakisBoardCapture, skin: skin('water', 'Waterworld'),
    tints: [
      { id: 'tint-start', name: 'Smugglers may start here', color: '#f4641d', outline: true, territories: ['false_wall_east', 'false_wall_south', 'false_wall_west', 'pasty_mesa', 'plastic_basin', 'rim_wall_west', 'shield_wall'] },
      { id: 'tint-icons', name: 'Smuggler icons', color: '#f4641d', stamps: ['ornithopter'], territories: ['false_wall_south', 'rim_wall_west'] },
      { id: 'tint-harvest', name: 'Unlicensed harvest', color: '#ffd23ae6', stamps: ['spice'], territories: ['the_minor_erg', 'red_chasm'] },
    ],
  },
});
export const PresetsBoard = meta.story({
  args: {
    presentation: 'play', board: arrakisBoardCapture, skin: 'none',
    tints: [
      { id: 'tint-fremen', name: 'Fremen deployment', color: '#2f7fe0', territories: FREMEN },
      { id: 'tint-shield', name: 'Shield Wall destroyed', color: '#1b1b1b', stamps: ['explode'], territories: ['shield_wall'] },
    ],
  },
});
import { gridBoard, hexBoard } from './symmetricBoards.blog';
export const HexBattlemap = meta.story({ args: { presentation: 'play', board: hexBoard(), skin: skin('hex', 'Battlemap') } });
export const HexSpace = meta.story({ args: { presentation: 'play', board: hexBoard(), skin: skin('space', 'Deep space') } });
export const HexPlain = meta.story({ args: { presentation: 'play', board: hexBoard(), skin: 'fancy' } });
export const GridQuilt = meta.story({ args: { presentation: 'play', board: gridBoard(), skin: skin('quilt', 'Knitted quilt') } });
export const GridPlain = meta.story({ args: { presentation: 'play', board: gridBoard(), skin: 'fancy' } });
import { spaceBoard } from './symmetricBoards.blog';
export const SpaceSystem = meta.story({ args: { presentation: 'play', board: spaceBoard(), skin: skin('space', 'Deep space') } });
export const SpaceSystemPlain = meta.story({ args: { presentation: 'play', board: spaceBoard(), skin: 'fancy' } });
