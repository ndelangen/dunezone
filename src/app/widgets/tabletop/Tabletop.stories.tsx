import preview from '@sb/preview';
import type { BoardSkinCapture } from '@shared/play/capture';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import { expect, spyOn, waitFor, within } from 'storybook/test';
import type { MockInstance } from 'storybook/test';

import { curvedBoard } from './curvedBoard.fixture';
import { PreparedTable } from './PreparedTable.stories.fixture';

const meta = preview.meta({ component: PreparedTable, parameters: { layout: 'fullscreen' } });
export const Play = meta.story({ args: { presentation: 'play' } });
/** The preview, as the game debugger shows a report, draws the table without the play tools, so there is nothing to select. */
export const Homepage = meta.story({
  args: { presentation: 'preview' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('img', { name: 'Game table' })).resolves.toBeInTheDocument();
    await expect(page.queryByRole('button', { name: 'Selected piece actions' })).toBeNull();
    await expect(page.queryByRole('alert')).toBeNull();
  },
});

/** With motion allowed, the preview's pieces arrive one after another; Homepage shows them at rest and keeps its name from the retired homepage table. */
export const HomepageArrival = meta.story({
  globals: { motion: 'on' },
  args: { presentation: 'preview' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('img', { name: 'Game table' })).resolves.toBeInTheDocument();
    await expect(page.queryByRole('alert')).toBeNull();
  },
});

/* Installed before the story renders, since the authored board can mount before the play starts. */
let objectUrls: MockInstance<typeof URL.createObjectURL> | undefined;

/**
 * The authored board is a lazy chunk that rasterises its artwork into an SVG object URL once it mounts.
 * That URL is the one sign the chunk loaded and drew, since the board itself is pixels on the canvas.
 */
export const AuthoredArrakis = meta.story({
  args: { presentation: 'play' },
  beforeEach: () => {
    objectUrls = spyOn(URL, 'createObjectURL');
    return () => objectUrls?.mockRestore();
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('img', { name: 'Game table' })).resolves.toBeInTheDocument();
    await waitFor(() => expect(objectUrls).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/svg+xml' })));
    await expect(page.queryByRole('alert')).toBeNull();
  },
});

export const CurvesAndIsland = meta.story({ args: { presentation: 'play', board: curvedBoard() } });

/*
 * Board skins: each viewer's own look for the territory types (sand, rock, strongholds, the Polar Sink).
 * A skin shades the colours the map already has and raises a lit relief; it adds no hue, and dark ink keeps its contrast.
 */
/*
 * The skinned looks stay here to browse but are left out of the Storybook test run ('!test').
 * Under the test run's software WebGL a skin's shader takes minutes to build and blocks the page while it does,
 * so the build of one story landed on the next and the tabletop shard hung (#3164, #3165).
 * The WebGPU check in scripts/verify-hosted-play-browser.ts (SKINNED_LOOKS) draws each of them on a real GPU instead.
 */
/** The board as it draws today. */
export const SkinNone = meta.story({
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'none' },
});
/** The board as it draws today with planet shading. */
export const SkinNonePlanet = meta.story({
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'none', planet: true },
});
/** GF9's printed board: stone-grained parchment, each territory darkening toward its borders. */
export const SkinGf9 = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'gf9' },
});
/** GF9's printed board with planet shading. */
export const SkinGf9Planet = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'gf9', planet: true },
});
/** A painted relief map: dunes settling against the rock, lit cliffs onto rock plateaus, walled cities, sunken cracked ice. */
export const SkinFancy = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'fancy' },
});
/** A painted relief map with planet shading. */
export const SkinFancyPlanet = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'fancy', planet: true },
});
/** treachery.online's map: lit turbulence, pillowy sand and craggy rock. */
export const SkinTreachery = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'treachery' },
});
/** treachery.online's map with planet shading. */
export const SkinTreacheryPlanet = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: 'treachery', planet: true },
});

/* A pattern as an image, standing in for a creator's texture: one colour with a darker diagonal, on a tile `size` pixels wide. */
const pattern = (colour: string, line: string, size: number) => ({
  url: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="${colour}"/><path d="M0 ${size}L${size} 0" stroke="${line}" stroke-width="${size / 6}"/></svg>`
  )}`,
});
const CUSTOM_SKIN: BoardSkinCapture = {
  id: 'story-skin',
  name: 'Caladan tides',
  creator: 'Gurney',
  textures: {
    sand: pattern('#2f8fa8', '#1f6f88', 96),
    rock: pattern('#3d4a3a', '#2a3528', 48),
    stronghold: pattern('#c9a24b', '#a37f2e', 24),
    polar: pattern('#e8f4f8', '#b9d8e4', 64),
  },
};
/**
 * A custom skin, one a game's ruleset offers: its images are the territories' colours, under the board's own lines.
 * No image is published for a story's board, so the table paints it here, in a worker.
 */
export const SkinCustom = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: CUSTOM_SKIN },
});
/** A custom skin with planet shading. */
export const SkinCustomPlanet = meta.story({
  tags: ['!test'],
  args: { presentation: 'play', board: arrakisBoardCapture, skin: CUSTOM_SKIN, planet: true },
});
