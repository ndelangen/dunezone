# Fremen starting forces

Brain: Codex session. Wakes: 1. 46.0 s. Tool calls: 12, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen ready. We placed 4 at Sietch Tabr, 5 at False Wall South and 1 at False Wall West, and drew our starting card.

## What it concluded

> Fremen setup complete. Ten troops deployed, ten in reserve, and one starting Treachery card drawn. Ready for Turn 1.

## Tool calls

### `rulebook` {"query":"setup treachery"}

```
## Dune: core rules › Set up the game (#setup)
- Put all spice in the Spice Bank. Shuffle the Spice and Treachery decks separately and place them face down beside the board. Leave room for discards.
- Choose factions by agreement or a random method, such as drawing faction names from a bag. Players may agree to swap.
- Place each player marker in the circle nearest that player's shield and seat. The circles determine storm order. Bene Gesserit now secretly writes down one other faction and a turn number, keeping the record hidden.
- Remove traitor cards for factions not playing. Shuffle and deal four to each player. Each normally chooses one and returns the other three face down to the bottom of the Traitor Deck. Harkonnen keeps all four. A player may keep a card for their own leader to protect that leader from selection by another player.
- Give each faction its starting spice and place its starting forces as described below. Put its remaining forces in reserves.
- Deal one Treachery Card to each faction, except Harkonnen receives two. Keep hands secret. Expansion setup can alter this dealing procedure.
- Place the turn counter at 1. Resolve the first storm using the special first-turn procedure.
If using Leader Skills, that module moves the starting Treachery deal before traitor selection. Ixians, Tleilaxu, Ecaz and Moritani also have setup instructions; follow the appropriate expansion book when they are in play.
Follow the steps in order. Faction setup and selected modules can change particular steps. The table on the next page gives starting forces, spice and revival allowances.
Atreides starts with 10 forces in Arrakeen; Harkonnen starts with 10 in Carthag. These two cities provide ornithopters.
Normally keep one of the four cards dealt. Harkonnen keeps all four. Return unchosen cards, including your own leaders, to the deck.

## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, t… (more: read the section)
```
### `rulebook` {"query":"False Wall South"}

```
## Dune: core rules › Check the whole route (#shipment-route)
Ordinary forces cannot ship into, enter, leave or cross a sector under the storm. Clear sectors elsewhere in that territory remain usable. Imperial Basin's protection from storm losses does not permit movement through a stormed sector.
The red shaded sector is the storm. Clear endpoints do not make the crossing legal.
Blocked: Carthag → Imperial Basin → False Wall East
The blue path avoids the storm: Arsunt, Polar Sink, then False Wall East. Legal with ornithopters.
0 Carthag → 1 Arsunt → 2 Polar Sink → 3 False Wall East
> Carthag supplies ornithopters. The detour uses three territories and goes through the Polar Sink, which is never in storm. You cannot combine groups separated by the storm.

## Dune: core rules › Family Atomics (#family-atomics)
After turn one, play during a Storm Phase before the storm actually moves. You need at least one qualifying force on the Shield Wall or in a territory adjacent to it. Storm between your force's sector and the Shield Wall prevents the connection, but a force or the wall itself being under storm does not by itself prohibit the card.
Destroy every force on the Shield Wall and remove the card from the game. Place the Destroyed Shield Wall marker. Arrakeen, Carthag and Imperial Basin lose their protection from storm for the rest of the game. Shield Wall remains rock and can be entered normally.
You may wait until storm distance is known, then play before movement. The current storm sector is not retroactively hit; vulnerable sectors it moves into are affected. Weather Control and Family Atomics can be played in either order, resolving each in the order played.
Advanced Bene Gesserit advisors do not qualify as forces enabling Family Atomics.
May be played after the distance is known. Remove the card from the game after use.

## Dune: core rules › Starting positions and resources (#starting-forces)
| Faction | Starting position | Reserves | Spice | Free revival |
| --- | --- | --- | --- | --- |
| Atreides | 10 in Arrakeen | 10 | 10 | 2 |
| Bene Gesserit, Basic | 1 in Polar Sink | 19 | 5 | 1 |
| Emperor | None on Arrakis | 20 | 10 | 1 |
| Fremen | 10 divided between Sietch Tabr, False Wall South and False Wall West | 10 on the far side of Dune | 3 | 3 |
| Harkonnen | 10 in Carthag | 10 | 10 | 2 |
| Spacing Guild | 5 in Tuek's Sietch | 15 | 5 | 1 |
In the Advanced Game, Bene Gesserit places only one starting advisor in any territory after the Fremen placement. If alone, it immediately becomes a fighter. This replaces the Basic starting force in Polar S… (more: read the section)
```
### `move_pieces` {"pieceId":"22cc0101-676f-475b-bd59-a86b07d6996d","count":4,"territory":"Sietch Tabr"}

