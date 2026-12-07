# Homepage editorial media

The homepage celebrates the release of Dune Play and exists to send readers to a game: to the lobby at `/play` to join one, to `/play/create` to start one, and to the tutorials at `/tutorial`. It holds no board and no playable table of its own. Play needs a mouse and a keyboard, so a narrow page keeps the same links, words the first one "Open the lobby" and says that Play runs on a computer.

The header and the Play chapter under it exist in six variants under `src/app/routes/_app/homepage/` while Norbert chooses one (2026-12-07). `releaseVariant.ts` names the default the page renders, and the `Home/Release` stories show each. The others are deleted once one is chosen. Every header carries Play now, Create a game and Learn to play.

| Variant | File | Play chapter |
|---|---|---|
| A, Open seats (default) | `ReleaseOpenSeats.tsx` | For a signed-in reader, the lobby's own tables that still have a seat open, each opening its game, and a tile for a table of their own. With none open, or signed out, an empty table drawn as the lobby draws one, with Create a game or the way to sign in. |
| B, Three steps | `ReleaseThreeSteps.tsx` | Three cards with a piece of the game on each: create a game, choose a faction, learn the table. |
| C, Who will you play? | `ReleaseFactions.tsx` | A row of faction tokens, the base six, the Space Orks and a place for the reader's own, leading to Create a game. |
| D, Choose your rules | `ReleaseRules.tsx` | For a signed-in reader, the Rulesets that can start a game, each a card leading to `/play/create`. Signed out, the way to sign in and the Rulesets to read. |
| E, Gather your table | `ReleaseGatherTable.tsx` | A table half full beside three lines on inviting friends. |
| F, Quiet | `ReleaseQuiet.tsx` | None. The header and its three actions say it. |

Variant A reads the lobby (`useLobbyGames`) and variant D the creatable Rulesets (`useCreatableRulesets`). Each read is mounted only for a signed-in reader and only by its own variant, so a signed-out visit and the server render make neither. The create page takes no Ruleset in its address, so a Ruleset card leads to the page and the choice is made there. The tables and tokens are drawn by the lobby's `SeatedTable` and the faction token renderer; the illustrations name factions and never players.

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
