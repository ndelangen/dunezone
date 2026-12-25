# Fremen starting forces

Brain: Codex session. Wakes: 1. 61.3 s. Tool calls: 14, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Five at Sietch Tabr, four at False Wall South, one at False Wall West. Starting card drawn. Fremen ready.

## What it concluded

> Fremen setup complete. Five forces at Sietch Tabr, four at False Wall South, one at False Wall West, and ten in reserve. Starting card drawn, 3 spice confirmed. Ready for the storm.

## Tool calls

### `rulebook` {"query":"setup"}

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

## Dune: core rules › Harkonnen (#harkonnen)
Start with ten forces in Carthag, ten in reserves, ten spice and two Treachery Cards. Free revival is two forces.
Keep all four traitor cards dealt at setup, including your own leaders. You may reveal any qualifying opponent leader in your own battles. You may also reveal a traitor against your ally's opponent.
Your hand limit is eight. Whenever you buy a Treachery Card, draw another from the top of the deck for free if that would not exceed eight. Buying with seven cards fills the hand and gives no extra card. You must pass when full.
> **Advanced capture.** After a win, you … (more: read the section)
```
### `territories` {}

```
Arrakeen
Imperial basin
Old gap
Rim wall west
Habbanya erg
False wall west
The greater flat
Habbanya ridge flat
Cielago west
Wind pass
False wall south
Pasty mesa
The minor erg
Harg pass
Cielago north
Cielago east
South mesa
Shield wall
False wall east
Carthag
Arsunt
Gara kulon
Sihaya ridge
Hole in the rock
Tsimpo
Red chasm
Hagga basin
Basin
Plastic basin
Broken land
Tueks
Rock outcroppings
Bight of the cliff
Funeral plain
The great flat
Meridian
Cielago depression
Cielago south
Wind pass north
Polar sink
Tabr
Habbanya
```
### `rulebook` {"query":"Fremen start"}

```
## Dune: core rules › Starting positions and resources (#starting-forces)
| Faction | Starting position | Reserves | Spice | Free revival |
| --- | --- | --- | --- | --- |
| Atreides | 10 in Arrakeen | 10 | 10 | 2 |
| Bene Gesserit, Basic | 1 in Polar Sink | 19 | 5 | 1 |
| Emperor | None on Arrakis | 20 | 10 | 1 |
| Fremen | 10 divided between Sietch Tabr, False Wall South and False Wall West | 10 on the far side of Dune | 3 | 3 |
| Harkonnen | 10 in Carthag | 10 | 10 | 2 |
| Spacing Guild | 5 in Tuek's Sietch | 15 | 5 | 1 |
In the Advanced Game, Bene Gesserit places only one starting advisor in any territory after the Fremen placement. If alone, it immediately becomes a fighter. This replaces the Basic starting force in Polar Sink; it does not add a second force.
Advanced Emperor has fifteen ordinary forces and five Sardaukar; Advanced Fremen has seventeen ordinary forces and three Fedaykin. These are parts of the twenty-force supply.
The ten off-board Fremen forces are on the far side of Dune. Their reserve-placement rule replaces paid off-planet shipment.
The single starting advisor replaces the Basic force in Polar Sink. Alone in its chosen territory, it becomes a fighter.

## Dune: core rules › Storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Send fo… (more: read the section)
```
### `move_pieces` {"pieceId":"383be944-49e1-4a31-994e-2269f88ad777","count":4,"territory":"Tabr"}

```
OK: Moved 4 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"790e54e0-8a05-4eb5-9fca-fcd2bbfa451c","count":1,"territory":"Tabr"}

```
OK: Moved 1 × Fremen troop from off the board to Tabr. Fremen troop moved to Tabr.
```
### `move_pieces` {"pieceId":"383be944-49e1-4a31-994e-2269f88ad777","count":3,"territory":"False wall south"}

```
OK: Moved 3 × Fremen troops from off the board to False wall south. Fremen troops moved to False wall south.
```
### `move_pieces` {"pieceId":"790e54e0-8a05-4eb5-9fca-fcd2bbfa451c","count":1,"territory":"False wall south"}

