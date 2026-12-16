import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { expect, spyOn, waitFor, within } from 'storybook/test';
import type { MockInstance } from 'storybook/test';

import { BOARD_STALL_MS } from './boardStall';
import { curvedBoard } from './curvedBoard.fixture';
import { PreparedTable } from './PreparedTable.stories.fixture';

/* How the board loads its artwork: behaviour behind the table's look, so these are testing stories. */
const meta = testingPreview.meta({
  component: PreparedTable,
  parameters: { layout: 'fullscreen' },
});

let objectUrls: MockInstance<typeof URL.createObjectURL> | undefined;

/* The curved board's decal is the one artwork fetched at runtime; this story holds that fetch until the play lets it go. */
const STALLED_ARTWORK = '/vector/troop/atreides.svg';
const GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
const pathOf = (input: RequestInfo | URL) =>
  new URL(input instanceof Request ? input.url : input, location.href).pathname;
let artworkFetches: MockInstance<typeof fetch> | undefined;
let releaseArtwork: (() => void) | undefined;
const askedForArtwork = () => artworkFetches?.mock.calls.filter(([input]) => pathOf(input) === STALLED_ARTWORK).length;

/* Watches the page's fetches and the board's rasterised SVG; the returned function puts both back. */
function watchArtworkLoading(fetchArtwork?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  artworkFetches = fetchArtwork
    ? spyOn(window, 'fetch').mockImplementation(fetchArtwork as typeof fetch)
    : spyOn(window, 'fetch');
  objectUrls = spyOn(URL, 'createObjectURL');
  return () => {
    artworkFetches?.mockRestore();
    objectUrls?.mockRestore();
  };
}

/* The board drew its map with its artwork on it: its SVG was rasterised and the canvas reports the map drawn. */
async function boardDrawn(canvasElement: HTMLElement) {
  await waitForFrame(
    () => expect(objectUrls).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/svg+xml' })),
    { timeout: 20_000 }
  );
  await waitForFrame(() => expect(canvasElement.querySelector('canvas[data-board="drawn"]')).not.toBeNull(), {
    timeout: 20_000,
  });
  await expect(within(canvasElement.ownerDocument.body).queryByRole('button', { name: /Retry/ })).toBeNull();
}

/**
 * A board whose artwork is slow to arrive draws no stand-in look and offers a retry while it keeps loading.
 * The retry loads it again and draws the map with no reload.
 */
export const StalledBoardRecovers = meta.story({
  parameters: { chromatic: { disableSnapshot: true } },
  args: { presentation: 'play', board: curvedBoard() },
  beforeEach: () => {
    /* The stall answers after a second, not twenty, so the story never waits in real time. */
    const load = BOARD_STALL_MS.load;
    BOARD_STALL_MS.load = 1000;
    const realFetch = window.fetch.bind(window);
    let released = false;
    const waiting: (() => void)[] = [];
    releaseArtwork = () => {
      released = true;
      waiting.splice(0).forEach((resume) => resume());
    };
    const stopWatching = watchArtworkLoading(async (input, init) => {
      if (pathOf(input) !== STALLED_ARTWORK) {
        return realFetch(input, init);
      }
      if (!released) {
        await new Promise<void>((resume) => waiting.push(resume));
      }
      /* Storybook does not serve the media catalogue, so the artwork that finally arrives is a plain glyph. */
      return new Response(GLYPH, { headers: { 'Content-Type': 'image/svg+xml' } });
    });
    return () => {
      BOARD_STALL_MS.load = load;
      stopWatching();
      releaseArtwork = undefined;
    };
  },
  play: async ({ canvasElement }) => {
    /*
     * The board mounts from a lazy chunk, so the first fetch waits for that chunk as well as the renderer.
     * On CI's loaded runner that took past 10 s twice on 16 Dec 2026, so it gets the 20 s `boardDrawn` allows the same mount.
     */
    await waitFor(() => expect(askedForArtwork()).toBe(1), { timeout: 20_000 });
    const retry = await within(canvasElement.ownerDocument.body).findByRole(
      'button',
      { name: /slow to load\. Retry/ },
      { timeout: 10_000 }
    );
    retry.click();
    /* The retry asks again; only then does the artwork arrive. */
    await waitFor(() => expect(askedForArtwork()).toBe(2), { timeout: 10_000 });
    releaseArtwork?.();
    await boardDrawn(canvasElement);
  },
});

/** A game keeps its board's artwork at creation, so the table draws it without fetching anything. */
export const KeptArtworkDrawsWithoutFetching = meta.story({
  parameters: { chromatic: { disableSnapshot: true } },
  args: { presentation: 'play', board: { ...curvedBoard(), artwork: [{ path: STALLED_ARTWORK, svg: GLYPH }] } },
  beforeEach: () => watchArtworkLoading(),
  play: async ({ canvasElement }) => {
    await boardDrawn(canvasElement);
    await expect(askedForArtwork()).toBe(0);
  },
});
