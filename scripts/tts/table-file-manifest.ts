import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { PLANET } from '../../src/shared/assetIds';
import { compareCodeUnits } from '../../src/shared/compareText';
import { resolveAsset } from '../../src/shared/media/resolveAsset';
import { bundledTableFileExtension, tableFilePath } from '../../src/shared/tableFiles';

export const fallbackCoverPaths = [
  '/image/rulebook-cover/desert-citadel.png',
  '/image/rulebook-cover/sandworm-riding.png',
].map((key) => resolveAsset(key, 'large'));

export const tableRasterFiles = [...PLANET.options.map((key) => resolveAsset(key, 'large')), ...fallbackCoverPaths];

function bundleSources(root: string) {
  const models = readdirSync(path.join(root, 'obj'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(obj|png|pdf|jpg)$/.test(entry.name))
    .map((entry) => '/' + path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  return [...models, ...tableRasterFiles].sort(compareCodeUnits);
}

/** Both the Lua save and the deploy name the final files by the bytes players download. */
export function tableFileManifest(root = path.resolve(import.meta.dirname, '../../public')): Record<string, string> {
  const files: Record<string, string> = {};
  for (const source of bundleSources(root)) {
    const extension = bundledTableFileExtension(source);
    if (!extension) {
      throw new Error(`The Worker cannot archive the table file ${source}`);
    }
    const bytes = readFileSync(path.join(root, source));
    /* Only the legacy CHOAM placeholder is intentionally empty. */
    if (!bytes.length && source === '/obj/emblem/choam.obj') {
      continue;
    }
    if (!bytes.length) {
      throw new Error(`The table file ${source} is empty`);
    }
    const hash = createHash('sha256').update(bytes).digest('hex');
    files[source] = tableFilePath(hash, extension);
  }
  return files;
}

/** One source per hash is enough to serve the new download while the deploy copies these files to R2. */
export function tableFileSources(manifest: Record<string, string>) {
  return Object.fromEntries(Object.entries(manifest).map(([source, file]) => [file, source]));
}
