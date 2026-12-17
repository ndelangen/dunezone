import { PUBLIC_CACHE_SECONDS } from './public-cache';

/** Headers for a link-preview card's error answers: never indexed, never cached, never sniffed. */
export const CARD_ERROR_HEADERS = {
  'X-Robots-Tag': 'noindex',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

/** A card is only ever read: anything but GET or HEAD gets a 405, everything else passes (null). */
export function refuseCardMethod(request: Request): Response | null {
  if (request.method === 'GET' || request.method === 'HEAD') {
    return null;
  }
  return new Response('Method not allowed', { status: 405, headers: { ...CARD_ERROR_HEADERS, Allow: 'GET, HEAD' } });
}

/** How long the public cache keeps a drawn card: a fallback card briefly, a real one long. */
export function cardCacheSeconds(result: Response) {
  return result.headers.get('X-Public-Fallback') === 'true' ? PUBLIC_CACHE_SECONDS.fallback : PUBLIC_CACHE_SECONDS.png;
}

/** Answers a HEAD request with the card's headers alone. */
export async function answerCardRequest(request: Request, response: Response) {
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
