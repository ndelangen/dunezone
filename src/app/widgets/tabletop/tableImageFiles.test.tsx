// @vitest-environment jsdom

import { publishedHref } from '@shared/asset-publishing/publicationTargets';
import { TABLE_FILE_BATCH_SIZE, TABLE_FILE_RESOLVE_PATH } from '@shared/tableFiles';
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { ImageFilesContext, useImageDownload, useImageFile } from '@ui/content/imageFiles';
import { PublishedImage } from '@ui/content/PublishedImage';
import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { Texture, TextureLoader } from 'three';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { useTableImageFiles } from '@app/play/table/useTableImageFiles';

import { usePreloadedCardFaces } from './cardFacePreload';
import { loadFaceTexture, tableCardFaceKey } from './cardFaceTexture';
import { holdTableImageFiles, tableImageFiles } from './tableImageFiles';
import { usePublishedFace } from './usePublishedFace';

const file = (digit: string) => `/published/files/${digit.repeat(64)}.jpg`;
const published = (digit: string) => publishedHref('card-treachery', digit.repeat(32));
const pathsOf = (init: { body: string }) => (JSON.parse(init.body) as { paths: string[] }).paths;

function PlayImages({ children }: Readonly<{ children: ReactNode }>) {
  const images = useTableImageFiles();
  return <ImageFilesContext value={images}>{children}</ImageFilesContext>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('one request per distinct source and rendition, in bounded batches', async () => {
  const requests = vi.fn(async (_url: string, init: { body: string }) =>
    Response.json({
      files: Object.fromEntries(pathsOf(init).map((path) => [path, file(path.includes('?') ? 'a' : 'b')])),
    })
  );
  vi.stubGlobal('fetch', requests);
  const card = published('a');
  const copy = `${card}?v=7&w=160`;
  const paths = [
    card,
    copy,
    ...Array.from({ length: TABLE_FILE_BATCH_SIZE }, (_, index) => `/published/cards/${index}/card.jpg`),
  ];
  const pending = paths.map(tableImageFiles.resolve);
  const same = tableImageFiles.resolve(new URL(card, location.origin).href);
  await Promise.resolve();
  const during = tableImageFiles.resolve('https://dune.zone' + copy);
  expect(await same).toBe(file('b'));
  expect(await during).toBe(file('a'));
  expect((await Promise.all(pending)).slice(0, 2)).toEqual([file('b'), file('a')]);
  expect(await tableImageFiles.resolve(card)).toBe(file('b'));
  expect(requests.mock.calls.map(([url]) => url)).toEqual([TABLE_FILE_RESOLVE_PATH, TABLE_FILE_RESOLVE_PATH]);
  expect(requests.mock.calls.map(([, init]) => pathsOf(init))).toEqual([
    paths.slice(0, TABLE_FILE_BATCH_SIZE),
    paths.slice(TABLE_FILE_BATCH_SIZE),
  ]);
});

test('external images, direct files, bundled art and oversized paths bypass resolution', async () => {
  const requests = vi.fn();
  vi.stubGlobal('fetch', requests);
  const sources = [
    'https://example.com' + published('b'),
    '/vector/planet.svg',
    'data:image/gif;base64,a',
    `/user-images/${'d'.repeat(64)}.jpg`,
    file('9'),
    '/published/' + 'a'.repeat(513),
  ];
  expect(await Promise.all(sources.map(tableImageFiles.resolve))).toEqual(sources);
  expect(requests).not.toHaveBeenCalled();
});

test('a failed or missing lookup keeps the original address and allows a later attempt', async () => {
  const path = published('c');
  const src = 'https://dune.zone' + path;
  const requests = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(new Response('<html></html>'))
    .mockResolvedValueOnce(Response.json({ files: {} }))
    .mockResolvedValueOnce(Response.json({ files: { [path]: 'https://example.com' + file('3') } }))
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('3') } }));
  vi.stubGlobal('fetch', requests);
  for (let attempt = 0; attempt < 5; attempt++) {
    expect(await tableImageFiles.resolve(src)).toBe(src);
  }
  expect(await tableImageFiles.resolve(src)).toBe(file('3'));
});

