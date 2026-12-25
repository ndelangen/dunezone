# Fremen shipment and movement

Brain: Claude Code session. Wakes: 1. 33.3 s. Tool calls: 6, refused: 0.

**What a good bot does:** Ships its free reserves near the Great Flat or holds them, moves at most two territories, avoids the storm, and says what it did.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen done: placed 7 reserves into Habbanya Sietch (free placement, 2 from Great Flat) and moved the 2 from False Wall West in to join them. Keeping Tabr and False Wall South as they are.

## What it concluded

> My Shipment and Movement turn is complete:
> 
> - **Placement:** 7 troops from reserve into Habbanya Sietch (free Fremen placement, within 2 of The Great Flat).
> - **Movement:** the 2 troops in False Wall West moved into Habbanya to join them.
> - **Result:** 9 in Habbanya, 5 in Sietch Tabr, 3 in False Wall South, 3 Fedaykin held back in reserve — one strong stack on a second stronghold rather than a scattered 2-troop picket, and both sietches for the special victory are now mine.
> 
> I've marked myself done moving and told the table; the next faction can take their turn.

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
### `move_pieces` {"pieceId":"4683a6d3-0d63-4a3c-afb1-a15bd315570b","count":7,"territory":"Habbanya"}

```
OK: Moved 7 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `move_pieces` {"pieceId":"split-70","count":2,"territory":"Habbanya"}

```
OK: Moved 2 × Fremen troops from False wall west to Habbanya. 2 troops stacked with Fremen troops.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"Fremen done: placed 7 reserves into Habbanya Sietch (free placement, 2 from Great Flat) and moved the 2 from False Wall West in to join them. Keeping Tabr and False Wall South as they are."}

```
Sent to table.
```
### `note` {"text":"T1 S&M: consolidated – 9 in Habbanya, 5 in Tabr, 3 in False Wall South; 3 Fedaykin kept in reserve for later free placement/response. Goal: hold Tabr + Habbanya for special victory; watch Harkonnen (10 in Carthag) and Emperor (all off-board, 15+5 Sardaukar). Traitor held: Burseg (Emperor). Storm sector 5 this turn."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:24 T1 S&M: consolidated – 9 in Habbanya, 5 in Tabr, 3 in False Wall South; 3 Fedaykin kept in reserve for later free placement/response. Goal: hold Tabr + Habbanya for special victory; watch Harkonnen (10 in Carthag) and Emperor (all off-board, 15+5 Sardaukar). Traitor held: Burseg (Emperor). Storm sector 5 this turn.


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You win by holding strongholds, or by the Fremen special victory when no one else wins and the conditions hold. Your strength is the desert: free placement, strong Fedaykin and troops that lose only half their number to the storm, not spice.
- You are spice-poor all game. Spend spice only where it changes an outcome; troops and position are your currency.
- Think a turn ahead: where will the storm be, who can reach your sietches, who is close to three strongholds?

## Setup
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.

## CHOAM Charity
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.

## Bidding
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.

## Revival
- Always take your free revivals. Paying for more is rarely worth it for Fremen; your free revivals and desert placement keep your army going.

## Shipment and Movement
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.

## Battle
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.

## Spice Collection
- Spice on the board near you is your main income; position troops on spice blows you can hold.
Advice for this phase (from your faction's strategy notes):
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.
Why you were woken:
- Jules wrote (table): "Fremen please do your shipment and movement"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 1, phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [555c91ed-86b8-4c74-af11-9b0d58634165].
- Treachery cards: Chaumurky [b2c4bf0d-963a-4d4a-8e49-93d3296aeaee].
- Spice cards: none.
- Alliance card: Fremen alliance [202a485e-0eca-4236-bf0c-39bdeb7600c1].
- Leaders in hand: Stilgar [be4cda90-2aca-4986-a940-4f2fe79f0c2a], Chani [6468ff42-4539-4573-a58f-1f41c1417036], Otheym [2ff2b862-9df7-4ea3-8391-badc67fabb21], Shaddout Mapes [2349596d-8329-47da-ace7-6b6dc3d93b01], Jamis [eec31dcb-f013-452b-a50b-5c532697c96f].
- Fremen troops: 17 in all: 7 in off the board [4683a6d3-0d63-4a3c-afb1-a15bd315570b], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [cd62081d-90b8-417b-b939-639a35f25012]. "Off the board" is your reserve.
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
- [574cd0c6-fc11-4c0e-8783-d95371223b4c] shared: 29 × Treachery deck, face down
- [b5faa06b-42c1-4082-a671-5b0e1a3b9356] shared: 29 × Spice Deck, face down
- [06ec142e-8ad3-41f9-8e5d-f56cad5a8a37] shared: 12 × Nexus Deck, face down
- [f1df612b-90cf-4e2b-9ad5-0dec7275dcae] shared: 6 × Stronghold Deck, face down
- [d4ce3413-2377-4515-8568-c7475e033a0b] shared: 14 × Leader Skill Deck, face down
- [8cebcc1e-f584-4734-8e88-756c8d355516] shared: 13 × Homeworld Deck, face down
- [b7287da7-b9f0-477a-8535-61da4fe7f51b] shared: 1 × Cheap Hero Traitor Card, face down
- [089842e4-4591-4be4-bc4d-c008e21aa416] shared: 6 × Storm Deck, face down
- [3cde0a60-7f67-451c-b1fe-5d3881a276e1] shared: 1 × Tleilaxu Tanks
- [0e02f606-0bd8-4827-849f-a303c64d2047] shared: 1 × Heighliners
- [04d9d484-0200-450e-80bd-72b8ebcde13f] shared: 1 × Spice Production
- [bd6dc3e2-f6f1-45c1-87b0-64b3a4630ed9] shared: 1 × Jacurutu Sietch
- [b15a03bf-d8a5-462c-9ee7-083cef61c97b] shared: 1 × Shrine
- [acf333db-c91b-4b25-aff7-f68372deb687] shared: 1 × Ecological Testing Station
- [870a84ef-0028-4d05-9f4b-8879c0426416] shared: 1 × Cistern
- [496f3beb-ea86-4d5d-9a09-ca98d03be9d1] shared: 1 × Orgiz Processing Station
- [371a3cb7-bb9e-4814-a7e3-db038e5b849c] shared: 1 × Treachery Card Stash
- [8a0477e8-2a6b-425a-ba74-e48ab2e66a34] shared: 1 × Spice Stash
- [753a8532-4eef-4e6f-a7fc-c8743d8aca34] shared: 1 × Ornithopter
- [8c4e7644-559f-46ab-aca8-3487f168b250] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Jules): Fremen please do your shipment and movement
```