# Application content security policy

The publisher serves application documents in two ways. Static Assets serves the browser shell for
login, editors and Play. `handleApplicationRequest` serves public TanStack HTML from a release-scoped
edge cache. Both use `applicationContentSecurityPolicy` in `workers/publisher/application-security.ts`.
Published Rulebook HTML and standalone SVG illustrations retain their separate, script-free policies.
Storybook has its own deployment and policy.

## Resource inventory

| Resource | Source and reason |
| --- | --- |
| JavaScript | Same-origin content-hashed bundles plus the Cloudflare Web Analytics beacon from `https://static.cloudflareinsights.com`. The beacon was observed in the live browser, injected at the edge rather than by application code. |
| Analytics connection | `https://cloudflareinsights.com`, as required by Cloudflare Web Analytics. |
| Inline startup | TanStack hydration and stream cleanup, plus the layout's motion script. The server HTML declares the app's dark scheme. JSON-LD is emitted as script content too. |
| Convex HTTP and WebSocket | The exact deployment origin from `VITE_CONVEX_URL` for the static build and `CONVEX_CLOUD_BASE_URL` for SSR, including the regional hostname. Production uses `https://exuberant-finch-263.eu-west-1.convex.cloud` and its `wss:` counterpart. |
| Play sockets | Same-origin `/__play/` routes. The policy also names the document's WebSocket origin explicitly because browser support for WebSockets under `'self'` varies. The static shell names `wss://dune.zone`. |
| Artwork, published sheets, imported images | Same-origin `/m/`, `/image/`, `/web/`, `/published/` and `/user-images/`. Editors also use `data:` and `blob:` images for previews and textures. |
| Profile avatars | Any HTTPS origin, as allowed by the existing profile URL validator. This includes provider avatars and user-selected URLs, so an image-host allowlist would change the product contract. |
| Fonts | Bundled Fontsource CSS, local `/font/` files and bundled font assets. `data:` fonts remain permitted. |
| Video | Same-origin header video, plus `blob:` media. Blog and video-page YouTube players load only after a click, inside `https://www.youtube-nocookie.com` frames, and a video page's Twitch recording likewise inside `https://player.twitch.tv`. Video thumbnails and the pictures of listed channels are copies on our own image storage, so the videos pages request nothing from YouTube or Twitch before that click. Their own subresources are governed by the frame's policy. |
| Frames | Same-origin faction sheet previews use `srcdoc`; YouTube and Twitch use the origins above. |
| Styles | Local stylesheets and inline Mantine variables, React style attributes, print styles and WebGL overlays. Inline styles remain permitted. |
| Workers | Same-origin only. The bidding keyword worker receives a separate response policy permitting same-origin scripts, model reads and WebAssembly compilation. Its pinned engine runs locally without JavaScript evaluation. The Convex Storybook worker is confined to Storybook, outside this deployment. |
| Authentication | Convex actions use the deployment above. `/auth/signin/` and `/auth/callback/` proxy OAuth server-side. Provider redirects are top-level navigation, not browser script or connection sources. |
| Publisher capture | `/publisher-capture.html` and its bundles are served from the publisher's workers.dev origin, with same-origin snapshot reads. Static Assets applies the same policy. |

External anchor destinations, including Discord, GitHub and BoardGameGeek, do not need script or
connection permission. OAuth providers likewise need no script permission. JavaScript `eval` remains blocked. The bidding listener is the only production browser worker that compiles WebAssembly. `handleBundleAssetRequest` grants `wasm-unsafe-eval` only on its stored, content-hashed worker script response. The page and all other bundles keep the application policy.

## Inline scripts and caching

Assembly normalizes the SPA shell's volatile hydration timestamp, then hashes its inline script text after HTML parsing normalizes line endings and NULL characters. `_headers` is a template populated with those hashes and the configured Convex origin. A missing
backend URL fails assembly. The completed header must fit Cloudflare's 2,000-character line limit.

A public SSR cache miss generates a random render nonce. An anonymous request carries it to the
server's router, which supplies it to TanStack's script machinery. The cache stores that HTML and the
render nonce in a private response header. On every delivery, including a cache hit, HTMLRewriter
replaces only matching script/style nonce attributes and the router's nonce metadata with a fresh
random nonce, then removes the private header. It never grants a nonce to an unmarked script or a
script carrying another value. The body stays streamed, and the edge cache keeps its existing TTL.

Scripts cannot use inline event handlers or `eval`. Forms submit only to this origin. `object-src`,
`base-uri` and frame-ancestor protections remain in force. This reduces script injection paths; it
does not make arbitrary JavaScript execution safe. In particular, HTTPS avatar images remain an
external request channel if an attacker already controls script execution.

## Verification

`scripts/application-security.browser.test.ts` exercises native HTMLRewriter, the real edge cache and
Chromium. It checks trusted nonce and hash startup, fresh nonces on cache hits, same-origin scripts,
the configured backend, and blocked injected scripts, event handlers, `eval` and foreign connections.
`bun run scripts/verify-application-runtime-local.ts` provisions the isolated rehearsal that checks nonces on executable scripts in assembled public responses and
compares cached HTML after normalizing only its delivery nonce. Publisher assembly tests cover the
static hash and connection policy.
The capture contract regression serves its fixtures with the assembled CSP, so publisher scripts,
fonts, SVG references, images and PDF capture run under the policy shipped to production.

Cloudflare's [Static Assets headers documentation](https://developers.cloudflare.com/workers/static-assets/headers/)
explains why Worker responses need their own headers. Cloudflare lists the [Web Analytics CSP sources](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/content-security-policies/). The browser semantics are described in the
[script-src reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src).
