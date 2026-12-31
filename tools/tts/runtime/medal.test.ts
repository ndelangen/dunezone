import { expect, test, vi } from 'vite-plus/test';

import { createMedal } from './medal';
import { tint } from './pieceTint';

const medal = createMedal({
  pieces: { model: (path) => path, tint, tile: vi.fn(), trim: vi.fn() },
  url: (path) => path,
  rim: { bevel: '#ededed', brass: '#f5c47c' },
  well: { bed: '#222222', ink: '#eeeeee', inlay: '#777777' },
});

test('only a troop modifier adds an outline and star to a reserve plate', () => {
  const vector = '/obj/troop/elite.obj';
  const star = '/obj/troop_modifier/star-left.obj';
  expect(medal.reserve({ vector: 7, star }, 2).ChildObjects).toHaveLength(1);
  expect(medal.reserve({ vector, star: '/obj/icon/star.obj' }, 2).ChildObjects).toHaveLength(2);
  const plate = medal.reserve({ vector, star, hue: '#1212aB' }, 2);
  expect(plate.ChildObjects[2].CustomMesh.MeshURL).toBe('/obj/outline/troop_modifier-star-left.obj');
  expect(plate.ChildObjects[3].CustomMesh.MeshURL).toBe(star);
  expect(plate.ChildObjects[2].ColorDiffuse).toEqual(tint('#f6f4cc'));
  expect(plate.ChildObjects[3].ColorDiffuse).toEqual(tint('#1212aB'));
  const fallback = medal.reserve({ vector, star, hue: '#000000ff' }, 2);
  expect(fallback.ChildObjects[2].ColorDiffuse).toEqual(tint('#110f0b'));
  expect(fallback.ChildObjects[3].ColorDiffuse).toEqual(tint('#f6f4cc'));
});

test.each([
  { side: 'right', hue: '#403a24', rgb: [64, 58, 36] },
  { side: 'left', hue: undefined, rgb: [246, 244, 204] },
  { side: 'right-red', hue: '#b21c16', rgb: [178, 28, 22] },
])('the $side star keeps its colour and sits above the troop figure', ({ side, hue, rgb }) => {
  const vector = '/obj/troop/atreides.obj';
  const star = '/obj/troop_modifier/star-' + side + '.obj';
  const plate = medal.reserve({ vector, star, hue }, 1.34);
  const [, figure, outline, fill] = plate.ChildObjects;
  expect(fill.Transform).toMatchObject({ posX: -0.79, posZ: -0.79 });
  expect(figure.Transform.scaleX / fill.Transform.scaleX).toBeCloseTo(0.73, 7);
  const { r, g, b } = fill.ColorDiffuse;
  expect([r, g, b]).toEqual(rgb.map((channel) => channel / 255));
  expect(Math.abs(outline.ColorDiffuse.g - g)).toBeGreaterThan(0.5);
  // Both the artwork and the 0.125 stack surface use the plate's local coordinates.
  const top = ({ Transform }: typeof fill) => Transform.posY + 10 * Transform.scaleY;
  expect(top(outline)).toBeGreaterThan(top(figure));
  expect(top(fill)).toBeGreaterThan(top(outline));
  expect(top(fill)).toBeLessThan(0.125);
});

test('a printed discovery back keeps its own texture and a nonblocking collider', () => {
  const box = medal.case('draw', undefined, 0.5, [], 'custom.png');
  expect(box.CustomMesh).toMatchObject({ TypeIndex: 6, DiffuseURL: '/obj/wells/tray.png' });
  expect(box.ChildObjects[0].CustomMesh).toMatchObject({
    DiffuseURL: 'custom.png',
    ColliderURL: '/obj/copperplate/collider.obj',
    TypeIndex: 4,
    Convex: false,
  });
});

test('updating the plate snap keeps untagged and multi-tagged player points', () => {
  const keep = [{}, { tags: ['dz:payment:3', 'player'] }, { tags: ['dz:snap:spice:2'] }];
  const remove = ['DZ:PAYMENT:1', 'dz:snap:spice', 'dz:snap:alliance:2'].map((tag) => ({ tags: [tag] }));
  const setSnapPoints = vi.fn();
  const plate = { getSnapPoints: () => [...keep, ...remove], setSnapPoints } as unknown as GObject;
  medal.snap(plate, 'dz:snap:alliance:3', 180);
  expect(setSnapPoints).toHaveBeenCalledExactlyOnceWith([
    ...keep,
    { tags: ['dz:snap:alliance:3'], position: [0, 0.125, 0], rotation: [0, 180, 0], rotation_snap: true },
  ]);
});