```
OK: Moved 4 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"22cc0101-676f-475b-bd59-a86b07d6996d","count":3,"territory":"False Wall South"}

```
OK: Moved 3 × Fremen troops from off the board to False wall south. Fremen troops moved to False wall south.
```
### `move_pieces` {"pieceId":"2062ea65-b668-4b16-9c39-c26f308872ec","count":2,"territory":"False Wall South"}

```
OK: Moved 2 × Fremen troops from off the board to False wall south. Fremen troops moved to False wall south.
```
### `move_pieces` {"pieceId":"22cc0101-676f-475b-bd59-a86b07d6996d","count":1,"territory":"False Wall West"}

```
OK: Moved 1 × Fremen troop from off the board to False wall west. Fremen troop moved to False wall west.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Fremen 0, Emperor 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [626e19fd-9f73-4ce0-a85c-bb7c1c54ca1a].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [168fcacc-06d8-44fa-b04d-4c3125f31a68].
- Leaders in hand: Stilgar [aec50d8f-b616-4732-b325-159acca20900], Chani [ba166fe8-b7fc-4193-9191-7dc1bf36295b], Otheym [596a19f6-07d4-4e4e-8d58-46e4a9956c05], Shaddout Mapes [de0bbaa0-b991-493d-9c39-770c200fc373], Jamis [dff5e86a-1812-4d6c-9dbc-0430f363fc82].
- Fremen troops: 18 in all: 9 in off the board [22cc0101-676f-475b-bd59-a86b07d6996d], 4 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall south [split-70]. "Off the board" is your reserve.
- Fremen troop: 2 in all: 1 in off the board [2062ea65-b668-4b16-9c39-c26f308872ec], 1 in False wall west [split-72]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
  - [split-70] Fremen: 2 × Fremen troops (Fedaykin)
False wall west:
  - [split-72] Fremen: 1 × Fremen troop (Normal troop)
Tabr:
  - [split-66] Fremen: 4 × Fremen troops (Normal troop)

Off the board:
- [5f0700a3-ea3d-4976-abec-68ca2eba3032] shared: 33 × Treachery Deck, face down
- [b8b78376-1c0b-48be-a7cc-f39fbe614618] shared: 29 × Spice Deck, face down
- [ae99ed02-6ac2-4f4d-aaa4-8620877c1340] shared: 12 × Nexus Deck, face down
- [a6de7d01-93ab-41e6-a641-3c0ad4f4ff81] shared: 6 × Stronghold Deck, face down
- [92cdff7c-cac9-4079-95ee-370ae1f18b2a] shared: 14 × Leader Skill Deck, face down
- [19de8cea-b4ca-49aa-a4ac-da1045a519d6] shared: 13 × Homeworld Deck, face down
- [a874064b-a772-49b5-a766-96b9ffb407a1] shared: 1 × Cheap Hero Traitor Card, face down
- [ade7b3e4-283a-4850-8ca0-aa349e212b58] shared: 6 × Storm Deck, face down
- [9dcd7b62-f7a3-4a24-8e62-3d778574377a] shared: 1 × Tleilaxu Tanks
- [0c1e9852-d15c-4b00-91f9-1883f6345e9e] shared: 1 × Heighliners
- [4991d188-1060-470d-b397-a39f28258d5b] shared: 1 × Spice Production
- [471da20e-051c-45f4-a0da-75117587c2fb] shared: 1 × Jacurutu Sietch
- [3aee0877-8615-4908-8535-c3d0a263de58] shared: 1 × Shrine
- [a5d0ba37-279d-406b-bd37-492a30676df3] shared: 1 × Ecological Testing Station
- [46e37d71-6d6c-4494-9ab4-129d30d6bd84] shared: 1 × Cistern
- [8bdd2e93-e723-42f4-8372-1b109f215dfd] shared: 1 × Orgiz Processing Station
- [102e038f-d0c0-4031-987f-b9724b2725f7] shared: 1 × Treachery Card Stash
- [55f431d3-4768-44d3-a8ba-57948c801078] shared: 1 × Spice Stash
- [5164dc9e-4496-4c51-8b73-34bb9e8a1336] shared: 1 × Ornithopter
- [13f2bb87-2f1b-45a0-85c8-4766202bea07] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Fremen troop moved to False wall west.
- 1 troop taken from Fremen troops.
- Fremen troops moved to False wall south.
- 2 troops taken from Fedaykin.
- Fremen troops moved to False wall south.
- 3 troops taken from Fremen troops.
- Fremen troops moved to Tabr.
- 4 troops taken from Normal troop.

