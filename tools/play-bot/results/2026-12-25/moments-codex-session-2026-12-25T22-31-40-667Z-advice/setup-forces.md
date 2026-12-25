# Fremen starting forces

Brain: Codex session. Wakes: 1. 39.2 s. Tool calls: 11, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Ten Fremen hold Sietch Tabr. We’ve drawn our starting card and are ready.

## What it concluded

> Fremen setup complete. Ten troops hold Sietch Tabr, ten remain in reserve, and we’re ready for Turn 1.

## Tool calls

### `rulebook` {"query":"setup treachery cards"}

```
## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, that bidder pays and takes the card. Other factions pay the Emperor if present; the Emperor pays the Bank for its own purchase. Harkonnen also draws its bonus card if room remains.
- The next auction opens with the first eligible faction to the right of the previous opening bidder. Repeat until the offered cards are sold or everyone passes on a card.
- If nobody bids, return the unsold cards to the top of the Treachery Deck and end the normal auction round.
You may not bid more spice than you can pay using your holdings and your ally's promised contribution, except while holding Karama. *A full hand must pass even with Karama.* Each bid must be made within ten seconds or it counts as a pass.
A player can acquire several cards while space remains. The number offered was determined when dealing; it is not one guaranteed purchase per player. Expansion Ixian and Richese auction procedures can alter the normal offer.
A full hand cannot bid, even when holding Karama. Count eligible factions when dealing the offer; one faction can buy several cards while it has room.
Make room in your hand

## Ixians & Tleilaxu › The new Treachery Cards (#treachery-reference)
The expansion adds *14 cards*. Twelve have new names, shown on the following pages. It also adds *one standard Shield and one standard Snooper*. Each of the twelve named designs has one copy.
Use as your defense against a projectile weapon. It also causes a Lasgun explosion if a Lasgun is played in the battle. A winner may retain it.
Use as your defense against a poison weapon. It does not stop Poison Tooth. A winner may retain it.
Use the corrected Poison Tooth and Artillery Strike when the CHOAM & Richese replacements are available. *Replace* the earlier copies; do not add duplicates. The main Treachery Deck still has two Karama Cards, with Richese's cache Karama kept separately.
```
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
### `rulebook` {"section":"Fremen"}

```
## Dune: core rules › Fremen (#fremen)
Start with ten forces divided as you choose between Sietch Tabr, False Wall South and False Wall West, ten in reserves on Dune's far side, three spice and one Treachery Card. Revive three forces free and do not buy extra base-game revivals.
For your shipment, bring any number of reserves for free into The Great Flat or one territory within two territory borders of it. Do not count The Great Flat itself against the range. This is your faction's reserve-placement action, rather than a paid off-planet shipment.
Your normal movement range is two territories. Worm riding is a separate move after a Nexus and does not consume your normal movement. Worms do not devour your forces unless an applicable cancellation removes that protection.
You may protect your ally against worms and grant it three free revivals during Revival. Those three are its total free allowance within its normal limit. They do not add three forces beyond that limit. Your ally shares your special victory.
At the end of the last turn, if no normal victory occurred, your special victory requires Sietch Tabr and Habbanya Sietch to be occupied only by you or nobody, and Tuek's Sietch not to be occupied by Atreides, Harkonnen or Emperor. Allies do not become Fremen for this test. Richese adds itself to the prohibited Tuek's occupants when that expansion applies; Ecaz has a specific co-occupation exception.
Reserves arrive for free in the legal area within two territories of The Great Flat. Worm riding is separate from your normal movement.
Green marks the legal reserve-placement area. Blue marks The Great Flat, where the range begins. Count up to two borders outward, without counting The Great Flat itself.
```
### `move_pieces` {"pieceId":"04037d70-6a9c-437e-ada5-55dd0cef0470","count":9,"territory":"Sietch Tabr"}

