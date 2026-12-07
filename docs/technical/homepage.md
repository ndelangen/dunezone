# Homepage editorial media

The homepage celebrates the release of Dune Play and exists to send readers to a game: to the lobby at `/play` to join one, to `/play/create` to start one, and to the tutorials at `/tutorial`. It holds no board and no playable table of its own. Play needs a mouse and a keyboard, so a narrow page keeps the same links, words the first one "Open the lobby" and says that Play runs on a computer.

The header reads "Dune Play is here", "Make Dune yours" and "Play the Dune board game online in your browser with homebrew." It carries Play now, Create a game and Learn to play.

The Play chapter under it, "Every faction can take a seat.", is a row of faction tokens on a shallow arc: the base six, the Space Orks and a dashed place for the reader's own faction, which leads to `/factions/create`. Its actions are Create a game and Explore factions. A narrow page sets the tokens in two level rows of four. Both are local functions in `src/app/routes/_app/index.tsx`, with their styles in `index.module.css`. They read nothing from the backend, so a signed-in and a signed-out visit and the server render are the same. The tokens are drawn by the faction token renderer; the row names factions and never players. The base six are drawn from `src/app/routes/_app/baseFactionTokens.ts`, a copy of their tokens in `content/gf9/base-factions.json`, the data the published base factions were made from. A test keeps the copy in step with that file, not with the published factions in the database, so an edit to a published base faction's token needs the copy updated by hand. The story fixtures' background presets are older and flatter, and the homepage must not use them for the base factions.

The composition lives in `src/app/routes/_app/index.tsx`. The portrait list, troop list, published cards and community faction are editorial selections. Replace these references as stronger community examples arrive; they do not require a backend query.

The four sources in `media/web/homepage/` came from the approved homepage E prototype at commit `f64caa3c0c9`:

- `board.png`: a 3000 by 1420 capture of the development board, with six faction tokens on the table and no controls. The page no longer shows it; it stays as a source of the social preview.
- `cover.jpg`, `map.jpg`, `factions.jpg`: pages from the demonstration Arrakis field guide Rulebook created during the homepage design work. The page identifies them as demonstration pages, without implying a published community Rulebook.

`bun run generate:images` produces the web variants. The `web/homepage` image rule preserves transparency and the board's 3000-pixel detail.

The three published cards credit their creators beside the images. The Space Orks examples credit BigDave and describe the faction as a work in progress. The Group alliance card is an illustration made for the invitation, not a saved community Asset.

Arrival animations run once as each chapter enters view. The shared motion preference disables arrivals and hover movement. Content remains visible when IntersectionObserver is unavailable.

## Social preview

`media/web/homepage-social-play.jpg` is the approved 1200 by 630 social composition. It combines the header's desert artwork, the development board, two demonstration Rulebook pages and the Nela, Koraun and Varda Nereth portraits. The homepage's fonts and emblem supply the words and identity.

The existing image pipeline produces `/web/homepage-social-play-large.jpg` at its native dimensions. The route supplies canonical, Open Graph and Twitter metadata, including the image description, JPEG type and dimensions. The exact `/` path uses anonymous server rendering, so crawlers receive those tags, the headings, the chapter copy and its links without running JavaScript. The artwork and anything that depends on the signed-in viewer still start in the browser, so the server and the first browser render agree. It uses the existing release-scoped HTML cache and makes no metadata query. Other routes keep their existing delivery behavior.

The media index describes the current composition as announcing Dune Play as coming soon, so it needs a reviewed replacement now that Play is released; the route's image description no longer says so.

The image is a static editorial export, not a request-time capture. When its announcement changes, replace the source with a newly reviewed composition and use a new filename so shared-link image caches can refresh.
