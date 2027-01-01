# Public page discovery

`/robots.txt` advertises `https://dune.zone/sitemap.xml`. The index links to the landing pages,
individual sitemaps for factions, rulesets, Rulebooks, FAQ questions, ruleset FAQ directories,
profiles, Groups and videos, and one sitemap per live Asset type. Each uses absolute production URLs.
The index omits planned types, editors and pages that require sign-in.

The database scan requests up to 200 records per batch with a two-megabyte target.
Only paths, dates and optional public images leave the database. Factions and supported assets
are public regardless of ownership, Group membership or missing artwork. A new visibility rule
must narrow this query before introducing private content.

## Which pages enter search

The following pages remain available by link. While excluded, their HTML carries a `noindex`
robots tag and their sitemap omits them. Crawlers can still fetch the page to read the tag.

- A new profile enters search with its first active Group membership, live faction, FAQ question
  or answer visible on the profile. The sitemap checks activity totals for up to 100 profiles
  in one batch. For members with only Group or FAQ activity it checks the same records as the
  profile, stopping at the first live Group or ruleset. Memberships in deleted Groups and
  contributions under deleted rulesets do not qualify. Deleted and merged profiles stay out.
- The [production test ruleset](https://dune.zone/rulesets/test) identifies itself as a test
  fixture. Its Rulebooks, FAQ directory and questions follow its exclusion. The
  [fixture check](../../src/shared/searchEligibility.ts) uses its permanent public ID. If this
  ruleset becomes playable, remove its ID from that check. Before adding another ID, verify the
  published ruleset's purpose. A name or slug containing "test" proves nothing about its use.
- A Rulebook needs a live ruleset and a published Edition. A new Rulebook starts with a blank
  Edition. Both the reader and sitemap compare the Edition's stored Contents hash with the
  untouched editor template. Publishing changed Contents makes the new Edition eligible. Saving
  a draft leaves search unchanged. An older Edition without a matching hash stays eligible.
- A ruleset's FAQ directory enters `sitemap-ruleset-faq.xml` with its first question.
  The sitemap reads the same counts as the directory in one batch. Individual questions
  stay in `sitemap-faq.xml` while their ruleset remains live and eligible.

- A video's page enters search once an admin has reviewed the video, since anyone signed in can
  post one. It leaves while a viewer's flag waits for an answer. An address that names no listed
  video returns 404. The videos page, its four category pages and the channels page are landing
  pages, listed from [`videoPages.ts`](../../src/shared/videos/videoPages.ts). Each category page is
  its own canonical at `/videos?category=`; a language, source or order on top is a filter variant.

FAQ questions have no deleted state and Groups have no index on theirs. Both scans run in
creation order and skip unavailable records. Groups and FAQ directories carry no modification date.

Discovery does not use the catalogue's capped listing and does not change its search, navigation
or projection. Existing server-rendered catalogue links let crawlers discover visible entries;
the sitemaps cover records beyond those initial listings. Catalogue pagination remains owned by
[Database-backed catalogue pagination](https://github.com/ndelangen/dunezone/issues/416).

Each sitemap has an independent five-minute Cloudflare cache, keyed by application release.
Queries and cookies in the incoming URL do not change the XML. Cache hits make no database calls.
The index and landing-page sitemap never query the database. GET and HEAD share cached bytes.
The browser-facing cache policy remains `no-store`, as for public HTML.

## Bounds and failure behavior

One collection sitemap may contain at most 50,000 URLs and eight megabytes of entry XML. A scan
also stops after 500 batches or 30 seconds. A database page may end early at its byte bound;
the next cursor continues from that point. A stalled cursor, failed read or exceeded bound returns
503 with a five-minute retry hint. Partial XML is never served or cached. These are capacity
limits, not silent result caps. Growth beyond them requires subdividing that collection's sitemap.
There is no background job, saved snapshot or new storage product.

The scan is live rather than a database snapshot. Concurrent changes can appear on a later cache
refresh. Rulesets and profiles scan in name order, so a rename during a scan can repeat or skip that
one URL until the next refresh. This follows the map's accepted lag tolerance. Last-modified values use the record's
`updated_at`, never the sitemap generation time. Invalid dates are omitted, and landing pages have
no invented modification time. Dates describe edits to the record, not changes to linked artwork.

## Canonical and indexing rules

- Public detail pages name their current slug URL as canonical. Asset URLs include their type.
- The browser-only shell names no page: no canonical, `og:url` or description. Pages served from it
  take only their title, once JavaScript runs, and stay out of the sitemap until they are
  server-rendered.
- The browser-only shell carries `<meta name="robots" content="noindex">`, added when the release is
  assembled in `scripts/lib/publisher-assets.ts`. Sign-in, editors and Play use this shell.
  A browser-only page that should appear in search needs a public server-rendered version.
- HTTP requests for public pages redirect to HTTPS. The Worker serves the site icon at
  `/favicon.ico` using `/dune-zone-favicon.svg`. Unknown paths and missing files return 404.
- Search, filter and sort variants retain their working browser URLs. The Worker answers them with
  the browser shell, which says `noindex`, instead of a server render
  ([query strings](public-response-cache.md#query-strings)); once rendered in a browser they point
  to the unfiltered catalogue as canonical. They are not listed separately in sitemaps.
- A rename moves the public address, and the old address answers with a 301 to the current one
  (with any other query the render does not read, apart from tracking parameters, the browser shell
  answers instead and moves to it).
  This covers factions, assets (including a type conversion), Groups, Rulesets, Rulebooks, profiles,
  and the Rulebook and FAQ pages below a renamed Ruleset; see
  [former addresses](slug-allocation.md#former-addresses). Deleted records and unknown public
  descendants return 404. Five-minute HTML and sitemap caches may briefly retain the old response,
  as already accepted for public delivery.
- Social PNGs and publisher health diagnostics carry
  `X-Robots-Tag: noindex`. Social URLs still return PNG bytes, including for social-platform fetches.
- An Asset's detail page writes its own published face into the server HTML as its main image, and
  its sitemap entry names that face with Google's image extension (`<image:image>`), by the same
  href the page draws. A bundle, and a deck wearing a preset or another deck's cardback, name none.
  Published images carry no `noindex`.
- Faction sheet PDFs carry no `noindex` and are titled after their faction. The latest Rulebook
  HTML and newest ready PDF follow the same starter and fixture rules as the reader. Each format
  uses its own ready Edition. Numbered HTML files, earlier PDFs and PDFs whose standing cannot
  be checked carry `X-Robots-Tag: noindex`. These files stay available by link.
- Sitemap responses carry XML content types and `X-Robots-Tag: noindex`. Unknown sitemap names
  return 404 instead of the application shell. Unsupported methods return 405.

Google treats sitemaps as discovery hints, not an indexing guarantee. Its
[sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
requires absolute URLs, XML escaping and bounded files, and recommends accurate modification dates.
The [canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
supports canonical links and consistent sitemap URLs for duplicate variants. Neither mechanism
promises rankings or a date when a page will enter search results.
