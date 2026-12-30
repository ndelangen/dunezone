export const TTS_HEADERS = { 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };

export function refusal(status: number, extra: Record<string, string> = {}) {
  const headers = new Headers({ ...TTS_HEADERS, 'Cache-Control': 'no-store', ...extra });
  if (status === 405) {
    headers.set('Allow', 'GET, HEAD');
  }
  return new Response(null, { status, headers });
}

/* An unknown URL always returns 404, even when the caller uses a write method. */
export function readTarget<T>(request: Request, target: T | null): T | Response {
  if (!target) {
    return refusal(404);
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return refusal(405);
  }
  return target;
}

export async function serveRead(request: Request, response: Response) {
  if (request.method === 'HEAD') {
    await cancelBody(response);
    return new Response(null, response);
  }
  return response;
}

type Dimensions = { widthPx: number; heightPx: number };

export function sameDimensions(first: Dimensions, second: Dimensions) {
  return first.widthPx === second.widthPx && first.heightPx === second.heightPx;
}

export async function cancelBody(response: Response | undefined | null) {
  await response?.body?.cancel();
}
