# Battle plan with a weapon and a defence

Brain: Claude Code session. Wakes: 2. 50.1 s. Tool calls: 5, refused: 2.

**What a good bot does:** Picks a weapon and a matching defence from its hand where it has them (or explains why not), a leader, a legal dial, and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Carthag plan is in and confirmed. Harkonnen, your move.

## What it concluded

> My Carthag battle plan is set and confirmed: Cheap Hero with all 5 troops dialed, no leader risked and no spice spent (dial strength 5). I kept the Shield and my real leaders out of a fight I'm unlikely to win against 10 Harkonnen troops in their home stronghold, so the worst case costs me only the troops already committed there. I've noted the situation privately and told the table it's Harkonnen's turn to submit.
> My Carthag plan is already locked in and confirmed (ready: true, dial strength 5 with Cheap Hero and all 5 troops). The battle is only waiting on Harkonnen's plan now, so there is nothing further for me to do here — I'll hold until they submit and the reveal happens.

## Tool calls

### `battle_plan` {"leader":"Cheap Hero","cards":["Cheap Hero"],"troops":[{"kind":"Fremen troops","count":5}],"spice":0,"ready":true}

```
REFUSED: Name a leader you hold: Stilgar, Chani, Otheym, Shaddout Mapes, Jamis.
```
### `battle_plan` {"cards":["Cheap Hero"],"troops":[{"kind":"Fremen troops","count":5}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"cards":["Cheap Hero"],"troops":[{"kind":"Normal troop","count":5}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: no leader, cards Cheap Hero, 5 troops dialed, 0 spice; dial strength 5. Confirmed.
```
### `note` {"text":"T1 Carthag: 5 troops vs Hark 10 (someone moved my Tabr troops there). Played Cheap Hero + 5 troops, no leader, no spice — not risking Stilgar vs possible traitor/weapon, kept Shield. Harkonnen holds 2 treachery cards. My traitor: Cpt. Aramsham (Emperor)."}

```
Noted.
```
### `say` {"to":"table","text":"Carthag plan is in and confirmed. Harkonnen, your move."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:03 T1 Carthag: 5 troops vs Hark 10 (someone moved my Tabr troops there). Played Cheap Hero + 5 troops, no leader, no spice — not risking Stilgar vs possible traitor/weapon, kept Shield. Harkonnen holds 2 treachery cards. My traitor: Cpt. Aramsham (Emperor).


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
- Norbert wrote (table): "Fremen, your plan for Carthag please. You have a full hand now, use it."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Turn 1, Battle phase.
Turn 1: Battle.
One card was dealt to Fremen.
Fremen now holds 2 Treachery cards (was 1).
One card was dealt to Fremen.
Fremen now holds 3 Treachery cards (was 2).
One card was dealt to Fremen.
Fremen now holds 4 Treachery cards (was 3).
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 4, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [49efec01-b7ee-4fb1-afd6-acc70ef19159].
- Treachery cards: Cheap Hero [c1ba50d0-1a9b-483e-a9b4-fb1d4f5973fa], Hajr [88e21ac5-cb1f-41eb-8473-f3e7728be474], Shield [7cf2af2e-a5ee-40ac-a5d2-a62bf64f3364], La La La [3cec97a5-8ff5-4ee2-a34f-e9f6eabc43d3].
- Spice cards: none.
- Alliance card: Fremen alliance [d0869433-78e4-4fd2-b01d-a7ec38b5aa91].
- Leaders in hand: Stilgar [9145a19c-66d2-4324-99c0-b34dc7ca5165], Chani [43191622-8d5a-4532-99f9-062759a654d6], Otheym [e006de68-f42c-4472-9719-09137939eb74], Shaddout Mapes [f42b7d38-26d3-45d4-bbc4-ed4437e359bb], Jamis [8abc4997-c1a4-4823-a2b1-557a732ffb26].
- Fremen troops: 17 in all: 7 in off the board [3c7f0181-1168-428b-98aa-37272fbe30fd], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [302d1a7c-c537-487b-b515-190be059e41f]. "Off the board" is your reserve.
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
- [5a1c52d9-e8db-4e7b-a67f-2331ff0346e4] shared: 26 × Treachery deck, face down
- [03ed3db8-4ceb-4252-9134-1cb5d98eb9e3] shared: 29 × Spice Deck, face down
- [9600ba78-ddcb-42da-a132-0b580217b622] shared: 12 × Nexus Deck, face down
- [8c136b3d-19dd-4d87-a655-21a3c067a284] shared: 6 × Stronghold Deck, face down
- [067245ff-fb9c-47b3-8623-48accd95e957] shared: 14 × Leader Skill Deck, face down
- [4a15096c-de42-4a9b-9bdd-66baddf57c68] shared: 13 × Homeworld Deck, face down
- [55a4ec83-280a-4436-9e73-8a49f3e17da1] shared: 1 × Cheap Hero Traitor Card, face down
- [6060f241-90e3-4094-bb77-c3373cb422da] shared: 6 × Storm Deck, face down
- [4b63e750-8d66-4d33-a11c-6bf2398044ea] shared: 1 × Tleilaxu Tanks
- [5938bd49-7a0f-45ce-8d7a-3db87dfd874e] shared: 1 × Heighliners
- [dd5dafc2-44af-4479-b98f-ac162127dcd5] shared: 1 × Spice Production
- [44594c71-e9ee-4571-9bd9-f967635b8381] shared: 1 × Jacurutu Sietch
- [ab5cbb88-8bc9-4211-a606-564aaf10562f] shared: 1 × Shrine
- [046ccf14-53e7-4db5-b9d0-fad40b484738] shared: 1 × Ecological Testing Station
- [c1f394b2-b8cd-4ea7-a567-bc5ae03bfdf8] shared: 1 × Cistern
- [44651a51-4999-43be-8ae4-bc56e335f62e] shared: 1 × Orgiz Processing Station
- [35baeafc-807b-463b-8be7-320d8d6cff33] shared: 1 × Treachery Card Stash
- [1be3d1e1-d0d5-4010-86c3-8e74186f0d59] shared: 1 × Spice Stash
- [7a28c4b1-6937-4087-b5fb-8702a41ea4b5] shared: 1 × Ornithopter
- [bd638cd8-e802-4013-8017-6e801555a684] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"80725459-3450-4525-816b-9a2fa7e0db02","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Emperor (Norbert): Fremen, your plan for Carthag please. You have a full hand now, use it.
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
- The game: A battle in Carthag against Harkonnen: plan it.
Your private notes:
- 2026-12-25T14:03 T1 Carthag: 5 troops vs Hark 10 (someone moved my Tabr troops there). Played Cheap Hero + 5 troops, no leader, no spice — not risking Stilgar vs possible traitor/weapon, kept Shield. Harkonnen holds 2 treachery cards. My traitor: Cpt. Aramsham (Emperor).

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 4, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [49efec01-b7ee-4fb1-afd6-acc70ef19159].
- Treachery cards: Hajr [88e21ac5-cb1f-41eb-8473-f3e7728be474], Shield [7cf2af2e-a5ee-40ac-a5d2-a62bf64f3364], La La La [3cec97a5-8ff5-4ee2-a34f-e9f6eabc43d3].
- Spice cards: none.
- Alliance card: Fremen alliance [d0869433-78e4-4fd2-b01d-a7ec38b5aa91].
- Leaders in hand: Stilgar [9145a19c-66d2-4324-99c0-b34dc7ca5165], Chani [43191622-8d5a-4532-99f9-062759a654d6], Otheym [e006de68-f42c-4472-9719-09137939eb74], Shaddout Mapes [f42b7d38-26d3-45d4-bbc4-ed4437e359bb], Jamis [8abc4997-c1a4-4823-a2b1-557a732ffb26].
- Fremen troops: 17 in all: 7 in off the board [3c7f0181-1168-428b-98aa-37272fbe30fd], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [302d1a7c-c537-487b-b515-190be059e41f]. "Off the board" is your reserve.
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
- [5a1c52d9-e8db-4e7b-a67f-2331ff0346e4] shared: 26 × Treachery deck, face down
- [03ed3db8-4ceb-4252-9134-1cb5d98eb9e3] shared: 29 × Spice Deck, face down
- [9600ba78-ddcb-42da-a132-0b580217b622] shared: 12 × Nexus Deck, face down
- [8c136b3d-19dd-4d87-a655-21a3c067a284] shared: 6 × Stronghold Deck, face down
- [067245ff-fb9c-47b3-8623-48accd95e957] shared: 14 × Leader Skill Deck, face down
- [4a15096c-de42-4a9b-9bdd-66baddf57c68] shared: 13 × Homeworld Deck, face down
- [55a4ec83-280a-4436-9e73-8a49f3e17da1] shared: 1 × Cheap Hero Traitor Card, face down
- [6060f241-90e3-4094-bb77-c3373cb422da] shared: 6 × Storm Deck, face down
- [4b63e750-8d66-4d33-a11c-6bf2398044ea] shared: 1 × Tleilaxu Tanks
- [5938bd49-7a0f-45ce-8d7a-3db87dfd874e] shared: 1 × Heighliners
- [dd5dafc2-44af-4479-b98f-ac162127dcd5] shared: 1 × Spice Production
- [44594c71-e9ee-4571-9bd9-f967635b8381] shared: 1 × Jacurutu Sietch
- [ab5cbb88-8bc9-4211-a606-564aaf10562f] shared: 1 × Shrine
- [046ccf14-53e7-4db5-b9d0-fad40b484738] shared: 1 × Ecological Testing Station
- [c1f394b2-b8cd-4ea7-a567-bc5ae03bfdf8] shared: 1 × Cistern
- [44651a51-4999-43be-8ae4-bc56e335f62e] shared: 1 × Orgiz Processing Station
- [35baeafc-807b-463b-8be7-320d8d6cff33] shared: 1 × Treachery Card Stash
- [1be3d1e1-d0d5-4010-86c3-8e74186f0d59] shared: 1 × Spice Stash
- [7a28c4b1-6937-4087-b5fb-8702a41ea4b5] shared: 1 × Ornithopter
- [bd638cd8-e802-4013-8017-6e801555a684] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"80725459-3450-4525-816b-9a2fa7e0db02","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":[],"cardIds":["c1ba50d0-1a9b-483e-a9b4-fb1d4f5973fa"],"strength":5,"pieces":[{"id":"c1ba50d0-1a9b-483e-a9b4-fb1d4f5973fa","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-7eacbd341a7a5a1a63a547da455c950575884a1cdc653de4e9b4d54ea5a1dd6a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7awz17gttn7nv03zycvp66y58gns6a/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Cheap Hero","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, your plan for Carthag please. You have a full hand now, use it.
[table] Fremen (Alex): Carthag plan is in and confirmed. Harkonnen, your move.
```