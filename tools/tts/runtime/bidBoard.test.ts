import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createBidBoard } from './bidBoard';
import { createBidCounts } from './bidCounts';
import { createBidType } from './bidType';

afterEach(() => {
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

function table() {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const counts = createBidCounts({
    api: '/api/',
    pieces: {
      tileFront: (data) => data.Memo,
      jpgPath: (url) => [url, ''] as LuaMultiReturn<[string, string]>,
      rounded: (url) => url + '?round',
    },
    type,
    inOrder: (play) => play.tanks ?? [],
  });
  const setXml = vi.fn<GObject['UI']['setXml']>(() => true);
  const face = { isDestroyed: () => false, UI: { setXml } };
  const time = vi.fn();
  const board = createBidBoard({
    seats: () => ['White', 'Red'],
    type,
    counts,
    journal: { update: vi.fn() },
    needle: { show: () => face, clear: vi.fn(), time },
    powers: { bonus: () => false },
    bidder: {
      choosing: () => undefined,
      canOpen: () => true,
      paymentStatus: () => undefined,
      nextSeat: () => 2,
    },
  });
  const tanks = [
    { seat: 1, name: 'A & "B"\n[<>]' },
    { seat: 2, name: 'Second' },
  ];
  const stations = { '1': { held: 1, limit: 3 }, '2': { held: 0, limit: 3 } };
  const bidder = { lot: 'first', opener: 1, turn: 1, amount: 0, seconds: 5 };
  const play = { phaseStep: 0, count: 2, storm: 1, auction: { current: 'first' }, tanks, bidder };
  const show = (busy = false) => board.show(undefined, play, stations, busy, false, 2);
  return { board, show, bidder, setXml, time, counts };
}

test('the same seat can replace its crest but only published token paths get rounded artwork', () => {
  const { counts } = table();
  function station(id: string) {
    const getData = vi.fn(() => ({
      Name: 'Custom_Tile',
      Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
      GUID: 'abc123',
      Memo: `/api/images/faction-tokens/${id}/token.jpg`,
    }));
    return { faction: { getData }, held: 0, limit: 4 };
  }
  const first = station('seat_1-x');
  const second = station('a/b');
  const [images] = counts.assets({ '1': first });
  expect(images).toEqual([{ name: 'bidCrest1', url: '/api/images/faction-tokens/seat_1-x/token.jpg?round' }]);
  counts.assets({ '1': first });
  expect(first.faction.getData).toHaveBeenCalledOnce();
  expect(counts.assets({ '1': second })[0]).toEqual([]);
  expect(second.faction.getData).toHaveBeenCalledOnce();
});

test('elapsed seconds keep the same clicks, a changed price or a moving card retires them', () => {
  const { board, show, bidder, setXml, time } = table();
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
