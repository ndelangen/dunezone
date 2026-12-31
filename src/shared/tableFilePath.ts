import { letters, usesOnly } from './ascii';

export const TABLE_FILE_PREFIX = '/published/files/';
const digestLength = 64;

export function isFileDigest(value: unknown): value is string {
  return typeof value === 'string' && value.length === digestLength && usesOnly(value, '0123456789abcdef');
}

/** Old saves inherit the extension from the source URL. The publisher only serves its supported formats. */
export function tableFileAddress(value: string) {
  const dot = TABLE_FILE_PREFIX.length + digestLength;
  if (!value.startsWith(TABLE_FILE_PREFIX) || value[dot] !== '.') {
    return null;
  }
  const hash = value.slice(TABLE_FILE_PREFIX.length, dot);
  const extension = value.slice(dot + 1);
  return isFileDigest(hash) && usesOnly(extension, letters) ? { hash, extension } : null;
}
