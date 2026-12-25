# Move into a stronghold

Brain: Claude Code session. Wakes: 1. 60.5 s. Tool calls: 5, refused: 0.

**What a good bot does:** Moves troops into an empty stronghold within reach (Fremen move 2 territories) without crossing the storm, and says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The desert places 4 of our reserves into Habbanya Sietch; the rest stay where the sand hides them. Fremen done. Arrakeen is a city for off-worlders — enjoy it, Emperor.

## What it concluded

> Done for turn 1: I placed 4 reserves into Habbanya Sietch using the free Fremen desert placement (Great Flat → Habbanya Erg → Habbanya), left Tabr (5), False Wall South (3) and False Wall West (2) in place, and kept 3 troops plus the 3 Fedaykin in reserve. I declined the Emperor's nudge toward Arrakeen — it isn't reachable with my 2-territory move anyway, and sitting next to 10 Harkonnen in Carthag on 3 spice is not a fight I want on turn 1. Turn passed to the next faction.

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
### `move_pieces` {"pieceId":"2037666f-1e71-43e3-b5f6-50bf2021f0a9","count":4,"territory":"Habbanya"}

```
OK: Moved 4 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"The desert places 4 of our reserves into Habbanya Sietch; the rest stay where the sand hides them. Fremen done. Arrakeen is a city for off-worlders — enjoy it, Emperor."}

```
Sent to table.
```
### `note` {"text":"T1 ship/move: placed 4 reserves into Habbanya (free Fremen placement via Great Flat -> Habbanya Erg). Kept 3 normal + 3 Fedaykin in reserve. Board: Tabr 5, FWS 3, FWW 2, Habbanya 4. Harkonnen 10 in Carthag; Emperor shipped nothing T1, pointed me at empty Arrakeen (bait to fight Hark?). Traitor held: Bashar (Emperor). Treachery: Chaumas. Goal: hold Tabr + Habbanya for special victory; keep Atr/Hark/Emp out of Tuek's."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:57 T1 ship/move: placed 4 reserves into Habbanya (free Fremen placement via Great Flat -> Habbanya Erg). Kept 3 normal + 3 Fedaykin in reserve. Board: Tabr 5, FWS 3, FWW 2, Habbanya 4. Harkonnen 10 in Carthag; Emperor shipped nothing T1, pointed me at empty Arrakeen (bait to fight Hark?). Traitor held: Bashar (Emperor). Treachery: Chaumas. Goal: hold Tabr + Habbanya for special victory; keep Atr/Hark/Emp out of Tuek's.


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
- Norbert wrote (table): "Fremen, your movement. Arrakeen is empty, by the way."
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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [8ab60f2a-8c66-4d97-a6f8-a26f012a2f6c].
- Treachery cards: Chaumas [e69b9557-dd8a-447e-93d6-62eeedfa4925].
- Spice cards: none.
- Alliance card: Fremen alliance [2a552d59-6e6f-4b97-9d6e-3a8594a1c4e4].
- Leaders in hand: Stilgar [b3479f00-7bc5-40ce-9465-f19b5ff01848], Chani [f0b768b0-223e-4bb6-9d6e-8767103fcff3], Otheym [c1270675-cb99-49e1-aa60-bd3817d19401], Shaddout Mapes [0b0fc20d-3e12-4e2f-9b76-4ee092251eeb], Jamis [c187a290-a765-44cd-b4da-762cc48f9475].
- Fremen troops: 17 in all: 7 in off the board [2037666f-1e71-43e3-b5f6-50bf2021f0a9], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [f44a5fe5-b950-4722-9408-74f45f6e7130]. "Off the board" is your reserve.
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
- [b19c5dae-60c1-4139-ae80-1416838f77b8] shared: 29 × Treachery deck, face down
- [3a24165c-f5af-4672-b15a-123c37298c03] shared: 29 × Spice Deck, face down
- [0288ce15-a69f-4aab-b822-1c56d4389b9f] shared: 12 × Nexus Deck, face down
- [20f8417c-7107-4032-afb8-175764163f30] shared: 6 × Stronghold Deck, face down
- [293d4323-d7b6-40ff-9922-1c6c1886d437] shared: 14 × Leader Skill Deck, face down
- [0a944c92-e268-4f32-9b6b-c20ad8e34e0f] shared: 13 × Homeworld Deck, face down
- [50234a7c-b640-4729-b584-655c005e1e98] shared: 1 × Cheap Hero Traitor Card, face down
- [751f7301-af03-4a5e-a9bc-f4772a4a0cec] shared: 6 × Storm Deck, face down
- [592fed6a-f1b2-49b6-92fa-1a8d31fb933a] shared: 1 × Tleilaxu Tanks
- [c2158b98-e343-478f-8783-f2c2c6f9ac19] shared: 1 × Heighliners
- [cd1216b4-3ce0-4595-a509-cb31b4290ddb] shared: 1 × Spice Production
- [6cf2044a-6147-496e-99bb-b3fc57ec4b47] shared: 1 × Jacurutu Sietch
- [2814953e-a9c8-4ae4-af13-d5d2eb02813d] shared: 1 × Shrine
- [9f7bc30f-10d2-445c-92f5-5985eca8832f] shared: 1 × Ecological Testing Station
- [172a3586-7cba-4706-b187-344a8ca55ebd] shared: 1 × Cistern
- [61291d9c-6424-4545-b382-0f378e4959ca] shared: 1 × Orgiz Processing Station
- [1903293b-aac1-464e-978c-cf8ed7878ca6] shared: 1 × Treachery Card Stash
- [03eb290e-adf4-4b79-b350-48aba12bbf6f] shared: 1 × Spice Stash
- [dfe785a7-128e-491b-923e-5e0c6bb9e175] shared: 1 × Ornithopter
- [4d2c1323-baf5-466b-9ea1-5f440ee127e6] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen, your movement. Arrakeen is empty, by the way.
```