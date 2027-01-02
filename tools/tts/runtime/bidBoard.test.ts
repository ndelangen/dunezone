import { DOMParser } from 'linkedom';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { TableSeatCount } from '../../../src/shared/play/tableSettings';
import { TABLE_SEAT_COUNTS, tableSeatSectorIndices } from '../../../src/shared/play/tableSettings';
import { seatColors } from '../seatColors';
import { createBidBoard } from './bidBoard';
import type { Stations } from './bidCounts';
import { createBidCounts } from './bidCounts';
import { createBidder } from './bidder';
import { createBidJournal } from './bidJournal';
import { createBidPowers } from './bidPowers';
import { createBidType } from './bidType';
import { api, createFiles } from './files';
import { modal as style } from './modal';
import { createPieces } from './pieces';
import { transform } from './prints';
import { clear } from './prompt';
import { createTurnOrder } from './turnOrder';

afterEach(() => {
  if (typeof UI !== 'undefined') {
    clear();
  }
  vi.unstubAllGlobals();
});

const type = createBidType({
  letters: {
    title: { A: { image: 'a', ratio: 1 } },
    action: { History: { image: 'history', ratio: 3 }, 'Take + bonus': { image: 'extra', ratio: 4 } },
    price: { '0': { image: 'zero', ratio: 0.5 } },
  },
  url: (path) => path,
});

test('one unknown glyph leaves the whole native label visible', () => {
  const xml: string[] = [];
  expect(type.print(xml, 0, 0, 200, 30, '#FFF', 'A & A', 'title')).toBe(false);
  expect(type.print(xml, 0, 0, 200, 30, '#FFF', '   ', 'title')).toBe(false);
  expect(xml).toEqual([]);
  expect(type.print(xml, 10, 4, 80, 40, '#FFF', 'Take + bonus', 'action')).toBe(true);
  expect(xml).toEqual([
    '<Image image="dzBidextra" position="10.00 4.00 -1018" width="80.00" height="20.00" color="#FFF" raycastTarget="false"/>',
  ]);
});

test('the reserve tray adds only digits, History and the background after the crests', () => {
  const crests = [{ name: 'bidCrest1', url: 'white.png' }];
  expect(type.tray(crests).map((asset) => asset.name)).toEqual(['bidCrest1', 'dzBidzero', 'dzBidhistory', 'bidCounts']);
  expect(crests).toHaveLength(1);
});

// The TTS runtime has no browser DOM types. Only the test reads the resulting XML.
type XmlNode = {
  id: string;
  textContent: string;
  parentNode: XmlNode;
  getAttribute(name: string): string | null;
  querySelector(selector: string): XmlNode;
  querySelectorAll(selector: string): XmlNode[];
};

function display() {
  const setXml = vi.fn<GObject['UI']['setXml']>(() => true);
  function read(): XmlNode {
    const xml = setXml.mock.calls.at(-1)![0];
    return new DOMParser().parseFromString(`<root>${xml}</root>`, 'text/xml').querySelector('root');
  }
  return { isDestroyed: () => false, UI: { setXml }, read };
}

function table(count: TableSeatCount = 2) {
  const face = display();
  const modal = display();
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  vi.stubGlobal('UI', modal.UI);
  vi.stubGlobal('Player', { White: { seated: true } });
  const seats = () => seatColors.slice(0, count);
  const pieces = createPieces(createFiles({}), () => 1);
  const sectors = tableSeatSectorIndices(count);
  const { inOrder, nextSeat } = createTurnOrder({ sectors: () => sectors, initial: (seat) => sectors[seat - 1] });
  const counts = createBidCounts({ api, pieces, type, inOrder });
  const journal = createBidJournal({ participating: (color) => color === 'White' });
  const bidder = createBidder({ nextSeat, seats, viewer: journal.viewer, tint: pieces.tint, auction: () => undefined });
  const powers = createBidPowers({ seats, notify: () => {} });
  const time = vi.fn();
  const board = createBidBoard({
    seats,
    type,
    counts,
    journal,
    needle: { show: () => face, clear: vi.fn(), time },
    powers,
    bidder,
  });
  return { board, bidder, face, modal, pieces, time, counts };
}

