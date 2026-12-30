import { expect, test, vi } from 'vite-plus/test';

import { arrakisBoard, blankBoard, RADIUS } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { boardTerritories, boardTerritoryAt } from '../../src/shared/boards/territories';
import { ttsBoard } from './tts-board';

const id = 'abcdefghijklmnop';
const slug = 'arrakis-official';
const name = 'Arrakis Official';
const front = `/published/boards/${id}/board.jpg?v=revision`;
const asset = { id, slug, name, type: 'board', data: { board: arrakisBoard() } };
const assetPublishing = {
  status: 'current',
  captureStatus: null,
  publicationHref: front,
  lastPublishedAt: Date.parse('2026-10-20T00:54:46.094Z'),
};

test('Arrakis places every label inside its territory and clips the sector lines at the Polar Sink', async () => {
  const query = vi.fn(async () => ({ asset, assetPublishing, ownerId: 'owner' }));
  const result = await ttsBoard(query, slug);
  expect(query).toHaveBeenCalledExactlyOnceWith('assets:page', { type: 'board', slug });
  expect(result).toMatchObject({ id, slug, name, front });
  expect(result!.skinFingerprint).toBe(skinFingerprint(skinOutline(asset.data.board)));
  expect(result!.territories).toHaveLength(42);
  expect(result!.territories[0]).toMatchObject({
    name: 'Arrakeen',
    type: 'stronghold',
    model: `boards/${result!.geometry.hash}/0.obj`,
  });
  expect(result!.revision).toBe(String(assetPublishing.lastPublishedAt));
  expect(result!.sectors).toHaveLength(18);
  for (const [[x, y], [rimX, rimY]] of result!.sectors) {
    expect(Math.hypot(x - 0.5, y - 0.5)).toBeGreaterThan(0.01);
    expect(Math.hypot(rimX - 0.5, rimY - 0.5)).toBeCloseTo(RADIUS / BOARD_FRAME_SIZE, 8);
  }
  expect(result!.labels).toHaveLength(42);
  for (const label of result!.labels) {
    const territory = boardTerritoryAt(asset.data.board, [label.x * BOARD_FRAME_SIZE, label.y * BOARD_FRAME_SIZE]);
    expect(territory?.name).toBe(label.name);
    expect(label.width).toBeGreaterThan(0.7);
    expect(label.width).toBeLessThan(3.21);
  }
});

test('the Cielago North lettering fits between the two nearby storm lines', async () => {
  const result = await ttsBoard(async () => ({ asset, assetPublishing }), slug);
  const label = result!.labels.find((row) => row.name === 'Cielago north')!;
  expect(label.width).toBeGreaterThan(2);
  const halfWidth = label.width / 60;
  for (const [[x1, y1], [x2, y2]] of result!.sectors) {
    const top = label.y - 0.32 / 30;
    if (top < Math.min(y1, y2) || top > Math.max(y1, y2)) {
      continue;
    }
    const crossing = x1 + ((top - y1) * (x2 - x1)) / (y2 - y1);
    expect(Math.abs(crossing - label.x)).toBeGreaterThan(halfWidth);
  }
});

test('on a board without a polar territory each sector line starts at the centre', async () => {
  const homebrew = { ...asset, slug: 'plain', data: { board: blankBoard() } };
  const result = await ttsBoard(async () => ({ asset: homebrew, assetPublishing }), homebrew.slug);
  expect(result!.labels).toHaveLength(1);
  expect(result!.sectors.map(([start]) => start)).toEqual(Array(18).fill([0.5, 0.5]));
});

test('the terrain strokes and reliefs use the same local coordinates as the individual meshes', async () => {
  const { board } = asset.data;
  const result = await ttsBoard(async () => ({ asset, assetPublishing }), slug);
  const faces = boardTerritories(board);
  expect(result!.details).toHaveLength(faces.length);
  for (const [i, detail] of result!.details.entries()) {
    const face = faces[i];
    const p = board.properties[face.key];
    const placement = result!.territories[i];
    const local = ([x, y]: number[]) => [
      expect.closeTo(30 * (x / BOARD_FRAME_SIZE - 0.5) - placement.x, 3),
      expect.closeTo(30 * (0.5 - y / BOARD_FRAME_SIZE) - placement.z, 3),
    ];
    expect(detail.boundaries).toEqual(face.rings.map((ring) => ring.map(local)));
    expect(detail.width).toBeCloseTo((p.border!.width * 30) / BOARD_FRAME_SIZE, 3);
    if (p.insetLine === 'none') {
      expect(detail.inset).toBeUndefined();
    } else {
      expect(detail.inset!.tracks.length).toBeGreaterThan(p.insetLine === 'dashed' ? 1 : 0);
    }
    if (p.type === 'stronghold') {
      expect(detail.band!.color).toBe('#67371C');
      expect(detail.decals).toMatchObject([
        {
          center: local([p.decals[0].x, p.decals[0].y]),
          size: expect.closeTo((30 * p.decals[0].scale) / BOARD_FRAME_SIZE, 3),
          model: ['Arrakeen', 'Carthag'].includes(p.name) ? '/obj/icon/city.obj' : '/obj/icon/seitch.obj',
        },
      ]);
    }
  }
});

