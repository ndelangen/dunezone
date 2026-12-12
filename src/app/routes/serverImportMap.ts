/* The opening `<head>` tag, with or without attributes. */
const HEAD = /<head(?:\s[^>]*)?>/iu;
/* The nonces the Worker and prerender use; anything else is left off rather than written into the attribute. */
const NONCE = /^[\w+/=-]+$/u;

/** How much of `text`'s end could be the start of an opening `<head` tag still arriving in the next chunk. */
function possibleTagStart(text: string): number {
  const at = text.lastIndexOf('<');
  if (at === -1) {
    return 0;
  }
  const tail = text.slice(at);
  return !tail.includes('>') && '<head'.startsWith(tail.slice(0, 5).toLowerCase()) ? tail.length : 0;
}

/** Only an HTML document with a body has a `<head>` to write into. */
function isHtmlDocument(response: Response): response is Response & { body: ReadableStream<Uint8Array> } {
  return Boolean(response.body) && Boolean(response.headers.get('Content-Type')?.includes('text/html'));
}

/**
 * Puts `<script type="importmap">` first in the document's `<head>`.
 *
 * It has to come before every module script and `modulepreload` link: a browser resolves a module's imports when it loads the module, and React hoists the preloads to the top of `<head>` ahead of anything the root route renders.
 * So the map goes into the HTML stream itself, as it passes, right after the opening tag.
 */
export function withImportMap(response: Response, importMap: string | null, nonce: string | null): Response {
  if (!importMap || !isHtmlDocument(response)) {
    return response;
  }
  const nonceAttribute = nonce && NONCE.test(nonce) ? ` nonce="${nonce}"` : '';
  const element = `<script type="importmap"${nonceAttribute}>${importMap.replaceAll('<', '\\u003c')}</script>`;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let pending = '';
  let inserted = false;
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        if (inserted) {
          controller.enqueue(chunk);
          return;
        }
        pending += decoder.decode(chunk, { stream: true });
        const match = HEAD.exec(pending);
        if (!match) {
          /* Hold back only a tail that could still become `<head…>`; a document without one passes through unchanged. */
          const keep = possibleTagStart(pending);
          controller.enqueue(encoder.encode(pending.slice(0, pending.length - keep)));
          pending = pending.slice(pending.length - keep);
          return;
        }
        const end = match.index + match[0].length;
        controller.enqueue(encoder.encode(pending.slice(0, end) + element + pending.slice(end)));
        pending = '';
        inserted = true;
      },
      flush(controller) {
        pending += decoder.decode();
        if (pending) {
          controller.enqueue(encoder.encode(pending));
        }
      },
    })
  );
  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}
