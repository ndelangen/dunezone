// @vitest-environment jsdom

import { publishedHref } from '@shared/asset-publishing/publicationTargets';
import { factionTokenStackKey } from '@shared/play/factionToken';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { TableProjection } from '@app/db/tabletop/TableSession';

import { useTableImageFiles } from '../table/useTableImageFiles';
import { HandCountsScene } from './HandCounts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Game({ front }: { front: string }) {
  useTableImageFiles();
  const token = { stackKey: factionTokenStackKey('atreides'), position: [0, 0, 0], items: [{ artwork: { front } }] };
  const table = {
    snapshot: { roster: { seatCount: 2, seats: [{ position: 0, faction: { id: 'atreides' } }] } },
    state: { stormSectorIndex: 0, pieces: [token], factionNames: { atreides: 'Atreides' } },
  } as unknown as TableProjection;
  return <HandCountsScene table={table} />;
}

test('the hand counts load a republished emblem when another game uses the same faction', async () => {
  const front = publishedHref('faction-token', 'a'.repeat(32));
  const first = `/published/files/${'1'.repeat(64)}.jpg`;
  const second = `/published/files/${'2'.repeat(64)}.jpg`;
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ files: { [front]: first } }))
      .mockResolvedValueOnce(Response.json({ files: { [front]: second } }))
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const images = vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLImageElement
  ) {
    this.dispatchEvent(new Event('load'));
  });
  const view = render(<Game front={front} />);
  await waitFor(() => expect(images).toHaveBeenCalledExactlyOnceWith(first));
  view.unmount();
  await Promise.resolve();
  render(<Game front={front} />);
  await waitFor(() => expect(images.mock.calls.flat()).toEqual([first, second]));
});
