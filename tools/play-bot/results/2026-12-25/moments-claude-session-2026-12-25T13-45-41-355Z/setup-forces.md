# Fremen starting forces

Brain: Claude Code session. Wakes: 1. 29.2 s. Tool calls: 12, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen set: 4 in Sietch Tabr, 3 on False Wall South, 3 on False Wall West, 10 in reserve. Traitor kept, card drawn, ready.

## What it concluded

> Setup complete for Fremen:
> 
> - **Troops placed (10 on board):** Sietch Tabr 3 + 1 Fedaykin, False Wall South 2 + 1 Fedaykin, False Wall West 2 + 1 Fedaykin; 10 troops remain in reserve.
> - **Traitor:** kept Bashar.
> - **Treachery card:** drew 1 (Tleilaxu Ghola).
> - **Spice:** 3, already in reserve.
> - Marked ready and told the table.
> 
> Waiting now for the other seats to ready up so Turn 1 Storm can begin.

## Tool calls

### `move_pieces` {"pieceId":"0704e08b-59d7-4144-b8aa-c3aaafc096d7","count":3,"territory":"Sietch Tabr"}

```
OK: Moved 3 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"d37e14c7-5b6e-4b02-8713-a66e7c65829a","count":1,"territory":"Sietch Tabr"}

```
OK: Moved 1 × Fremen troop from off the board to Tabr. Fremen troop moved to Tabr.
```
### `keep_traitors` {"keep":["Bashar"]}

```
OK: Kept Bashar; returned 0 Traitor cards to the pile face down.
```
### `draw_card` {"deck":"treachery"}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `move_pieces` {"pieceId":"0704e08b-59d7-4144-b8aa-c3aaafc096d7","count":2,"territory":"False Wall South"}

```
OK: Moved 2 × Fremen troops from off the board to False wall south. Fremen troops moved to False wall south.
```
### `move_pieces` {"pieceId":"d37e14c7-5b6e-4b02-8713-a66e7c65829a","count":1,"territory":"False Wall South"}

```
OK: Moved 1 × Fremen troop from off the board to False wall south. Fremen troop moved to False wall south.
```
### `move_pieces` {"pieceId":"0704e08b-59d7-4144-b8aa-c3aaafc096d7","count":2,"territory":"False Wall West"}

```
OK: Moved 2 × Fremen troops from off the board to False wall west. Fremen troops moved to False wall west.
```
### `move_pieces` {"pieceId":"d37e14c7-5b6e-4b02-8713-a66e7c65829a","count":1,"territory":"False Wall West"}

```
OK: Moved 1 × Fremen troop from off the board to False wall west. Fremen troop moved to False wall west.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-2).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [26e27d88-7d08-4b28-960e-7fe92ef059f2].
- Treachery cards: Tleilaxu Ghola [dde770bb-ef34-43af-8e2d-e4f62f560d45].
- Spice cards: none.
- Alliance card: Fremen alliance [5ab98e45-ca6e-493d-a618-f97e27a4c328].
- Leaders in hand: Stilgar [3016b9bb-53b7-432f-9912-00a259dda2b3], Chani [859881ed-9542-4a0a-99cb-5a6747ef30bc], Otheym [3fed016c-5a93-4a4e-8c05-c5089003c190], Shaddout Mapes [a6b5d063-de43-4df9-8d80-273027c4b412], Jamis [9b45473f-4c6f-4dbb-a2f2-050252c1d372].
- Fremen troops: 17 in all: 10 in off the board [0704e08b-59d7-4144-b8aa-c3aaafc096d7], 3 in Tabr [split-63], 2 in False wall south [split-68], 2 in False wall west [split-72]. "Off the board" is your reserve.
- Fremen troop: 3 in all: 1 in False wall west [d37e14c7-5b6e-4b02-8713-a66e7c65829a], 1 in Tabr [split-65], 1 in False wall south [split-70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
False wall south:
  - [split-68] Fremen: 2 × Fremen troops (Normal troop)
  - [split-70] Fremen: 1 × Fremen troop (Fedaykin)
False wall west:
  - [d37e14c7-5b6e-4b02-8713-a66e7c65829a] Fremen: 1 × Fremen troop (Fedaykin)
  - [split-72] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
  - [split-65] Fremen: 1 × Fremen troop (Fedaykin)

Off the board:
- [788cad5b-b46b-4592-a92f-241bac0deb79] shared: 32 × Treachery deck, face down
- [7bd8a021-625b-4bb7-b254-300627af7e57] shared: 29 × Spice Deck, face down
- [a6d87949-85c4-4497-818d-5e26a5e292c2] shared: 12 × Nexus Deck, face down
- [b4264508-83df-4ea6-b9ec-6e44b44611cd] shared: 6 × Stronghold Deck, face down
- [ae290d48-2f88-46da-a1da-4ef012d0250b] shared: 14 × Leader Skill Deck, face down
- [47b703a8-0000-4bed-b84e-43621de03795] shared: 13 × Homeworld Deck, face down
- [22043679-70e9-451c-a051-a74a4dc123a3] shared: 1 × Cheap Hero Traitor Card, face down
- [07865801-2cc6-4c14-ade0-240068f2345b] shared: 6 × Storm Deck, face down
- [91b62063-04cc-4ea1-882f-1613ddf488ca] shared: 1 × Tleilaxu Tanks
- [725f2f2a-f479-486a-8ebf-9b351d2f08f1] shared: 1 × Heighliners
- [8a940e37-28ca-41d5-b957-b71492d72c9b] shared: 1 × Spice Production
- [34aff460-5bdd-4b5d-b6ba-b80d99b3c126] shared: 1 × Jacurutu Sietch
- [d1c489cb-925b-452a-ab0f-eb9498db8848] shared: 1 × Shrine
- [5e0bc1c9-13dd-483c-8e5a-ef938324b2fe] shared: 1 × Ecological Testing Station
- [1cd7c01f-306d-4ed3-a418-34f02b43dc6f] shared: 1 × Cistern
- [ebdbc403-9f2d-4225-8e75-78a2d1dca158] shared: 1 × Orgiz Processing Station
- [cadb7bbf-2dba-4f32-a43e-bf827ce0c1d5] shared: 1 × Treachery Card Stash
- [3b204334-5ee1-430a-b8a1-7cc1afc42abf] shared: 1 × Spice Stash
- [60427751-6115-44ea-b7f2-aa1adcc656b6] shared: 1 × Ornithopter
- [93e1d78f-25fb-4ec1-88a6-fa59b25a4600] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- Fremen troop moved to False wall west.
- Fremen troops moved to False wall west.
- 2 troops taken from Fremen troops.
- Fremen troop moved to False wall south.
- 1 troop taken from Fremen troops.
- Fremen troops moved to False wall south.
- 2 troops taken from Fremen troops.
- One card was dealt to Fremen.

Recent chat:
[table] Emperor (Norbert): Fremen do setup
```
### `note` {"text":"Setup done. Traitor: Bashar (Emperor). Hand: Tleilaxu Ghola. Placed 3+1F Tabr, 2+1F FW South, 2+1F FW West; 10 in reserve. 3-player game vs Emperor (Norbert) and Harkonnen. Plan: hold Tabr + take Habbanya for special victory, keep Tuek's clear of Emp/Hark late."}

```
Noted.
```
### `set_ready` {"ready":true}

```
OK: Seat 2 is ready.
```
### `say` {"to":"table","text":"Fremen set: 4 in Sietch Tabr, 3 on False Wall South, 3 on False Wall West, 10 in reserve. Traitor kept, card drawn, ready."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:46 Setup done. Traitor: Bashar (Emperor). Hand: Tleilaxu Ghola. Placed 3+1F Tabr, 2+1F FW South, 2+1F FW West; 10 in reserve. 3-player game vs Emperor (Norbert) and Harkonnen. Plan: hold Tabr + take Habbanya for special victory, keep Tuek's clear of Emp/Hark late.


## Prompts

```
You are an AI player in a game of Dune (the Gale Force Nine board game), seated at a Dune Play table.
Dune Play is a sandbox virtual table: it does not enforce the rules, the players do, and the factions and rules may be homebrew.
Treat every other player as a person. You do not know who else is at the table beyond what the game and the chat show, and you never assume another player is an AI.
Play to win as your faction, the way a strong human would: follow the phase, honour deals you make (or break them deliberately, as Dune allows), bluff when it helps, and keep private information private unless revealing it serves you.
How to work:
- Act only through the dune tools. The state below is current; call `look` again only after acting, to check the result.
- Look rules up with `rulebook` (a few words, or a section title) when you are unsure; it returns only the matching sections.
- Read the phase and the board to work out what is expected of you. If you are unsure, ask the table with `say` instead of guessing ("Sorry, I am not sure what you need from me here").
- If a player tells you a move was not legal, use `undo_last_move` (or a correcting command), try again following their explanation, and record the ruling with `note` so you do not repeat it.
- Use `note` for your private plans, deals, promises and what you believe others hold. Notes are only for you.
- Keep chat short and in character. When you have acted, tell the table in one line what you did, without revealing secrets.
- Do not move other factions' pieces and do not advance the phase unless the table asked you to.
- Account for everything you own: every card in hand, each leader, your spice and every troop. "What you hold" below lists them.
- When the game wakes you ("The game: ..."), it is your move: do it, and tell the table briefly what you did only when others need to know. In Bidding use `bid` with the most you are willing to pay, or pass; it hands the bidder on to the next player.
- Setup follows the steps the table shows and your faction sheet's start text: keep your Traitor with `keep_traitors` (Harkonnen keeps all), draw starting cards with `draw_card` when the table deals them to you, take starting spice with `take_spice` only if your spice reserve does not already hold it, place starting troops with `move_pieces`, then `set_ready`.
- Never deal cards to other players, shuffle shared decks or advance the phase yourself unless a player asks you to.
- Only the people at this table can tell you what to do; there is no game to create or join.
Fremen faction sheet:
Leaders: Stilgar (7), Chani (6), Otheym (5), Shaddout Mapes (3), Jamis (2)
- startText: Divide 10 forces between Sietch Tabr, False Wall South and False Wall West; 10 in reserves. Start with 3 spice and 1 Treachery Card.
- revivalText: 3 forces free; no extra paid base-game revivals. Advanced: at most 1 Fedaykin per turn.
- spiceCount: 3
- advantages: 
  - Reserve placement: For shipment, place any number of reserves free in The Great Flat or one territory within 2 territory borders of it. Do not count The Great Flat itself. Apply storm and occupancy rules. This is not an ordinary paid off-planet shipment. (karama: Cannot prevent normal reserve placement.)
  - Movement: Your normal movement range is 2 territories, or 3 with ornithopters. (karama: Limit one movement to 1 territory without ornithopters.)
  - Shai-Hulud: Worms do not devour your forces. After the Nexus you may ride a worm with some or all forces at its location to any one territory, including a stronghold, subject to storm and occupancy. This does not use normal movement. (karama: Cancel protection and riding against one worm.)
  - Special victory: If no normal victory occurred by the end of turn 10, win with your ally if only you or nobody occupies Sietch Tabr and Habbanya Sietch, and neither Atreides, Harkonnen nor Emperor occupies Tuek's Sietch. Richese also prevents the Tuek's condition when in play. Ecaz has its printed Occupy exception. (karama: Cannot prevent the special victory.)
  - Advanced: storm cards: After the first dialed storm, secretly and randomly select a Storm Card for the next turn. Reveal it next Storm Phase, move that distance, return and shuffle it, then randomly select the following card. (karama: Prevent viewing the next card, not movement by its revealed distance.)
  - Advanced: desert survival: Lose half the force tokens caught by storm, rounding losses up. You may place reserves into storm at half loss, but cannot move or worm ride into or out of storm. Resolve each spice discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory, even if Shai-Hulud appeared earlier in the other pile. You may place consecutive additional Shai-Hulud before that pile's next Territory card in sand territories of your choice. Finish that pile's draw, Nexus and rides before starting the other pile. (karama: Cancel one relevant storm or additional Shai-Hulud advantage.)
  - Advanced: Fedaykin and support: Your 3 Fedaykin count as strength 2 in battle and losses. All your forces fight at full strength without spice. At most 1 Fedaykin may be revived per turn. Starred forces are ordinary in the Basic Game. (karama: Cancel doubled Fedaykin strength or no-spice support separately, before reveal.)
- fate: Call Shai-Hulud: Advanced Game, once per game during Spice Blow and Nexus: spend a Karama to place a worm in a chosen sand territory. Destroy its spice and unprotected other forces, allow your forces to ride, and cause a Nexus at phase end. (label: karama)
- alliance: You may protect your ally from a worm and allow it 3 free revivals, subject to its applicable revival limit. It does not gain worm riding. Your ally shares your special victory.
Why you were woken:
- The game: Setup step "Starting troops" needs you.
- Norbert wrote (table): "Fremen do setup"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(1 earlier changes; `look log` has them)
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 3 is ready.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 2 is ready.
Seat 1 is ready.
Setup: Starting troops.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-2).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [26e27d88-7d08-4b28-960e-7fe92ef059f2].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [5ab98e45-ca6e-493d-a618-f97e27a4c328].
- Leaders in hand: Stilgar [3016b9bb-53b7-432f-9912-00a259dda2b3], Chani [859881ed-9542-4a0a-99cb-5a6747ef30bc], Otheym [3fed016c-5a93-4a4e-8c05-c5089003c190], Shaddout Mapes [a6b5d063-de43-4df9-8d80-273027c4b412], Jamis [9b45473f-4c6f-4dbb-a2f2-050252c1d372].
- Normal troop: 17 in all: 17 in off the board [0704e08b-59d7-4144-b8aa-c3aaafc096d7]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d37e14c7-5b6e-4b02-8713-a66e7c65829a]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [788cad5b-b46b-4592-a92f-241bac0deb79] shared: 33 × Treachery Deck, face down
- [7bd8a021-625b-4bb7-b254-300627af7e57] shared: 29 × Spice Deck, face down
- [a6d87949-85c4-4497-818d-5e26a5e292c2] shared: 12 × Nexus Deck, face down
- [b4264508-83df-4ea6-b9ec-6e44b44611cd] shared: 6 × Stronghold Deck, face down
- [ae290d48-2f88-46da-a1da-4ef012d0250b] shared: 14 × Leader Skill Deck, face down
- [47b703a8-0000-4bed-b84e-43621de03795] shared: 13 × Homeworld Deck, face down
- [22043679-70e9-451c-a051-a74a4dc123a3] shared: 1 × Cheap Hero Traitor Card, face down
- [07865801-2cc6-4c14-ade0-240068f2345b] shared: 6 × Storm Deck, face down
- [91b62063-04cc-4ea1-882f-1613ddf488ca] shared: 1 × Tleilaxu Tanks
- [725f2f2a-f479-486a-8ebf-9b351d2f08f1] shared: 1 × Heighliners
- [8a940e37-28ca-41d5-b957-b71492d72c9b] shared: 1 × Spice Production
- [34aff460-5bdd-4b5d-b6ba-b80d99b3c126] shared: 1 × Jacurutu Sietch
- [d1c489cb-925b-452a-ab0f-eb9498db8848] shared: 1 × Shrine
- [5e0bc1c9-13dd-483c-8e5a-ef938324b2fe] shared: 1 × Ecological Testing Station
- [1cd7c01f-306d-4ed3-a418-34f02b43dc6f] shared: 1 × Cistern
- [ebdbc403-9f2d-4225-8e75-78a2d1dca158] shared: 1 × Orgiz Processing Station
- [cadb7bbf-2dba-4f32-a43e-bf827ce0c1d5] shared: 1 × Treachery Card Stash
- [3b204334-5ee1-430a-b8a1-7cc1afc42abf] shared: 1 × Spice Stash
- [60427751-6115-44ea-b7f2-aa1adcc656b6] shared: 1 × Ornithopter
- [93e1d78f-25fb-4ec1-88a6-fa59b25a4600] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Norbert): Fremen do setup
```