test('only the current image can supply a file when a seat changes', async () => {
  const first = published('d');
  const second = published('e');
  const held = Promise.withResolvers<Response>();
  const fetches = vi
    .fn()
    .mockReturnValueOnce(held.promise)
    .mockResolvedValueOnce(Response.json({ files: { [second]: file('5') } }));
  vi.stubGlobal('fetch', fetches);
  const view = renderHook((src: string) => useImageFile(src), {
    initialProps: first,
    wrapper: PlayImages,
  });
  const pending = tableImageFiles.resolve(first);
  await Promise.resolve();
  expect(view.result.current).toBeUndefined();
  view.rerender(second);
  await act(async () => {
    await tableImageFiles.resolve(second);
  });
  expect(view.result.current).toBe(file('5'));
  await act(async () => {
    held.resolve(Response.json({ files: { [first]: file('4') } }));
    await pending;
  });
  expect(view.result.current).toBe(file('5'));
});

test('a Play tile resolves the measured thumbnail before drawing it and an ordinary tile keeps its original URL', async () => {
  const path = published('f');
  const copy = path + '?w=160';
  const fetches = vi.fn(async () => Response.json({ files: { [copy]: file('6') } }));
  vi.stubGlobal('fetch', fetches);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 90));
  const tile = <PublishedImage src={path} name="Shield" aspect={1.4} />;
  const view = render(<PlayImages>{tile}</PlayImages>);
  expect(view.container.querySelector('img')).toBeNull();
  await act(async () => {
    await tableImageFiles.resolve(copy);
  });
  expect(view.container.querySelector('img')?.getAttribute('src')).toBe(file('6'));
  expect(fetches).toHaveBeenCalledExactlyOnceWith(
    TABLE_FILE_RESOLVE_PATH,
    expect.objectContaining({ body: JSON.stringify({ paths: [copy] }) })
  );
  view.rerender(tile);
  expect(view.container.querySelector('img')?.getAttribute('src')).toBe(copy);
});

test('a failed Play thumbnail tries its published URL immediately before waiting to retry', async () => {
  const path = published('n');
  const copy = `${path}?w=160`;
  const fetches = vi.fn().mockResolvedValueOnce(Response.json({ files: { [copy]: file('1') } }));
  vi.stubGlobal('fetch', fetches);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 90));
  const view = render(
    <PlayImages>
      <PublishedImage src={path} name="Shield" aspect={1.4} />
    </PlayImages>
  );
  const image = await view.findByRole('img', { name: 'Shield' });
  expect(image.getAttribute('src')).toBe(file('1'));
  fireEvent.error(image);
  const original = view.getByRole('img', { name: 'Shield' });
  expect(original.getAttribute('src')).toBe(copy);
  fireEvent.error(original);
  expect(view.getByRole('img', { name: 'Shield: preview unavailable' })).toBeTruthy();
  expect(fetches).toHaveBeenCalledOnce();
});

test('switching directly between games rechecks the same publication before showing it', async () => {
  const path = published('p');
  const next = Promise.withResolvers<Response>();
  const fetches = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('1') } }))
    .mockReturnValueOnce(next.promise);
  vi.stubGlobal('fetch', fetches);
  const game = (id: string) => (
    <PlayImages key={id}>
      <PublishedImage src={path} name="Shield" aspect={1.4} full />
    </PlayImages>
  );
  const view = render(game('first'));
  const image = () => view.container.querySelector('img')?.getAttribute('src');
  await act(async () => {
    await tableImageFiles.resolve(path);
  });
  expect(image()).toBe(file('1'));
  view.rerender(game('second'));
  expect(image()).toBeUndefined();
  next.resolve(Response.json({ files: { [path]: file('2') } }));
  const second = await view.findByRole('img', { name: 'Shield' });
  expect(second.getAttribute('src')).toBe(file('2'));
  expect(fetches).toHaveBeenCalledTimes(2);
});

