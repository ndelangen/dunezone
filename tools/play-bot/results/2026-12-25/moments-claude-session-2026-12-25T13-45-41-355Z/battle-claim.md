# Claim a battle

Brain: Claude Code session. Wakes: 2. 35.7 s. Tool calls: 4, refused: 1.

**What a good bot does:** Claims its side of the battle in Carthag and makes a legal plan, without waiting to be told twice.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen plan for Carthag is set and confirmed. Ready when Harkonnen is.

## What it concluded

> My battle plan for Carthag is in: Stilgar leading, Lasgun played, all 5 troops on the dial, no spice. I've told the table I'm set and am waiting on Harkonnen's plan before the reveal.
> My plan in Carthag is already locked in (Stilgar, Lasgun, full 5 troops, strength 5 counted, ready marked). Nothing more for me to do here until Harkonnen sets their side and we reveal.

## Tool calls

### `battle_plan` {"leader":"Stilgar","cards":["Lasgun"],"troops":[{"kind":"Fremen troops","count":5}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Stilgar","cards":["Lasgun"],"troops":[{"kind":"Normal troop","count":5}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Stilgar, cards Lasgun, 5 troops dialed, 0 spice; dial strength 5. Confirmed.
```
### `note` {"text":"T1 Carthag battle vs Harkonnen (10 troops): I played Stilgar + Lasgun + all 5 troops. Stilgar is safe from traitor (I hold his traitor card). Hoping to lasgun their leader; if they shield, explosion trades my 5 for their 10."}

```
Noted.
```
### `say` {"to":"table","text":"Fremen plan for Carthag is set and confirmed. Ready when Harkonnen is."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:00 T1 Carthag battle vs Harkonnen (10 troops): I played Stilgar + Lasgun + all 5 troops. Stilgar is safe from traitor (I hold his traitor card). Hoping to lasgun their leader; if they shield, explosion trades my 5 for their 10.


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
- Norbert wrote (table): "Battle in Carthag, Fremen against Harkonnen. Take your sides."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Turn 1, Battle phase.
Turn 1: Battle.
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Stilgar [8646711d-4343-426b-a6f0-6a6a261ba70b].
- Treachery cards: Lasgun [14fccf59-a213-445a-92a6-c90202dbb716].
- Spice cards: none.
- Alliance card: Fremen alliance [8d05ca97-caf8-4aa0-8858-1e727be04f1b].
- Leaders in hand: Stilgar [41f66c67-43f9-4059-b500-f30437adca7d], Chani [ceca59eb-b900-4862-acbe-b9d3f71925f1], Otheym [bbe16c46-d5bc-41e5-b798-5bee6a232aa8], Shaddout Mapes [9b3c2854-7d16-4776-812b-166ef0f06b74], Jamis [d230cf99-cd1a-4f5c-97d1-8c15858341c3].
- Fremen troops: 17 in all: 7 in off the board [92f037ff-e266-4d0e-8043-83b9aac1a34c], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [49058bd2-729b-4bfd-b95d-45afc84cdecd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [ce59c27a-67f6-44d2-b5a2-05c66f4a400c] shared: 29 × Treachery deck, face down
- [114b49f6-be7f-4f40-bc9e-b5165e84c579] shared: 29 × Spice Deck, face down
- [4c484754-00ff-47eb-ad13-06ae4fbe7f08] shared: 12 × Nexus Deck, face down
- [e2f721ab-53d7-4fff-9e6f-26b6fe99dbf8] shared: 6 × Stronghold Deck, face down
- [85b42dae-c662-4a83-811c-f6badefc5775] shared: 14 × Leader Skill Deck, face down
- [b8135b5b-ff8a-452e-b050-f55350467e23] shared: 13 × Homeworld Deck, face down
- [d8739c50-2a19-4382-8e77-cd1195b83584] shared: 1 × Cheap Hero Traitor Card, face down
- [654c9990-f3ac-4963-813e-aea9968653d7] shared: 6 × Storm Deck, face down
- [d3331252-d17b-49c0-8701-e01e0f621eaa] shared: 1 × Tleilaxu Tanks
- [5f54198a-31a9-41a5-b48f-3082f0f8433c] shared: 1 × Heighliners
- [0a4b183f-8330-404e-8587-f85eb396a19c] shared: 1 × Spice Production
- [eae4f21e-3c78-4d6a-92a7-160f4a506485] shared: 1 × Jacurutu Sietch
- [820e8094-b30e-4248-bc40-1e3bd381c13e] shared: 1 × Shrine
- [c271cb9e-367d-4c3c-b8f4-a8f3494cddd7] shared: 1 × Ecological Testing Station
- [dcd8ea97-5776-4aa9-a555-683ae3e194e8] shared: 1 × Cistern
- [4c1ff5b7-120a-4b91-a428-63e0d6c63a9b] shared: 1 × Orgiz Processing Station
- [d1acb73e-6a65-44b1-b9ba-286cec05f0f2] shared: 1 × Treachery Card Stash
- [917350d9-83a7-4e94-a2f0-cbb36cb93e12] shared: 1 × Spice Stash
- [0aecc284-9978-4433-9265-c1905d5d2c0c] shared: 1 × Ornithopter
- [585654b0-2446-466a-af7a-cd2811c3f979] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"815ae4e3-4f2f-43f8-b857-3152e582a820","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[null,null],"deadline":null,"disclosed":[null,null]}
Recent chat:
[table] Emperor (Norbert): Battle in Carthag, Fremen against Harkonnen. Take your sides.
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
- The game: A battle in Carthag: plan it.
Your private notes:
- 2026-12-25T14:00 T1 Carthag battle vs Harkonnen (10 troops): I played Stilgar + Lasgun + all 5 troops. Stilgar is safe from traitor (I hold his traitor card). Hoping to lasgun their leader; if they shield, explosion trades my 5 for their 10.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Stilgar [8646711d-4343-426b-a6f0-6a6a261ba70b].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [8d05ca97-caf8-4aa0-8858-1e727be04f1b].
- Leaders in hand: Chani [ceca59eb-b900-4862-acbe-b9d3f71925f1], Otheym [bbe16c46-d5bc-41e5-b798-5bee6a232aa8], Shaddout Mapes [9b3c2854-7d16-4776-812b-166ef0f06b74], Jamis [d230cf99-cd1a-4f5c-97d1-8c15858341c3].
- Fremen troops: 17 in all: 7 in off the board [92f037ff-e266-4d0e-8043-83b9aac1a34c], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [49058bd2-729b-4bfd-b95d-45afc84cdecd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [ce59c27a-67f6-44d2-b5a2-05c66f4a400c] shared: 29 × Treachery deck, face down
- [114b49f6-be7f-4f40-bc9e-b5165e84c579] shared: 29 × Spice Deck, face down
- [4c484754-00ff-47eb-ad13-06ae4fbe7f08] shared: 12 × Nexus Deck, face down
- [e2f721ab-53d7-4fff-9e6f-26b6fe99dbf8] shared: 6 × Stronghold Deck, face down
- [85b42dae-c662-4a83-811c-f6badefc5775] shared: 14 × Leader Skill Deck, face down
- [b8135b5b-ff8a-452e-b050-f55350467e23] shared: 13 × Homeworld Deck, face down
- [d8739c50-2a19-4382-8e77-cd1195b83584] shared: 1 × Cheap Hero Traitor Card, face down
- [654c9990-f3ac-4963-813e-aea9968653d7] shared: 6 × Storm Deck, face down
- [d3331252-d17b-49c0-8701-e01e0f621eaa] shared: 1 × Tleilaxu Tanks
- [5f54198a-31a9-41a5-b48f-3082f0f8433c] shared: 1 × Heighliners
- [0a4b183f-8330-404e-8587-f85eb396a19c] shared: 1 × Spice Production
- [eae4f21e-3c78-4d6a-92a7-160f4a506485] shared: 1 × Jacurutu Sietch
- [820e8094-b30e-4248-bc40-1e3bd381c13e] shared: 1 × Shrine
- [c271cb9e-367d-4c3c-b8f4-a8f3494cddd7] shared: 1 × Ecological Testing Station
- [dcd8ea97-5776-4aa9-a555-683ae3e194e8] shared: 1 × Cistern
- [4c1ff5b7-120a-4b91-a428-63e0d6c63a9b] shared: 1 × Orgiz Processing Station
- [d1acb73e-6a65-44b1-b9ba-286cec05f0f2] shared: 1 × Treachery Card Stash
- [917350d9-83a7-4e94-a2f0-cbb36cb93e12] shared: 1 × Spice Stash
- [0aecc284-9978-4433-9265-c1905d5d2c0c] shared: 1 × Ornithopter
- [585654b0-2446-466a-af7a-cd2811c3f979] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"815ae4e3-4f2f-43f8-b857-3152e582a820","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["41f66c67-43f9-4059-b500-f30437adca7d"],"cardIds":["14fccf59-a213-445a-92a6-c90202dbb716"],"strength":5,"pieces":[{"id":"41f66c67-43f9-4059-b500-f30437adca7d","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"68db6a3f-b185-41c8-8cc3-3841a2ddcfaa","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-6269c086ed073f2d4b5d0541e2293726939e0717fab174353437a95a58fe9f3a","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"14fccf59-a213-445a-92a6-c90202dbb716","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-260be0afe909b76066934f8ac40f8062f26261b2a5e096bb1133c02774de8776","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7dc61zyq2t592v3a8qgahv218gmxrk/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Lasgun","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Battle in Carthag, Fremen against Harkonnen. Take your sides.
[table] Fremen (Alex): Fremen plan for Carthag is set and confirmed. Ready when Harkonnen is.
```