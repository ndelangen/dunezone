import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import { arrakisBoardCapture } from '../../src/shared/boards/arrakisPreset';
import { bakeCustomSkinPixels } from '../../src/shared/boards/skins/bakeCustomSkinPixels';
import { boardTerrainTypeGrid } from '../../src/shared/boards/skins/boardFields';
import { SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { USER_IMAGE_BOARD_SKIN_TEXTURE_EDGE_PX, userImagePublicPath } from '../../src/shared/user-images/contract';
import { jpegBytes } from './test-helpers';
import { renderCustomSkin } from './tts-custom-skin-render';

const board = arrakisBoardCapture.definition;
const outline = skinOutline(board);
const size = SKIN_IMAGE_SIZE;
const url = (key: string) => 'https://dune.zone' + userImagePublicPath(key.repeat(64) + '.jpg');
const look = { sand: { url: url('a') }, rock: { url: url('b') }, stronghold: { url: url('c') } };

function jpegResponse(jpeg: Uint8Array) {
  return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(jpeg.length) } });
}

/* Wrangler normally supplies this compiled module to the Worker. */
vi.mock('@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm', async () => {
  const { readFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const source = fileURLToPath(import.meta.resolve('@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm'));
  const nodeWasm = WebAssembly as typeof WebAssembly & {
    compile(bytes: Uint8Array): Promise<WebAssembly.Module>;
  };
  return { default: await nodeWasm.compile(await readFile(source)) };
});

test.each([true, false])(
  'matches Play pixel for pixel on Arrakis with a separate polar texture = %s',
  async (polar) => {
    const textures = polar ? { ...look, polar: { url: url('d') } } : look;
    const files = new Map<string, Uint8Array>();
    async function texture(address: string, width: number) {
      const height = 13;
      const pattern = Uint8Array.from({ length: width * height * 3 }, (_, i) => (width * 7 + i) % 256);
      const jpeg = await sharp(pattern, { raw: { width, height, channels: 3 } })
        .jpeg()
        .toBuffer();
      files.set(address, jpeg);
      const pixels = await sharp(jpeg).ensureAlpha().raw().toBuffer();
      return { width, height, pixels };
    }
    const expected = bakeCustomSkinPixels(
      { size, types: boardTerrainTypeGrid(board, size) },
      {
        sand: await texture(url('a'), 14),
        rock: await texture(url('b'), 15),
        stronghold: await texture(url('c'), 16),
        ...(polar ? { polar: await texture(url('d'), 17) } : {}),
      }
    );
    const source = vi.fn(async (request: Request) => jpegResponse(files.get(request.url)!));
    const png = await renderCustomSkin(outline, textures, source, new AbortController().signal);
    expect(source).toHaveBeenCalledTimes(files.size);
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    expect(info).toMatchObject({ width: size, height: size, channels: 4 });
    expect(data.equals(expected)).toBe(true);
  }
);

test('rejects unavailable, private, non-JPEG and oversized textures before decoding', async () => {
  const jpeg = jpegBytes({ widthPx: USER_IMAGE_BOARD_SKIN_TEXTURE_EDGE_PX + 1, heightPx: 1, progressive: false });
  const privateImage = jpegResponse(jpeg);
  privateImage.headers.set('Cache-Control', 'private');
  const wrongType = jpegResponse(jpeg);
  wrongType.headers.set('Content-Type', 'image/png');
  const render = (response: Response | null) =>
    renderCustomSkin(outline, look, async () => response, new AbortController().signal);
  await expect(render(null)).rejects.toThrow('Missing board texture');
  await expect(render(privateImage)).rejects.toThrow('Missing board texture');
  await expect(render(wrongType)).rejects.toThrow('Missing board texture');
  expect(wrongType.bodyUsed).toBe(true);
  await expect(render(jpegResponse(jpeg))).rejects.toThrow('Unexpected board texture size');
});

test('stops after the current texture when the request is cancelled', async () => {
  const controller = new AbortController();
  const source = vi.fn(async () => {
    controller.abort();
    return jpegResponse(jpegBytes({ widthPx: 64, heightPx: 64, progressive: true }));
  });
  await expect(renderCustomSkin(outline, look, source, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(source).toHaveBeenCalledTimes(1);
});