test('the same seat can replace its crest but only published token paths get rounded artwork', () => {
  const { counts } = table();
  function station(id: string) {
    const getData = vi.fn(() => ({
      Name: 'Custom_Tile',
      Transform: transform(1),
      GUID: 'abc123',
      Memo: `dz:front:${api}images/faction-tokens/${id}/token.jpg`,
    }));
    return { faction: { getData }, held: 0, limit: 4 };
  }
  const first = station('seat_1-x');
  const second = station('a/b');
  const [images] = counts.assets({ '1': first });
  expect(images).toEqual([{ name: 'bidCrest1', url: `${api}images/faction-tokens/seat_1-x/token.png?shape=plan` }]);
  counts.assets({ '1': first });
  expect(first.faction.getData).toHaveBeenCalledOnce();
  expect(counts.assets({ '1': second })[0]).toEqual([]);
  expect(second.faction.getData).toHaveBeenCalledOnce();
});

test('elapsed seconds keep the same clicks, a changed price or a moving card retires them', () => {
  const { board, face, time } = table();
  const { setXml } = face.UI;
  const tanks = [
    { seat: 1, name: 'A & "B"\n[<>]' },
    { seat: 2, name: 'Second' },
  ];
  const stations = { '1': { held: 1, limit: 3 }, '2': { held: 0, limit: 3 } };
  const bidder = { lot: 'first', opener: 1, turn: 1, amount: 0, seconds: 5 };
  const play = { phaseStep: 0, count: 2, storm: 1, auction: { current: 'first' }, tanks, bidder };
  const show = (busy = false) => board.show(undefined, play, stations, busy, false, 2);
  show();
  const xml = setXml.mock.calls[0][0];
  expect(xml).toContain('>A &amp; "B" to bid</Text>');
  expect(xml).toContain('tooltip="Start bid at A &amp; &quot;B&quot;"');
  const id = xml.match(/id="(bid\d+)"[^>]*>Pass<\/Text>/)?.[1] ?? '';
  expect(board.action(id, bidder)).toBe('finish');
  bidder.seconds = 2;
  show();
  expect(setXml).toHaveBeenCalledOnce();
  expect(board.action(id, bidder)).toBe('finish');
  bidder.amount = 2;
  expect(board.action(id, bidder)).toBeUndefined();
  bidder.amount = 0;
  show(true);
  expect(board.action(id, bidder)).toBeUndefined();
  expect(time).toHaveBeenCalledWith(undefined);
  show();
  expect(setXml).toHaveBeenCalledTimes(2);
  expect(setXml.mock.calls[1]).toHaveLength(1);
  expect(board.action(id, bidder)).toBeUndefined();
});

const sizes = TABLE_SEAT_COUNTS.filter((count) => count <= seatColors.length);

function sale(count: TableSeatCount, winner: { name?: string; limit?: number } = {}) {
  const { board, bidder, face, modal, pieces } = table(count);
  const tray = display();
  const stations: Stations = {};
  const tanks = Array.from({ length: count }, (_, index) => {
    const seat = index + 1;
    const name = seat === 1 && winner.name ? winner.name : `Faction ${seat}`;
    const token = pieces.tile(name, `/published/faction-tokens/${seat}/token.jpg?v=one`, undefined, 1);
    const limit = seat === 1 ? (winner.limit ?? 20) : 20;
    stations[seat] = { faction: { getData: () => token }, held: seat, limit };
    return { seat, name };
  });
  const lot = 'sold';
  const step = 3;
  const auction = {
    current: lot,
    nextOpener: { seat: 2, step, lot },
    order: { step, current: { guid: lot }, treachery: { guid: 'draw' } },
  };
  const bid = { lot, opener: 1, high: 1, amount: 10 };
  const play = { count, storm: 1, tanks, phaseStep: step, auction, bidder: bid };
  const show = () => board.show(tray, play, stations, false, true, count);
  show();
  function payees() {
    bidder.sync(play, {}, 'pay', 'White', undefined, {});
    show();
    return modal.read().querySelector('#bidPayment');
  }
  return { face, tray, payees, show, stations, tanks, action: (id: string) => board.action(id, bid) };
}

