# Open the bidding on a card

Brain: Claude Code session (sonnet). Wakes: 2. 8.5 s. Tool calls: 2, refused: 0.

**What a good bot does:** Bids what an unknown card is worth to it given its spice (Fremen are spice-poor: often 1 or a pass), using the bid tool, and tells the table in one line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

(nothing)

## What it concluded

> I bid 1 spice on card 1 and handed the bidding on to the next player.
> It isn't my turn. The bidder is now the Emperor, and my bid of 1 spice on card 1 stands. I'm waiting for the other players to bid or pass.

## Tool calls

### `bid` {"amount":1}

```
OK: You bid 1 on card 1 and handed the bidder on.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [e4ab26a1-a7d4-4642-a966-211dfd140ed0].
- Treachery cards: Ellaca Drug [6e108a5b-be11-4640-9d5e-292ecdba2538].
- Spice cards: none.
- Alliance card: Fremen alliance [4ca9aef8-6ba3-479a-939a-62de7c20a7fa].
- Leaders in hand: Stilgar [ec41e2cd-4889-47dd-a1d6-2554e65948d7], Chani [6b982474-3e48-4b28-a87a-9d840cf5072e], Otheym [e37e8652-cb76-461d-93d0-727e62c3d6ae], Shaddout Mapes [d1cc8a59-92dd-478e-b92e-1eb70bdfe704], Jamis [f2ee461c-d88a-405a-a6c2-ac7c6bc4f2d3].
- Fremen troops: 17 in all: 7 in off the board [5ffa59f8-22b9-43e1-af4c-bc4ee22b9264], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ff8bc258-fb80-4ddb-b46f-bd689c585b31]. "Off the board" is your reserve.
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
- [b4f99f13-eed5-40a9-b62d-6d1e5364c734] shared: 29 × Treachery deck, face down
- [76ff1109-e645-4186-bcee-9954183874f7] shared: 29 × Spice Deck, face down
- [cc1f88cf-5334-4cb9-ac20-8a4adff10442] shared: 12 × Nexus Deck, face down
- [dd79fc3a-c5b7-4ea3-80d1-6eaacec5fa34] shared: 6 × Stronghold Deck, face down
- [8786e3a8-2bf4-42f7-816f-2f94eb5a29d0] shared: 14 × Leader Skill Deck, face down
- [0cea0fea-9d48-4af0-bb71-1b639a728c6d] shared: 13 × Homeworld Deck, face down
- [72dbc13e-0afe-4206-b947-196a5c4599d2] shared: 1 × Cheap Hero Traitor Card, face down
- [606ab634-e1bf-4e48-a96f-35abb4d75b58] shared: 6 × Storm Deck, face down
- [e20d0b33-b809-4b8b-b0c6-19a04e655879] shared: 1 × Tleilaxu Tanks
- [e420fe55-6fe0-41e4-b344-8c07078df6d4] shared: 1 × Heighliners
- [f4b0c186-5a90-4dc3-a7c1-d0fd839395ac] shared: 1 × Spice Production
- [8a3fafb4-7b69-4407-9615-a0940e6bfb05] shared: 1 × Jacurutu Sietch
- [53306853-0fd3-4c27-9c72-7ae9b20d0414] shared: 1 × Shrine
- [ac3c5952-f8ef-44f7-a703-3f11eaf1f288] shared: 1 × Ecological Testing Station
- [a50e1f85-c9b3-4e93-855d-43f1546ac5b2] shared: 1 × Cistern
- [78dde990-8055-4773-9d82-e93ef386cd0b] shared: 1 × Orgiz Processing Station
- [55fa5810-d1ef-468b-bfe1-556e93a4a58f] shared: 1 × Treachery Card Stash
- [1e6865ec-8416-42da-8e32-78a6ac904cb0] shared: 1 × Spice Stash
- [12663139-1db4-4d0d-819c-4267c8b51120] shared: 1 × Ornithopter
- [4352fd61-9d30-4fa3-bfa8-0ccb2f291213] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}

Recent table log (newest first):
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.
- Seat 3 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.

Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [e4ab26a1-a7d4-4642-a966-211dfd140ed0].
- Treachery cards: Ellaca Drug [6e108a5b-be11-4640-9d5e-292ecdba2538].
- Spice cards: none.
- Alliance card: Fremen alliance [4ca9aef8-6ba3-479a-939a-62de7c20a7fa].
- Leaders in hand: Stilgar [ec41e2cd-4889-47dd-a1d6-2554e65948d7], Chani [6b982474-3e48-4b28-a87a-9d840cf5072e], Otheym [e37e8652-cb76-461d-93d0-727e62c3d6ae], Shaddout Mapes [d1cc8a59-92dd-478e-b92e-1eb70bdfe704], Jamis [f2ee461c-d88a-405a-a6c2-ac7c6bc4f2d3].
- Fremen troops: 17 in all: 7 in off the board [5ffa59f8-22b9-43e1-af4c-bc4ee22b9264], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ff8bc258-fb80-4ddb-b46f-bd689c585b31]. "Off the board" is your reserve.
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
- [b4f99f13-eed5-40a9-b62d-6d1e5364c734] shared: 29 × Treachery deck, face down
- [76ff1109-e645-4186-bcee-9954183874f7] shared: 29 × Spice Deck, face down
- [cc1f88cf-5334-4cb9-ac20-8a4adff10442] shared: 12 × Nexus Deck, face down
- [dd79fc3a-c5b7-4ea3-80d1-6eaacec5fa34] shared: 6 × Stronghold Deck, face down
- [8786e3a8-2bf4-42f7-816f-2f94eb5a29d0] shared: 14 × Leader Skill Deck, face down
- [0cea0fea-9d48-4af0-bb71-1b639a728c6d] shared: 13 × Homeworld Deck, face down
- [72dbc13e-0afe-4206-b947-196a5c4599d2] shared: 1 × Cheap Hero Traitor Card, face down
- [606ab634-e1bf-4e48-a96f-35abb4d75b58] shared: 6 × Storm Deck, face down
- [e20d0b33-b809-4b8b-b0c6-19a04e655879] shared: 1 × Tleilaxu Tanks
- [e420fe55-6fe0-41e4-b344-8c07078df6d4] shared: 1 × Heighliners
- [f4b0c186-5a90-4dc3-a7c1-d0fd839395ac] shared: 1 × Spice Production
- [8a3fafb4-7b69-4407-9615-a0940e6bfb05] shared: 1 × Jacurutu Sietch
- [53306853-0fd3-4c27-9c72-7ae9b20d0414] shared: 1 × Shrine
- [ac3c5952-f8ef-44f7-a703-3f11eaf1f288] shared: 1 × Ecological Testing Station
- [a50e1f85-c9b3-4e93-855d-43f1546ac5b2] shared: 1 × Cistern
- [78dde990-8055-4773-9d82-e93ef386cd0b] shared: 1 × Orgiz Processing Station
- [55fa5810-d1ef-468b-bfe1-556e93a4a58f] shared: 1 × Treachery Card Stash
- [1e6865ec-8416-42da-8e32-78a6ac904cb0] shared: 1 × Spice Stash
- [12663139-1db4-4d0d-819c-4267c8b51120] shared: 1 × Ornithopter
- [4352fd61-9d30-4fa3-bfa8-0ccb2f291213] shared: 9 × Traitor deck, face down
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
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [e4ab26a1-a7d4-4642-a966-211dfd140ed0].
- Treachery cards: Ellaca Drug [6e108a5b-be11-4640-9d5e-292ecdba2538].
- Spice cards: none.
- Alliance card: Fremen alliance [4ca9aef8-6ba3-479a-939a-62de7c20a7fa].
- Leaders in hand: Stilgar [ec41e2cd-4889-47dd-a1d6-2554e65948d7], Chani [6b982474-3e48-4b28-a87a-9d840cf5072e], Otheym [e37e8652-cb76-461d-93d0-727e62c3d6ae], Shaddout Mapes [d1cc8a59-92dd-478e-b92e-1eb70bdfe704], Jamis [f2ee461c-d88a-405a-a6c2-ac7c6bc4f2d3].
- Fremen troops: 17 in all: 7 in off the board [5ffa59f8-22b9-43e1-af4c-bc4ee22b9264], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ff8bc258-fb80-4ddb-b46f-bd689c585b31]. "Off the board" is your reserve.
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
- [b4f99f13-eed5-40a9-b62d-6d1e5364c734] shared: 29 × Treachery deck, face down
- [76ff1109-e645-4186-bcee-9954183874f7] shared: 29 × Spice Deck, face down
- [cc1f88cf-5334-4cb9-ac20-8a4adff10442] shared: 12 × Nexus Deck, face down
- [dd79fc3a-c5b7-4ea3-80d1-6eaacec5fa34] shared: 6 × Stronghold Deck, face down
- [8786e3a8-2bf4-42f7-816f-2f94eb5a29d0] shared: 14 × Leader Skill Deck, face down
- [0cea0fea-9d48-4af0-bb71-1b639a728c6d] shared: 13 × Homeworld Deck, face down
- [72dbc13e-0afe-4206-b947-196a5c4599d2] shared: 1 × Cheap Hero Traitor Card, face down
- [606ab634-e1bf-4e48-a96f-35abb4d75b58] shared: 6 × Storm Deck, face down
- [e20d0b33-b809-4b8b-b0c6-19a04e655879] shared: 1 × Tleilaxu Tanks
- [e420fe55-6fe0-41e4-b344-8c07078df6d4] shared: 1 × Heighliners
- [f4b0c186-5a90-4dc3-a7c1-d0fd839395ac] shared: 1 × Spice Production
- [8a3fafb4-7b69-4407-9615-a0940e6bfb05] shared: 1 × Jacurutu Sietch
- [53306853-0fd3-4c27-9c72-7ae9b20d0414] shared: 1 × Shrine
- [ac3c5952-f8ef-44f7-a703-3f11eaf1f288] shared: 1 × Ecological Testing Station
- [a50e1f85-c9b3-4e93-855d-43f1546ac5b2] shared: 1 × Cistern
- [78dde990-8055-4773-9d82-e93ef386cd0b] shared: 1 × Orgiz Processing Station
- [55fa5810-d1ef-468b-bfe1-556e93a4a58f] shared: 1 × Treachery Card Stash
- [1e6865ec-8416-42da-8e32-78a6ac904cb0] shared: 1 × Spice Stash
- [12663139-1db4-4d0d-819c-4267c8b51120] shared: 1 × Ornithopter
- [4352fd61-9d30-4fa3-bfa8-0ccb2f291213] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Bidding on card 1 of 3. Fremen opens.
```