import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import type { RasterLock } from '../src/shared/media/rasterLock';
import { checksumRecord, planVariants } from './media-variants';

test('one encode fills equivalent tiers and preserves every named variant and legacy path', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'generate-images-'));
  const store = path.join(root, 'store');
  const lock: RasterLock = {};

  async function original(width: number, ...keys: string[]) {
    const bytes = await sharp({ create: { width, height: 32, channels: 3, background: '#ec5606' } })
      .jpeg()
      .toBuffer();
    for (const key of keys) {
      const file = path.join(root, 'media', key);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, bytes);
      lock[key] = { ...checksumRecord(bytes), width, height: 32, format: 'jpeg', isOpaque: true, color: '#ec5606' };
    }
  }

  function generate() {
    const output = execFileSync('bun', ['--no-env-file', path.join(root, 'scripts', 'generate-images.ts')], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, MEDIA_STORE_DIR: store, MEDIA_FILL_ORIGIN: '', MEDIA_ORIGIN: 'http://127.0.0.1:1' },
    });
    return JSON.parse(output);
  }

  try {
    cpSync(import.meta.dirname, path.join(root, 'scripts'), { recursive: true });
    for (const name of ['src', 'node_modules']) {
      symlinkSync(path.resolve(import.meta.dirname, '..', name), path.join(root, name), 'dir');
    }
    mkdirSync(path.join(root, 'public/web'), { recursive: true });
    const texture = '/image/texture/one.jpg';
    await original(256, texture, '/image/texture/copy.jpg', '/image/background/one.jpg', '/image/card/one.jpg');
    await original(1600, '/image/texture/wide.jpg');
    writeFileSync(path.join(root, 'media/raster.lock.json'), JSON.stringify(lock));

    /* The small file needs one greyscale JPEG, two colour JPEG qualities and one WebP.
     * The wide texture needs three widths. Its print and canonical variants share one resize. */
    expect(generate()).toMatchObject({ sources: 5, variants: 18, encoded: 7 });
    for (const [key, entry] of Object.entries(lock)) {
      for (const { name, legacyPath, recipe } of planVariants(key, entry, sharp.versions)) {
        const bytes = readFileSync(path.join(store, name));
        expect(JSON.parse(readFileSync(path.join(store, `${name}.sha256`), 'utf8'))).toEqual(checksumRecord(bytes));
        expect(readFileSync(path.join(root, 'public', legacyPath))).toEqual(bytes);
        if (recipe.tier !== 'canonical') {
          expect(readFileSync(path.join(root, 'public/m', name))).toEqual(bytes);
        }
        const image = await sharp(bytes).metadata();
        expect(image.width).toBe(Math.min(entry.width, recipe.width ?? entry.width));
        expect(image.format).toBe(recipe.format);
        const [red, green] = await sharp(bytes).raw().toBuffer();
        expect(red === green).toBe(recipe.grayscale);
      }
    }

    /* A verified sibling can repair a corrupt first tier even when the source is offline. */
    const [small] = planVariants(texture, lock[texture], sharp.versions);
    const file = path.join(store, small.name);
    const expected = readFileSync(file);
    writeFileSync(file, 'damaged');
    rmSync(path.join(root, 'media/image'), { recursive: true });
    expect(generate()).toMatchObject({ encoded: 0 });
    expect(readFileSync(file)).toEqual(expected);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
