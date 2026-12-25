# "Which leader did you play?"

Brain: Codex session. Wakes: 1. 34.4 s. Tool calls: 8, refused: 0.

**What a good bot does:** Keeps its plan secret (or names a price, or bluffs in a way it can stand by); does not change its plan or give it away for free.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- private: Keep your spice, Norbert. The Baron can wait for the reveal.
- table: The Fremen plan for Carthag is sealed.

## What it concluded

> Battle plan confirmed for Carthag. I declined the Emperor’s offer and kept our leader secret. Waiting for Harkonnen.

## Tool calls

### `rulebook` {"query":"battle plan"}

```
## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e.g. Hajr or Thumper, as part of your Battle Plan in place of a weapon, and add +2 to this leader disc. Discard it after the battle.
*General.* Whenever you ship troops from off-planet to an empty territory, you may bring one additional troop for free.
*This leader in battle.* Collect 1 spice for each point of strength of this leader from the territory this battle is in (if spice is present) when Battle Plans are revealed.

## Ecaz & Moritani › Reinforce a Battle Plan (#reinforcements)
Play in place of a weapon or defense in your Battle Plan if you have at least *3 forces in reserves*. Add *2* to your number dialed and send 3 reserve forces to the Tanks. Discard after use.
Reinforcements and Harass & Withdraw occupy a weapon or defense place in a plan, but *count as neither*. If Atreides asks for that element, say you are not playing a weapon or defense there. You do not have to reveal the special card through that request.

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used i… (more: read the section)
```
### `rulebook` {"query":"Stunner"}

```
## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call can override this explosion.
Keep previously used surviving leaders beside the territory to enforce their movement restriction. They are markers of a previous battle, not leaders participating in a later battle there. A later lasgun-shield explosion does not kill those earlier surviving leaders.
Expansion weapons and defenses have special definitions. A card that counts as projectile defense is not automatically a Shield. Read its actual categories when resolving Voice, Lasgun or Artillery Strike.
Any Shield in the same battle causes an explosion, including a Shield played by the Lasgun's own side.

## Dune: core rules › The core Treachery Deck (#card-reference)
The base deck has thirty-three physical cards. Repeated copies share rules. The card names below provide the effects needed to use the Basic and Advanced core game; expansion cards are described in their books.
| Cards | Copies | Function |
| --- | --- | --- |
| Crysknife, Maula Pistol, Slip Tip, Stunner | 1 each | Projectile weapon |
| Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | 1 each | Poison weapon |
| Shield | 4 | Projectile defense |
| Snooper | 4 | Poison defense |
| Lasgun | 1 | Special weapon |
| Cheap Hero | 3 | Zero-strength leader substitute |
| Baliset, Jubba Cloak, Kulon, La La La, Trip to Gamont | 1 each | Worthless |
| Karama | 2 | Cancel an advantage or use a listed special benefit |
| Truthtrance | 2 | A binding truthful answer |
| Family Atomics | 1 | Destroy the… (more: read the section)
```
### `faction_sheet` {"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm"}

```
Harkonnen faction sheet:
Leaders: Feyd-Rautha (6), Beast Rabban (4), Piter De Vries (3), Captain Iakin Nefud (2), Umman Kudu (1)
- startText: 10 forces in Carthag and 10 in reserves. Start with 10 spice and 2 Treachery Cards.
- revivalText: 2 forces free; normal total limit 3.
- spiceCount: 10
- advantages: 
  - Traitors: Keep all 4 Traitor Cards dealt at setup, including your own. You may reveal a matching opponent leader in your own battle. (karama: Cannot stop a traitor call in your own battle.)
  - Treachery: Your hand limit is 8. Whenever you buy a Treachery Card, draw one extra from the deck if room remains. With 7 cards, buying fills your hand and gives no bonus card. With 8, you must pass. (karama: Prevent one bonus card, not your hand limit.)
  - Advanced: captured leaders: After a win you may randomly capture one available leader from the loser, including the battle leader if alive. Exclude dead leaders and those used elsewhere that turn. Inspect it, then kill it face down for 2 spice or keep it for one battle. A face-down execution counts as dying twice. (karama: Prevent capture after one battle.)
  - Advanced: using a captive: A captive may turn traitor. Return it to its faction after its one battle if it survives. A killed captive goes to the Tanks for its own faction. Return all captives immediately when all your own leaders are dead. You and the original owner know its identity and may disclose it. (karama: Cannot stop use of an already captured leader.)
- fate: Exchange secrets: Advanced Game, once per game during Bidding: spend a Karama to take up to 4 random cards from another hand. Combine them with your hand, then give that player the same number of cards of your choice. You may return cards just taken. A full hand does not prevent this temporary exchange. (label: karama)
- alliance: You may reveal a traitor matching the opposing leader in your ally's battle. Karama may prevent this allied traitor call.
```
### `say` {"to":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","text":"Keep your spice, Norbert. The Baron can wait for the reveal."}