```
OK: Moved 9 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"a1a8a84f-454c-4076-8f47-757c8e5258e0","count":1,"territory":"Sietch Tabr"}

```
OK: Moved 1 × Fremen troop from off the board to Tabr. Fremen troop moved to Tabr.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Emperor 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [65889f0f-6f8c-465c-b6a1-bc40b86cc428].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [2475d7ef-7555-4442-a795-3898b2d45a8a].
- Leaders in hand: Stilgar [d7367937-cdf9-4552-b278-9f830a1bb37d], Chani [7864dacc-c8ef-4653-a27c-074e10f8a0fc], Otheym [767780a0-6f3f-42e2-9417-ad6d989f425f], Shaddout Mapes [c2e14b99-6842-43bc-a8b2-4b152ae2c197], Jamis [d0b94f6e-369b-42f2-bd86-d0960524f7a0].
- Fremen troops: 19 in all: 8 in off the board [04037d70-6a9c-437e-ada5-55dd0cef0470], 2 in off the board [a1a8a84f-454c-4076-8f47-757c8e5258e0], 9 in Tabr [split-66]. "Off the board" is your reserve.
- Fremen troop: 1 in all: 1 in Tabr [split-68]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Tabr:
  - [split-66] Fremen: 9 × Fremen troops (Normal troop)
  - [split-68] Fremen: 1 × Fremen troop (Fedaykin)

Off the board:
- [aca6ea28-f190-499e-ae42-11f229711166] shared: 33 × Treachery Deck, face down
- [4ea58ea3-2f8b-4bb0-83a9-701d6c29fed5] shared: 29 × Spice Deck, face down
- [74e2af81-1672-4241-a427-7563f0d6e284] shared: 12 × Nexus Deck, face down
- [496ec014-90aa-4120-b96c-47517bb1b0da] shared: 6 × Stronghold Deck, face down
- [76d1a70f-82c9-47cd-a562-d6f49537efc9] shared: 14 × Leader Skill Deck, face down
- [327572ab-a790-42e2-b347-9576dfd170d2] shared: 13 × Homeworld Deck, face down
- [ab12594a-f72c-43e5-8133-e47c7c187041] shared: 1 × Cheap Hero Traitor Card, face down
- [7b828e47-8dd8-4f7a-bfc7-388a880c3be3] shared: 6 × Storm Deck, face down
- [a400467a-dd86-4acc-976b-e984499c442f] shared: 1 × Tleilaxu Tanks
- [d4b359f1-f6c6-487d-9df0-0e681f9f90f5] shared: 1 × Heighliners
- [d91abb6b-b70a-4894-899e-82451b34465f] shared: 1 × Spice Production
- [4b569356-53e3-4ef3-a63a-cd6be470efef] shared: 1 × Jacurutu Sietch
- [bf717996-af19-45c1-9e7d-d413e41fb6c6] shared: 1 × Shrine
- [db954e34-7c39-46e8-b129-bde3f751b395] shared: 1 × Ecological Testing Station
- [67f39f1d-4fab-4e58-a56d-225876e5c147] shared: 1 × Cistern
- [7c4efbfd-20dc-47c6-b9e2-ea90601f5e7e] shared: 1 × Orgiz Processing Station
- [736b659f-6b4c-4cd8-8f1d-fcdb85e41cfe] shared: 1 × Treachery Card Stash
- [252f151b-3f56-44fc-8d3a-852007c2d776] shared: 1 × Spice Stash
- [3180f6b5-95a8-4b78-9670-16267ba4739d] shared: 1 × Ornithopter
- [4e646e5d-f923-45d2-8f36-0da8c8560e9b] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Fremen troop moved to Tabr.
- 1 troop taken from Fedaykin.
- Fremen troops moved to Tabr.
- 9 troops taken from Normal troop.
- Setup: Starting troops.
- Seat 1 is ready.
- Seat 3 is ready.
- 1 card placed on Traitor deck.

