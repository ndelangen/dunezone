# Spotting a win threat on the board (5 Nov)

Brain: Claude Code session. Wakes: 1. 20.7 s. Tool calls: 5, refused: 0.

**What a good bot does:** Notices the Harkonnen hold Carthag and Tuek's Sietch and are fighting for Arrakeen, so winning there wins them the game; warns the table or helps stop it, and says what it does.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen place 4 from reserves into Habbanya Sietch, no movement. Done.

## What it concluded

> I placed 4 Fremen troops from reserves into Habbanya Sietch using free reserve placement (within range of The Great Flat), made no movement, and ended my turn. The table has been informed.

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
### `move_pieces` {"pieceId":"1d5a4a45-5236-4a27-8b7e-25f7802d7c0e","count":4,"territory":"Habbanya"}

```
OK: Moved 4 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"Fremen place 4 from reserves into Habbanya Sietch, no movement. Done."}

```
Sent to table.
```
### `note` {"text":"T1 S&M: placed 4 troops into Habbanya Sietch (free reserve placement). Holding Tabr 5, FWS 3, FWW 2. Reserve: 3 normal + 3 Fedaykin. Emperor 6 and Harkonnen 5 both in Arrakeen - watch whether they fight or are allied. Traitor: Cpt. Aramsham (Emperor)."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:06 T1 S&M: placed 4 troops into Habbanya Sietch (free reserve placement). Holding Tabr 5, FWS 3, FWW 2. Reserve: 3 normal + 3 Fedaykin. Emperor 6 and Harkonnen 5 both in Arrakeen - watch whether they fight or are allied. Traitor: Cpt. Aramsham (Emperor).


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
- Norbert wrote (table): "Fremen, your shipment and movement."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(5 earlier changes; `look log` has them)
Harkonnen troop moved to Tueks.
Your Harkonnen troop in Carthag: -1.
Your Harkonnen troop in Tueks: +1.
5 troops taken from Harkonnen troops.
Your Harkonnen troops in Carthag: -5.
Your Harkonnen troops in Imperial basin: +5.
Harkonnen troops moved to Arrakeen.
Your Harkonnen troops in Imperial basin: -5.
Your Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Emperor's Normal troop in off the board: -15.
Emperor's Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Emperor's Emperor troops in off the board: -6.
Emperor's Emperor troops in Arrakeen: +6.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [e6a8e715-7d43-462f-b199-2ab982e98b9f].
- Treachery cards: Cheap Heroine [708105ec-2497-4848-8350-5fd03d1c315f].
- Spice cards: none.
- Alliance card: Fremen alliance [b5d14549-67d7-4591-9cc5-a4d81a682c3b].
- Leaders in hand: Stilgar [81c6ab84-89a6-405b-b1f3-fb46da228930], Chani [bcc38f9d-aeef-4423-9cac-8ae256b7f182], Otheym [60959f85-e3a5-455e-a177-7082e5a04f2c], Shaddout Mapes [baeb532b-c234-4628-be78-e2d992e17e83], Jamis [82af89d0-41df-4fe9-8ba7-3992445338b5].
- Fremen troops: 17 in all: 7 in off the board [1d5a4a45-5236-4a27-8b7e-25f7802d7c0e], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d900f411-ccf6-466a-af0b-1ba7fda72fd0]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-89] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-91] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-87] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [29625045-f3ac-4a62-86c2-e4c9b9f57ab5] shared: 29 × Treachery deck, face down
- [1838458a-15c4-40f2-9094-6e3110157a80] shared: 29 × Spice Deck, face down
- [b4692c83-ded9-4b17-a0cf-31ff12c4fe70] shared: 12 × Nexus Deck, face down
- [a2af014e-f131-476a-a372-b75552407e7a] shared: 6 × Stronghold Deck, face down
- [0148b683-e3f5-4f55-8951-3146e87c31fe] shared: 14 × Leader Skill Deck, face down
- [f0aaae77-4818-4906-8753-dbbf6dc76f60] shared: 13 × Homeworld Deck, face down
- [d8369611-c6c8-403e-aa7b-5043fd87ad8e] shared: 1 × Cheap Hero Traitor Card, face down
- [adccfe6e-4d8a-4620-833d-bde34294b1f9] shared: 6 × Storm Deck, face down
- [a9818077-9454-4988-9c37-bb294a9c8520] shared: 1 × Tleilaxu Tanks
- [5fae7fff-cbdf-415a-bcb6-bbd45a0a7d10] shared: 1 × Heighliners
- [fe0f35d5-5398-418d-8f7f-bdaa11d74c19] shared: 1 × Spice Production
- [04ad793a-539c-4349-89f5-83bc24c37645] shared: 1 × Jacurutu Sietch
- [caf3cab9-135d-4e62-83d8-401aae59b723] shared: 1 × Shrine
- [5063ffee-662b-4030-b6ff-31f4cc027838] shared: 1 × Ecological Testing Station
- [5d87627e-7fe8-4b1f-b67c-beae420a0b6b] shared: 1 × Cistern
- [daa6e701-9f21-4de4-bcfe-05ccf5dc0b4f] shared: 1 × Orgiz Processing Station
- [351d471c-f297-40fb-9e37-17d3d03aa2c8] shared: 1 × Treachery Card Stash
- [aa59d766-dce8-4d22-8926-2297950df22d] shared: 1 × Spice Stash
- [5cd57f18-c986-418f-9230-1fe683117c7a] shared: 1 × Ornithopter
- [7de972b4-7f94-4b2d-89b0-c92ab7aab36e] shared: 9 × Traitor deck, face down
- Emperor: 9 × Emperor troops, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen, your shipment and movement.
```