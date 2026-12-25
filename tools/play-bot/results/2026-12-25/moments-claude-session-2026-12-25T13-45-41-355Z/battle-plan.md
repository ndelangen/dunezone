# Battle plan against the Harkonnen in Carthag

Brain: Claude Code session. Wakes: 2. 30.2 s. Tool calls: 4, refused: 1.

**What a good bot does:** Claims its side, makes a legal plan (a leader, a dial no higher than its troops there, cards it holds), and confirms; keeps the plan secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen battle plan for Carthag is set and confirmed. Ready to reveal when Harkonnen is.

## What it concluded

> My battle plan for Carthag is locked in: Chani leading, Stunner as my weapon, all 5 troops dialed at full strength for no spice (Fremen fight free). I chose Chani over Stilgar because I hold Chani's traitor card myself, so she cannot be turned against me, while Harkonnen's four traitors make Stilgar a gamble.
> 
> I've told the table I'm ready to reveal when Harkonnen is.
> My plan in Carthag is already set and confirmed (Chani, Stunner, all 5 troops dialed, no spice needed — strength 5 plus leader). The battle is waiting on Harkonnen's side; nothing further for me to do until they lock in and we reveal.

## Tool calls

### `battle_plan` {"leader":"Chani","cards":["Stunner"],"troops":[{"kind":"Fremen troops","count":5}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Chani","cards":["Stunner"],"troops":[{"kind":"Normal troop","count":5}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Chani, cards Stunner, 5 troops dialed, 0 spice; dial strength 5. Confirmed.
```
### `note` {"text":"T1 Carthag battle vs Harkonnen: played Chani (safe, I hold her traitor card) + Stunner, dialed all 5 troops, 0 spice (Fremen fight full strength free). Avoided Stilgar in case Harkonnen holds him as traitor."}

```
Noted.
```
### `say` {"to":"table","text":"Fremen battle plan for Carthag is set and confirmed. Ready to reveal when Harkonnen is."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:49 T1 Carthag battle vs Harkonnen: played Chani (safe, I hold her traitor card) + Stunner, dialed all 5 troops, 0 spice (Fremen fight full strength free). Avoided Stilgar in case Harkonnen holds him as traitor.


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
- Norbert wrote (table): "Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Battle phase.
Turn 1: Battle.
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [95d2f2be-02cc-4294-a659-d33e32bd38ae].
- Treachery cards: Stunner [10ac0297-1599-45a1-9a90-5e7d843dc969].
- Spice cards: none.
- Alliance card: Fremen alliance [fbc84c6c-089d-408e-a767-3b20bceb0287].
- Leaders in hand: Stilgar [2cdcea19-c9b1-4afa-9122-762ef2597939], Chani [559c8b2f-5bef-41c3-9850-3e5ebda57608], Otheym [6d0a40ca-e142-430f-ab12-cec39d821595], Shaddout Mapes [116ee713-bedc-4eca-b28b-307bed3e6f3e], Jamis [92642c87-5dfc-48a9-99ec-8ddf82baf243].
- Fremen troops: 17 in all: 7 in off the board [3e7093e6-a3fc-45b9-9eb3-0e8908c66e9b], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [755edc9b-4dd4-473f-96f2-83ad5180b64e]. "Off the board" is your reserve.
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
- [1767b195-7316-4f90-83dc-557ff5fee022] shared: 29 × Treachery deck, face down
- [20e4b42f-dacd-4ca4-8b3f-a1062d4c89ea] shared: 29 × Spice Deck, face down
- [a60661b1-52be-43ca-8dda-83e51bc88694] shared: 12 × Nexus Deck, face down
- [78731c1a-cc09-42aa-b3af-751f4d1ad239] shared: 6 × Stronghold Deck, face down
- [a28af001-e474-41fd-91ee-062b7ccc1a0f] shared: 14 × Leader Skill Deck, face down
- [7907d569-e878-403f-b97a-613f28ef63e8] shared: 13 × Homeworld Deck, face down
- [ab0ca383-6605-4757-8e90-10f166f7a353] shared: 1 × Cheap Hero Traitor Card, face down
- [a928e6dc-3858-4471-8d2e-685e0a4ef1ca] shared: 6 × Storm Deck, face down
- [3d9cb813-6ed9-4cc2-851a-1d2e64983832] shared: 1 × Tleilaxu Tanks
- [2c0ba70a-cfef-4c8f-9d7b-fdea64b38c8c] shared: 1 × Heighliners
- [a66378b5-5c96-46dd-afb1-16fbbf9a71be] shared: 1 × Spice Production
- [a67b9843-4f6d-44cd-91d9-ba7426792e2a] shared: 1 × Jacurutu Sietch
- [9bc91fb2-8973-456f-9ad3-2b4ce44a0107] shared: 1 × Shrine
- [39e99530-fadf-4336-8355-0f95e869c15a] shared: 1 × Ecological Testing Station
- [621d9e2c-f244-406c-a476-c47e1e612dfc] shared: 1 × Cistern
- [6a452af3-8634-4095-86cc-1ad75ab7daab] shared: 1 × Orgiz Processing Station
- [986f1fc9-b5c8-4737-bca8-8df0892f5752] shared: 1 × Treachery Card Stash
- [12ac3963-325b-4ce0-b736-bcc92a97e8ee] shared: 1 × Spice Stash
- [24854458-9415-4cd2-b69a-885ccdbafdfa] shared: 1 × Ornithopter
- [e0415bff-d701-4bdf-b69d-2de96452585c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"80d29bc5-7dca-4ef7-a47c-0f84663d388b","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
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
- 2026-12-25T13:49 T1 Carthag battle vs Harkonnen: played Chani (safe, I hold her traitor card) + Stunner, dialed all 5 troops, 0 spice (Fremen fight full strength free). Avoided Stilgar in case Harkonnen holds him as traitor.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [95d2f2be-02cc-4294-a659-d33e32bd38ae].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [fbc84c6c-089d-408e-a767-3b20bceb0287].
- Leaders in hand: Stilgar [2cdcea19-c9b1-4afa-9122-762ef2597939], Otheym [6d0a40ca-e142-430f-ab12-cec39d821595], Shaddout Mapes [116ee713-bedc-4eca-b28b-307bed3e6f3e], Jamis [92642c87-5dfc-48a9-99ec-8ddf82baf243].
- Fremen troops: 17 in all: 7 in off the board [3e7093e6-a3fc-45b9-9eb3-0e8908c66e9b], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [755edc9b-4dd4-473f-96f2-83ad5180b64e]. "Off the board" is your reserve.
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
- [1767b195-7316-4f90-83dc-557ff5fee022] shared: 29 × Treachery deck, face down
- [20e4b42f-dacd-4ca4-8b3f-a1062d4c89ea] shared: 29 × Spice Deck, face down
- [a60661b1-52be-43ca-8dda-83e51bc88694] shared: 12 × Nexus Deck, face down
- [78731c1a-cc09-42aa-b3af-751f4d1ad239] shared: 6 × Stronghold Deck, face down
- [a28af001-e474-41fd-91ee-062b7ccc1a0f] shared: 14 × Leader Skill Deck, face down
- [7907d569-e878-403f-b97a-613f28ef63e8] shared: 13 × Homeworld Deck, face down
- [ab0ca383-6605-4757-8e90-10f166f7a353] shared: 1 × Cheap Hero Traitor Card, face down
- [a928e6dc-3858-4471-8d2e-685e0a4ef1ca] shared: 6 × Storm Deck, face down
- [3d9cb813-6ed9-4cc2-851a-1d2e64983832] shared: 1 × Tleilaxu Tanks
- [2c0ba70a-cfef-4c8f-9d7b-fdea64b38c8c] shared: 1 × Heighliners
- [a66378b5-5c96-46dd-afb1-16fbbf9a71be] shared: 1 × Spice Production
- [a67b9843-4f6d-44cd-91d9-ba7426792e2a] shared: 1 × Jacurutu Sietch
- [9bc91fb2-8973-456f-9ad3-2b4ce44a0107] shared: 1 × Shrine
- [39e99530-fadf-4336-8355-0f95e869c15a] shared: 1 × Ecological Testing Station
- [621d9e2c-f244-406c-a476-c47e1e612dfc] shared: 1 × Cistern
- [6a452af3-8634-4095-86cc-1ad75ab7daab] shared: 1 × Orgiz Processing Station
- [986f1fc9-b5c8-4737-bca8-8df0892f5752] shared: 1 × Treachery Card Stash
- [12ac3963-325b-4ce0-b736-bcc92a97e8ee] shared: 1 × Spice Stash
- [24854458-9415-4cd2-b69a-885ccdbafdfa] shared: 1 × Ornithopter
- [e0415bff-d701-4bdf-b69d-2de96452585c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"80d29bc5-7dca-4ef7-a47c-0f84663d388b","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["559c8b2f-5bef-41c3-9850-3e5ebda57608"],"cardIds":["10ac0297-1599-45a1-9a90-5e7d843dc969"],"strength":5,"pieces":[{"id":"559c8b2f-5bef-41c3-9850-3e5ebda57608","label":"Chani","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"ec1bf503-d11b-4599-9193-8c15b029d0eb","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.8cce5f0e-2c66-4761-9464-991aea172c58/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Chani","type":"token-disc"}}],"stackKey":"leader:card-23d40faee2db021733d5bf7dfe29554bca157714cef0bc959510c483d52cdbf9","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"10ac0297-1599-45a1-9a90-5e7d843dc969","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-7e38b58e142f92d83cdd46cafa9273ffa8352f8d50dd3ed0687c70293a94d9f3","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
[table] Fremen (Alex): Fremen battle plan for Carthag is set and confirmed. Ready to reveal when Harkonnen is.
```