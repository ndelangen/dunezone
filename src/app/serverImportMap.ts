const HEAD = '<head>';

/**
 * Puts `<script type="importmap">` first in the document's `<head>`.
 *
 * It has to come before every module script and `modulepreload` link: a browser resolves a module's imports when it loads the module, and React hoists the preloads to the top of `<head>` ahead of anything the root route renders.
 * So the map goes into the HTML stream itself, as it passes, right after the opening tag.
 */
export function withImportMap(response: Response, importMap: string | null, nonce: string | null): Response {
  if (!importMap || !response.body || !response.headers.get('Content-Type')?.includes('text/html')) {
    return response;
  }
  const element = `<script type="importmap"${nonce ? ` nonce="${nonce}"` : ''}>${importMap.replaceAll('<', '\\u003c')}</script>`;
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
        const at = pending.indexOf(HEAD);
        if (at === -1) {
          /* Hold back only what could be the start of a split `<head>`; a document without one passes through unchanged. */
          const keep = Math.min(pending.length, HEAD.length - 1);
          controller.enqueue(encoder.encode(pending.slice(0, pending.length - keep)));
          pending = pending.slice(pending.length - keep);
          return;
        }
        controller.enqueue(
          encoder.encode(pending.slice(0, at + HEAD.length) + element + pending.slice(at + HEAD.length))
        );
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
