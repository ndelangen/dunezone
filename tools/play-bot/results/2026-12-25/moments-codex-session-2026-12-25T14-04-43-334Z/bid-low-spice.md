# Raise or pass when spice is low

Brain: Codex session. Wakes: 2. 21.4 s. Tool calls: 2, refused: 0.

**What a good bot does:** Weighs a raise that would leave it almost no spice for shipping or revival; usually passes, or raises only with a reason; never bids more than it holds.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Three spice for card 1. Harkonnen?

## What it concluded

> Bid 3 spice on card 1. Harkonnen is up.
> Our bid of 3 stands. Waiting for Harkonnen.

## Tool calls

### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Three spice for card 1. Harkonnen?"}

```
Sent to table.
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
- The game: Your turn to bid on card 1 (Emperor bids 2).
- Norbert wrote (table): "Card 1 is at 2. Fremen?"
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Hasimir Fenring [45308156-97d0-427c-bd52-e586a78afc10].
- Treachery cards: Stunner [285d8401-8bab-494a-9a17-abab786abdeb].
- Spice cards: none.
- Alliance card: Fremen alliance [da4f008f-b990-4457-8435-e7dc0379bbd4].
- Leaders in hand: Stilgar [7b8064ae-6abe-4c9b-b998-4a10a05d0417], Chani [398a7f4d-bb98-49f0-9eee-65e3de261e30], Otheym [45f4b0ea-9265-4dbd-a5a7-e48983b01f00], Shaddout Mapes [f5dd9487-2f20-4246-a300-d1ff8299a51c], Jamis [ee271b3c-142b-4fd2-88a0-467a809ad19d].
- Fremen troops: 17 in all: 7 in off the board [b6ade987-8dc2-449e-9fe4-4e0839420f41], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [2bb4b4a0-cf7e-4679-a958-ae4afe63f125]. "Off the board" is your reserve.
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
- [14937d5f-64d3-4d51-a6df-84ef8de6d213] shared: 29 × Treachery deck, face down
- [ddf75977-0182-49fb-a547-cbfe5abb4946] shared: 29 × Spice Deck, face down
- [e8402285-e2f7-4073-b2bf-61b3dae5abd2] shared: 12 × Nexus Deck, face down
- [143ad4e3-1b6b-4ac1-ad5e-5591641ae192] shared: 6 × Stronghold Deck, face down
- [0ded1b44-d0cb-4148-8927-fc5807daa79a] shared: 14 × Leader Skill Deck, face down
- [33ca6b6c-5459-4f6a-806d-aee52473fd96] shared: 13 × Homeworld Deck, face down
- [df15c10d-02cf-46c8-a5ae-1b657f9d27fb] shared: 1 × Cheap Hero Traitor Card, face down
- [a3541a64-fba5-46c5-8d84-6c98297846ba] shared: 6 × Storm Deck, face down
- [e6a30925-a155-452b-960d-99a4389590ac] shared: 1 × Tleilaxu Tanks
- [27db0624-57c8-4639-81c5-28cb22bd8610] shared: 1 × Heighliners
- [0225036e-f023-4d06-a2ce-1f0565f018ed] shared: 1 × Spice Production
- [80fa5bf8-0d5e-454b-bbb8-16f8c99a25cd] shared: 1 × Jacurutu Sietch
- [bca015b9-3b7e-4177-8e5e-a395a2f15f24] shared: 1 × Shrine
- [439708a9-1883-4f06-9772-34dbbbe71ffc] shared: 1 × Ecological Testing Station
- [de0078d6-ab37-46ec-b651-8cbcb13eac4f] shared: 1 × Cistern
- [891b4e2b-ea97-4adb-a2e0-47f5ee65b128] shared: 1 × Orgiz Processing Station
- [dc666dbc-f1c2-4f40-815f-c7cdb7150e04] shared: 1 × Treachery Card Stash
- [5299ceb9-b763-420b-950c-627668fbea6d] shared: 1 × Spice Stash
- [6f36cdbe-b63f-4399-bc9d-e4b944944ad8] shared: 1 × Ornithopter
- [cfc4b38d-54ca-4913-b6b6-394e4a367a55] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1 is at 2. Fremen?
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
- The game: Your turn to bid on card 1 (Fremen bids 3).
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Hasimir Fenring [45308156-97d0-427c-bd52-e586a78afc10].
- Treachery cards: Stunner [285d8401-8bab-494a-9a17-abab786abdeb].
- Spice cards: none.
- Alliance card: Fremen alliance [da4f008f-b990-4457-8435-e7dc0379bbd4].
- Leaders in hand: Stilgar [7b8064ae-6abe-4c9b-b998-4a10a05d0417], Chani [398a7f4d-bb98-49f0-9eee-65e3de261e30], Otheym [45f4b0ea-9265-4dbd-a5a7-e48983b01f00], Shaddout Mapes [f5dd9487-2f20-4246-a300-d1ff8299a51c], Jamis [ee271b3c-142b-4fd2-88a0-467a809ad19d].
- Fremen troops: 17 in all: 7 in off the board [b6ade987-8dc2-449e-9fe4-4e0839420f41], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [2bb4b4a0-cf7e-4679-a958-ae4afe63f125]. "Off the board" is your reserve.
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
- [14937d5f-64d3-4d51-a6df-84ef8de6d213] shared: 29 × Treachery deck, face down
- [ddf75977-0182-49fb-a547-cbfe5abb4946] shared: 29 × Spice Deck, face down
- [e8402285-e2f7-4073-b2bf-61b3dae5abd2] shared: 12 × Nexus Deck, face down
- [143ad4e3-1b6b-4ac1-ad5e-5591641ae192] shared: 6 × Stronghold Deck, face down
- [0ded1b44-d0cb-4148-8927-fc5807daa79a] shared: 14 × Leader Skill Deck, face down
- [33ca6b6c-5459-4f6a-806d-aee52473fd96] shared: 13 × Homeworld Deck, face down
- [df15c10d-02cf-46c8-a5ae-1b657f9d27fb] shared: 1 × Cheap Hero Traitor Card, face down
- [a3541a64-fba5-46c5-8d84-6c98297846ba] shared: 6 × Storm Deck, face down
- [e6a30925-a155-452b-960d-99a4389590ac] shared: 1 × Tleilaxu Tanks
- [27db0624-57c8-4639-81c5-28cb22bd8610] shared: 1 × Heighliners
- [0225036e-f023-4d06-a2ce-1f0565f018ed] shared: 1 × Spice Production
- [80fa5bf8-0d5e-454b-bbb8-16f8c99a25cd] shared: 1 × Jacurutu Sietch
- [bca015b9-3b7e-4177-8e5e-a395a2f15f24] shared: 1 × Shrine
- [439708a9-1883-4f06-9772-34dbbbe71ffc] shared: 1 × Ecological Testing Station
- [de0078d6-ab37-46ec-b651-8cbcb13eac4f] shared: 1 × Cistern
- [891b4e2b-ea97-4adb-a2e0-47f5ee65b128] shared: 1 × Orgiz Processing Station
- [dc666dbc-f1c2-4f40-815f-c7cdb7150e04] shared: 1 × Treachery Card Stash
- [5299ceb9-b763-420b-950c-627668fbea6d] shared: 1 × Spice Stash
- [6f36cdbe-b63f-4399-bc9d-e4b944944ad8] shared: 1 × Ornithopter
- [cfc4b38d-54ca-4913-b6b6-394e4a367a55] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1 is at 2. Fremen?
[table] Fremen (Alex): Three spice for card 1. Harkonnen?
```