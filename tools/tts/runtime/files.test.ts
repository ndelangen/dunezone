import { expect, test } from 'vite-plus/test';

import { api, createFiles, site } from './files';

const hash = 'a'.repeat(64);
const photo = '/published/files/' + hash + '.jpg';

test('a missing file must have a valid catalogue path', () => {
  const files = createFiles({});
  for (const path of [
    '//other.example/mark.obj',
    '/obj/decal/../mark.obj',
    '/obj/icon/%2fmark.obj',
    '/obj/table/6.obj?url=a',
    '/obj/table/-collider.obj',
    '/obj/emblem/new.obj#x',
    '/obj/prediction/../ink.png',
    '/obj/prediction/generic-.png',
    '/obj/books/missing.pdf',
    '/obj/emblem/new.js',
    '/m/missing.jpg',
  ]) {
    expect(() => files.url(path)).toThrow('Invalid Dune Zone file ' + path);
  }
});

test('a bad manifest entry stops the download even for a valid catalogue path', () => {
  const path = '/obj/emblem/new-house.obj';
  for (const name of ['abc.obj', 'A'.repeat(64) + '.obj', hash + '.png', '../mark.obj']) {
    const files = createFiles({ [path]: name });
    expect(() => files.url(path), name).toThrow('Invalid Dune Zone file ' + path);
  }
});

test('old CHOAM outlines and prediction marks use the generic artwork', () => {
  const files = createFiles({
    '/obj/outline/generic-choam.obj': hash + '.obj',
    '/obj/prediction/generic-choam.png': hash + '.png',
  });
  const outline = '/obj/outline/emblem-choam.obj';
  expect(files.url('/obj/prediction/emblem-choam.png')).toBe(site + '/published/files/' + hash + '.png');
  expect(files.matches(site + '/published/files/' + hash + '.obj', outline)).toBe(true);
  expect(files.matches(site + outline + '?v=old', outline)).toBe(true);
  expect(files.matches(undefined, outline)).toBe(false);
});

test('reloading a save replaces the catalogue and keeps image versions distinct', () => {
  const files = createFiles({});
  const { resolve } = files;
  const path = '/published/cards/1/card.jpg';
  const image = api + 'images/cards/1/card.jpg';
  const newer = '/published/files/' + 'b'.repeat(64) + '.jpg';
  files.include({ [path + '?v=one']: photo });
  files.include({ [path + '?v=two']: newer });
  expect(resolve(image + '?v=one')).toBe(site + photo);
  expect(resolve(image + '?v=two')).toBe(site + newer);
  files.dynamic = { [path + '?v=one']: newer };
  expect(resolve(image + '?v=one')).toBe(site + newer);
  expect(resolve(image + '?v=two')).toBe(image + '?v=two');
});

test('a lookup keeps its source when the reply omits or corrupts the file', () => {
  const path = '/published/cards/1/card.jpg';
  const source = site + path;
  const files = createFiles({});
  files.include({ [path]: photo });
  for (const target of [
    undefined,
    false,
    '/published/files/' + 'g'.repeat(64) + '.jpg',
    photo + '?v=one',
    '/published/files/' + hash + '.png',
  ]) {
    expect(files.resolve(source, { [path]: target })).toBe(source);
  }
  expect(files.resolve(source)).toBe(site + photo);
});

test('old saves keep the exact case of the source extension', () => {
  const path = '/published/cards/1/card.JPG';
  const file = '/published/files/' + hash + '.JPG';
  const files = createFiles({});
  expect(files.resolve(site + path, { [path]: file })).toBe(site + file);
  expect(files.resolve(site + path, { [path]: photo })).toBe(site + path);
});

test('a versioned cover can point to itself but cannot switch user images', () => {
  const cover = hash + '.jpg?v=one';
  const source = api + 'covers/' + cover;
  const path = '/user-images/' + cover;
  const files = createFiles({});
  expect(files.resolve(source, { [path]: path })).toBe(site + path);
  expect(files.resolve(source, { [path]: '/user-images/' + 'b'.repeat(64) + '.jpg' })).toBe(source);
});

test('short and foreign sources pass through unchanged', () => {
  const files = createFiles({});
  files.include({ '/card.jpg': photo, '.other.test/card.jpg': photo });
  for (const source of ['', 'x', site, '/card.jpg', site + '.other.test/card.jpg', 'https://else.test/card.jpg']) {
    expect(files.resolve(source)).toBe(source);
  }
});
