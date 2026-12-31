import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createCharacters, glyphLayout, nativeLabel } from './letterFit';
import { createLettering } from './lettering';

afterEach(() => {
  vi.unstubAllGlobals();
});

const letters = { A: 80, B: 80, C: 80, ' ': 33, "'": 10 };

function table() {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  return createLettering({
    letters,
    unicode: (unit) => unit.charCodeAt(0),
    model: (path) => path,
    url: (path) => path,
    tint: () => ({ r: 0, g: 0, b: 0, a: 1 }),
    board: { lettering: 0.07, polarLettering: 0.09 },
    onlyFor: vi.fn(),
  });
}

test('Draft receives one-based UTF-16 offsets and truncates before a whole character', () => {
  const { characters, short } = table();
  const next = characters('À🪐山');
  expect(next()).toEqual([1, 'À']);
  expect(next()).toEqual([2, '🪐']);
  expect(next()).toEqual([4, '山']);
  expect(next()).toEqual([]);
  expect(short('À🪐山', 2)).toBe('À🪐');
  expect(short('À🪐山', 2, true)).toBe('À…');
  expect(short('À🪐山', 3, true)).toBe('À🪐山');
});

test('the Lua 5.2 iterator counts UTF-8 bytes for offsets and characters for display', () => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const { characters, short } = createCharacters();
  const text = '\xc3\x89\xe5\xb1\xb1A';
  const next = characters(text);
  expect(next()).toEqual([1, '\xc3\x89']);
  expect(next()).toEqual([3, '\xe5\xb1\xb1']);
  expect(next()).toEqual([6, 'A']);
  expect(short(text, 2)).toBe(text.slice(0, 5));
  expect(characters('\x80\xc1\xf5A')()).toEqual([4, 'A']);
});

test('captions share the foil palette and preserve the apostrophe and one word space', () => {
  const { caption } = table();
  const data = caption('a’b \r\n\tc', 7.8, 0.0056, 2, 4);
  expect(data?.Transform).toMatchObject({ posX: 2, posY: -0.59, posZ: 4 });
  const children = data?.ChildObjects ?? [];
  expect(children.map((child) => child.CustomMesh.MeshURL)).toEqual([
    '/obj/copperplate/65.obj',
    '/obj/copperplate/39.obj',
    '/obj/copperplate/66.obj',
    '/obj/copperplate/67.obj',
  ]);
  for (const child of children) {
    expect(child.CustomMesh.DiffuseURL).toBe('/obj/books/foil.png');
    expect(child.Transform.posY).toBe(1.12);
  }
  expect(children[3].Transform.posX - children[2].Transform.posX).toBeCloseTo((80 + 5 + 33 + 5) * 0.0056);
});

test('the first balanced break wins a tie and a third row is a last resort', () => {
  const label = { name: 'A B C', x: 0.5, y: 0.5, width: 0.8 };
  expect(glyphLayout(letters, label)?.rows).toEqual([
    { text: 'A', width: 80 },
    { text: 'B C', width: 203 },
  ]);
  expect(glyphLayout(letters, { ...label, width: 0.75 })?.rows.map((row) => row.text)).toEqual(['A', 'B', 'C']);
});

test('a gold caption can shrink to two rows before falling back to native text', () => {
  const { caption } = table();
  const data = caption('A B C', 0.9, 0.008, 1, 2);
  expect(data?.ChildObjects).toHaveLength(3);
  expect(data?.ChildObjects[0].Transform.scaleX).toBeCloseTo(0.9 / 203, 8);
  expect(data?.ChildObjects[0].Transform.posZ).toBeGreaterThan(0);
  expect(data?.ChildObjects[1].Transform.posZ).toBeLessThan(0);
  expect(caption('A B C', 0.8, 0.008, 1, 2)).toBeUndefined();
  expect(caption('A', 0.31, 0.008, 1, 2)).toBeUndefined();
  expect(caption('  ', 1, 0.008, 1, 2)).toBeUndefined();
  expect(caption('É', 1, 0.008, 1, 2)).toBeUndefined();
  expect(caption('A'.repeat(56), 40, 0.008, 1, 2)).toBeDefined();
  expect(caption('A'.repeat(57), 40, 0.008, 1, 2)).toBeUndefined();
});

test('only the part of a diagonal stroke alongside the ink narrows the opening', () => {
  const label = { name: 'A', x: 0.5, y: 0.5 };
  const diagonal: [number, number][] = [
    [0.1, 1],
    [1, -1],
  ];
  const origin = { x: 0, z: 0 };
  const layout = glyphLayout(letters, label, undefined, { band: { tracks: [diagonal] } }, origin);
  expect(layout).toMatchObject({ scale: 0.00385, adjusted: false, parked: false });
  const closed: [number, number][] = [
    [0, 1],
    [0, -1],
  ];
  const parked = glyphLayout(letters, label, undefined, { band: { tracks: [closed] } }, origin);
  expect(parked).toMatchObject({ scale: 0.00385, adjusted: true, tight: true, parked: true });
});

test('the native origin accounts for descenders only when an inset needs measuring', () => {
  const label = { name: 'Égy', x: 0.5, y: 0.5 };
  const face = { band: { tracks: [] } };
  expect(nativeLabel(label)).toEqual({ text: label.name, x: 0, z: 0, fontSize: 23 });
  expect(nativeLabel(label, face).z).toBeCloseTo(23 * 0.01095);
  expect(nativeLabel({ ...label, name: 'ÉGY' }, face).z).toBeCloseTo(23 * 0.00935);
});

test('narrow native lettering uses the first integer size that fits across multiple rows', () => {
  const name = 'É'.repeat(12);
  const label = { name, x: 0.5, y: 0.5, width: 0.1 };
  const face = { band: { tracks: [] } };
  const result = nativeLabel(label, face);
  expect(result.text).toBe('ÉÉÉÉÉÉ\nÉÉÉÉÉÉ');
  expect(result.fontSize).toBe(1);
  expect(result.z).toBeCloseTo(0.00935 + 0.0125);
});

test('native text keeps leading punctuation when TTS wraps a narrow label', () => {
  const label = { name: '¡Arrakis', x: 0.5, y: 0.5, width: 0.1 };
  const face = { band: { tracks: [] } };
  const result = nativeLabel(label, face, undefined, (unit) => unit.charCodeAt(0));
  expect(result.text).toBe('¡Arr\nakis');
});

test('native text never breaks a UTF-16 surrogate pair across rows', () => {
  const label = { name: '🪐'.repeat(5), x: 0.5, y: 0.5, width: 0.1 };
  const face = { band: { tracks: [] } };
  const unicode = (unit: string) => unit.charCodeAt(0);
  expect(nativeLabel(label, face, undefined, unicode).text).toBe(label.name);
  expect(nativeLabel({ ...label, width: 0.05 }, face, undefined, unicode).text).toBe('🪐🪐🪐\n🪐🪐');
});

test('Lua 5.2 wraps the same characters at their UTF-8 byte boundaries', () => {
  const face = { band: { tracks: [] } };
  const label = { name: '\xc2\xa1Arrakis', x: 0.5, y: 0.5, width: 0.1 };
  expect(nativeLabel(label, face).text).toBe('\xc2\xa1Arr\nakis');
  const planet = '\xf0\x9f\xaa\x90';
  expect(nativeLabel({ ...label, name: planet.repeat(5), width: 0.05 }, face).text).toBe(
    planet.repeat(3) + '\n' + planet.repeat(2)
  );
});