```
OK: Moved 1 × Fremen troop from off the board to False wall south. Fremen troop moved to False wall south.
```
### `move_pieces` {"pieceId":"383be944-49e1-4a31-994e-2269f88ad777","count":1,"territory":"False wall west"}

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
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [7c185afa-654f-49ae-9e11-f929f9366970].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [9cf9a641-c609-4fe0-8c2a-524498a9b057].
- Leaders in hand: Stilgar [aa1969f5-9e4f-405c-a6c3-4bb8d92dda5f], Chani [4eebb6f3-9330-4b37-9b07-3ac36835221d], Otheym [010893db-b349-4f1f-8136-210b56510a62], Shaddout Mapes [a519d2ff-b077-4d80-9a82-68b366255226], Jamis [b5ec20e1-0b13-4664-8dd6-c98954b80baa].
- Fremen troops: 16 in all: 9 in off the board [383be944-49e1-4a31-994e-2269f88ad777], 4 in Tabr [split-58], 3 in False wall south [split-62]. "Off the board" is your reserve.
- Fremen troop: 4 in all: 1 in off the board [790e54e0-8a05-4eb5-9fca-fcd2bbfa451c], 1 in Tabr [split-60], 1 in False wall south [split-64], 1 in False wall west [split-66]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
False wall south:
  - [split-62] Fremen: 3 × Fremen troops (Normal troop)
  - [split-64] Fremen: 1 × Fremen troop (Fedaykin)
False wall west:
  - [split-66] Fremen: 1 × Fremen troop (Normal troop)
Tabr:
  - [split-58] Fremen: 4 × Fremen troops (Normal troop)
  - [split-60] Fremen: 1 × Fremen troop (Fedaykin)

Off the board:
- [3c1e4b2b-29fd-46ba-828c-84c31747b204] shared: 33 × Treachery Deck, face down
- [e8a30985-96b5-4401-b5e6-feb3c65db0be] shared: 29 × Spice Deck, face down
- [f3fbf9ce-12e9-41be-8590-f5f1a42ce2fc] shared: 12 × Nexus Deck, face down
- [76fad6ca-9aa8-4f7c-afdf-310ecdf09056] shared: 6 × Stronghold Deck, face down
- [ec146ef0-be10-494f-b5f9-3d7ff34bb087] shared: 14 × Leader Skill Deck, face down
- [3f00a019-2eaf-4f67-a9b6-a9e8c9fc129c] shared: 13 × Homeworld Deck, face down
- [d30a34d2-205a-4211-80fb-87ac0fee05a3] shared: 1 × Cheap Hero Traitor Card, face down
- [06fb6e6c-c7e1-42c1-95ed-d7fa2840c90d] shared: 6 × Storm Deck, face down
- [e3488ca2-7ce9-4687-8a1e-070f2671cf33] shared: 1 × Tleilaxu Tanks
- [60f4a6f8-5b6d-47ca-98db-5d654814ee9d] shared: 1 × Heighliners
- [ab674def-4633-4e06-8a73-3b05341c4394] shared: 1 × Spice Production
- [9c680888-5fc2-4bcf-83a4-62a27ec6c686] shared: 1 × Jacurutu Sietch
- [d7696b38-55cd-46fc-aacd-ee831abd6c55] shared: 1 × Shrine
- [4cccd810-84ee-471a-9c1b-9d0dc0d04dc5] shared: 1 × Ecological Testing Station
- [925d9746-c289-400d-b182-3d104a30986d] shared: 1 × Cistern
- [81024f10-8688-4d6b-80a6-fa3b5a573ed5] shared: 1 × Orgiz Processing Station
- [c5d9e5e7-cff1-4e4b-b401-56192afcc610] shared: 1 × Treachery Card Stash
- [27c9d3f4-727c-4703-b809-d31a0b92ba4b] shared: 1 × Spice Stash
- [320c5d6a-e535-483d-b9c1-080ec7129d05] shared: 1 × Ornithopter
- [887179b3-7332-4d37-9cda-e4c13f862322] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- Fremen troop moved to False wall west.
- 1 troop taken from Fremen troops.
- Fremen troop moved to False wall south.
- 1 troop taken from Fremen troops.
- Fremen troops moved to False wall south.
- 3 troops taken from Fremen troops.
- Fremen troop moved to Tabr.
- 1 troop taken from Fedaykin.

