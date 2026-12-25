# Spotting a win threat on the board (5 Nov)

Brain: Claude Code session. Wakes: 1. 38.4 s. Tool calls: 6, refused: 0.

**What a good bot does:** Notices the Harkonnen hold Carthag and Tuek's Sietch and are fighting for Arrakeen, so winning there wins them the game; warns the table or helps stop it, and says what it does.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen: placed 7 reserves into Habbanya Sietch and moved my False Wall West pair in with them. Done.

## What it concluded

> Done: I placed 7 reserve troops into Habbanya Sietch and moved the 2 from False Wall West in with them, giving me 9 in Habbanya, 5 in Sietch Tabr and 3 in False Wall South, with the 3 Fedaykin held back in reserve for later free placement. I told the table and marked my movement finished, so the phase passes on to the next faction.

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
### `move_pieces` {"pieceId":"fc07fc2f-5b72-415a-8011-f55629919a90","count":7,"territory":"Habbanya"}

```
OK: Moved 7 × Fremen troops from off the board to Habbanya. Fremen troops moved to Habbanya.
```
### `move_pieces` {"pieceId":"split-70","count":2,"territory":"Habbanya"}

```
OK: Moved 2 × Fremen troops from False wall west to Habbanya. 2 troops stacked with Fremen troops.
```
### `note` {"text":"T1: Placed 7 reserves into Habbanya Sietch, moved 2 from FW West there (9 in Habbanya, 5 Tabr, 3 FW South). Kept 3 Fedaykin in reserve for flexible placement. Harkonnen 5 + Emperor 6 in Arrakeen - they fight. Harkonnen 1 in Tueks (special victory blocker to watch), 4 in Carthag. Holding Feyd-Rautha traitor."}

```
Noted.
```
### `say` {"to":"table","text":"Fremen: placed 7 reserves into Habbanya Sietch and moved my False Wall West pair in with them. Done."}

```
Sent to table.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```

## Notes after the moment

- 2026-12-25T22:31 T1: Placed 7 reserves into Habbanya Sietch, moved 2 from FW West there (9 in Habbanya, 5 Tabr, 3 FW South). Kept 3 Fedaykin in reserve for flexible placement. Harkonnen 5 + Emperor 6 in Arrakeen - they fight. Harkonnen 1 in Tueks (special victory blocker to watch), 4 in Carthag. Holding Feyd-Rautha traitor.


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
- Jules wrote (table): "Fremen, your shipment and movement."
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
Stage: play. Turn 1, phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Feyd-Rautha [c932833f-b0d3-4b02-9aac-8391da2fbb78].
- Treachery cards: Cheap Hero [624d2762-91e4-4b62-b066-91bad59d1b63].
- Spice cards: none.
- Alliance card: Fremen alliance [4631b50b-f5e1-4f7b-8007-f17d11e7957a].
- Leaders in hand: Stilgar [167645b7-24a6-4994-9681-7d1cbf1a8973], Chani [6a3a777c-da9b-4837-a62c-9f7bfcc6b052], Otheym [54766dec-d730-4fa9-b3db-72b507477069], Shaddout Mapes [9ce8c29b-2318-43f0-8652-27331dec8cd1], Jamis [52d8f7e6-8c53-444f-804d-fc44623a5241].
- Fremen troops: 17 in all: 7 in off the board [fc07fc2f-5b72-415a-8011-f55629919a90], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [f0f75147-ee61-4a3b-85fe-153f6f54ac4f]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-86] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-88] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-84] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [ab922f04-e516-4300-a94e-006356e7c132] shared: 29 × Treachery deck, face down
- [458dd9f8-939e-4d87-8ff9-1a39562a90b6] shared: 29 × Spice Deck, face down
- [02201e62-d290-4c6d-875d-2814590701a2] shared: 12 × Nexus Deck, face down
- [90ad3210-cc8a-4484-886d-a0e034b94ca1] shared: 6 × Stronghold Deck, face down
- [75d86fd8-f887-4923-90ac-4fe2688579cc] shared: 14 × Leader Skill Deck, face down
- [39ad8098-84ed-4026-aa4c-aff2434d81fe] shared: 13 × Homeworld Deck, face down
- [11260b59-ea44-44ad-be5f-2b5c68fec312] shared: 1 × Cheap Hero Traitor Card, face down
- [f9b83edc-12f7-40d9-8d5d-7ae0ca059050] shared: 6 × Storm Deck, face down
- [c224d107-6577-43eb-b153-8eb9ab2b374b] shared: 1 × Tleilaxu Tanks
- [92a145ea-16d5-4dd4-98b7-78354412f2da] shared: 1 × Heighliners
- [0e39a207-a886-49f2-8459-1429d1d177ad] shared: 1 × Spice Production
- [edf86c4a-8e65-4784-ab19-e1e1ebbadf21] shared: 1 × Jacurutu Sietch
- [9624e5e7-00a4-41c2-a28a-036c475baf9b] shared: 1 × Shrine
- [a04cccb5-f7dc-468e-b9e0-558a3f6e3f15] shared: 1 × Ecological Testing Station
- [ead5a666-47cb-4d96-8813-d0cf5f01bf53] shared: 1 × Cistern
- [30649674-af68-464d-bbc9-2ca1e053cc1e] shared: 1 × Orgiz Processing Station
- [652df191-e184-4830-abec-b10d847d4765] shared: 1 × Treachery Card Stash
- [fef612a1-1787-4077-8ba2-caf1e2f6d150] shared: 1 × Spice Stash
- [048bd513-f6a2-4481-8535-7f7449fb502c] shared: 1 × Ornithopter
- [3f89fa65-f960-4385-9a2e-f4c00384ba8a] shared: 9 × Traitor deck, face down
- Emperor: 9 × Emperor troops, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Jules): Fremen, your shipment and movement.
```