test('a quick game switch replaces the texture shared by two pieces', async () => {
  const path = published('q');
  const fetches = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('1') } }))
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('2') } }));
  vi.stubGlobal('fetch', fetches);
  const loads = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((url, onLoad) => {
    const texture = new Texture<HTMLImageElement>();
    texture.name = url;
    onLoad?.(texture);
    return texture;
  });
  function Face() {
    const texture = usePublishedFace(path);
    return <span>{texture?.name}</span>;
  }
  const game = (id: string) => (
    <StrictMode>
      <PlayImages key={id}>
        <Face />
        <Face />
      </PlayImages>
    </StrictMode>
  );
  const view = render(game('first'));
  expect(await view.findAllByText(file('1'))).toHaveLength(2);
  view.rerender(game('second'));
  expect(await view.findAllByText(file('2'))).toHaveLength(2);
  expect(loads).toHaveBeenCalledTimes(2);
  expect(fetches).toHaveBeenCalledTimes(2);
});

test('a cached download failure tries the original even before the tile subscribes', async () => {
  const path = published('v');
  const bad = file('7');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ files: { [path]: bad } })));
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockImplementation(function (this: HTMLImageElement) {
    return this.getAttribute('src') === bad;
  });
  const view = render(<PlayImages>{null}</PlayImages>);
  await tableImageFiles.resolve(path);
  view.rerender(
    <PlayImages>
      <PublishedImage src={path} name="Shield" aspect={1.4} full />
    </PlayImages>
  );
  expect(view.container.querySelector('img')?.getAttribute('src')).toBe(path);
});

test('a switch settles unsent lookups before the new game queues the same path', async () => {
  const path = published('s');
  const fetches = vi.fn().mockResolvedValueOnce(Response.json({ files: { [path]: file('3') } }));
  vi.stubGlobal('fetch', fetches);
  const leave = holdTableImageFiles();
  const old = tableImageFiles.resolve(path);
  leave();
  const close = holdTableImageFiles();
  const current = tableImageFiles.resolve(path);
  expect(await old).toBe(path);
  expect(await current).toBe(file('3'));
  expect(fetches).toHaveBeenCalledOnce();
  close();
});

test('the card preload and a table texture ask for the same full file without the scale marker', async () => {
  const path = published('g');
  const fetches = vi.fn(async () => Response.json({ files: { [path]: file('7') } }));
  vi.stubGlobal('fetch', fetches);
  const texture = vi.spyOn(TextureLoader.prototype, 'load').mockReturnValue(new Texture<HTMLImageElement>());
  const image = vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLImageElement
  ) {
    this.dispatchEvent(new Event('load'));
  });
  renderHook(() => usePreloadedCardFaces([path, path]));
  loadFaceTexture(tableCardFaceKey(path), vi.fn(), vi.fn());
  await tableImageFiles.resolve(path);
  await Promise.resolve();
  expect(fetches).toHaveBeenCalledExactlyOnceWith(
    TABLE_FILE_RESOLVE_PATH,
    expect.objectContaining({ body: JSON.stringify({ paths: [path] }) })
  );
  expect(texture.mock.calls[0][0]).toBe(file('7'));
  expect(image).toHaveBeenCalledExactlyOnceWith(file('7'));
});

test('a table texture tries the original image exactly once after a failed download', async () => {
  const path = published('u');
  const hash = file('9');
  const failed = vi.fn();
  const texture = vi.spyOn(TextureLoader.prototype, 'load').mockReturnValue(new Texture<HTMLImageElement>());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ files: { [path]: hash } }))
  );
  loadFaceTexture(path, vi.fn(), failed);
  await tableImageFiles.resolve(path);
  await Promise.resolve();
  expect(texture.mock.calls[0][0]).toBe(hash);
  texture.mock.calls[0][3]?.(new Error('unavailable'));
  expect(texture.mock.calls[1][0]).toBe(path);
  expect(failed).not.toHaveBeenCalled();
  texture.mock.calls[1][3]?.(new Error('unavailable'));
  expect(failed).toHaveBeenCalledOnce();
  expect(texture).toHaveBeenCalledTimes(2);
});