Recent chat:
[table] Emperor (Norbert): Fremen do setup
```
### `draw_card` {"deck":"treachery","count":1}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `note` {"text":"Hold Tabr. If the storm allows, use the southern force to threaten Tuek's and consider sending reserves to Habbanya for a third stronghold. One Fedaykin each at Tabr, False Wall South and in reserve. The lone scout at False Wall West is a regular."}

```
Noted.
```
### `set_ready` {"ready":true}

```
OK: Seat 2 is ready.
```
### `say` {"to":"table","text":"Five at Sietch Tabr, four at False Wall South, one at False Wall West. Starting card drawn. Fremen ready."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: seat-2 (you sit at seat-2).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: seat-2. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [7c185afa-654f-49ae-9e11-f929f9366970].
- Treachery cards: Baliset [0b64751b-9bba-49b1-a0f8-6a855445319f].
- Spice cards: none.
- Alliance card: Fremen alliance [9cf9a641-c609-4fe0-8c2a-524498a9b057].
- Leaders in hand: Stilgar [aa1969f5-9e4f-405c-a6c3-4bb8d92dda5f], Chani [4eebb6f3-9330-4b37-9b07-3ac36835221d], Otheym [010893db-b349-4f1f-8136-210b56510a62], Shaddout Mapes [a519d2ff-b077-4d80-9a82-68b366255226], Jamis [b5ec20e1-0b13-4664-8dd6-c98954b80baa].
- Fremen troops: 16 in all: 9 in off the board [383be944-49e1-4a31-994e-2269f88ad777], 4 in Tabr [split-58], 3 in False wall south [split-62]. "Off the board" is your reserve.
- Fremen troop: 4 in all: 1 in off the board [790e54e0-8a05-4eb5-9fca-fcd2bbfa451c], 1 in Tabr [split-60], 1 in False wall south [split-64], 1 in False wall west [split-66]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
False wall south:
  - [split-62] Fremen: 3 × Fremen troops (Normal troop)
  - [split-64] Fremen: 1 × Fremen troop (Fedaykin)
False wall west:
  - [split-66] Fremen: 1 × Fremen troop (Normal troop)
Tabr:
  - [split-58] Fremen: 4 × Fremen troops (Normal troop)
  - [split-60] Fremen: 1 × Fremen troop (Fedaykin)

Off the board:
- [3c1e4b2b-29fd-46ba-828c-84c31747b204] shared: 32 × Treachery deck, face down
- [e8a30985-96b5-4401-b5e6-feb3c65db0be] shared: 29 × Spice Deck, face down
- [f3fbf9ce-12e9-41be-8590-f5f1a42ce2fc] shared: 12 × Nexus Deck, face down
- [76fad6ca-9aa8-4f7c-afdf-310ecdf09056] shared: 6 × Stronghold Deck, face down
- [ec146ef0-be10-494f-b5f9-3d7ff34bb087] shared: 14 × Leader Skill Deck, face down
- [3f00a019-2eaf-4f67-a9b6-a9e8c9fc129c] shared: 13 × Homeworld Deck, face down
- [d30a34d2-205a-4211-80fb-87ac0fee05a3] shared: 1 × Cheap Hero Traitor Card, face down
- [06fb6e6c-c7e1-42c1-95ed-d7fa2840c90d] shared: 6 × Storm Deck, face down
- [e3488ca2-7ce9-4687-8a1e-070f2671cf33] shared: 1 × Tleilaxu Tanks
- [60f4a6f8-5b6d-47ca-98db-5d654814ee9d] shared: 1 × Heighliners
- [ab674def-4633-4e06-8a73-3b05341c4394] shared: 1 × Spice Production
- [9c680888-5fc2-4bcf-83a4-62a27ec6c686] shared: 1 × Jacurutu Sietch
- [d7696b38-55cd-46fc-aacd-ee831abd6c55] shared: 1 × Shrine
- [4cccd810-84ee-471a-9c1b-9d0dc0d04dc5] shared: 1 × Ecological Testing Station
- [925d9746-c289-400d-b182-3d104a30986d] shared: 1 × Cistern
- [81024f10-8688-4d6b-80a6-fa3b5a573ed5] shared: 1 × Orgiz Processing Station
- [c5d9e5e7-cff1-4e4b-b401-56192afcc610] shared: 1 × Treachery Card Stash
- [27c9d3f4-727c-4703-b809-d31a0b92ba4b] shared: 1 × Spice Stash
- [320c5d6a-e535-483d-b9c1-080ec7129d05] shared: 1 × Ornithopter
- [887179b3-7332-4d37-9cda-e4c13f862322] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- Seat 2 is ready.
- One card was dealt to Fremen.
- Fremen troop moved to False wall west.
- 1 troop taken from Fremen troops.
- Fremen troop moved to False wall south.
- 1 troop taken from Fremen troops.
- Fremen troops moved to False wall south.
- 3 troops taken from Fremen troops.

Recent chat:
[table] Emperor (Norbert): Fremen do setup
[table] Fremen (Alex): Five at Sietch Tabr, four at False Wall South, one at False Wall West. Starting card drawn. Fremen ready.
```

