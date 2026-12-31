import { tableFileAddress, TABLE_FILE_PREFIX } from '../../../src/shared/tableFilePath';
import { isAssetName, meshGroup, usesOnly } from './meshPaths';

type Manifest = Record<string, string>;
export const site = 'https://dune.zone';
export const api = site + '/api/tts/v1/';
const models = ['decal', 'emblem', 'generic', 'icon', 'outline', 'troop', 'troop_modifier'];

// A catalogue can gain artwork and table sizes after players download their starter.
function cataloguePath(path: string) {
  const group = meshGroup(path);
  if (group && models.includes(group)) {
    return true;
  }
  for (const prefix of ['/obj/prediction/emblem-', '/obj/prediction/generic-']) {
    if (path.startsWith(prefix) && path.endsWith('.png')) {
      return isAssetName(path.slice(prefix.length, -4));
    }
  }
  const table = '/obj/table/';
  if (path === table + 'rail.png') {
    return true;
  }
  return (
    path.startsWith(table) &&
    path.endsWith('.obj') &&
    usesOnly(path.slice(table.length, path.endsWith('-collider.obj') ? -13 : -4), '0123456789')
  );
}

export function barePath(url: string) {
  const query = url.indexOf('?');
  return query < 0 ? url : url.slice(0, query);
}

function catalogueKey(url: string) {
  if (barePath(url).endsWith('.jpg')) {
    if (url.startsWith(api + 'images/')) {
      return '/published/' + url.slice(api.length + 7);
    }
    if (url.startsWith(api + 'covers/')) {
      return '/user-images/' + url.slice(api.length + 7);
    }
  }
  return url.slice(site.length);
}

// Lua callers use pcall and expect the failure reason as a string.
export function invalidAsset(reason: string): never {
  throw reason;
}

export function createFiles(table: Manifest) {
  // Older factions refer to the retired blank CHOAM emblem.
  table['/obj/emblem/choam.obj'] = table['/obj/generic/choam.obj'];
  table['/obj/outline/emblem-choam.obj'] = table['/obj/outline/generic-choam.obj'];
  table['/obj/prediction/emblem-choam.png'] = table['/obj/prediction/generic-choam.png'];

  function url(path: string) {
    const file = table[path];
    if (file === undefined && cataloguePath(path)) {
      return site + path;
    }
    if (typeof file !== 'string') {
      invalidAsset('Invalid Dune Zone file ' + path);
    }
    const full = TABLE_FILE_PREFIX + file;
    const parsed = tableFileAddress(full);
    if (!parsed || parsed.extension !== parsed.extension.toLowerCase() || !path.endsWith('.' + parsed.extension)) {
      invalidAsset('Invalid Dune Zone file ' + path);
    }
    return site + full;
  }

  function matches(source: string | undefined, path: string) {
    return (table[path] !== undefined && source === url(path)) || barePath(source ?? '') === site + path;
  }

  function include(files?: Manifest) {
    if (typeof files === 'object' && files !== null) {
      for (const path in files) {
        registry.dynamic[path] = files[path];
      }
    }
  }

  // Restoring a saved edition replaces the dynamic map, including its version queries.
  function resolve(source: string, files?: Record<string, unknown>) {
    if (!source.startsWith(site + '/')) {
      return source;
    }
    const path = catalogueKey(source);
    const file = (files ?? registry.dynamic)[path];
    if (typeof file !== 'string') {
      return source;
    }
    if (file === path && path.startsWith('/user-images/')) {
      return site + file;
    }
    const parsed = tableFileAddress(file);
    return parsed && barePath(path).endsWith('.' + parsed.extension) ? site + file : source;
  }

  const registry = { url, matches, include, resolve, dynamic: {} as Manifest };
  return registry;
}

export type Files = ReturnType<typeof createFiles>;
