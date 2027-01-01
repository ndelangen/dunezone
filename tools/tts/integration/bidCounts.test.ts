/* Ported from test-bid-counts.py: the glyphs and crest assets in the treachery tray. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import { parseXml } from './auction';
import type { Data } from './fakeTable';
import { createTestSession, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let loads: number;
let renders: number;
let reads: number;
let catalogue: Data[];
let markup: string;
let play: { count: number; storm: number; tanks: { seat: number; name: string }[] };
let stations: Record<string, Data>;

const anchor = {
  isDestroyed: () => false,
  UI: {
    setXml: (xml: string, assets?: Data[]) => {
      if (assets) {
        loads += 1;
        catalogue = assets;
      }
      renders += 1;
      markup = xml;
      return true;
    },
  },
};

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  s.start();
  [loads, renders, reads, catalogue, markup] = [0, 0, 0, [], ''];
});

afterEach(() => {
  s.uninstall();
});

const counts = () => s.modules().BidCounts;

function layout(count: number) {
  play = { count, storm: 1, tanks: [] };
  stations = {};
  for (let seat = 1; seat <= count; seat += 1) {
    const face = s.modules().Pieces.image(`/published/faction-tokens/${seat}/token.jpg?v=one`);
    const crest = {
      getData: () => {
        reads += 1;
        return { CustomImage: { ImageURL: face } };
      },
    };
    stations[String(seat)] = { faction: crest, held: seat, limit: 20 };
    play.tanks.push({ seat, name: `Faction ${seat}` });
  }
  counts().show(anchor, play, stations);
}
const refreshCounts = () => counts().show(anchor, play, stations);
const closeCounts = () => counts().show(anchor, play, undefined);
/* The faces are keyed by seat number. */
const dialFaces = () => counts().show(undefined, play, stations) as [Data[], Record<number, string>, string];
const controls = () => [...parseXml(markup).querySelector('root')!.children];
const byId = (tag: string, id: string) =>
  controls().find((item) => item.tagName === tag && item.getAttribute('id') === id)!;
const tooltipImage = () =>
  controls()
    .find((item) => item.tagName === 'Image' && item.hasAttribute('tooltip'))!
    .getAttribute('image');

test('the digits and History fit their targets even at the largest table', () => {
  layout(seatColors.length);
  const assets = new Set(catalogue.map((asset) => asset.name));
  let glyphs: Element[] = [];
  for (const item of controls()) {
    if (item.tagName === 'Image') {
      const image = item.getAttribute('image')!;
      expect(assets.has(image), image).toBe(true);
      if (image.startsWith('dzBid')) {
        expect(item.getAttribute('raycastTarget')).toBe('false');
        glyphs.push(item);
      }
    } else if (item.tagName === 'Text') {
      const [x, y] = item.getAttribute('position')!.split(' ').map(Number);
      expect(item.getAttribute('color')!.endsWith('00')).toBe(true);
      const label = item.textContent ?? '';
      expect(glyphs).toHaveLength(label === 'History' ? 1 : label.length);
      for (const glyph of glyphs) {
        const [a, b] = glyph.getAttribute('position')!.split(' ').map(Number);
        expect(Math.abs(a! - x!) + Number(glyph.getAttribute('width')) / 2).toBeLessThanOrEqual(
          Number.parseInt(item.getAttribute('width')!, 10) / 2 + 0.02
        );
        expect(Math.abs(b! - y!) + Number(glyph.getAttribute('height')) / 2).toBeLessThanOrEqual(
          Number.parseInt(item.getAttribute('height')!, 10) / 2 + 0.02
        );
      }
      glyphs = [];
    }
  }
  expect(glyphs).toHaveLength(0);
});

test('the assets are reused after a count or storm change', () => {
  layout(6);
  /* Crests, digits, History and the tray. */
  expect(catalogue).toHaveLength(6 + 10 + 2);
  expect(catalogue[0]!.url).toMatch(/\/token\.png\?v=one&shape=plan$/);
  const urls = Object.fromEntries(catalogue.map((asset) => [asset.name, asset.url]));
  expect(urls.bidCounts).toBe(staticUrl('/obj/wells/counts.png'));
  for (let i = 0; i < 10; i += 1) {
    expect(urls[`dzBidprice${i}`]).toBe(staticUrl(`/obj/bidtype/price${i}.png`));
  }
  const first = tooltipImage();
  refreshCounts();
  expect(renders).toBe(1);
  stations['1']!.held = 4;
  play.storm = 10;
  refreshCounts();
  expect(renders).toBe(2);
  expect(tooltipImage()).not.toBe(first);
  expect(loads).toBe(1);
  expect(reads).toBe(6);
  closeCounts();
  expect(markup).toBeFalsy();
  refreshCounts();
  expect(byId('Text', 'bidHeld1').textContent).toBe('4');
  expect(reads).toBe(12);
});

test('old and new tokens use transparent PNGs on the dial', () => {
  layout(2);
  const root = 'https://dune.zone/api/tts/v1/images/faction-tokens/';
  stations['1']!.faction = { getData: () => ({ CustomImage: { ImageURL: root + 'old/token.png?v=rev.jpg' } }) };
  const [assets] = dialFaces();
  expect(assets[0]!.url).toBe(root + 'old/token.png?v=rev.jpg&shape=plan');
  expect(assets[1]!.url).toBe(root + '2/token.png?v=one&shape=plan');
});

test('only the replaced token is read again', () => {
  layout(6);
  stations['1']!.faction = stations['2']!.faction;
  refreshCounts();
  expect(reads).toBe(7);
  expect(loads).toBe(2);
  expect(catalogue[0]!.url).toBe(catalogue[1]!.url);
});

test('the dial shares the same fronts if the tray or a token is missing', () => {
  layout(6);
  const [assets, faces, key] = dialFaces();
  expect(assets).toHaveLength(6);
  expect(faces[1]).toBe('bidCrest1');
  stations['1']!.faction = undefined;
  stations['2']!.down = true;
  refreshCounts();
  const [after, updated, nextKey] = dialFaces();
  expect(nextKey).not.toBe(key);
  expect(after).toHaveLength(5);
  expect(updated[1]).toBeUndefined();
  expect(updated[2]).toBe('bidCrest2');
  expect(byId('Text', 'bidMark1').textContent).toBe('FA');
});
