import { letters, usesOnly } from '../../../src/shared/ascii';

export const assetChars = letters + '0123456789_-';

export function isAssetName(name: string) {
  return usesOnly(name, assetChars);
}

export function meshGroup(path: string) {
  if (!path.startsWith('/obj/') || !path.endsWith('.obj')) {
    return undefined;
  }
  const slash = path.indexOf('/', 5);
  if (slash < 0 || !isAssetName(path.slice(slash + 1, -4))) {
    return undefined;
  }
  const group = path.slice(5, slash);
  return usesOnly(group, letters + '_') ? group : undefined;
}

export function isMeshPath(path: unknown): path is string {
  return typeof path === 'string' && meshGroup(path) !== undefined;
}

export function vectorMesh(symbol: string) {
  const mesh = symbol.startsWith('/vector/') ? '/obj/' + symbol.slice(8) : symbol;
  return mesh.endsWith('.svg') ? mesh.slice(0, -4) + '.obj' : mesh;
}
