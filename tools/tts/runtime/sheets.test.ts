import { expect, test } from 'vite-plus/test';

import type { Faction } from './draftSearch';
import { createSheets } from './sheets';
import { currentUrl, draftUrl, savedId } from './sheetUrls';

const id = 'a0'.repeat(16);
const path = '/published/factions/' + id + '/sheet.pdf';
const url = 'https://dune.zone' + path;

test('a draft accepts a cache key only for its own published sheet', () => {
  const edition = '?v=A9.~_%-';
  const legacy: Faction = { id, slug: 'atreides', name: 'Atreides', published: true };
  const noPdf: Faction = { ...legacy, sheet: false };
  expect(draftUrl(legacy)).toBe(url);
  expect(draftUrl(noPdf)).toBeUndefined();
  expect(draftUrl({ id, sheet: path + edition })).toBe(url + edition);
  for (const sheet of [
    path,
    path + '?v=',
    url + edition,
    'https://example.com' + path + edition,
    path + edition + '&x=1',
    path + '?v=é',
  ]) {
    expect(draftUrl({ id, sheet })).toBeUndefined();
  }
  expect(draftUrl({ id: 'b'.repeat(32), sheet: path + edition })).toBeUndefined();
  expect(draftUrl({ id: id.toUpperCase() })).toBeUndefined();
});

test('older publishers can supply a quoted hexadecimal ETag or an unversioned PDF', () => {
  function check(etag?: string, mime?: string, code = 200, failed = false) {
    return currentUrl(url, {
      response_code: code,
      is_error: failed,
      getResponseHeader: (name) => (name === 'ETag' ? etag : mime),
    });
  }
  expect(check('"A0-f"', 'Application/PDF; charset=binary')).toBe(url + '?v=A0-f');
  for (const etag of [undefined, '""', 'ABC', '"ABC_G"', 'W/"ABC"']) {
    expect(check(etag, '')).toBe(url);
  }
  expect(check('"ab"', 'text/html')).toBeUndefined();
  expect(check('"ab"', undefined, 503)).toBeUndefined();
  expect(check('"ab"', undefined, 200, true)).toBeUndefined();
});

test('a saved memo distinguishes factions sharing a PDF and overrides the previous URL', () => {
  const other = 'b'.repeat(32);
  expect(savedId('dz:sheet:' + other, url)).toBe(other);
  expect(savedId('dz:sheet:bad/path', url + '?v=124')).toBe(id);
  expect(savedId(undefined, url + '?v=124')).toBe(id);
  expect(savedId(undefined, 'https://elsewhere.test' + path)).toBeUndefined();
});

test('a physical page preserves the bookmark and table pose, including a flat page at zero', () => {
  const sheets = createSheets({
    seats: () => [],
    table: { onlyFor: () => {}, notify: () => {} },
    resolve: (href) => href,
  });
  const pose = { at: [1, 2, -3] as VectorTuple, yaw: 135, scale: 2 };
  const page = sheets.pageData('dz:book', 'Book', url, pose);
  expect(page.CustomPDF).toEqual({ PDFUrl: url, PDFPage: 0 });
  expect(page.Transform).toEqual({
    posX: 1,
    posY: 2,
    posZ: -3,
    rotX: 0,
    rotY: 135,
    rotZ: 0,
    scaleX: 2,
    scaleY: 0.68,
    scaleZ: 2,
  });
  const tilted = sheets.pageData('dz:book', 'Book', url, { ...pose, pitch: 76 }, 5);
  expect(tilted.CustomPDF.PDFPage).toBe(5);
  expect(tilted.Transform.rotX).toBe(76);
});
