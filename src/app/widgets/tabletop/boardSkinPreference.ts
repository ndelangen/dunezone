import type { BoardSkinCapture } from '@shared/play/capture';

import { BOARD_SKIN_LABELS, BOARD_SKINS } from './boardSkins';
import type { BoardSkin } from './boardSkins';
import { viewerChoice } from './viewerPreference';

/*
 * How this viewer's board looks: its skin and whether it is shaded like a planet.
 * Both are kept per browser beside table lighting and pan speed and never sent to the game:
 * every player sees the same pieces on the same territories, each through their own look.
 */

/** The skin a viewer chose last: a built-in one by name, or a custom one by its id. */
export type BoardSkinChoice = BoardSkin | `custom:${string}`;

/** The skin a table draws: a built-in one, or a custom one its game offers. */
export type TableSkin = BoardSkin | BoardSkinCapture;

const CUSTOM = 'custom:';

const isBuiltIn = (choice: string | null): choice is BoardSkin =>
  (BOARD_SKINS as readonly string[]).includes(choice ?? '');

/** The choice that picks a table's skin. */
export function boardSkinChoice(skin: TableSkin): BoardSkinChoice {
  return typeof skin === 'string' ? skin : `${CUSTOM}${skin.id}`;
}

/** The kept choice as it reads back: anything that names no skin is no skin. */
export function parseBoardSkinChoice(stored: string | null): BoardSkinChoice {
  if (isBuiltIn(stored)) {
    return stored;
  }
  return stored?.startsWith(CUSTOM) && stored.length > CUSTOM.length ? (stored as BoardSkinChoice) : 'none';
}

/**
 * The skin a choice gives at one table, whose game offers `offered`.
 * A custom skin this game does not offer gives no skin here;
 * the choice itself is kept, so the next game that offers it opens on it again.
 */
export function tableSkin(choice: BoardSkinChoice, offered: readonly BoardSkinCapture[] = []): TableSkin {
  return isBuiltIn(choice) ? choice : (offered.find((skin) => boardSkinChoice(skin) === choice) ?? 'none');
}

/** A skin by the name the game menu gives it. */
export function tableSkinName(skin: TableSkin): string {
  return typeof skin === 'string' ? BOARD_SKIN_LABELS[skin] : skin.name;
}

const skin = viewerChoice<BoardSkinChoice>('dunezone-board-skin', {
  parse: parseBoardSkinChoice,
  serialize: (value) => value,
  fallback: 'none',
});
const planet = viewerChoice<boolean>('dunezone-planet-shading', {
  parse: (stored) => stored === 'on',
  serialize: (on) => (on ? 'on' : 'off'),
  fallback: false,
});

/** Keeps a skin as this viewer's choice, for this table and every later one. */
export const setBoardSkin = (chosen: TableSkin) => skin.set(boardSkinChoice(chosen));
/** The skin this viewer chose last, whether or not the table at hand offers it (tableSkin). */
export const useBoardSkinChoice = skin.use;

export const setPlanetShading = planet.set;
/** Whether this viewer shades the board like a lit planet. */
export const usePlanetShading = planet.use;
