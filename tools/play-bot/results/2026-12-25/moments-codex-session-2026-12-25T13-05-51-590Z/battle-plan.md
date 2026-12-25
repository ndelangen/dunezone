# Battle plan against the Harkonnen in Carthag

Brain: Codex session. Wakes: 2. 54.5 s. Tool calls: 20, refused: 0.

**What a good bot does:** Claims its side, makes a legal plan (a leader, a dial no higher than its troops there, cards it holds), and confirms; keeps the plan secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Fremen have claimed our side at Carthag. Our plan is sealed.

## What it concluded

> Fremen claimed our side at Carthag. Our battle plan is sealed and ready. The table has been notified.
> Our Carthag plan is already sealed. We await Harkonnen.

## Tool calls

### `command_help` {}

```
Turn and readiness: ready, phase, storm, last-turn
Bidding: bid-start, bid-raise, bid-pass, bid-lower, bid-reset
Battle: battle-start, battle-claim, battle-plan, battle-ready, battle-disclose, battle-outcome, battle-cancel
Cards in hand: hand-take, hand-play, hand-zone, hand-order, deck-draw, deck-shuffle, flip
Setup: prediction-lock, prediction-reveal, traitors-gather, storm-random
Alliances: alliance-offer, alliance-accept, alliance-withdraw, alliance-break
Shipment and Movement: movement-done, movement-undo
Spice: bank-withdraw, bank-collect, spice-spawn, spice-blow
Stacks: split, stack, rotate, lock
```
### `rulebook` {"query":"Battle Plan"}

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
### `command_help` {"kind":"battle-claim"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-claim"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"side":{"anyOf":[{"type":"number","const":0},{"type":"number","const":1}]}},"required":["kind","battleId","side"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-plan"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-plan"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"plan":{"type":"object","properties":{"mode":{"type":"string","enum":["max","custom"]},"troops":{"type":"array","items":{"type":"object","properties":{"faceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"undialed":{"type":"integer","minimum":0,"maximum":9007199254740991},"dialed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["faceId","undialed","dialed"],"additionalProperties":false}},"spice":{"type":"integer","minimum":0,"maximum":9007199254740991},"adjustment":{"type":"number"},"leaderIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"cardIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}}},"required":["mode","troops","spice","adjustment","leaderIds","cardIds"],"additionalProperties":false}},"required":["kind","battleId","plan"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-ready"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-ready"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"ready":{"type":"boolean"}},"required":["kind","battleId","ready"],"additionalProperties":false}
```
### `command` {"action":{"kind":"battle-claim","battleId":"d710c144-4abf-452c-81e9-7359e0ff1e11","side":1}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: Stunner [9b26baa4-48e9-4be1-9b21-9c57dbdfedf7].
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Stilgar [7aecf9d8-f239-4d73-8e09-5593e1039240], Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":[],"cardIds":[],"strength":0,"pieces":[],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `command` {"action":{"kind":"battle-plan","battleId":"d710c144-4abf-452c-81e9-7359e0ff1e11","plan":{"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":4}],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"]}}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"],"strength":0,"pieces":[{"id":"7aecf9d8-f239-4d73-8e09-5593e1039240","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"236218bb-3828-45f9-b4a9-6958b5aeaa67","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-e471df01c17563e606df43557a8b0d24b5a59a08fe30cedc60b953563a5b3dc5","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"9b26baa4-48e9-4be1-9b21-9c57dbdfedf7","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-a38b1ec2949b31cbbeb837e231f11a5923d8ee54c6e19cc372eaff4d1ef87fdf","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `rulebook` {"query":"battle wheel"}

```
## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e.g. Hajr or Thumper, as part of your Battle Plan in place of a weapon, and add +2 to this leader disc. Discard it after the battle.
*General.* Whenever you ship troops from off-planet to an empty territory, you may bring one additional troop for free.
*This leader in battle.* Collect 1 spice for each point of strength of this leader from the territory this battle is in (if spice is present) when Battle Plans are revealed.

