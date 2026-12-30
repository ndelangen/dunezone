export const TABLE_FILE_PREFIX = '/published/files/';
/** Play asks for visible faces in batches. The Workshop starter receives the same paths with its catalogue. */
export const TABLE_FILE_RESOLVE_PATH = TABLE_FILE_PREFIX + 'resolve';
export const TABLE_FILE_BATCH_SIZE = 40;

const extensions = ['jpg', 'png', 'webp', 'obj', 'pdf'] as const;
export type TableFileExtension = (typeof extensions)[number];
const filePattern = new RegExp('^' + TABLE_FILE_PREFIX + '([a-f0-9]{64})\\.(' + extensions.join('|') + ')$');

export function parseTableFilePath(value: string) {
  const match = filePattern.exec(value);
  return match ? { hash: match[1]!, extension: match[2] as TableFileExtension } : null;
}

export function isTableFilePath(value: string) {
  return filePattern.test(value);
}

export function tableFilePath(hash: string, extension: TableFileExtension) {
  return TABLE_FILE_PREFIX + hash + '.' + extension;
}

/** Only include sources that the Worker can read from its own release. */
export function bundledTableFileExtension(source: string) {
  const match = /^\/(?:obj\/[\w-]+\/[\w-]+|m\/[0-9a-f]{20}\.[0-9a-f]{10})\.(obj|png|jpg|pdf)$/.exec(source);
  return match ? (match[1] as TableFileExtension) : null;
}

export const TABLE_FILE_UPLOAD_PATH = '/__media/table-files';
export const TABLE_FILE_UPLOAD_BATCH_SIZE = 64;