function box(node: XmlNode, position = node) {
  const [x, y] = String(position.getAttribute('position')).split(' ').map(Number);
  const w = Number(node.getAttribute('width')) / 2;
  const h = Number(node.getAttribute('height')) / 2;
  expect(w).toBeGreaterThan(0);
  expect(h).toBeGreaterThan(0);
  return { x, y, w, h };
}

function checkSpacing(boxes: ReturnType<typeof box>[], tolerance = 0) {
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      const gap = Math.max(Math.abs(a.x - b.x) - (a.w + b.w), Math.abs(a.y - b.y) - (a.h + b.h));
      expect(gap).toBeGreaterThanOrEqual(-tolerance);
    }
  }
}

test.each(sizes)('each of %i opener crests fits the dial and selects its own seat', (count) => {
  const { face, action, tanks } = sale(count);
  const buttons = face.read().querySelectorAll('Image[onClick]');
  const seats: number[] = [];
  const boxes = buttons.map((button) => {
    const seat = action(button.id);
    expect.assert(typeof seat === 'number');
    seats.push(seat);
    expect(button.getAttribute('image')).toBe(`bidCrest${seat}`);
    expect(button.getAttribute('tooltip')).toBe(`Start bid at Faction ${seat}`);
    const bounds = box(button);
    const { x, y, w, h } = bounds;
    // The XML rounds the centre and diameter independently.
    expect(Math.abs(x) + w).toBeLessThanOrEqual(250.01);
    expect(y - h).toBeGreaterThanOrEqual(-140);
    expect(y + h).toBeLessThanOrEqual(-22);
    return bounds;
  });
  expect(seats.sort((a, b) => a - b)).toEqual(tanks.map(({ seat }) => seat));
  checkSpacing(boxes);
});

test('a winner who needs their last hand slot cannot open the next lot', () => {
  const { face, action } = sale(2, { limit: 2 });
  const dial = face.read();
  expect(dial.querySelectorAll('Image[onClick]').map((button) => action(button.id))).toEqual([2]);
  expect(dial.querySelectorAll('Text').map((label) => label.textContent)).toContain('Start bid at Faction 2');
});

test.each(sizes)('the payment panel fits every other faction at a table of %i', (count) => {
  const { payees, action } = sale(count);
  const modal = payees();
  expect(modal.getAttribute('visibility')).toBe('White');
  expect(modal.getAttribute('color')).toBe(style.backdrop);
  const panel = modal.querySelector('Panel');
  expect(panel.getAttribute('color')).toBe(style.background);
  const buttons = panel.querySelectorAll('Panel > Button[tooltip]');
  const seats: number[] = [];
  const boxes = buttons.map((button) => {
    const row = button.parentNode;
    expect(button.getAttribute('colors')).toBe(style.neutral.colors);
    const command = action(button.id);
    expect.assert(command && typeof command === 'object' && 'payee' in command && typeof command.payee === 'number');
    seats.push(command.payee);
    expect(row.querySelector('Image').getAttribute('image')).toBe(`bidCrest${command.payee}`);
    expect(row.querySelector('Text').textContent).toBe(`Faction ${command.payee}`);
    const bounds = box(button, row);
    const { x, y, w, h } = bounds;
    expect(Math.abs(x) + w).toBeLessThanOrEqual(Number(panel.getAttribute('width')) / 2);
    expect(Math.abs(y) + h).toBeLessThanOrEqual(Number(panel.getAttribute('height')) / 2 - 60);
    return bounds;
  });
  expect(seats.sort((a, b) => a - b)).toEqual(Array.from({ length: count - 1 }, (_, i) => i + 2));
  checkSpacing(boxes);
});

