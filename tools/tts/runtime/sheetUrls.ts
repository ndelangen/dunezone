import { usesOnly as containsOnly } from '../../../src/shared/ascii';

export { containsOnly };

const site = 'https://dune.zone';
const factions = '/published/factions/';
const suffix = '/sheet.pdf';
export const idChars = 'abcdefghijklmnopqrstuvwxyz0123456789';
const versionChars = idChars + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.~_%-';

export function factionId(id: unknown): id is string {
  return typeof id === 'string' && id.length === 32 && containsOnly(id, idChars);
}

export const sheetTag = 'dz:sheet:';

/* Two factions can publish identical files.
 * Use the memo first, then try the old canonical URL.
 */
export function savedId(memo = '', url = '') {
  const saved = memo.startsWith(sheetTag) ? memo.slice(sheetTag.length) : '';
  if (containsOnly(saved, idChars)) {
    return saved;
  }
  const prefix = site + factions;
  const end = url.indexOf(suffix, prefix.length);
  if (!url.startsWith(prefix) || end <= prefix.length) {
    return undefined;
  }
  const id = url.slice(prefix.length, end);
  return containsOnly(id, idChars) ? id : undefined;
}

// A draft can name an edition only under this faction's publication path.
export function draftUrl({ id, sheet }: { id?: string; sheet?: unknown }) {
  if (!factionId(id)) {
    return undefined;
  }
  const path = factions + id + suffix;
  if (sheet === undefined) {
    return site + path;
  }
  const prefix = path + '?v=';
  if (typeof sheet === 'string' && sheet.startsWith(prefix) && containsOnly(sheet.slice(prefix.length), versionChars)) {
    return site + sheet;
  }
  return undefined;
}

type Reader = (this: void, url?: string) => void;
type Request = {
  readers: Partial<Record<string, Reader>>;
  previewUrl?: string;
  checkingEdition?: boolean;
};
export type ResolveFile = (this: void, url: string, files?: Record<string, unknown>) => string;

// Older publishers expose the current edition through the PDF's ETag.
export function currentUrl(
  url: string,
  response: Pick<WebRequest, 'is_error' | 'response_code' | 'getResponseHeader'>
) {
  if (response.is_error || response.response_code !== 200) {
    return undefined;
  }
  const mime = response.getResponseHeader?.('Content-Type');
  if (mime && mime !== '' && !mime.toLowerCase().startsWith('application/pdf')) {
    return undefined;
  }
  const etag = response.getResponseHeader?.('ETag') ?? '';
  const version = etag.slice(1, -1);
  if (etag.startsWith('"') && etag.endsWith('"') && containsOnly(version, '0123456789abcdefABCDEF-')) {
    return url + '?v=' + version;
  }
  return url;
}

function resolvedUrl(url: string, response: WebRequest, resolve: ResolveFile) {
  if (response.is_error || response.response_code !== 200 || response.text === undefined) {
    return undefined;
  }
  let data;
  try {
    data = JSON.decode<{ files?: Record<string, unknown> }>(response.text);
  } catch {
    return undefined;
  }
  if (data && typeof data === 'object' && data.files && typeof data.files === 'object') {
    const href = resolve(url, data.files);
    if (href !== url) {
      return href;
    }
  }
  return undefined;
}

// Readers of the same faction share one request. Reuse resolved files until the next load.
export function sheetUrls(resolve: ResolveFile) {
  let requests: Partial<Record<string, Request>> = {};
  let resolved: Partial<Record<string, string>> = {};

  function cancel(key: string, id?: string) {
    const request = id !== undefined && requests[id];
    if (request) {
      delete request.readers[key];
    }
  }

  function reset(reload: boolean) {
    requests = {};
    if (reload) {
      resolved = {};
    }
  }

  function lookup(id: string | undefined, key: string, done: Reader, draft?: string) {
    if (!factionId(id)) {
      done(undefined);
      return;
    }
    if (resolved[id]) {
      done(resolved[id]);
      return;
    }
    const request: Request = requests[id] ?? { readers: {} };
    if (draft && request.checkingEdition) {
      done(draft);
      return;
    }
    request.readers[key] = done;
    if (draft) {
      request.previewUrl = draft;
    }
    if (requests[id]) {
      return;
    }
    requests[id] = request;
    fetchSheet(id, request);
  }

  /* A draft already has its edition.
   * Only private readers need the HEAD request.
   */
  function checkEdition(request: Request, url: string, finish: Reader) {
    request.checkingEdition = true;
    const preview = request.readers.draft;
    if (preview) {
      delete request.readers.draft;
      preview(request.previewUrl);
    }
    if (Object.keys(request.readers).length === 0) {
      finish();
      return;
    }
    WebRequest.head(url, (reply) => finish(currentUrl(url, reply)));
  }

  function fetchSheet(id: string, request: Request) {
    const finish = (href?: string) => {
      if (requests[id] !== request) {
        return;
      }
      delete requests[id];
      for (const reader of Object.values(request.readers)) {
        reader?.(href);
      }
    };

    const path = factions + id + suffix;
    const url = site + path;
    WebRequest.get(site + '/published/files/resolve?path=' + path, (response) => {
      if (requests[id] !== request) {
        return;
      }
      resolved[id] = resolvedUrl(url, response, resolve);
      if (resolved[id]) {
        finish(resolved[id]);
        return;
      }
      checkEdition(request, url, finish);
    });
  }

  return { lookup, cancel, reset };
}