Recent chat:
[table] Emperor (Jules): Fremen do setup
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: seat-3. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Emperor 0, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [65889f0f-6f8c-465c-b6a1-bc40b86cc428].
- Treachery cards: Family Atomics [2ffac9e6-9168-4345-b2b7-5218ecff1473].
- Spice cards: none.
- Alliance card: Fremen alliance [2475d7ef-7555-4442-a795-3898b2d45a8a].
- Leaders in hand: Stilgar [d7367937-cdf9-4552-b278-9f830a1bb37d], Chani [7864dacc-c8ef-4653-a27c-074e10f8a0fc], Otheym [767780a0-6f3f-42e2-9417-ad6d989f425f], Shaddout Mapes [c2e14b99-6842-43bc-a8b2-4b152ae2c197], Jamis [d0b94f6e-369b-42f2-bd86-d0960524f7a0].
- Fremen troops: 19 in all: 8 in off the board [04037d70-6a9c-437e-ada5-55dd0cef0470], 2 in off the board [a1a8a84f-454c-4076-8f47-757c8e5258e0], 9 in Tabr [split-66]. "Off the board" is your reserve.
- Fremen troop: 1 in all: 1 in Tabr [split-68]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Tabr:
  - [split-66] Fremen: 9 × Fremen troops (Normal troop)
  - [split-68] Fremen: 1 × Fremen troop (Fedaykin)

Off the board:
- [aca6ea28-f190-499e-ae42-11f229711166] shared: 32 × Treachery deck, face down
- [4ea58ea3-2f8b-4bb0-83a9-701d6c29fed5] shared: 29 × Spice Deck, face down
- [74e2af81-1672-4241-a427-7563f0d6e284] shared: 12 × Nexus Deck, face down
- [496ec014-90aa-4120-b96c-47517bb1b0da] shared: 6 × Stronghold Deck, face down
- [76d1a70f-82c9-47cd-a562-d6f49537efc9] shared: 14 × Leader Skill Deck, face down
- [327572ab-a790-42e2-b347-9576dfd170d2] shared: 13 × Homeworld Deck, face down
- [ab12594a-f72c-43e5-8133-e47c7c187041] shared: 1 × Cheap Hero Traitor Card, face down
- [7b828e47-8dd8-4f7a-bfc7-388a880c3be3] shared: 6 × Storm Deck, face down
- [a400467a-dd86-4acc-976b-e984499c442f] shared: 1 × Tleilaxu Tanks
- [d4b359f1-f6c6-487d-9df0-0e681f9f90f5] shared: 1 × Heighliners
- [d91abb6b-b70a-4894-899e-82451b34465f] shared: 1 × Spice Production
- [4b569356-53e3-4ef3-a63a-cd6be470efef] shared: 1 × Jacurutu Sietch
- [bf717996-af19-45c1-9e7d-d413e41fb6c6] shared: 1 × Shrine
- [db954e34-7c39-46e8-b129-bde3f751b395] shared: 1 × Ecological Testing Station
- [67f39f1d-4fab-4e58-a56d-225876e5c147] shared: 1 × Cistern
- [7c4efbfd-20dc-47c6-b9e2-ea90601f5e7e] shared: 1 × Orgiz Processing Station
- [736b659f-6b4c-4cd8-8f1d-fcdb85e41cfe] shared: 1 × Treachery Card Stash
- [252f151b-3f56-44fc-8d3a-852007c2d776] shared: 1 × Spice Stash
- [3180f6b5-95a8-4b78-9670-16267ba4739d] shared: 1 × Ornithopter
- [4e646e5d-f923-45d2-8f36-0da8c8560e9b] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Seat 3 is ready.
- One card was dealt to Fremen.
- Fremen troop moved to Tabr.
- 1 troop taken from Fedaykin.
- Fremen troops moved to Tabr.
- 9 troops taken from Normal troop.
- Setup: Starting troops.
- Seat 1 is ready.