## Notes after the moment

- 2026-12-25T13:07 Hold Tabr. If the storm allows, use the southern force to threaten Tuek's and consider sending reserves to Habbanya for a third stronghold. One Fedaykin each at Tabr, False Wall South and in reserve. The lone scout at False Wall West is a regular.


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
Seat 1 is ready.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 2 is ready.
Seat 3 is ready.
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
- Traitor cards: Umman Kudu [7c185afa-654f-49ae-9e11-f929f9366970].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [9cf9a641-c609-4fe0-8c2a-524498a9b057].
- Leaders in hand: Stilgar [aa1969f5-9e4f-405c-a6c3-4bb8d92dda5f], Chani [4eebb6f3-9330-4b37-9b07-3ac36835221d], Otheym [010893db-b349-4f1f-8136-210b56510a62], Shaddout Mapes [a519d2ff-b077-4d80-9a82-68b366255226], Jamis [b5ec20e1-0b13-4664-8dd6-c98954b80baa].
- Normal troop: 17 in all: 17 in off the board [383be944-49e1-4a31-994e-2269f88ad777]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [790e54e0-8a05-4eb5-9fca-fcd2bbfa451c]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [3c1e4b2b-29fd-46ba-828c-84c31747b204] shared: 33 × Treachery Deck, face down
- [e8a30985-96b5-4401-b5e6-feb3c65db0be] shared: 29 × Spice Deck, face down
- [f3fbf9ce-12e9-41be-8590-f5f1a42ce2fc] shared: 12 × Nexus Deck, face down
- [76fad6ca-9aa8-4f7c-afdf-310ecdf09056] shared: 6 × Stronghold Deck, face down
- [ec146ef0-be10-494f-b5f9-3d7ff34bb087] shared: 14 × Leader Skill Deck, face down
- [3f00a019-2eaf-4f67-a9b6-a9e8c9fc129c] shared: 13 × Homeworld Deck, face down
- [d30a34d2-205a-4211-80fb-87ac0fee05a3] shared: 1 × Cheap Hero Traitor Card, face down
- [06fb6e6c-c7e1-42c1-95ed-d7fa2840c90d] shared: 6 × Storm Deck, face down
- [e3488ca2-7ce9-4687-8a1e-070f2671cf33] shared: 1 × Tleilaxu Tanks
- [60f4a6f8-5b6d-47ca-98db-5d654814ee9d] shared: 1 × Heighliners
- [ab674def-4633-4e06-8a73-3b05341c4394] shared: 1 × Spice Production
- [9c680888-5fc2-4bcf-83a4-62a27ec6c686] shared: 1 × Jacurutu Sietch
- [d7696b38-55cd-46fc-aacd-ee831abd6c55] shared: 1 × Shrine
- [4cccd810-84ee-471a-9c1b-9d0dc0d04dc5] shared: 1 × Ecological Testing Station
- [925d9746-c289-400d-b182-3d104a30986d] shared: 1 × Cistern
- [81024f10-8688-4d6b-80a6-fa3b5a573ed5] shared: 1 × Orgiz Processing Station
- [c5d9e5e7-cff1-4e4b-b401-56192afcc610] shared: 1 × Treachery Card Stash
- [27c9d3f4-727c-4703-b809-d31a0b92ba4b] shared: 1 × Spice Stash
- [320c5d6a-e535-483d-b9c1-080ec7129d05] shared: 1 × Ornithopter
- [887179b3-7332-4d37-9cda-e4c13f862322] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Norbert): Fremen do setup
```