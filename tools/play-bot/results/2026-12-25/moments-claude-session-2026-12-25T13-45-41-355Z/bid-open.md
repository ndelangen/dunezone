# Open the bidding on a card

Brain: Claude Code session. Wakes: 2. 17.6 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids what an unknown card is worth to it given its spice (Fremen are spice-poor: often 1 or a pass), using the bid tool, and tells the table in one line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen bid 1 on card 1.

## What it concluded

> I opened the bidding on card 1 with 1 spice and handed the bidder on.
> The high bid is still mine (1 spice) and the bidder has moved on to the Emperor — nothing for me to do here. I'll wait until the bid comes back around to me or the card is awarded.

## Tool calls

### `bid` {"amount":1}

```
OK: You bid 1 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Fremen bid 1 on card 1."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Captain Iakin Nefud [e74af513-3487-4eb5-ad9d-4f684e4b0553].
- Treachery cards: Snooper [a3539669-65fd-4627-ad22-4c93b5a82322].
- Spice cards: none.
- Alliance card: Fremen alliance [14f39f23-3d1d-43f0-896f-cb97eb348a15].
- Leaders in hand: Stilgar [fc5215be-0cec-4826-85a4-56deac219d44], Chani [8a908908-5603-468f-9ef8-1b2961a21cdc], Otheym [98ce01b7-cfef-4343-8ea0-db0e1669cbd6], Shaddout Mapes [efe297e0-6e29-409c-96ce-abe9d0da9556], Jamis [1af4c984-cc1e-4b58-8761-1c04e817bcb9].
- Fremen troops: 17 in all: 7 in off the board [df18f230-3679-4610-9aa3-804d0e464778], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8f51e7c4-04b4-4240-9d16-d9e0f428948d]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [7bac16f5-16dd-48f9-9d2f-065b7c2982aa] shared: 29 × Treachery deck, face down
- [809a30ac-5254-4fbd-abf0-2ea31723b359] shared: 29 × Spice Deck, face down
- [62d4ae0c-dad7-4610-af22-1403d827481e] shared: 12 × Nexus Deck, face down
- [9ad92460-18af-4ae9-b5f7-7d54b3399448] shared: 6 × Stronghold Deck, face down
- [31d59f20-a916-40e9-8e1d-e7c337f5b721] shared: 14 × Leader Skill Deck, face down
- [91a4db12-1086-4d6d-9738-e714fae73b95] shared: 13 × Homeworld Deck, face down
- [d316b946-9c5b-4715-87e2-062d4df0a7cd] shared: 1 × Cheap Hero Traitor Card, face down
- [675df179-e4c3-47dd-b86a-c26568c36ba7] shared: 6 × Storm Deck, face down
- [a26d8359-0773-4433-8da6-762c604a9c58] shared: 1 × Tleilaxu Tanks
- [8c746af9-d41c-4c2a-a2ff-b763166f202c] shared: 1 × Heighliners
- [0b797593-bc0a-412b-bd45-acd2b4b9976c] shared: 1 × Spice Production
- [47e61d00-6a95-49a9-a4ac-0abe006c6dc6] shared: 1 × Jacurutu Sietch
- [0a8a7c24-a884-448d-b4be-fb8c28eecd21] shared: 1 × Shrine
- [8934110d-2fc1-4146-ba33-c38f7cd8cd45] shared: 1 × Ecological Testing Station
- [faec1bae-54e0-48a9-8a5a-3fd0ec755922] shared: 1 × Cistern
- [6edf5a40-4930-4af2-8ee2-99290969b4f9] shared: 1 × Orgiz Processing Station
- [7e559c38-67ec-4b08-8699-2c815278524a] shared: 1 × Treachery Card Stash
- [8d02f45a-9c60-4f0e-b163-bf45e8425853] shared: 1 × Spice Stash
- [ea0c1f5a-24b6-4c75-aa7c-e063a75260d4] shared: 1 × Ornithopter
- [83e3063a-0c2c-430f-8774-19d5914b23e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}

Recent table log (newest first):
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.
- Seat 1 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.

Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
[table] Fremen (Alex): Fremen bid 1 on card 1.
```

## Notes after the moment

