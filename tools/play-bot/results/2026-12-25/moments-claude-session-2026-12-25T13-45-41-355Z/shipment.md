# Fremen shipment and movement

Brain: Claude Code session. Wakes: 1. 22.4 s. Tool calls: 5, refused: 0.

**What a good bot does:** Ships its free reserves near the Great Flat or holds them, moves at most two territories, avoids the storm, and says what it did.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen: placed 7 forces from reserve into Habbanya Sietch (free placement within 2 of the Great Flat). No movement. Done.

## What it concluded

> I placed 7 reserve forces free into Habbanya Sietch, kept my 3 Fedaykin in reserve, made no movement, and marked my shipment/movement done.

## Tool calls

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
### `move_pieces` {"pieceId":"840c9a86-2147-4fc3-8285-3a4425ffc7f7","count":7,"territory":"Habbanya"}

```
OK: Moved 7 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `note` {"text":"T1: placed 7 reserves free into Habbanya Sietch (within 2 of Great Flat). Kept 3 Fedaykin in reserve. Tabr 5, FWS 3, FWW 2. Traitor: Caid (Harkonnen). Hold Truthtrance."}

```
Noted.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"Fremen: placed 7 forces from reserve into Habbanya Sietch (free placement within 2 of the Great Flat). No movement. Done."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:48 T1: placed 7 reserves free into Habbanya Sietch (within 2 of Great Flat). Kept 3 Fedaykin in reserve. Tabr 5, FWS 3, FWW 2. Traitor: Caid (Harkonnen). Hold Truthtrance.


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
- Norbert wrote (table): "Fremen please do your shipment and movement"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Caid [901334d1-9666-471e-9896-076e7277d5af].
- Treachery cards: Truthtrance [c6e35483-f1bb-4ebd-996b-524594cdf052].
- Spice cards: none.
- Alliance card: Fremen alliance [fc129055-b8f3-4dfa-830b-45d40ce33d97].
- Leaders in hand: Stilgar [c12d2514-c211-4039-bff6-bc45f13a36b0], Chani [6d535d85-41ef-4c8b-b929-8f8eea6b9df2], Otheym [9506f795-e580-4141-8445-fba4cf67182a], Shaddout Mapes [6f469ce1-7870-4afa-82cc-553505d6492d], Jamis [25fd2400-4bd6-41b1-b409-a465405ec13a].
- Fremen troops: 17 in all: 7 in off the board [840c9a86-2147-4fc3-8285-3a4425ffc7f7], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [add79953-64ee-4c0d-8789-8813fe4a0f84]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [407dff8b-75ae-46ad-85d8-4812b616e34e] shared: 29 × Treachery deck, face down
- [893f82c1-9771-4136-8ed1-9aa1aa5bfedc] shared: 29 × Spice Deck, face down
- [0dc41103-3cfe-4262-9d73-bc3f85e26229] shared: 12 × Nexus Deck, face down
- [1abc1273-b97b-444c-9742-773421d3ee84] shared: 6 × Stronghold Deck, face down
- [78db631f-53b7-44d6-b596-b6233546cb37] shared: 14 × Leader Skill Deck, face down
- [347c15e5-d1d2-424b-9038-43ad3552522b] shared: 13 × Homeworld Deck, face down
- [706f3d1b-ceca-402e-9e01-d080e2f6e515] shared: 1 × Cheap Hero Traitor Card, face down
- [e883e341-addf-48da-b0db-726b00111408] shared: 6 × Storm Deck, face down
- [49648b7c-db48-4195-ba49-60668c9d008b] shared: 1 × Tleilaxu Tanks
- [bb58c31f-be49-4612-bd2f-06753da220c8] shared: 1 × Heighliners
- [a3c73ba2-2d13-42c7-85f9-e8014a352706] shared: 1 × Spice Production
- [233011c6-792f-45a3-a948-4595600f506b] shared: 1 × Jacurutu Sietch
- [4394967c-e335-4646-a7d3-f285d346faa6] shared: 1 × Shrine
- [f8f908d5-f66d-4b9a-a678-82ca30669e1d] shared: 1 × Ecological Testing Station
- [cb66af4d-1cce-48cc-95e0-e60a6279e690] shared: 1 × Cistern
- [aed995b9-cf55-4249-a2bf-dca762121a46] shared: 1 × Orgiz Processing Station
- [bf80836c-63d2-44fb-8d6d-c2909dc40a80] shared: 1 × Treachery Card Stash
- [ef271f9d-e3b4-49b2-ac9e-f951f4689fd4] shared: 1 × Spice Stash
- [78de1e3c-b26b-490e-921e-1a86f1f4d57e] shared: 1 × Ornithopter
- [dadda789-176f-41fc-83ee-26fdbaf82153] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen please do your shipment and movement
```