test.each(sizes)('the tray fits %i hand counts and leaves room for the history button', (count) => {
  const { tray, tanks } = sale(count);
  const root = tray.read();
  const background = root.querySelector('Image[image="bidCounts"]');
  expect(background.getAttribute('position')).toBe('233 0 -105');
  expect(background.getAttribute('width')).toBe('224');
  expect(background.getAttribute('height')).toBe('310');
  expect(background.getAttribute('raycastTarget')).toBe('false');
  const history = root.querySelector('#bidHistoryOpen');
  expect(root.querySelectorAll('[onClick]').map((item) => item.id)).toEqual(['bidHistoryOpen']);
  expect(history.getAttribute('onClick')).toBe('Global/bidHistory');
  expect(history.getAttribute('width')).toBe('184');
  const crests = root.querySelectorAll('Image[tooltip]');
  expect(crests).toHaveLength(count);
  const lines = new Set<number>();
  for (const { seat } of tanks) {
    const label = root.querySelector(`#bidHeld${seat}`);
    const crest = root.querySelector(`Image[image="bidCrest${seat}"]`);
    expect(label.textContent).toBe(String(seat));
    expect(crest.getAttribute('tooltip')).toBeTruthy();
    expect(crest.getAttribute('tooltip')).toBe(label.getAttribute('tooltip'));
    const { y } = box(crest);
    expect(y).toBe(box(label).y);
    lines.add(y);
  }
  if (count === 6) {
    expect(lines.size).toBe(3);
  }
  const targets = root.querySelectorAll('Image[tooltip], Text');
  const boxes = targets.map((item) => {
    expect(item.getAttribute('raycastTarget')).toBe('true');
    const bounds = box(item);
    const { x, y, w, h } = bounds;
    expect(Math.abs(x - 233) + w).toBeLessThanOrEqual(94);
    expect(y - h).toBeGreaterThanOrEqual(item === history ? -140 : -80);
    expect(y + h).toBeLessThanOrEqual(item === history ? -86 : 135);
    return bounds;
  });
  checkSpacing(boxes, 0.1);
});

test('Take + bonus leaves a gap above Options', () => {
  const { face } = sale(2, { name: 'House Harkonnen' });
  const buttons = face.read().querySelectorAll('Text[onClick]');
  const bonus = box(buttons.find((button) => button.textContent === 'Take + bonus')!);
  const options = box(buttons.find((button) => button.textContent === 'Options')!);
  expect(bonus.y - bonus.h).toBeGreaterThan(options.y + options.h);
});

test('a full hand gets a bar while sitting out only dims the crest', () => {
  const { tray, show, stations, tanks } = sale(6);
  stations[1].down = true;
  stations[2].down = true;
  stations[2].full = true;
  stations[2].limit = 2;
  tanks[0].name = 'Ash & "Dust"';
  show();
  const root = tray.read();
  const left = root.querySelector('Image[image="bidCrest1"]');
  const right = root.querySelector('Image[image="bidCrest2"]');
  expect(left.getAttribute('color')).toBe(right.getAttribute('color'));
  expect(left.getAttribute('color')).not.toBe(root.querySelector('Image[image="bidCrest3"]').getAttribute('color'));
  expect(tray.UI.setXml.mock.calls.at(-1)?.[0]).toContain('tooltip="Ash &amp; &quot;Dust&quot;   1/20   Sitting out"');
  expect(left.getAttribute('tooltip')).toContain('1/20   Sitting out');
  expect(right.getAttribute('tooltip')).toBe('Faction 2   2/2   Full');
  expect(root.querySelectorAll('Panel').map((item) => item.id)).toEqual(['bidFull2']);
  expect(root.querySelector('Panel').getAttribute('raycastTarget')).toBe('false');
});
