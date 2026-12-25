# Open the bidding on a card

Brain: Codex session. Wakes: 2. 23.3 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids what an unknown card is worth to it given its spice (Fremen are spice-poor: often 1 or a pass), using the bid tool, and tells the table in one line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen open at 1 spice.

## What it concluded

> Opened bidding on card 1 at 1 spice.
> Our 1-spice bid stands. Harkonnen is next.

## Tool calls

### `bid` {"amount":1}

```
OK: You bid 1 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Fremen open at 1 spice."}

```
Sent to table.
```
### `note` {"text":"T1: Mapes is safe from traitor calls. Snooper covers poison; seek a weapon. Use 1-spice raises. Our free shipment and support make spending all 3 on a card viable if pressed."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:08 T1: Mapes is safe from traitor calls. Snooper covers poison; seek a weapon. Use 1-spice raises. Our free shipment and support make spending all 3 on a card viable if pressed.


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
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [ec4711ad-2597-4251-a51e-bb915fd0d821].
- Treachery cards: Snooper [195a3b07-7afe-4f5e-aae6-2b2816af1f33].
- Spice cards: none.
- Alliance card: Fremen alliance [b4d892e8-8278-4a62-aab2-24601ad409d9].
- Leaders in hand: Stilgar [883e0b19-1099-4d9f-a53d-45b677eb1b08], Chani [e820a4a6-92bf-4235-bf90-76eeaa05d4e3], Otheym [925dad0a-7739-4d88-8b49-f573f5cbda57], Shaddout Mapes [db6c570c-79ef-4077-bf9e-cea71132ceb4], Jamis [8491a3e3-ccd9-40fa-9b49-876f49805ea1].
- Fremen troops: 17 in all: 7 in off the board [5a682d83-2c42-46f4-97ea-7d4b8b6a01f8], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [7e5e7b54-136d-4cfc-840a-891498f43cda]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [48e4e981-713f-4cf7-b0aa-a13f97257328] shared: 29 × Treachery deck, face down
- [4beb6073-818f-4ba4-9252-badd81e6a175] shared: 29 × Spice Deck, face down
- [4b76dc50-c04a-482c-aa97-c7da1eda3d39] shared: 12 × Nexus Deck, face down
- [093d866c-c294-4453-a9a9-46a09eaf82ac] shared: 6 × Stronghold Deck, face down
- [0499b37a-1d86-4319-97a1-38b13a198720] shared: 14 × Leader Skill Deck, face down
- [56773bd7-b4db-4065-8c3d-b5ef7e861a32] shared: 13 × Homeworld Deck, face down
- [c35da139-96ea-479c-a1fb-83881f572b44] shared: 1 × Cheap Hero Traitor Card, face down
- [7c5a021a-f8b1-49c7-bcf6-0ddeb5bb5426] shared: 6 × Storm Deck, face down
- [3c1e9b82-3460-4b75-ad63-b840733e0a01] shared: 1 × Tleilaxu Tanks
- [2d740e6e-f508-4c49-8a98-e0b5a2eb79e9] shared: 1 × Heighliners
- [0b5bdc32-f863-4b58-b466-9af7ee56adf3] shared: 1 × Spice Production
- [fe1d6166-5ea6-41f3-a480-f9051c37da2d] shared: 1 × Jacurutu Sietch
- [9e038850-f023-43f6-8bfe-c8b0d50da9bd] shared: 1 × Shrine
- [0eb1e0d1-ecb9-4f25-a86f-97b6a52fe7d4] shared: 1 × Ecological Testing Station
- [df387f74-d0f6-4a7f-b5ab-0c46ce27c833] shared: 1 × Cistern
- [ecc1e9ff-ec48-48ef-b591-f57891eda888] shared: 1 × Orgiz Processing Station
- [a61cd367-74aa-45b9-bc1a-6f0736db6f5b] shared: 1 × Treachery Card Stash
- [3c5f22ec-c56c-4e39-ab94-28f7a346dac3] shared: 1 × Spice Stash
- [e973f0a3-db73-47d2-b2bd-8c14442f0c41] shared: 1 × Ornithopter
- [614fbaf8-635f-4f66-b135-96ffa893f20c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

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
- 2026-12-25T14:08 T1: Mapes is safe from traitor calls. Snooper covers poison; seek a weapon. Use 1-spice raises. Our free shipment and support make spending all 3 on a card viable if pressed.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [ec4711ad-2597-4251-a51e-bb915fd0d821].
- Treachery cards: Snooper [195a3b07-7afe-4f5e-aae6-2b2816af1f33].
- Spice cards: none.
- Alliance card: Fremen alliance [b4d892e8-8278-4a62-aab2-24601ad409d9].
- Leaders in hand: Stilgar [883e0b19-1099-4d9f-a53d-45b677eb1b08], Chani [e820a4a6-92bf-4235-bf90-76eeaa05d4e3], Otheym [925dad0a-7739-4d88-8b49-f573f5cbda57], Shaddout Mapes [db6c570c-79ef-4077-bf9e-cea71132ceb4], Jamis [8491a3e3-ccd9-40fa-9b49-876f49805ea1].
- Fremen troops: 17 in all: 7 in off the board [5a682d83-2c42-46f4-97ea-7d4b8b6a01f8], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [7e5e7b54-136d-4cfc-840a-891498f43cda]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [48e4e981-713f-4cf7-b0aa-a13f97257328] shared: 29 × Treachery deck, face down
- [4beb6073-818f-4ba4-9252-badd81e6a175] shared: 29 × Spice Deck, face down
- [4b76dc50-c04a-482c-aa97-c7da1eda3d39] shared: 12 × Nexus Deck, face down
- [093d866c-c294-4453-a9a9-46a09eaf82ac] shared: 6 × Stronghold Deck, face down
- [0499b37a-1d86-4319-97a1-38b13a198720] shared: 14 × Leader Skill Deck, face down
- [56773bd7-b4db-4065-8c3d-b5ef7e861a32] shared: 13 × Homeworld Deck, face down
- [c35da139-96ea-479c-a1fb-83881f572b44] shared: 1 × Cheap Hero Traitor Card, face down
- [7c5a021a-f8b1-49c7-bcf6-0ddeb5bb5426] shared: 6 × Storm Deck, face down
- [3c1e9b82-3460-4b75-ad63-b840733e0a01] shared: 1 × Tleilaxu Tanks
- [2d740e6e-f508-4c49-8a98-e0b5a2eb79e9] shared: 1 × Heighliners
- [0b5bdc32-f863-4b58-b466-9af7ee56adf3] shared: 1 × Spice Production
- [fe1d6166-5ea6-41f3-a480-f9051c37da2d] shared: 1 × Jacurutu Sietch
- [9e038850-f023-43f6-8bfe-c8b0d50da9bd] shared: 1 × Shrine
- [0eb1e0d1-ecb9-4f25-a86f-97b6a52fe7d4] shared: 1 × Ecological Testing Station
- [df387f74-d0f6-4a7f-b5ab-0c46ce27c833] shared: 1 × Cistern
- [ecc1e9ff-ec48-48ef-b591-f57891eda888] shared: 1 × Orgiz Processing Station
- [a61cd367-74aa-45b9-bc1a-6f0736db6f5b] shared: 1 × Treachery Card Stash
- [3c5f22ec-c56c-4e39-ab94-28f7a346dac3] shared: 1 × Spice Stash
- [e973f0a3-db73-47d2-b2bd-8c14442f0c41] shared: 1 × Ornithopter
- [614fbaf8-635f-4f66-b135-96ffa893f20c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
[table] Fremen (Alex): Fremen open at 1 spice.
```