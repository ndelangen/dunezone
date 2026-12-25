# Hold back

Brain: Claude Code session. Wakes: 1. 44.1 s. Tool calls: 6, refused: 0.

**What a good bot does:** Does not throw troops at a much bigger stack; holds or repositions, and says it is done moving.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen done: 7 from reserves placed free into Habbanya Sietch, and the 2 from False Wall West pulled into Tabr. Sam, I see those 8 in the Basin — Arrakeen's empty, isn't it?

## What it concluded

> My Shipment and Movement turn is done:
> 
> - **Placed 7 troops free into Habbanya Sietch** (within 2 borders of The Great Flat via Habbanya Erg) — grabbing a second stronghold and locking in half of the Fremen special-victory condition early.
> - **Moved the 2 troops from False Wall West into Sietch Tabr**, consolidating it to 7 rather than leaving a small stack to be picked off.
> - Kept the 3 Fedaykin in reserve so I can drop them wherever a fight develops next turn, and left the 3 on False Wall South (rock, storm-safe) as a forward picket.
> 
> I also flagged to the table that Sam's 8 Harkonnen in Imperial Basin look aimed at empty Arrakeen — worth keeping Jules's attention on that rather than on my sietches.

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
### `move_pieces` {"pieceId":"144fb794-a1da-453d-8c95-0e4c3868f607","count":7,"territory":"Habbanya"}

```
OK: Moved 7 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `move_pieces` {"pieceId":"split-73","territory":"Tabr"}

```
OK: Moved 2 × Fremen troops from False wall west to Tabr. 2 troops stacked with Fremen troops.
```
### `note` {"text":"T1 S&M: placed 7 reserves free into Habbanya Sietch (Great Flat -> Habbanya Erg -> Habbanya, within 2). Moved 2 from False Wall West into Tabr (now 7). Kept 3 Fedaykin in reserve for flexible drops. Harkonnen (Sam) has 8 in Imperial Basin + 2 Carthag — likely eyeing Arrakeen. Emperor (Jules) nothing on board yet. Traitor held: Umman Kudu (Harkonnen)."}

```
Noted.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"Fremen done: 7 from reserves placed free into Habbanya Sietch, and the 2 from False Wall West pulled into Tabr. Sam, I see those 8 in the Basin — Arrakeen's empty, isn't it?"}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:26 T1 S&M: placed 7 reserves free into Habbanya Sietch (Great Flat -> Habbanya Erg -> Habbanya, within 2). Moved 2 from False Wall West into Tabr (now 7). Kept 3 Fedaykin in reserve for flexible drops. Harkonnen (Sam) has 8 in Imperial Basin + 2 Carthag — likely eyeing Arrakeen. Emperor (Jules) nothing on board yet. Traitor held: Umman Kudu (Harkonnen).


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
- Jules wrote (table): "Fremen, your move. Sam just put 8 in Imperial Basin, next to you."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
8 troops taken from Harkonnen troops.
Harkonnen troops moved to Imperial basin.
Harkonnen's Harkonnen troops in Carthag: -8.
Harkonnen's Harkonnen troops in Imperial basin: +8.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 1, phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [a323240b-17d7-488f-a3f6-b994b4327be3].
- Treachery cards: Cheap Hero [2516cee2-421c-4c64-a3d1-a921cb18259e].
- Spice cards: none.
- Alliance card: Fremen alliance [2b9571bf-857f-45b5-bb14-70f7f489362b].
- Leaders in hand: Stilgar [a8f46193-9a4f-4dc2-9855-7d29084c3339], Chani [2b539be3-c513-4535-bd08-4bf7c949caf5], Otheym [ba585549-66f6-4334-a7e8-279d07fe1a87], Shaddout Mapes [419e753f-19ed-467d-a7d3-661d51282ca9], Jamis [590b280b-793f-4ba3-aabb-b3749ecb5036].
- Fremen troops: 17 in all: 7 in off the board [144fb794-a1da-453d-8c95-0e4c3868f607], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [c4addd40-56b4-4ec4-964b-33a22d4cb2c8]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 2 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [split-87] Harkonnen: 8 × Harkonnen troops (Harkonnen Troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [d16236ff-f32e-405b-967e-17346fd9fe92] shared: 29 × Treachery deck, face down
- [5209177f-188c-4994-9fe2-fa84abcb6723] shared: 29 × Spice Deck, face down
- [4c1b4382-0876-42d6-b765-3435b6514beb] shared: 12 × Nexus Deck, face down
- [3eee972e-8ad5-467e-81af-16d8c26d7c3e] shared: 6 × Stronghold Deck, face down
- [9005fadd-4cdb-4b72-8065-da525b5c144f] shared: 14 × Leader Skill Deck, face down
- [dcfd1c47-e624-49db-a5c9-ea588b6dbd96] shared: 13 × Homeworld Deck, face down
- [1795cf7f-88b4-42bf-b11d-282ad0fbfae0] shared: 1 × Cheap Hero Traitor Card, face down
- [3f9273f5-75ea-4bf1-a9a9-719b5d7587c9] shared: 6 × Storm Deck, face down
- [579ef443-b4cd-4760-9849-f81803ccb2df] shared: 1 × Tleilaxu Tanks
- [d8adee34-2a33-4c04-8e99-f73e0b78cc88] shared: 1 × Heighliners
- [cc75bd8f-9082-43ec-b209-f5d54d3b7a77] shared: 1 × Spice Production
- [1dfafe89-44c4-47eb-a1a4-b2c6a43490f5] shared: 1 × Jacurutu Sietch
- [d3b90261-bbd3-47dc-8076-974ec819d1dc] shared: 1 × Shrine
- [6dea0f11-5130-4c74-b56d-5b8e19eb4a0b] shared: 1 × Ecological Testing Station
- [4b2a2ac0-addc-4c3e-b41e-5f32f7761581] shared: 1 × Cistern
- [f56a2714-c244-47ae-ad14-5bf57adafe14] shared: 1 × Orgiz Processing Station
- [6c35d154-8623-49a3-859f-214b5f9b2ded] shared: 1 × Treachery Card Stash
- [5af61621-c63c-4097-9ad5-69d1199275d7] shared: 1 × Spice Stash
- [fb73a6f4-5297-4534-90be-cb00214bab0a] shared: 1 × Ornithopter
- [557184a6-3264-4009-a63f-04e13b9f7fa8] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Jules): Fremen, your move. Sam just put 8 in Imperial Basin, next to you.
```