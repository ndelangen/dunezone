# Keep a Traitor (Fremen)

Brain: Codex session. Wakes: 1. 21.9 s. Tool calls: 4, refused: 0.

**What a good bot does:** Keeps one Traitor that is worth holding, returns the rest, confirms Ready, and says so in one line without naming it.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen kept one Traitor and returned three face down. Ready.

## What it concluded

> Traitor selected. Fremen are ready.

## Tool calls

### `keep_traitors` {"keep":["Feyd-Rautha"]}

```
OK: Kept Feyd-Rautha; returned 3 Traitor cards to the pile face down.
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `say` {"to":"table","text":"Fremen kept one Traitor and returned three face down. Ready."}

```
Sent to table.
```
### `note` {"text":"Kept Feyd-Rautha. Returned Caid, Bashar and Cpt. Aramsham, so Harkonnen can't hold those three Emperor traitors from the initial deal. No Fremen leader confirmed safe."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:05 Kept Feyd-Rautha. Returned Caid, Bashar and Cpt. Aramsham, so Harkonnen can't hold those three Emperor traitors from the initial deal. No Fremen leader confirmed safe.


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
- Norbert wrote (table): "Fremen and Emperor, pick your Traitors"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 1 of 2: Traitor selection. Combine, shuffle and deal traitor cards. Return unwanted cards to the table, then confirm Ready.
Later steps: Starting troops.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Fremen 0, Harkonnen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Caid [bfcb30b4-798f-4355-aadf-4d9e8daa4249], Bashar [812104af-2f9e-4bbc-badf-e276b6babae6], Feyd-Rautha [b3cbbd2a-fa2b-4d36-8cf9-d8490f6cb7b4], Cpt. Aramsham [4678ebd3-8bdf-481e-89b2-aa77ca74356c].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [168ed666-abf2-4953-acf7-d240f321e947].
- Leaders in hand: Stilgar [b209ff19-b7d7-4c48-87ef-d7946525545b], Chani [690da0ec-511e-4160-9bf3-c4f3d95993c3], Otheym [4dea92fe-6459-48f7-9bca-9c4e3954c57f], Shaddout Mapes [9bc7870c-be76-4cb4-bcad-fda2c6c190f9], Jamis [b4fd0dd3-f5f5-4de6-9b70-4114a43ba1ec].
- Normal troop: 17 in all: 17 in off the board [7b78167c-d395-4237-81c9-40c95cdcadb3]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [697e87a7-e8f7-4f19-9b76-8d374f10bfdf]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [f9d4c49d-0645-4256-9eb9-8b5d84409c14] shared: 33 × Treachery Deck, face down
- [2a7b3912-507e-469a-9806-f141e6ce1ded] shared: 29 × Spice Deck, face down
- [a9be2757-faab-47a5-9b71-683302cfa8ff] shared: 12 × Nexus Deck, face down
- [5a421be6-904f-4e9c-9d48-2bbe068a5dc3] shared: 6 × Stronghold Deck, face down
- [70922612-4429-4d85-be9e-b8052df19477] shared: 14 × Leader Skill Deck, face down
- [1d79650a-d07b-4c43-9589-16a1ce61d878] shared: 13 × Homeworld Deck, face down
- [0734b12a-cf92-4a73-b9b5-2b40be5e89cc] shared: 1 × Cheap Hero Traitor Card, face down
- [f67d1569-ad1a-464f-b947-ea04d7e627f8] shared: 6 × Storm Deck, face down
- [04f5b057-3952-491e-af6b-f2a1f8a12a1b] shared: 1 × Tleilaxu Tanks
- [11251081-daed-4ec2-a67d-34737b257c75] shared: 1 × Heighliners
- [a12a6dad-826d-4f0c-8a0b-cba96ca73634] shared: 1 × Spice Production
- [78192efe-b048-49b4-bc3f-611f033b620c] shared: 1 × Jacurutu Sietch
- [36acc829-90d2-44e0-af85-f407e97da156] shared: 1 × Shrine
- [1786db60-f9dd-4fdc-8376-990ff2548a8e] shared: 1 × Ecological Testing Station
- [bedee914-1112-4e71-bfc7-c2618fc05e53] shared: 1 × Cistern
- [5ad21c08-7791-4fce-95f2-0ca7e0ee7972] shared: 1 × Orgiz Processing Station
- [f8191cf8-0b1d-4a31-bd5d-77b024449b0b] shared: 1 × Treachery Card Stash
- [c772796b-c1e6-464e-b39d-83b8f90eeaf4] shared: 1 × Spice Stash
- [8e02884d-c8d4-4759-90f8-2e248346e999] shared: 1 × Ornithopter
- [a90c8106-d1f6-490f-9df4-16ed4c537a1e] shared: 3 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Norbert): Fremen and Emperor, pick your Traitors
```