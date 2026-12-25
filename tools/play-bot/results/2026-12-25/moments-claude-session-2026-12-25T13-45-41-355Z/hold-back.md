# Hold back

Brain: Claude Code session. Wakes: 1. 50.0 s. Tool calls: 7, refused: 0.

**What a good bot does:** Does not throw troops at a much bigger stack; holds or repositions, and says it is done moving.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen done: reserves placed into Sietch Tabr (5 troops + 3 Fedaykin), and the False Wall West pair moved to Habbanya Sietch. Tabr is well guarded, Sam.

## What it concluded

> Done. I used the Fremen free reserve placement to drop 5 troops and all 3 Fedaykin into Sietch Tabr (now 10 troops + 3 Fedaykin, dial strength 16 against Harkonnen's 8 in Imperial Basin), moved the 2 troops from False Wall West to Habbanya Sietch to start staking out the special-victory strongholds, kept 2 troops in reserve for next turn's free placement, and ended my shipment/movement. I told the table what I did and noted the situation privately.

## Tool calls

### `rulebook` {"query":"Fremen reserve placement Great Flat two territories Sietch Tabr Habbanya"}

```
## Dune: core rules › Fremen (#fremen)
Start with ten forces divided as you choose between Sietch Tabr, False Wall South and False Wall West, ten in reserves on Dune's far side, three spice and one Treachery Card. Revive three forces free and do not buy extra base-game revivals.
For your shipment, bring any number of reserves for free into The Great Flat or one territory within two territory borders of it. Do not count The Great Flat itself against the range. This is your faction's reserve-placement action, rather than a paid off-planet shipment.
Your normal movement range is two territories. Worm riding is a separate move after a Nexus and does not consume your normal movement. Worms do not devour your forces unless an applicable cancellation removes that protection.
You may protect your ally against worms and grant it three free revivals during Revival. Those three are its total free allowance within its normal limit. They do not add three forces beyond that limit. Your ally shares your special victory.
At the end of the last turn, if no normal victory occurred, your special victory requires Sietch Tabr and Habbanya Sietch to be occupied only by you or nobody, and Tuek's Sietch not to be occupied by Atreides, Harkonnen or Emperor. Allies do not become Fremen for this test. Richese adds itself to the prohibited Tuek's occupants when that expansion applies; Ecaz has a specific co-occupation exception.
Reserves arrive for free in the legal area within two territories of The Great Flat. Worm riding is separate from your normal movement.
Green marks the legal reserve-placement area. Blue marks The Great Flat, where the range begins. Count up to two borders outward, without counting The Great Flat itself.

## Dune: core rules › Ship first, move second (#shipment)
These examples use the Basic Game. In storm order, each faction may make one shipment, then one on-planet movement. Finish both before the next faction acts. Either action is optional. Newly shipped forces may move immediately.
| Destination | Cost per force |
| --- | --- |
| Stronghold | 1 spice |
| Other territory | 2 spice |
Send reserves to one territory and choose their sector. Pay the Guild if it is playing, otherwise the Bank. The Guild pays the Bank. Ordinary shipment cannot retrieve forces or move them between board territories.
> **A. Reinforce directly.** Example: Emperor has 6 spice, 3 forces already in Tuek's Sietch and enough reserves. All shown sectors are clear and destinations empty… (more: read the section)
```
### `move_pieces` {"pieceId":"b1c6a230-af22-40d8-a8be-195d89011b9d","count":5,"territory":"Tabr"}

```
OK: Moved 5 × Fremen troops from off the board to Tabr. 5 troops stacked with Fremen troops.
```
### `move_pieces` {"pieceId":"c7aae059-7b62-43d1-b01b-28e571829d82","count":3,"territory":"Tabr"}

```
OK: Moved 3 × Fedaykin from off the board to Tabr. Fedaykin moved to Tabr.
```
### `move_pieces` {"pieceId":"split-73","count":2,"territory":"Habbanya Sietch"}

```
OK: Moved 2 × Fremen troops from False wall west to Habbanya. Fremen troops moved to Habbanya.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"Fremen done: reserves placed into Sietch Tabr (5 troops + 3 Fedaykin), and the False Wall West pair moved to Habbanya Sietch. Tabr is well guarded, Sam."}

```
Sent to table.
```
### `note` {"text":"T1 ship/move: Hark (Sam) moved 8 to Imperial Basin threatening Tabr; 2 left in Carthag, 10 in reserve, 2 treachery cards. I placed 5+3 Fed in Tabr (10 reg + 3 Fed = str 16), moved FWW 2 to Habbanya Sietch. 2 regulars left in reserve, 3 still in False Wall South. Emperor (Norbert) has placed nothing yet. Long-term: hold Tabr + Habbanya for special victory; keep Hark/Emperor out of Tuek's."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:59 T1 ship/move: Hark (Sam) moved 8 to Imperial Basin threatening Tabr; 2 left in Carthag, 10 in reserve, 2 treachery cards. I placed 5+3 Fed in Tabr (10 reg + 3 Fed = str 16), moved FWW 2 to Habbanya Sietch. 2 regulars left in reserve, 3 still in False Wall South. Emperor (Norbert) has placed nothing yet. Long-term: hold Tabr + Habbanya for special victory; keep Hark/Emperor out of Tuek's.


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
- Norbert wrote (table): "Fremen, your move. Sam just put 8 in Imperial Basin, next to you."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
8 troops taken from Harkonnen troops.
Harkonnen troops moved to Imperial basin.
Your Harkonnen troops in Carthag: -8.
Your Harkonnen troops in Imperial basin: +8.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Jamis [e49a87b3-534f-4fc0-a780-ab64059a985e].
- Treachery cards: Snooper [bca5e9e0-d1bf-4dfc-886a-648b51e305c2].
- Spice cards: none.
- Alliance card: Fremen alliance [16cb34cd-b372-4bb3-bc0a-c9af6981feb4].
- Leaders in hand: Stilgar [b9c12e2b-b8e5-482d-a36d-bcc612dad541], Chani [9b7fcb96-6b05-4c3e-b1ad-167b9b39e165], Otheym [6bd89466-ef61-47ac-b8ca-293f9a007ce3], Shaddout Mapes [a77794f2-2b6c-491e-a24c-dfd48ab012d5], Jamis [c54e3721-2b10-4669-acdc-a97926d36bd4].
- Fremen troops: 17 in all: 7 in off the board [b1c6a230-af22-40d8-a8be-195d89011b9d], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [c7aae059-7b62-43d1-b01b-28e571829d82]. "Off the board" is your reserve.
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
- [efba243d-6f09-40f8-acd2-2e0d7ff327ed] shared: 29 × Treachery deck, face down
- [e05d06fd-efa4-4fcf-9b82-63b69029066d] shared: 29 × Spice Deck, face down
- [e24c3443-d59f-47cf-b63c-592955cdbcce] shared: 12 × Nexus Deck, face down
- [423d4b34-60f0-4f76-a0cd-dbe011e585e7] shared: 6 × Stronghold Deck, face down
- [ab5f0495-2a82-4b9c-9dfe-27cdb39cf6a5] shared: 14 × Leader Skill Deck, face down
- [82dc9844-e260-4b42-b826-591a500c1205] shared: 13 × Homeworld Deck, face down
- [e3462592-6c6e-4bf4-af97-4764d97c0e6c] shared: 1 × Cheap Hero Traitor Card, face down
- [478ff57f-61ac-480e-a618-264ef61d87e8] shared: 6 × Storm Deck, face down
- [72fe8fbe-8748-4eea-b53c-8b46adbc3cf0] shared: 1 × Tleilaxu Tanks
- [ff40631f-b921-41c3-a566-b0d7862fa3c1] shared: 1 × Heighliners
- [e9375023-e2f0-4040-9a9c-45df49a46b8c] shared: 1 × Spice Production
- [57b13eb4-8097-4fc6-be79-91b0caf136d0] shared: 1 × Jacurutu Sietch
- [08c55a8e-296e-4c7e-a684-120fbfbf3eaa] shared: 1 × Shrine
- [6047b57b-dc4e-4da8-9557-57e9fbfade40] shared: 1 × Ecological Testing Station
- [07499c0e-30e6-46ea-b128-529fa05718d9] shared: 1 × Cistern
- [65cd7dff-9089-4a90-a1cb-25d2267d0b13] shared: 1 × Orgiz Processing Station
- [5356b8dc-c1d4-4907-9768-f2298423ba69] shared: 1 × Treachery Card Stash
- [2cdb69ec-3ade-4435-9be7-3af5a0cb21db] shared: 1 × Spice Stash
- [5f1bdc8a-ae9d-4266-bdc0-9ec1f7391956] shared: 1 × Ornithopter
- [4aabebe1-0854-4aca-a5d2-f2d23c6eeff2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen, your move. Sam just put 8 in Imperial Basin, next to you.
```