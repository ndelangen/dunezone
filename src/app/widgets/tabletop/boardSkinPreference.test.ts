import type { BoardSkinCapture } from '@shared/play/capture';
import { expect, test } from 'vite-plus/test';

import { boardSkinChoice, parseBoardSkinChoice, tableSkin, tableSkinName } from './boardSkinPreference';

const texture = (name: string) => ({ url: `https://dune.zone/user-images/${name}.jpg` });
const DUSK: BoardSkinCapture = {
  id: 'skin-dusk',
  name: 'Dusk dunes',
  creator: 'Gurney',
  textures: { sand: texture('sand'), rock: texture('rock'), stronghold: texture('stronghold') },
};
const FROST: BoardSkinCapture = { ...DUSK, id: 'skin-frost', name: 'Frost', creator: null };

test('a kept choice reads back as a built-in skin or a custom one, and anything else as no skin', () => {
  expect(parseBoardSkinChoice('fancy')).toBe('fancy');
  expect(parseBoardSkinChoice('none')).toBe('none');
  expect(parseBoardSkinChoice('custom:skin-dusk')).toBe('custom:skin-dusk');
  expect(parseBoardSkinChoice(null)).toBe('none');
  expect(parseBoardSkinChoice('')).toBe('none');
  expect(parseBoardSkinChoice('custom:')).toBe('none');
  expect(parseBoardSkinChoice('skin-dusk')).toBe('none');
  expect(parseBoardSkinChoice('toString')).toBe('none');
});

test('a skin and the choice that picks it name each other', () => {
  expect(boardSkinChoice('gf9')).toBe('gf9');
  expect(boardSkinChoice(DUSK)).toBe('custom:skin-dusk');
  expect(tableSkin(boardSkinChoice(FROST), [DUSK, FROST])).toBe(FROST);
  expect(tableSkinName('treachery')).toBe('Treachery Online');
  expect(tableSkinName(DUSK)).toBe('Dusk dunes');
});

test('a table opens on the last-used skin, also a custom one, when its game offers it', () => {
  expect(tableSkin('fancy')).toBe('fancy');
  expect(tableSkin('fancy', [DUSK])).toBe('fancy');
  expect(tableSkin('custom:skin-dusk', [FROST, DUSK])).toBe(DUSK);
});

test('a custom skin this game does not offer gives the default, no skin', () => {
  expect(tableSkin('custom:skin-dusk')).toBe('none');
  expect(tableSkin('custom:skin-dusk', [])).toBe('none');
  expect(tableSkin('custom:skin-dusk', [FROST])).toBe('none');
});