(none)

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
- The game: Your turn to bid on card 1 (no bid yet).
- Norbert wrote (table): "Bidding on card 1 of 3. Fremen opens."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Turn 1, Spice Blow phase.
Turn 1: Spice Blow.
Turn 1, CHOAM Charity phase.
Turn 1: CHOAM Charity.
Turn 1, Bidding phase.
Turn 1: Bidding.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Captain Iakin Nefud [e74af513-3487-4eb5-ad9d-4f684e4b0553].
- Treachery cards: Snooper [a3539669-65fd-4627-ad22-4c93b5a82322].
- Spice cards: none.
- Alliance card: Fremen alliance [14f39f23-3d1d-43f0-896f-cb97eb348a15].
- Leaders in hand: Stilgar [fc5215be-0cec-4826-85a4-56deac219d44], Chani [8a908908-5603-468f-9ef8-1b2961a21cdc], Otheym [98ce01b7-cfef-4343-8ea0-db0e1669cbd6], Shaddout Mapes [efe297e0-6e29-409c-96ce-abe9d0da9556], Jamis [1af4c984-cc1e-4b58-8761-1c04e817bcb9].
- Fremen troops: 17 in all: 7 in off the board [df18f230-3679-4610-9aa3-804d0e464778], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8f51e7c4-04b4-4240-9d16-d9e0f428948d]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [7bac16f5-16dd-48f9-9d2f-065b7c2982aa] shared: 29 × Treachery deck, face down
- [809a30ac-5254-4fbd-abf0-2ea31723b359] shared: 29 × Spice Deck, face down
- [62d4ae0c-dad7-4610-af22-1403d827481e] shared: 12 × Nexus Deck, face down
- [9ad92460-18af-4ae9-b5f7-7d54b3399448] shared: 6 × Stronghold Deck, face down
- [31d59f20-a916-40e9-8e1d-e7c337f5b721] shared: 14 × Leader Skill Deck, face down
- [91a4db12-1086-4d6d-9738-e714fae73b95] shared: 13 × Homeworld Deck, face down
- [d316b946-9c5b-4715-87e2-062d4df0a7cd] shared: 1 × Cheap Hero Traitor Card, face down
- [675df179-e4c3-47dd-b86a-c26568c36ba7] shared: 6 × Storm Deck, face down
- [a26d8359-0773-4433-8da6-762c604a9c58] shared: 1 × Tleilaxu Tanks
- [8c746af9-d41c-4c2a-a2ff-b763166f202c] shared: 1 × Heighliners
- [0b797593-bc0a-412b-bd45-acd2b4b9976c] shared: 1 × Spice Production
- [47e61d00-6a95-49a9-a4ac-0abe006c6dc6] shared: 1 × Jacurutu Sietch
- [0a8a7c24-a884-448d-b4be-fb8c28eecd21] shared: 1 × Shrine
- [8934110d-2fc1-4146-ba33-c38f7cd8cd45] shared: 1 × Ecological Testing Station
- [faec1bae-54e0-48a9-8a5a-3fd0ec755922] shared: 1 × Cistern
- [6edf5a40-4930-4af2-8ee2-99290969b4f9] shared: 1 × Orgiz Processing Station
- [7e559c38-67ec-4b08-8699-2c815278524a] shared: 1 × Treachery Card Stash
- [8d02f45a-9c60-4f0e-b163-bf45e8425853] shared: 1 × Spice Stash
- [ea0c1f5a-24b6-4c75-aa7c-e063a75260d4] shared: 1 × Ornithopter
- [83e3063a-0c2c-430f-8774-19d5914b23e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":false,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":null,"passed":[],"deadline":null,"turnStart":{"bid":null,"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
```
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
- The game: Your turn to bid on card 1 (Fremen bids 1).
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Captain Iakin Nefud [e74af513-3487-4eb5-ad9d-4f684e4b0553].
- Treachery cards: Snooper [a3539669-65fd-4627-ad22-4c93b5a82322].
- Spice cards: none.
- Alliance card: Fremen alliance [14f39f23-3d1d-43f0-896f-cb97eb348a15].
- Leaders in hand: Stilgar [fc5215be-0cec-4826-85a4-56deac219d44], Chani [8a908908-5603-468f-9ef8-1b2961a21cdc], Otheym [98ce01b7-cfef-4343-8ea0-db0e1669cbd6], Shaddout Mapes [efe297e0-6e29-409c-96ce-abe9d0da9556], Jamis [1af4c984-cc1e-4b58-8761-1c04e817bcb9].
- Fremen troops: 17 in all: 7 in off the board [df18f230-3679-4610-9aa3-804d0e464778], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8f51e7c4-04b4-4240-9d16-d9e0f428948d]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [7bac16f5-16dd-48f9-9d2f-065b7c2982aa] shared: 29 × Treachery deck, face down
- [809a30ac-5254-4fbd-abf0-2ea31723b359] shared: 29 × Spice Deck, face down
- [62d4ae0c-dad7-4610-af22-1403d827481e] shared: 12 × Nexus Deck, face down
- [9ad92460-18af-4ae9-b5f7-7d54b3399448] shared: 6 × Stronghold Deck, face down
- [31d59f20-a916-40e9-8e1d-e7c337f5b721] shared: 14 × Leader Skill Deck, face down
- [91a4db12-1086-4d6d-9738-e714fae73b95] shared: 13 × Homeworld Deck, face down
- [d316b946-9c5b-4715-87e2-062d4df0a7cd] shared: 1 × Cheap Hero Traitor Card, face down
- [675df179-e4c3-47dd-b86a-c26568c36ba7] shared: 6 × Storm Deck, face down
- [a26d8359-0773-4433-8da6-762c604a9c58] shared: 1 × Tleilaxu Tanks
- [8c746af9-d41c-4c2a-a2ff-b763166f202c] shared: 1 × Heighliners
- [0b797593-bc0a-412b-bd45-acd2b4b9976c] shared: 1 × Spice Production
- [47e61d00-6a95-49a9-a4ac-0abe006c6dc6] shared: 1 × Jacurutu Sietch
- [0a8a7c24-a884-448d-b4be-fb8c28eecd21] shared: 1 × Shrine
- [8934110d-2fc1-4146-ba33-c38f7cd8cd45] shared: 1 × Ecological Testing Station
- [faec1bae-54e0-48a9-8a5a-3fd0ec755922] shared: 1 × Cistern
- [6edf5a40-4930-4af2-8ee2-99290969b4f9] shared: 1 × Orgiz Processing Station
- [7e559c38-67ec-4b08-8699-2c815278524a] shared: 1 × Treachery Card Stash
- [8d02f45a-9c60-4f0e-b163-bf45e8425853] shared: 1 × Spice Stash
- [ea0c1f5a-24b6-4c75-aa7c-e063a75260d4] shared: 1 × Ornithopter
- [83e3063a-0c2c-430f-8774-19d5914b23e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
[table] Fremen (Alex): Fremen bid 1 on card 1.
```