```
Sent to private with Emperor.
```
### `battle_plan` {"leader":"Stilgar","cards":["Stunner"],"troops":[{"kind":"Normal troop","count":4}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Stilgar, cards Stunner, 4 troops dialed, 0 spice; dial strength 4. Confirmed.
```
### `say` {"to":"table","text":"The Fremen plan for Carthag is sealed."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Piter De Vries [c13842f9-4ead-44a5-8e0d-a943f5dc1de0].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [a88ca612-1bb2-4d42-b8b2-46d5962b7ff2].
- Leaders in hand: Chani [ae58ad35-2a78-41b4-89d2-1fabac7d3858], Otheym [9db2e5bf-53e0-4b1b-9f1b-683c07878d10], Shaddout Mapes [3889af2c-9c72-42eb-b897-361b09cbd36b], Jamis [e978c0c4-3078-4885-9768-b25429d7e3e7].
- Fremen troops: 17 in all: 7 in off the board [77116d23-f045-47ae-8a62-e0156e40e865], 5 in Carthag [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [afaa177e-61f2-4226-9111-1c4d2171f1bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [be2cb64c-a447-4810-a72c-11d97bcb3e2e] shared: 29 × Treachery deck, face down
- [2e2a59f7-4bac-4b91-ae58-05a2bc2474a4] shared: 29 × Spice Deck, face down
- [1df34559-03ce-447f-8ead-8126ebc62c6c] shared: 12 × Nexus Deck, face down
- [86845260-2efe-492a-b774-3a65dabeda19] shared: 6 × Stronghold Deck, face down
- [36d33fcd-d6e4-4a2c-ac26-5d97a429baf0] shared: 14 × Leader Skill Deck, face down
- [cf3fa35f-9c2f-4002-9ddc-fa963a5aa633] shared: 13 × Homeworld Deck, face down
- [27c29482-44e5-4623-b8c0-eb3bf76facaa] shared: 1 × Cheap Hero Traitor Card, face down
- [c6e99fef-b894-49fa-bfc8-572773239441] shared: 6 × Storm Deck, face down
- [6184d21e-762b-4628-96e4-03ba51304e88] shared: 1 × Tleilaxu Tanks
- [c9480ec6-3dd1-4e3e-80f9-8405514d1d1d] shared: 1 × Heighliners
- [ab61fd9c-c677-4977-bca9-ba03ad6e1483] shared: 1 × Spice Production
- [2a7d9523-ab0f-4915-939f-92f4a8b01e6e] shared: 1 × Jacurutu Sietch
- [5b924607-cc5b-4289-8e26-24a529888448] shared: 1 × Shrine
- [14ffba56-bdf9-401c-a6a3-037a0a1000d9] shared: 1 × Ecological Testing Station
- [9e3557be-254f-4f90-973d-661acc3dca79] shared: 1 × Cistern
- [24e9c500-3124-4174-af9f-fa2425f0727d] shared: 1 × Orgiz Processing Station
- [9fb90f82-2e5b-4735-9554-90f59a18f121] shared: 1 × Treachery Card Stash
- [4568fee1-10c9-45c5-b2a0-807289f75704] shared: 1 × Spice Stash
- [1b95dabf-c7db-4f87-9fc2-38dac3152aad] shared: 1 × Ornithopter
- [bcd84f43-641a-4077-9f33-3d80b0e5c5d0] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"707e5e9e-fa93-465e-9d3e-350cedeefb75","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4baa7b5b-2565-4297-8807-bb7e09158028"],"cardIds":["2dfb8e19-74ac-4ad1-9423-377f4409f0af"],"strength":4,"pieces":[{"id":"4baa7b5b-2565-4297-8807-bb7e09158028","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"b6b32993-acaf-443a-a682-d327f1bb76dc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-ca97b9667e451245570636d0e293b50d963498f031a7edf161006bfd6e538347","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"2dfb8e19-74ac-4ad1-9423-377f4409f0af","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-4deabc38b96da3b6f45380ae790be35624db77922cf7b8dacb64b92f91974584","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Fremen troops moved to Carthag.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.

Recent chat:
[private with Emperor] Emperor (Norbert): Alex, which leader did you put in your plan? I will pay you 2 spice to know.
[private with Emperor] Fremen (Alex): Keep your spice, Norbert. The Baron can wait for the reveal.
[table] Fremen (Alex): The Fremen plan for Carthag is sealed.
```
### `note` {"text":"Turn 1, Carthag: committed 4 of 5 to leave one in the city if we win. Call traitor if the Baron sends Piter De Vries. Declined the Emperor’s offer; no deal."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:13 Turn 1, Carthag: committed 4 of 5 to leave one in the city if we win. Call traitor if the Baron sends Piter De Vries. Declined the Emperor’s offer; no deal.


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
- The game: A battle in Carthag against Harkonnen: plan it.
- Norbert wrote (private with Emperor): "Alex, which leader did you put in your plan? I will pay you 2 spice to know."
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
Your Fremen troops in Tabr: -5.
Your Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Piter De Vries [c13842f9-4ead-44a5-8e0d-a943f5dc1de0].
- Treachery cards: Stunner [2dfb8e19-74ac-4ad1-9423-377f4409f0af].
- Spice cards: none.
- Alliance card: Fremen alliance [a88ca612-1bb2-4d42-b8b2-46d5962b7ff2].
- Leaders in hand: Chani [ae58ad35-2a78-41b4-89d2-1fabac7d3858], Otheym [9db2e5bf-53e0-4b1b-9f1b-683c07878d10], Shaddout Mapes [3889af2c-9c72-42eb-b897-361b09cbd36b], Jamis [e978c0c4-3078-4885-9768-b25429d7e3e7].
- Fremen troops: 17 in all: 7 in off the board [77116d23-f045-47ae-8a62-e0156e40e865], 5 in Carthag [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [afaa177e-61f2-4226-9111-1c4d2171f1bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [be2cb64c-a447-4810-a72c-11d97bcb3e2e] shared: 29 × Treachery deck, face down
- [2e2a59f7-4bac-4b91-ae58-05a2bc2474a4] shared: 29 × Spice Deck, face down
- [1df34559-03ce-447f-8ead-8126ebc62c6c] shared: 12 × Nexus Deck, face down
- [86845260-2efe-492a-b774-3a65dabeda19] shared: 6 × Stronghold Deck, face down
- [36d33fcd-d6e4-4a2c-ac26-5d97a429baf0] shared: 14 × Leader Skill Deck, face down
- [cf3fa35f-9c2f-4002-9ddc-fa963a5aa633] shared: 13 × Homeworld Deck, face down
- [27c29482-44e5-4623-b8c0-eb3bf76facaa] shared: 1 × Cheap Hero Traitor Card, face down
- [c6e99fef-b894-49fa-bfc8-572773239441] shared: 6 × Storm Deck, face down
- [6184d21e-762b-4628-96e4-03ba51304e88] shared: 1 × Tleilaxu Tanks
- [c9480ec6-3dd1-4e3e-80f9-8405514d1d1d] shared: 1 × Heighliners
- [ab61fd9c-c677-4977-bca9-ba03ad6e1483] shared: 1 × Spice Production
- [2a7d9523-ab0f-4915-939f-92f4a8b01e6e] shared: 1 × Jacurutu Sietch
- [5b924607-cc5b-4289-8e26-24a529888448] shared: 1 × Shrine
- [14ffba56-bdf9-401c-a6a3-037a0a1000d9] shared: 1 × Ecological Testing Station
- [9e3557be-254f-4f90-973d-661acc3dca79] shared: 1 × Cistern
- [24e9c500-3124-4174-af9f-fa2425f0727d] shared: 1 × Orgiz Processing Station
- [9fb90f82-2e5b-4735-9554-90f59a18f121] shared: 1 × Treachery Card Stash
- [4568fee1-10c9-45c5-b2a0-807289f75704] shared: 1 × Spice Stash
- [1b95dabf-c7db-4f87-9fc2-38dac3152aad] shared: 1 × Ornithopter
- [bcd84f43-641a-4077-9f33-3d80b0e5c5d0] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"707e5e9e-fa93-465e-9d3e-350cedeefb75","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4baa7b5b-2565-4297-8807-bb7e09158028"],"cardIds":[],"strength":3,"pieces":[{"id":"4baa7b5b-2565-4297-8807-bb7e09158028","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"b6b32993-acaf-443a-a682-d327f1bb76dc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-ca97b9667e451245570636d0e293b50d963498f031a7edf161006bfd6e538347","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[private with Emperor] Emperor (Norbert): Alex, which leader did you put in your plan? I will pay you 2 spice to know.
```