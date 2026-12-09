import { MONITORING_TUNNEL_PATH, SENTRY_DSN, sentryEnvelopeUrl } from '../../src/shared/monitoring';

/* Room for an uncompressed replay snapshot of the Play table: the page CSP keeps Replay from compressing in a blob worker. */
const ENVELOPE_LIMIT = 20_000_000;

/**
 * Forwards a browser's Sentry envelope to our one Sentry project, and nowhere else, so the route is never an open relay.
 * Null for any other path;
 * 404 while monitoring is off, like an unknown path.
 */
export async function handleMonitoringTunnel(
  request: Request,
  pathname: string,
  dsn: string = SENTRY_DSN,
  send: typeof fetch = fetch
): Promise<Response | null> {
  if (pathname !== MONITORING_TUNNEL_PATH) {
    return null;
  }
  const target = dsn ? sentryEnvelopeUrl(dsn) : null;
  if (!target) {
    return new Response('Not found', { status: 404 });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  }
  const declared = Number(request.headers.get('Content-Length') ?? 0);
  const body = declared > ENVELOPE_LIMIT ? null : await readCapped(request, ENVELOPE_LIMIT);
  if (!body) {
    return new Response('Too large', { status: 413 });
  }
  if (envelopeDsn(body) !== dsn) {
    return new Response('Unknown project', { status: 400 });
  }
  const answer = await send(target, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-sentry-envelope' },
    body,
  });
  /* The browser SDK reads only the status and rate-limit headers, so nothing else of Sentry's answer is passed on. */
  const headers = new Headers();
  for (const name of ['Retry-After', 'X-Sentry-Rate-Limits']) {
    const value = answer.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }
  return new Response(null, { status: answer.status, headers });
}

/* The body, read a chunk at a time and abandoned the moment it passes the limit, so a body that never declared its length cannot fill the isolate's memory first. */
async function readCapped(request: Request, limit: number): Promise<ArrayBuffer | null> {
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > limit) {
      await reader?.cancel();
      return null;
    }
    chunks.push(read.value);
  }
  const body = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.byteLength;
  }
  return body.buffer;
}

/* An envelope's first line is a JSON header naming the DSN it was made for. */
function envelopeDsn(body: ArrayBuffer): string | null {
  const bytes = new Uint8Array(body);
  const end = bytes.indexOf(10);
  try {
    const header: unknown = JSON.parse(new TextDecoder().decode(end === -1 ? bytes : bytes.subarray(0, end)));
    return header !== null && typeof header === 'object' && 'dsn' in header && typeof header.dsn === 'string'
      ? header.dsn
      : null;
  } catch {
    return null;
  }
}
