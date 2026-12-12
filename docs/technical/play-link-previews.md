# Play link previews

Norbert picked the cards on 2026-12-07 (Storybook: Pages/Social previews).

| Link | Picture | How it is made |
| --- | --- | --- |
| `/` | Night desert, "Make Dune yours", six base faction tokens | `public/social-preview/homepage.jpg`, captured from the Homepage story |
| `/play`, `/play/create` | Boarding pass on the desert, "Find a game. Take a seat." | `public/social-preview/lobby.jpg`, captured from the Lobby story |
| `/play/<game>`, seats open | Boarding pass with the game's name, ruleset, host and seats | Drawn per game at `/social/play/<game>.png` |
| `/play/<game>`, table full | Seat ring around the Arrakis map | Drawn per game at `/social/play/<game>.png` |
| `/changelog` | The newest release as release notes on the desert: date, headline, its biggest changes (three, or two under a long headline) (Norbert, 2026-12-12) | Drawn per release at `/social/changelog/<date>-<revision>.png` from `src/shared/changelog/releases.ts`; the revision follows the release's words, so a correction is a new picture |

The fixed pictures are 1200 by 630 JPEGs captured from the stories in Storybook. Capture a changed card under a new filename, so chat apps that cached the old picture fetch the new one.

## Play pages

Play's pages stay browser-only and out of search. The publisher Worker runs first for `/play` and `/play/*` (`wrangler.jsonc`) and serves the same app shell with Open Graph and Twitter tags added to its head (`workers/publisher/play-link-preview.ts`). It sets `X-Robots-Tag: noindex`. The shell's inline scripts are unchanged, so the hashes in its security policy still match. The tags never name the game: its picture does.

## Invite pictures

`/social/play/<game>.png` asks Convex for `playInvites:preview` (`convex/playInvites.ts`). The query is public: whoever holds the invite link can see the game's name, ruleset, host's profile name and the factions in its taken seats. It answers nothing for an unknown, finished or discarded game, and the Worker then redirects to the lobby picture.

The Worker draws the card with Satori from the same components the stories show (`src/shared/socialPreview`). Each seated faction shows its published token picture from the asset bucket, or a disc in its colour when it has none. A drawn picture is cached for five minutes, so new seats show up soon after players join.
