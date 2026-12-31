export const TABLE_FILE_PREFIX = '/published/files/';

/** Old saves inherit the extension from the source URL. The publisher only serves its supported formats. */
export function tableFileAddress(value: string) {
  const dot = TABLE_FILE_PREFIX.length + 64;
  if (!value.startsWith(TABLE_FILE_PREFIX) || value[dot] !== '.' || value.length <= dot + 1) {
    return null;
  }
  for (let i = TABLE_FILE_PREFIX.length; i < dot; i++) {
    const c = value.charCodeAt(i);
    if (!(c >= 48 && c <= 57) && !(c >= 97 && c <= 102)) {
      return null;
    }
  }
  for (let i = dot + 1; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (!(c >= 65 && c <= 90) && !(c >= 97 && c <= 122)) {
      return null;
    }
  }
  return { hash: value.slice(TABLE_FILE_PREFIX.length, dot), extension: value.slice(dot + 1) };
}