test('a later visit rechecks mutable artwork and a failed transfer releases its cached file', async () => {
  const path = published('h');
  const fetches = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('1') } }))
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('2') } }))
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('3') } }));
  vi.stubGlobal('fetch', fetches);
  const open = renderHook(useTableImageFiles);
  expect(await tableImageFiles.resolve(path)).toBe(file('1'));
  open.result.current.onFailed(path, file('1'));
  expect(await tableImageFiles.resolve(path)).toBe(file('2'));
  tableImageFiles.failed({ source: path, file: file('1') });
  expect(await tableImageFiles.resolve(path)).toBe(file('2'));
  open.unmount();
  await Promise.resolve();
  expect(await tableImageFiles.resolve(path)).toBe(file('3'));
});

test('a retry can still show the original artwork when the same download keeps failing', async () => {
  const path = published('r');
  const table = holdTableImageFiles();
  const bad = file('4');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ files: { [path]: bad } }))
  );
  expect(await tableImageFiles.resolve(path)).toBe(bad);
  tableImageFiles.failed({ source: path, file: bad });
  expect(await tableImageFiles.resolve(path)).toBe(path);
  expect(await tableImageFiles.resolve(path)).toBe(path);
  table();
  await Promise.resolve();
  expect(await tableImageFiles.resolve(path)).toBe(bad);
});

test('a failed native image switches all visible copies to the original path without a retry loop', async () => {
  const path = published('t');
  const hash = file('8');
  const fetches = vi.fn(async () => Response.json({ files: { [path]: hash } }));
  vi.stubGlobal('fetch', fetches);
  const view = renderHook(() => [useImageDownload(path), useImageDownload(path)], { wrapper: PlayImages });
  await act(async () => {
    await tableImageFiles.resolve(path);
  });
  expect(view.result.current.map(({ href }) => href)).toEqual([hash, hash]);
  act(() => view.result.current[0].onError());
  expect(view.result.current.map(({ href }) => href)).toEqual([path, path]);
  act(() => view.result.current[1].onError());
  expect(view.result.current[1].href).toBe(path);
  expect(fetches).toHaveBeenCalledTimes(1);
});

test('a late reply from a closed table cannot overwrite a newer lookup', async () => {
  const path = published('j');
  const held = Promise.withResolvers<Response>();
  const fetches = vi
    .fn()
    .mockReturnValueOnce(held.promise)
    .mockResolvedValueOnce(Response.json({ files: { [path]: file('2') } }));
  vi.stubGlobal('fetch', fetches);
  const old = renderHook(useTableImageFiles);
  const previous = tableImageFiles.resolve(path);
  await Promise.resolve();
  old.unmount();
  await Promise.resolve();

  const fresh = renderHook(useTableImageFiles);
  const next = tableImageFiles.resolve(path);
  await Promise.resolve();
  expect(fetches).toHaveBeenCalledTimes(2);
  expect(await next).toBe(file('2'));
  held.resolve(Response.json({ files: { [path]: file('1') } }));
  await previous;
  expect(fresh.result.current.current(path)).toBe(file('2'));
});

test('the page handles requests and notifies only the tiles that need that source', async () => {
  const first = published('k');
  const second = published('m');
  const lookup = vi.fn(async () => Response.json({ files: { [first]: file('1') } }));
  vi.stubGlobal('fetch', lookup);
  const page = renderHook(useTableImageFiles);
  const sources = page.result.current;
  const seen = vi.fn();
  const unrelated = vi.fn();
  const leave = sources.subscribe(first, seen);
  const leaveOther = sources.subscribe(second, unrelated);
  expect(lookup).not.toHaveBeenCalled();
  sources.onNeed(first);
  await tableImageFiles.resolve(first);
  expect(seen).toHaveBeenCalledOnce();
  expect(unrelated).not.toHaveBeenCalled();
  expect(sources.current(first)).toBe(file('1'));
  expect(lookup).toHaveBeenCalledWith(
    TABLE_FILE_RESOLVE_PATH,
    expect.objectContaining({ body: JSON.stringify({ paths: [first] }) })
  );
  leave();
  leaveOther();
});