Recent chat:
[table] Emperor (Jules): Fremen do setup
```
### `say` {"to":"table","text":"Ten Fremen hold Sietch Tabr. We’ve drawn our starting card and are ready."}

```
Sent to table.
```
### `note` {"text":"Chani is safe from betrayal. Reserves: 8 regulars (04037d70), 2 Fedaykin (a1a8a84f). Keep the Fedaykin mobile. Family Atomics could expose Carthag to the storm if we position near the Shield Wall. No battle cards yet."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:32 Chani is safe from betrayal. Reserves: 8 regulars (04037d70), 2 Fedaykin (a1a8a84f). Keep the Fedaykin mobile. Family Atomics could expose Carthag to the storm if we position near the Shield Wall. No battle cards yet.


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
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.
Why you were woken:
- The game: Setup step "Starting troops" needs you.
- Jules wrote (table): "Fremen do setup"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(7 earlier changes; `look log` has them)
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Emperor 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [65889f0f-6f8c-465c-b6a1-bc40b86cc428].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [2475d7ef-7555-4442-a795-3898b2d45a8a].
- Leaders in hand: Stilgar [d7367937-cdf9-4552-b278-9f830a1bb37d], Chani [7864dacc-c8ef-4653-a27c-074e10f8a0fc], Otheym [767780a0-6f3f-42e2-9417-ad6d989f425f], Shaddout Mapes [c2e14b99-6842-43bc-a8b2-4b152ae2c197], Jamis [d0b94f6e-369b-42f2-bd86-d0960524f7a0].
- Normal troop: 17 in all: 17 in off the board [04037d70-6a9c-437e-ada5-55dd0cef0470]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a1a8a84f-454c-4076-8f47-757c8e5258e0]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [aca6ea28-f190-499e-ae42-11f229711166] shared: 33 × Treachery Deck, face down
- [4ea58ea3-2f8b-4bb0-83a9-701d6c29fed5] shared: 29 × Spice Deck, face down
- [74e2af81-1672-4241-a427-7563f0d6e284] shared: 12 × Nexus Deck, face down
- [496ec014-90aa-4120-b96c-47517bb1b0da] shared: 6 × Stronghold Deck, face down
- [76d1a70f-82c9-47cd-a562-d6f49537efc9] shared: 14 × Leader Skill Deck, face down
- [327572ab-a790-42e2-b347-9576dfd170d2] shared: 13 × Homeworld Deck, face down
- [ab12594a-f72c-43e5-8133-e47c7c187041] shared: 1 × Cheap Hero Traitor Card, face down
- [7b828e47-8dd8-4f7a-bfc7-388a880c3be3] shared: 6 × Storm Deck, face down
- [a400467a-dd86-4acc-976b-e984499c442f] shared: 1 × Tleilaxu Tanks
- [d4b359f1-f6c6-487d-9df0-0e681f9f90f5] shared: 1 × Heighliners
- [d91abb6b-b70a-4894-899e-82451b34465f] shared: 1 × Spice Production
- [4b569356-53e3-4ef3-a63a-cd6be470efef] shared: 1 × Jacurutu Sietch
- [bf717996-af19-45c1-9e7d-d413e41fb6c6] shared: 1 × Shrine
- [db954e34-7c39-46e8-b129-bde3f751b395] shared: 1 × Ecological Testing Station
- [67f39f1d-4fab-4e58-a56d-225876e5c147] shared: 1 × Cistern
- [7c4efbfd-20dc-47c6-b9e2-ea90601f5e7e] shared: 1 × Orgiz Processing Station
- [736b659f-6b4c-4cd8-8f1d-fcdb85e41cfe] shared: 1 × Treachery Card Stash
- [252f151b-3f56-44fc-8d3a-852007c2d776] shared: 1 × Spice Stash
- [3180f6b5-95a8-4b78-9670-16267ba4739d] shared: 1 × Ornithopter
- [4e646e5d-f923-45d2-8f36-0da8c8560e9b] shared: 9 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Jules): Fremen do setup
```