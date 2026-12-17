export {};

declare const self: ServiceWorkerGlobalScope;

type StaticRoute = { condition: { urlPattern: URLPattern }; source: 'fetch-event' | 'network' };
type RoutingInstallEvent = ExtendableEvent & { addRoutes?: (routes: StaticRoute[]) => Promise<void> };

/*
 * Slows image requests for the stories that show a published image loading and arriving, since a story cannot slow a network it does not own.
 * `/__story-images/held/<name>` never answers, and `/__story-images/after/<ms>/<name>` answers after that many milliseconds with a plain square SVG.
 * `/__story-images/fail-once/<name>` answers its first request with a 503 and every later one with the SVG, for a story that shows recovery.
 * `@sb/storyImages` registers this worker and names its URLs.
 */

self.addEventListener('install', (event: RoutingInstallEvent) => {
  /*
   * Where the browser offers static routes, only this worker's own paths reach its fetch handler, and every other request goes straight to the network.
   * The worker controls the page for the rest of a test session, so without these routes every later story's requests would pass through it.
   * Elsewhere every request reaches the handler, which answers only its own paths and leaves the rest to the network.
   */
  const routes = event.addRoutes?.([
    { condition: { urlPattern: new URLPattern({ pathname: '/__story-images/*' }) }, source: 'fetch-event' },
    { condition: { urlPattern: new URLPattern({}) }, source: 'network' },
  ]);
  event.waitUntil(Promise.resolve(routes).catch(() => undefined));
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/* A page loaded past the worker, as a hard reload is, asks to be claimed. */
self.addEventListener('message', (event) => {
  if (event.data === 'claim') {
    event.waitUntil(self.clients.claim());
  }
});

const ARTWORK =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">' +
  '<circle cx="300" cy="300" r="300" fill="#4b4c0d"/>' +
  '<circle cx="300" cy="300" r="285" fill="none" stroke="#e3dbb3" stroke-width="8"/>' +
  '<circle cx="300" cy="300" r="150" fill="#e3dbb3"/>' +
  '</svg>';

/* The fail-once paths that have already failed, kept for the worker's life, so each render gives its image its own name. */
const failedOnce = new Set<string>();

self.addEventListener('fetch', (event) => {
  const { pathname } = new URL(event.request.url);
  if (pathname.startsWith('/__story-images/fail-once/')) {
    const first = !failedOnce.has(pathname);
    failedOnce.add(pathname);
    event.respondWith(
      first
        ? new Response(null, { status: 503 })
        : new Response(ARTWORK, { headers: { 'content-type': 'image/svg+xml' } })
    );
    return;
  }
  if (pathname.startsWith('/__story-images/held/')) {
    event.respondWith(new Promise<Response>(() => {}));
    return;
  }
  const after = /^\/__story-images\/after\/(\d+)\//.exec(pathname);
  if (after) {
    event.respondWith(
      new Promise((resolve) => {
        setTimeout(
          () => resolve(new Response(ARTWORK, { headers: { 'content-type': 'image/svg+xml' } })),
          Number(after[1])
        );
      })
    );
  }
});