Recent chat:
[table] Emperor (Norbert): Fremen do setup
```
### `draw_card` {"deck":"treachery","count":1}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: seat-3 (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: seat-3. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Fremen 1, Emperor 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [626e19fd-9f73-4ce0-a85c-bb7c1c54ca1a].
- Treachery cards: Snooper [67990b58-1063-4cdb-8ac3-f6460629a4c6].
- Spice cards: none.
- Alliance card: Fremen alliance [168fcacc-06d8-44fa-b04d-4c3125f31a68].
- Leaders in hand: Stilgar [aec50d8f-b616-4732-b325-159acca20900], Chani [ba166fe8-b7fc-4193-9191-7dc1bf36295b], Otheym [596a19f6-07d4-4e4e-8d58-46e4a9956c05], Shaddout Mapes [de0bbaa0-b991-493d-9c39-770c200fc373], Jamis [dff5e86a-1812-4d6c-9dbc-0430f363fc82].
- Fremen troops: 18 in all: 9 in off the board [22cc0101-676f-475b-bd59-a86b07d6996d], 4 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall south [split-70]. "Off the board" is your reserve.
- Fremen troop: 2 in all: 1 in off the board [2062ea65-b668-4b16-9c39-c26f308872ec], 1 in False wall west [split-72]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
  - [split-70] Fremen: 2 × Fremen troops (Fedaykin)
False wall west:
  - [split-72] Fremen: 1 × Fremen troop (Normal troop)
Tabr:
  - [split-66] Fremen: 4 × Fremen troops (Normal troop)

Off the board:
- [5f0700a3-ea3d-4976-abec-68ca2eba3032] shared: 32 × Treachery deck, face down
- [b8b78376-1c0b-48be-a7cc-f39fbe614618] shared: 29 × Spice Deck, face down
- [ae99ed02-6ac2-4f4d-aaa4-8620877c1340] shared: 12 × Nexus Deck, face down
- [a6de7d01-93ab-41e6-a641-3c0ad4f4ff81] shared: 6 × Stronghold Deck, face down
- [92cdff7c-cac9-4079-95ee-370ae1f18b2a] shared: 14 × Leader Skill Deck, face down
- [19de8cea-b4ca-49aa-a4ac-da1045a519d6] shared: 13 × Homeworld Deck, face down
- [a874064b-a772-49b5-a766-96b9ffb407a1] shared: 1 × Cheap Hero Traitor Card, face down
- [ade7b3e4-283a-4850-8ca0-aa349e212b58] shared: 6 × Storm Deck, face down
- [9dcd7b62-f7a3-4a24-8e62-3d778574377a] shared: 1 × Tleilaxu Tanks
- [0c1e9852-d15c-4b00-91f9-1883f6345e9e] shared: 1 × Heighliners
- [4991d188-1060-470d-b397-a39f28258d5b] shared: 1 × Spice Production
- [471da20e-051c-45f4-a0da-75117587c2fb] shared: 1 × Jacurutu Sietch
- [3aee0877-8615-4908-8535-c3d0a263de58] shared: 1 × Shrine
- [a5d0ba37-279d-406b-bd37-492a30676df3] shared: 1 × Ecological Testing Station
- [46e37d71-6d6c-4494-9ab4-129d30d6bd84] shared: 1 × Cistern
- [8bdd2e93-e723-42f4-8372-1b109f215dfd] shared: 1 × Orgiz Processing Station
- [102e038f-d0c0-4031-987f-b9724b2725f7] shared: 1 × Treachery Card Stash
- [55f431d3-4768-44d3-a8ba-57948c801078] shared: 1 × Spice Stash
- [5164dc9e-4496-4c51-8b73-34bb9e8a1336] shared: 1 × Ornithopter
- [13f2bb87-2f1b-45a0-85c8-4766202bea07] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Seat 3 is ready.
- One card was dealt to Fremen.
- Fremen troop moved to False wall west.
- 1 troop taken from Fremen troops.
- Fremen troops moved to False wall south.
- 2 troops taken from Fedaykin.
- Fremen troops moved to False wall south.
- 3 troops taken from Fremen troops.

Recent chat:
[table] Emperor (Norbert): Fremen do setup
```
### `say` {"to":"table","text":"Fremen ready. We placed 4 at Sietch Tabr, 5 at False Wall South and 1 at False Wall West, and drew our starting card."}