test('turning a saved decal or changing its border leaves the underlying mesh intact', async () => {
  const board = arrakisBoard();
  const p = board.properties[boardTerritories(board)[0].key];
  p.decals[0].rotation = 75;
  p.decals[0].artwork = '/vector/icon/arrakis-city.svg';
  p.border!.width = 1.5;
  p.insetLine = 'none';
  const original = await ttsBoard(async () => ({ asset, assetPublishing }), slug);
  const edited = await ttsBoard(async () => ({ asset: { ...asset, data: { board } }, assetPublishing }), slug);
  expect(edited!.geometry.hash).toBe(original!.geometry.hash);
  expect(edited!.skinFingerprint).toBe(original!.skinFingerprint);
  expect(edited!.details[0].width).toBeCloseTo((30 * 1.5) / BOARD_FRAME_SIZE, 3);
  expect(edited!.details[0].inset).toBeUndefined();
  expect(edited!.details[0].decals[0]).toMatchObject({ rotation: 75, model: '/obj/icon/city.obj' });
});

test('a terrain change under the same board ID invalidates skins even when the mesh is unchanged', async () => {
  const board = arrakisBoard();
  board.properties[boardTerritories(board)[0].key].type = 'rock';
  const original = await ttsBoard(async () => ({ asset, assetPublishing }), slug);
  const edited = await ttsBoard(async () => ({ asset: { ...asset, data: { board } }, assetPublishing }), slug);
  expect(edited!.geometry.hash).toBe(original!.geometry.hash);
  expect(edited!.skinFingerprint).not.toBe(original!.skinFingerprint);
});

test('absent boards and boards awaiting their first publication have no table data', async () => {
  expect(await ttsBoard(async () => null, slug)).toBeNull();
  expect(await ttsBoard(async () => ({ asset: { ...asset, data: {} }, assetPublishing: null }), slug)).toBeNull();
});

test('a later Group assignment leaves the published board playable', async () => {
  const reassigned = { ...asset, updated_at: '2026-12-01T10:00:00.000Z' };
  const query = async () => ({ asset: reassigned, assetPublishing, assignedGroup: { name: 'Playtesters' } });
  expect((await ttsBoard(query, slug))?.front).toBe(front);
});

test.each([
  { captureStatus: 'scheduled' },
  { captureStatus: 'in_progress' },
  { captureStatus: 'error' },
  { status: null },
  { lastPublishedAt: null },
  { publicationHref: null },
])('withholds the overlay when the board publication is unavailable or being replaced, %o', async (change) => {
  const query = async () => ({ asset, assetPublishing: { ...assetPublishing, ...change } });
  expect(await ttsBoard(query, slug)).toBeNull();
});

test('a different board or a mismatched picture cannot be cached for the requested slug', async () => {
  await expect(ttsBoard(async () => ({ asset, assetPublishing }), 'different')).rejects.toThrow();
  const wrong = front.replace(id, 'ponmlkjihgfedcba');
  const query = async () => ({ asset, assetPublishing: { ...assetPublishing, publicationHref: wrong } });
  await expect(ttsBoard(query, slug)).rejects.toThrow();
});

test('a renamed territory keeps the identifier printed on existing spice cards', async () => {
  const board = arrakisBoard();
  const face = boardTerritories(board)[0]!;
  const properties = {
    ...board.properties,
    [face.key]: { ...board.properties[face.key], id: 'existing_key', name: 'New name' },
  };
  const saved = { ...asset, data: { board: { ...board, properties } } };
  const result = await ttsBoard(async () => ({ asset: saved, assetPublishing }), slug);
  expect(result?.labels.find((row) => row.key === 'existing_key')?.name).toBe('New name');
});