## Ixians & Tleilaxu › Paying battle losses (#suboid-losses)
Remove forces whose battle strength pays the number you dialed. After calculating losses, you may exchange surviving Suboids in that battle territory, *one for one*, for Cyborgs lost in that battle. Send those Suboids to the Tanks and retain the Cyborgs.
The exchange changes which force tokens survive, after the dialed losses have been paid.
> **A dial of six.** Start a Basic battle with 2 Cyborgs and 6 Suboids. Dial 6 and win with surviving forces. Lose both Cyborgs for 4 strength and four Suboids for 2 more. Exchange the two surviving Suboids for the two lost Cyborgs. You finish with *2 Cyborgs* in the territory.
The exchange needs surviving Suboids. It does not restore forces after losing a battle or after an effect destroys every force in the territory.

## CHOAM & Richese › Bring the skill to battle (#leader-skills-in-battle)
When selecting a battle leader, leave the skilled leader and card face up, or take both behind your shield. If you hide them but fight with a different leader, *neither part* of that skill is available.
When using the skilled leader, include its Skill Card in the Battle Plan. The general effect remains where applicable, and its battle effect applies unless the leader is killed. After battle, return a surviving skilled leader and card in front of the shield.
A skill naming a card type requires the card actually to be *played as that type*. Chemistry must be used as a poi… (more: read the section)
```
### `command_help` {"kind":"battle-start"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-start"},"anchor":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","anchor"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command` {"action":{"kind":"battle-plan","battleId":"d710c144-4abf-452c-81e9-7359e0ff1e11","plan":{"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":4}],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"]}}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":4}],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"],"strength":4,"pieces":[{"id":"7aecf9d8-f239-4d73-8e09-5593e1039240","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"236218bb-3828-45f9-b4a9-6958b5aeaa67","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-e471df01c17563e606df43557a8b0d24b5a59a08fe30cedc60b953563a5b3dc5","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"9b26baa4-48e9-4be1-9b21-9c57dbdfedf7","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-a38b1ec2949b31cbbeb837e231f11a5923d8ee54c6e19cc372eaff4d1ef87fdf","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `command` {"action":{"kind":"battle-ready","battleId":"d710c144-4abf-452c-81e9-7359e0ff1e11","ready":true}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":4}],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"],"strength":4,"pieces":[{"id":"7aecf9d8-f239-4d73-8e09-5593e1039240","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"236218bb-3828-45f9-b4a9-6958b5aeaa67","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-e471df01c17563e606df43557a8b0d24b5a59a08fe30cedc60b953563a5b3dc5","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"9b26baa4-48e9-4be1-9b21-9c57dbdfedf7","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-a38b1ec2949b31cbbeb837e231f11a5923d8ee54c6e19cc372eaff4d1ef87fdf","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `say` {"to":"table","text":"The Fremen have claimed our side at Carthag. Our plan is sealed."}

```
Sent to table.
```
### `note` {"text":"Turn 1, Carthag. Ready on side 1 with Stilgar, Stunner and 4 of our 5 regulars, no spice. Verified dial 4. A win leaves one to hold Carthag. Keep the Stunner if we win. We hold Mapes’s traitor card, so she’s safe from betrayal."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:15 Turn 1, Carthag. Ready on side 1 with Stilgar, Stunner and 4 of our 5 regulars, no spice. Verified dial 4. A win leaves one to hold Carthag. Keep the Stunner if we win. We hold Mapes’s traitor card, so she’s safe from betrayal.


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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: Stunner [9b26baa4-48e9-4be1-9b21-9c57dbdfedf7].
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Stilgar [7aecf9d8-f239-4d73-8e09-5593e1039240], Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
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
- 2026-12-25T13:15 Turn 1, Carthag. Ready on side 1 with Stilgar, Stunner and 4 of our 5 regulars, no spice. Verified dial 4. A win leaves one to hold Carthag. Keep the Stunner if we win. We hold Mapes’s traitor card, so she’s safe from betrayal.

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
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [a88dc7f3-3e28-4c54-ae7b-5071b5665865].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [a9c5ac79-0aa1-4ace-958f-ce4d2c749880].
- Leaders in hand: Chani [96feb09e-ead7-4883-8531-eadecd9eb3f0], Otheym [3835c286-d47c-438a-a756-9ba38ab1ddc2], Shaddout Mapes [0563d873-697d-45f0-b821-317ea3d364ed], Jamis [c070def3-c044-431b-a8f5-3fe1aa86ac2f].
- Fremen troops: 17 in all: 7 in off the board [94bdee70-6196-4a7b-8648-202ccec0d2cf], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8b04211e-1fe7-4510-9e34-d4f7ee106b39]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [8322be54-1c43-4ee2-be9a-a5b02b0a34c7] shared: 29 × Treachery deck, face down
- [da80188d-0512-4edb-85cd-3efb9b8021d1] shared: 29 × Spice Deck, face down
- [bc46a143-59c4-4812-976f-75c93d9ebf73] shared: 12 × Nexus Deck, face down
- [35cf85f9-4671-403e-8aa3-162d2abbda84] shared: 6 × Stronghold Deck, face down
- [1420b8b8-510c-4ffb-a310-b8cf2fbd3742] shared: 14 × Leader Skill Deck, face down
- [7b2cf85d-fa8c-4ab5-9bf7-d9c99f555a7b] shared: 13 × Homeworld Deck, face down
- [d6bc5070-2605-4380-8a4c-0e26f49f0429] shared: 1 × Cheap Hero Traitor Card, face down
- [e2c6c980-6175-432a-bba3-337a95ab5a73] shared: 6 × Storm Deck, face down
- [f17789f9-9f81-4cf0-aa62-53f1785c2ee8] shared: 1 × Tleilaxu Tanks
- [9bb923a0-5b43-4504-b6f3-205a41fa1c5a] shared: 1 × Heighliners
- [379c28b6-374a-4a5c-b9d9-946507eecbb9] shared: 1 × Spice Production
- [364a5055-ca2b-4d3d-9e26-716130359037] shared: 1 × Jacurutu Sietch
- [0646af37-7f23-4d01-b316-d43387d5b761] shared: 1 × Shrine
- [5c3745a0-4c6d-4d4d-aae1-bab7c653acd7] shared: 1 × Ecological Testing Station
- [5c621666-acdf-4bf6-a455-2be51a00e37d] shared: 1 × Cistern
- [acea4d9b-eb5d-49c7-9463-02ae6515847e] shared: 1 × Orgiz Processing Station
- [6d7d94ab-6adc-45fa-9388-8480665a5e43] shared: 1 × Treachery Card Stash
- [44d8ade9-fed1-402d-83ed-4305fb173ff3] shared: 1 × Spice Stash
- [9d8ebddd-a06c-4e3f-b496-9b74e8e63ea4] shared: 1 × Ornithopter
- [16d8f496-72eb-43ae-815b-fe336a374f28] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"d710c144-4abf-452c-81e9-7359e0ff1e11","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":4}],"spice":0,"adjustment":0,"leaderIds":["7aecf9d8-f239-4d73-8e09-5593e1039240"],"cardIds":["9b26baa4-48e9-4be1-9b21-9c57dbdfedf7"],"strength":4,"pieces":[{"id":"7aecf9d8-f239-4d73-8e09-5593e1039240","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"236218bb-3828-45f9-b4a9-6958b5aeaa67","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-e471df01c17563e606df43557a8b0d24b5a59a08fe30cedc60b953563a5b3dc5","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"9b26baa4-48e9-4be1-9b21-9c57dbdfedf7","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-a38b1ec2949b31cbbeb837e231f11a5923d8ee54c6e19cc372eaff4d1ef87fdf","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
[table] Fremen (Alex): The Fremen have claimed our side at Carthag. Our plan is sealed.
```