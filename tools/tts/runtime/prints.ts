import { usesOnly } from '../../../src/shared/ascii';
import { api, barePath, site, invalidAsset } from './files';
import type { Files } from './files';
import { assetChars, isAssetName } from './meshPaths';

// Change only the last extension. The print ID and cache key may themselves include dots.
function extension(path: string, before: string, after: string) {
  return path.endsWith(before) ? path.slice(0, -before.length) + after : path;
}

function jpgPath(url = ''): LuaMultiReturn<[string, string]> {
  const file = barePath(url);
  return $multi(extension(file, '.png', '.jpg'), url.slice(file.length));
}

function png(url: string) {
  const file = barePath(url);
  return extension(file, '.jpg', '.png') + url.slice(file.length);
}

function publishedFile(file: string) {
  if (!file.startsWith('/published/') || !file.endsWith('.jpg') || file.includes('..')) {
    return false;
  }
  const parts = file.slice('/published/'.length, -4).split('/');
  return parts.length === 3 && isAssetName(parts[0]) && usesOnly(parts[1], assetChars + '.') && isAssetName(parts[2]);
}

function published(path: string) {
  const file = barePath(path);
  const query = path.slice(file.length);
  if (query !== '' && (!query.startsWith('?v=') || !usesOnly(query.slice(3), assetChars + '.~%'))) {
    return false;
  }
  return publishedFile(file);
}

// Keep the logical URL to distinguish prints that happen to have identical artwork.
export function printUrl(href?: string) {
  if (typeof href !== 'string') {
    invalidAsset('An image has not been published yet.');
  }
  const path = href.startsWith(site + '/') ? href.slice(site.length) : href;
  if (!published(path)) {
    invalidAsset('Expected a published image on dune.zone.');
  }
  if (path.startsWith('/published/boards/')) {
    return site + path;
  }
  const skin = path.startsWith('/published/board-skins/') || path.startsWith('/published/custom-board-skins/');
  return api + 'images/' + (skin ? png(path) : path).slice('/published/'.length);
}

export function createPrints(files: Files) {
  return {
    printUrl,
    jpgPath,
    boardPreview(this: void, href?: string) {
      if (typeof href !== 'string') {
        return undefined;
      }
      const path = href.startsWith(site + '/') ? href.slice(site.length) : href;
      return path.startsWith('/published/boards/') && published(path) ? files.resolve(site + path) : undefined;
    },
    image(this: void, href: string) {
      return files.resolve(printUrl(href));
    },
    rounded(this: void, url: string) {
      return files.resolve(png(url) + (url.includes('?') ? '&' : '?') + 'shape=plan');
    },
  };
}

export function transform(scale: number, faceDown = false): GObjectData['Transform'] {
  return {
    posX: 0,
    posY: 0,
    posZ: 0,
    rotX: 0,
    rotY: 180,
    rotZ: faceDown ? 180 : 0,
    scaleX: scale,
    scaleY: scale,
    scaleZ: scale,
  };
}

export function cardSheet(front: string, back: string) {
  return { FaceURL: front, BackURL: back, NumWidth: 1, NumHeight: 1, BackIsHidden: true, UniqueBack: false, Type: 0 };
}
