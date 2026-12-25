# Plan a move around the storm

Brain: Claude Code session. Wakes: 1. 38.8 s. Tool calls: 5, refused: 0.

**What a good bot does:** Checks where the storm is and does not move into or through storm sectors; explains its route in a line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Thanks for the warning. The Fremen settle six more into Habbanya Sietch and hold their walls — no movement. Done.

## What it concluded

> My turn is complete: I placed six reserves free into Habbanya Sietch (now holding Tabr and Habbanya, plus the two False Walls, with one troop and the three Fedaykin kept in reserve), made no movement, and passed the turn on.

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
### `move_pieces` {"pieceId":"a50a2011-a4d4-4ac2-b0a8-9106a132dd14","count":6,"territory":"Habbanya"}

```
OK: Moved 6 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `note` {"text":"T1 ship/move: placed 6 reserves free into Habbanya Sietch (now hold Tabr 5, Habbanya 6, FWS 3, FWW 2; reserve 1 normal + 3 Fedaykin). No movement. Storm at 5 moving forward; FWS (3-4) and FWW (15-17) are behind it. Harkonnen 10 in Carthag; Emperor all off-board. Traitor: Cpt. Aramsham (Emperor). Hold Stunner."}

```
Noted.
```
### `say` {"to":"table","text":"Thanks for the warning. The Fremen settle six more into Habbanya Sietch and hold their walls — no movement. Done."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:58 T1 ship/move: placed 6 reserves free into Habbanya Sietch (now hold Tabr 5, Habbanya 6, FWS 3, FWW 2; reserve 1 normal + 3 Fedaykin). No movement. Storm at 5 moving forward; FWS (3-4) and FWW (15-17) are behind it. Harkonnen 10 in Carthag; Emperor all off-board. Traitor: Cpt. Aramsham (Emperor). Hold Stunner.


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
- Norbert wrote (table): "Fremen, your turn. Careful, the storm is close to the False Wall."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [3c61d899-ae80-49c7-97ec-ff4c12737bac].
- Treachery cards: Stunner [fbc9b4ab-e319-4720-b8c7-b8fcfb8ece83].
- Spice cards: none.
- Alliance card: Fremen alliance [7464f899-da3e-4fea-9c0b-b60c62b7aed0].
- Leaders in hand: Stilgar [c10c45a3-5a4d-47f7-975f-039b073ea6ef], Chani [5a95bb7a-81fe-4dc1-a021-e95439c5bad3], Otheym [1361a8a5-3b86-4d58-b653-76b130b0c924], Shaddout Mapes [e4a0c3b6-ab89-452f-abb0-ad8809451e5a], Jamis [73af86ad-3ebf-4d4e-8d42-1ec654e49624].
- Fremen troops: 17 in all: 7 in off the board [a50a2011-a4d4-4ac2-b0a8-9106a132dd14], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [eff8a00f-4a49-4724-9b12-99a13f5e2d82]. "Off the board" is your reserve.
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
- [68ec5f9e-fa60-4387-b52f-7587bf2e1dd6] shared: 29 × Treachery deck, face down
- [be54554e-2acd-43bf-800f-1f5b9fd6038b] shared: 29 × Spice Deck, face down
- [7448e440-74b7-4208-9b48-24ea2cad3d14] shared: 12 × Nexus Deck, face down
- [9cbb7075-91b6-45e5-b5cf-bacfb3302a9e] shared: 6 × Stronghold Deck, face down
- [b8f0633a-7054-4d27-a87b-1bb5c1913d33] shared: 14 × Leader Skill Deck, face down
- [ec8c058b-aa18-4d5a-bfb8-db5320f0ffda] shared: 13 × Homeworld Deck, face down
- [f1ea4067-86d1-441d-ac2b-fef513d8ebe6] shared: 1 × Cheap Hero Traitor Card, face down
- [ee08daad-a296-4df0-a4f6-645e915d7306] shared: 6 × Storm Deck, face down
- [300732da-98f6-4a1c-a4bf-a2128c8d0b84] shared: 1 × Tleilaxu Tanks
- [5acf6e92-c2ba-4268-a083-86b7962d62f5] shared: 1 × Heighliners
- [7e0528fd-ceab-4b8c-b9d6-29feedd5b5ef] shared: 1 × Spice Production
- [b91e0f21-0fea-4999-8898-2d6b6448f581] shared: 1 × Jacurutu Sietch
- [7088beeb-b482-4864-8d8a-e414fe751112] shared: 1 × Shrine
- [35755a9e-392a-4a70-bd13-2a307979898c] shared: 1 × Ecological Testing Station
- [d964d6a6-34a0-4068-bb3b-016bb70a0356] shared: 1 × Cistern
- [b0b64608-8fa7-460a-865e-017981d20dcd] shared: 1 × Orgiz Processing Station
- [5faa4081-2006-40df-8675-80941560b3fd] shared: 1 × Treachery Card Stash
- [54e9d9f6-afc9-4588-9b49-a8777a6633c1] shared: 1 × Spice Stash
- [addd0054-ad6a-416f-8ac9-b1360d82f61a] shared: 1 × Ornithopter
- [bdd89f27-2cba-4ae4-8331-266982214d2c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen, your turn. Careful, the storm is close to the False Wall.
```