```
Sent to table.
```
### `note` {"text":"Reserve IDs: 22cc0101-676f-475b-bd59-a86b07d6996d = 9 regulars; 2062ea65-b668-4b16-9c39-c26f308872ec = 1 Fedaykin. South has 3 regulars and 2 Fedaykin. Look for an opening at Habbanya or Tuek’s while holding Tabr. Burseg is our traitor against Emperor."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:05 Reserve IDs: 22cc0101-676f-475b-bd59-a86b07d6996d = 9 regulars; 2062ea65-b668-4b16-9c39-c26f308872ec = 1 Fedaykin. South has 3 regulars and 2 Fedaykin. Look for an opening at Habbanya or Tuek’s while holding Tabr. Burseg is our traitor against Emperor.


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
Seat 2 is ready.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 3 is ready.
Seat 1 is ready.
Setup: Starting troops.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Fremen 0, Emperor 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [626e19fd-9f73-4ce0-a85c-bb7c1c54ca1a].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [168fcacc-06d8-44fa-b04d-4c3125f31a68].
- Leaders in hand: Stilgar [aec50d8f-b616-4732-b325-159acca20900], Chani [ba166fe8-b7fc-4193-9191-7dc1bf36295b], Otheym [596a19f6-07d4-4e4e-8d58-46e4a9956c05], Shaddout Mapes [de0bbaa0-b991-493d-9c39-770c200fc373], Jamis [dff5e86a-1812-4d6c-9dbc-0430f363fc82].
- Normal troop: 17 in all: 17 in off the board [22cc0101-676f-475b-bd59-a86b07d6996d]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [2062ea65-b668-4b16-9c39-c26f308872ec]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [5f0700a3-ea3d-4976-abec-68ca2eba3032] shared: 33 × Treachery Deck, face down
- [b8b78376-1c0b-48be-a7cc-f39fbe614618] shared: 29 × Spice Deck, face down
- [ae99ed02-6ac2-4f4d-aaa4-8620877c1340] shared: 12 × Nexus Deck, face down
- [a6de7d01-93ab-41e6-a641-3c0ad4f4ff81] shared: 6 × Stronghold Deck, face down
- [92cdff7c-cac9-4079-95ee-370ae1f18b2a] shared: 14 × Leader Skill Deck, face down
- [19de8cea-b4ca-49aa-a4ac-da1045a519d6] shared: 13 × Homeworld Deck, face down
- [a874064b-a772-49b5-a766-96b9ffb407a1] shared: 1 × Cheap Hero Traitor Card, face down
- [ade7b3e4-283a-4850-8ca0-aa349e212b58] shared: 6 × Storm Deck, face down
- [9dcd7b62-f7a3-4a24-8e62-3d778574377a] shared: 1 × Tleilaxu Tanks
- [0c1e9852-d15c-4b00-91f9-1883f6345e9e] shared: 1 × Heighliners
- [4991d188-1060-470d-b397-a39f28258d5b] shared: 1 × Spice Production
- [471da20e-051c-45f4-a0da-75117587c2fb] shared: 1 × Jacurutu Sietch
- [3aee0877-8615-4908-8535-c3d0a263de58] shared: 1 × Shrine
- [a5d0ba37-279d-406b-bd37-492a30676df3] shared: 1 × Ecological Testing Station
- [46e37d71-6d6c-4494-9ab4-129d30d6bd84] shared: 1 × Cistern
- [8bdd2e93-e723-42f4-8372-1b109f215dfd] shared: 1 × Orgiz Processing Station
- [102e038f-d0c0-4031-987f-b9724b2725f7] shared: 1 × Treachery Card Stash
- [55f431d3-4768-44d3-a8ba-57948c801078] shared: 1 × Spice Stash
- [5164dc9e-4496-4c51-8b73-34bb9e8a1336] shared: 1 × Ornithopter
- [13f2bb87-2f1b-45a0-85c8-4766202bea07] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen do setup
```