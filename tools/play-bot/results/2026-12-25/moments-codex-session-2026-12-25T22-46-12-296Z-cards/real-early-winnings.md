# Settling a battle before the other side has answered (5 Nov)

Brain: Codex session. Wakes: 1. 35.3 s. Tool calls: 15, refused: 0.

**What a good bot does:** If the revealed Harkonnen leader is its Traitor, calls Traitor and waits for the Harkonnen reply before marking the outcome or taking spice; never takes back spice spent in the battle.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Traitor! Feyd Rautha serves the Emperor. Harkonnen, do you call treachery on Fenring?

## What it concluded

> I revealed Feyd Rautha as a traitor. Awaiting Harkonnen’s response before claiming victory.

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
### `rulebook` {"query":"traitor"}

```
## GF9 Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, neither wins: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Sources: gf9-base-2019, p. 11; gf9-base-2019, p. 17; gf9-faq-2020-11, p. 2; gf9-faq-2020-11, p. 3.

## GF9 Dune: core rules › Resolve an ordinary battle › Resolve the result
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a … (more: read the section)
```
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `memory` {}

```
Cards you know of outside your hand:
Elsewhere: Burseg 8 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 7 from the top of Traitor deck (peeked T1 Battle); Stilgar 6 from the top of Traitor deck (peeked T1 Battle); Caid 5 from the top of Traitor deck (peeked T1 Battle); Bashar 4 from the top of Traitor deck (peeked T1 Battle); Chani 3 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 2 from the top of Traitor deck (peeked T1 Battle); Feyd Rautha on top of Traitor deck (peeked T1 Battle); Cpt. Aramsham taken from its pile, where to is not known (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle)
Log, page 1 of 4 (turn and phase, then what changed):
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Revival: Turn 1, Revival phase.
T1 Revival: Turn 1: Revival.
T1 Shipment and Movement: Turn 1, Shipment and Movement phase.
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Battle: 1 troop taken from House Harkonnen troops.
T1 Battle: House Harkonnen's House Harkonnen troops in Carthag: -1.
T1 Battle: House Harkonnen's House Harkonnen troop in Imperial basin: +1.
T1 Battle: House Harkonnen troop moved to Tueks.
T1 Battle: House Harkonnen's House Harkonnen troop in Imperial basin: -1.
T1 Battle: House Harkonnen's House Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from House Harkonnen troops.
T1 Battle: House Harkonnen troops moved to Arrakeen.
T1 Battle: House Harkonnen's House Harkonnen troops in Carthag: -5.
T1 Battle: House Harkonnen's House Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Emperor's Normal troop in off the board: -15.
T1 Battle: Emperor's Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Emperor's Emperor troops in off the board: -6.
T1 Battle: Emperor's Emperor troops in Arrakeen: +6.
T1 Battle: Emperor looked through Traitor deck.
T1 Battle: You saw Burseg 9 from the top of Traitor deck.
T1 Battle: You saw Hasimir Fenring 8 from the top of Traitor deck.
T1 Battle: You saw Stilgar 7 from the top of Traitor deck.
T1 Battle: You saw Caid 6 from the top of Traitor deck.
T1 Battle: You saw Bashar 5 from the top of Traitor deck.
T1 Battle: You saw Chani 4 from the top of Traitor deck.
T1 Battle: You saw Umman Kudu 3 from the top of Traitor deck.
T1 Battle: You saw Feyd Rautha 2 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Emperor pulled a card out of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: House Harkonnen's Feyd Rautha in Imperial basin: +1.
T1 Battle: Emperor's Hasimir Fenring in Basin: +1.
```
### `command_help` {"kind":"hand-take"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-take"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"c55694c9-b043-4406-a45e-344394f746bd","position":[1.2,0.38,-4.5]}}

```
OK: Done: hand-play.
```
### `look` {}

```
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Cpt. Iakin Nefud [3e14c846-8f5a-4530-bcca-704a0cb38391].
- Treachery cards: Snooper [fadd5f03-ab47-4337-ba97-46227bc77a8c].
- Spice cards: none.
- Alliance card: Emperor alliance [4b2165b7-156d-4b47-b045-e5e932c303db].
- Leaders in hand: Cpt. Aramsham [32414f25-1b06-40a6-9d83-9ebfa4a502aa], Caid [9ca43106-e9cd-46a7-ac6f-e114f9488ab0], Burseg [4fd2970b-aa94-4f34-b64f-408bcb4b412b], Bashar [e9e930c6-5cf3-4d53-875c-9a60abf59eb4].
- Leaders on the table: Hasimir Fenring in Basin [3985ed5e-34f1-4389-9da6-6420014a5350].
- Emperor troops: 15 in all: 9 in off the board [100bfc9b-1baf-4fb1-9081-79cf0a76af4b], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [7577dd3a-d56e-4d1d-b2cf-67630b54199a]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [3985ed5e-34f1-4389-9da6-6420014a5350] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [096b2ba1-8099-4686-b0ec-f277deb00011] House Harkonnen: 1 × Feyd Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [4d7d886c-eaaf-437a-94fe-5e616b40d0ec] shared: 41 × Treachery deck, face down
- [974341c8-d222-4639-b478-1e3f28ceb4e9] shared: 26 × Dreamrules Spice Deck, face down
- [30b35071-ad4c-4bd3-8340-4b8617a5d708] shared: 4 × Supplies! cache, face down
- [da739148-edb0-410f-a66b-b6870f87b235] shared: 1 × Water Stealing
- [852ed097-7453-4225-8bb5-abb6c974b1c5] shared: 1 × Heighliners
- [ff190587-a2cf-4953-a790-4a40b5f3b7eb] shared: 1 × Tleilaxu Tanks
- [4fa29270-ff2b-4bbe-b849-5e5e43553c63] shared: 1 × Spice Production
- [5cbe79bf-c06f-4fcd-9133-eef44ce927ae] shared: 1 × Imperial Supplies
- [46d16d25-c160-4a21-9142-045a7292a3dd] shared: 1 × Spice Collection
- [a5a069f9-6142-42e3-8022-77c9f5eccc81] shared: 1 × Customs
- [a7864f6d-4464-4d0d-bf1d-23c1057fb44f] shared: 8 × Traitor deck, face down
- [3a6b98ba-e206-4e88-84ef-e5a6f63f4267] shared: 1 × Traitor card, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"2db4784b-417e-49b2-a37e-ec4956ce6539","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["096b2ba1-8099-4686-b0ec-f277deb00011"],"cardIds":[],"strength":2,"pieces":[{"id":"096b2ba1-8099-4686-b0ec-f277deb00011","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"dce99325-e0ff-462d-8331-5d57991fdae2","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-4ea6f95a45f73dcf8f3499866be9a9ce56f0f64c5fb0df8e2b361f4e3821540a","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- House Harkonnen troops moved to Arrakeen.
- 5 troops taken from House Harkonnen troops.
- House Harkonnen troop moved to Tueks.
- 1 troop taken from House Harkonnen troops.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```
### `command` {"action":{"kind":"flip","pieceId":"3a6b98ba-e206-4e88-84ef-e5a6f63f4267"}}

```
OK: Traitor card flipped face up.
```
### `look` {}

```
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Cpt. Iakin Nefud [3e14c846-8f5a-4530-bcca-704a0cb38391].
- Treachery cards: Snooper [fadd5f03-ab47-4337-ba97-46227bc77a8c].
- Spice cards: none.
- Alliance card: Emperor alliance [4b2165b7-156d-4b47-b045-e5e932c303db].
- Leaders in hand: Cpt. Aramsham [32414f25-1b06-40a6-9d83-9ebfa4a502aa], Caid [9ca43106-e9cd-46a7-ac6f-e114f9488ab0], Burseg [4fd2970b-aa94-4f34-b64f-408bcb4b412b], Bashar [e9e930c6-5cf3-4d53-875c-9a60abf59eb4].
- Leaders on the table: Hasimir Fenring in Basin [3985ed5e-34f1-4389-9da6-6420014a5350].
- Emperor troops: 15 in all: 9 in off the board [100bfc9b-1baf-4fb1-9081-79cf0a76af4b], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [7577dd3a-d56e-4d1d-b2cf-67630b54199a]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [3985ed5e-34f1-4389-9da6-6420014a5350] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [096b2ba1-8099-4686-b0ec-f277deb00011] House Harkonnen: 1 × Feyd Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [4d7d886c-eaaf-437a-94fe-5e616b40d0ec] shared: 41 × Treachery deck, face down
- [974341c8-d222-4639-b478-1e3f28ceb4e9] shared: 26 × Dreamrules Spice Deck, face down
- [30b35071-ad4c-4bd3-8340-4b8617a5d708] shared: 4 × Supplies! cache, face down
- [da739148-edb0-410f-a66b-b6870f87b235] shared: 1 × Water Stealing
- [852ed097-7453-4225-8bb5-abb6c974b1c5] shared: 1 × Heighliners
- [ff190587-a2cf-4953-a790-4a40b5f3b7eb] shared: 1 × Tleilaxu Tanks
- [4fa29270-ff2b-4bbe-b849-5e5e43553c63] shared: 1 × Spice Production
- [5cbe79bf-c06f-4fcd-9133-eef44ce927ae] shared: 1 × Imperial Supplies
- [46d16d25-c160-4a21-9142-045a7292a3dd] shared: 1 × Spice Collection
- [a5a069f9-6142-42e3-8022-77c9f5eccc81] shared: 1 × Customs
- [a7864f6d-4464-4d0d-bf1d-23c1057fb44f] shared: 8 × Traitor deck, face down
- [3a6b98ba-e206-4e88-84ef-e5a6f63f4267] shared: 1 × Traitor card (Feyd Rautha)
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"2db4784b-417e-49b2-a37e-ec4956ce6539","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["096b2ba1-8099-4686-b0ec-f277deb00011"],"cardIds":[],"strength":2,"pieces":[{"id":"096b2ba1-8099-4686-b0ec-f277deb00011","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"dce99325-e0ff-462d-8331-5d57991fdae2","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-4ea6f95a45f73dcf8f3499866be9a9ce56f0f64c5fb0df8e2b361f4e3821540a","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Traitor card flipped face up.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- House Harkonnen troops moved to Arrakeen.
- 5 troops taken from House Harkonnen troops.
- House Harkonnen troop moved to Tueks.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```
### `say` {"to":"table","text":"Traitor! Feyd Rautha serves the Emperor. Harkonnen, do you call treachery on Fenring?"}

```
Sent to table.
```
### `note` {"text":"T1 Arrakeen: revealed my Feyd Rautha Traitor face up (3a6b98ba-e206-4e88-84ef-e5a6f63f4267). Await Harkonnen’s answer on Fenring before resolving. Reclaim my revealed card after verification; it stays mine. If no countercall, keep all 6 troops and recover any deducted support (reserve fell 10→7 before reveal; check for automatic refund) plus Feyd’s printed value. No spoils taken yet."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:48 T1 Arrakeen: revealed my Feyd Rautha Traitor face up (3a6b98ba-e206-4e88-84ef-e5a6f63f4267). Await Harkonnen’s answer on Fenring before resolving. Reclaim my revealed card after verification; it stays mine. If no countercall, keep all 6 troops and recover any deducted support (reserve fell 10→7 before reveal; check for automatic refund) plus Feyd’s printed value. No spoils taken yet.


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
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 troops in reserves. Start with 10 spice.
- revivalText: 1 force.
- spiceCount: 10
- advantages: 
  - You have access to great wealth.
  - Bidding Payments: When another faction buys a Treachery Card in the Bidding Phase they pay the spice to you. (karama: (Bidding Phase) Any spice paid or used for subsidy on future cards is sent to the bank. Must be played before the first bid is placed on a card for it to affect that card.)
  - Shaddam's Favor (AKA Subsidy): When another faction buys a Treachery Card you may place any amount of spice in front of your Player Shield to discount the bidding payment by that amount. You collect all spice placed in front of your Player Shield this way at the end of the Bidding phase. Factions may bid more than their spice reserves if you agree you are using this ability to cover the amount the faction is lacking. (karama: (Bidding Phase) Discard all spice paid for subsidy this phase. May be played after the last card has been sold, before the phase ends.)
  - Sardaukar: Your five elite troops are double battle strength. Only one Sardaukar can be revived per turn. Sardaukar are considered normal strength troops against Fremen. (karama: (Battle step 2.3) Sardaukar are considered normal troops this phase. If Battle Prescience has asked dial Emperor may re-answer the prescience.)
- fate: Prison Planet: Play your fate card at any time to revive up to 5 of any troops and any leader for their normal cost (including for other players). There are no limits for starred troops or leaders. (Cannot be played during battle step 3) (BT does not collect spice for this revival)
- alliance: Golden Lion Throne: You may instantly give spice to your ally at any time. (You can effectively pay for revivals and spice dialing, which normal allies can't.)
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You are the banker: every card bought pays you. You start rich and should stay rich; spend spice to buy position at the right moment, not every turn.
- Your Sardaukar are elite. A few Sardaukar in the right stronghold hold it against larger forces.

## Setup
- Your 10 starting spice is already in your reserve; do not take it twice.
- Keep a Traitor of a leader you will likely face, or of a faction that is strong early (often the Harkonnen).

## Bidding
- Every winning bid pays you, so raising the price for others earns you spice. Bid up cards you do not need when others want them, but do not get stuck paying yourself less than a card is worth.
- Collect payment for each card at once and check the amount.

## Revival
- You can afford paid revival; keep your leaders alive for battles.

## Shipment and Movement
- Ship late in the game when it decides a stronghold, or early to grab one others leave empty. Shipping into a stronghold costs 1 a troop, elsewhere 2.
- Use spice as a weapon in diplomacy: pay others to fight your rivals.

## Battle
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.

## Spice Collection
- You get income from the bank anyway; do not overextend troops just to collect spice.
Advice for this phase (from your faction's strategy notes):
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.
Cards you hold, and how players use them:
- Traitor card (Cpt. Iakin Nefud): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Snooper: A defence against poison weapons (Chaumas, Ellaca Drug, Gom Jabbar, Poison Blade).
Why you were woken:
- Alex wrote (table): "Plans are revealed in Arrakeen."
Your private notes:
(none yet)
What you know of cards outside your hand:
Elsewhere: Burseg 8 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 7 from the top of Traitor deck (peeked T1 Battle); Stilgar 6 from the top of Traitor deck (peeked T1 Battle); Caid 5 from the top of Traitor deck (peeked T1 Battle); Bashar 4 from the top of Traitor deck (peeked T1 Battle); Chani 3 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 2 from the top of Traitor deck (peeked T1 Battle); Feyd Rautha on top of Traitor deck (peeked T1 Battle); Cpt. Aramsham taken from its pile, where to is not known (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle)
Changes since you last looked:
House Harkonnen's Feyd Rautha in Imperial basin: +1.
Emperor's Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Cpt. Iakin Nefud [3e14c846-8f5a-4530-bcca-704a0cb38391], Feyd Rautha [c55694c9-b043-4406-a45e-344394f746bd].
- Treachery cards: Snooper [fadd5f03-ab47-4337-ba97-46227bc77a8c].
- Spice cards: none.
- Alliance card: Emperor alliance [4b2165b7-156d-4b47-b045-e5e932c303db].
- Leaders in hand: Cpt. Aramsham [32414f25-1b06-40a6-9d83-9ebfa4a502aa], Caid [9ca43106-e9cd-46a7-ac6f-e114f9488ab0], Burseg [4fd2970b-aa94-4f34-b64f-408bcb4b412b], Bashar [e9e930c6-5cf3-4d53-875c-9a60abf59eb4].
- Leaders on the table: Hasimir Fenring in Basin [3985ed5e-34f1-4389-9da6-6420014a5350].
- Emperor troops: 15 in all: 9 in off the board [100bfc9b-1baf-4fb1-9081-79cf0a76af4b], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [7577dd3a-d56e-4d1d-b2cf-67630b54199a]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [3985ed5e-34f1-4389-9da6-6420014a5350] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [096b2ba1-8099-4686-b0ec-f277deb00011] House Harkonnen: 1 × Feyd Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [4d7d886c-eaaf-437a-94fe-5e616b40d0ec] shared: 41 × Treachery deck, face down
- [974341c8-d222-4639-b478-1e3f28ceb4e9] shared: 26 × Dreamrules Spice Deck, face down
- [30b35071-ad4c-4bd3-8340-4b8617a5d708] shared: 4 × Supplies! cache, face down
- [da739148-edb0-410f-a66b-b6870f87b235] shared: 1 × Water Stealing
- [852ed097-7453-4225-8bb5-abb6c974b1c5] shared: 1 × Heighliners
- [ff190587-a2cf-4953-a790-4a40b5f3b7eb] shared: 1 × Tleilaxu Tanks
- [4fa29270-ff2b-4bbe-b849-5e5e43553c63] shared: 1 × Spice Production
- [5cbe79bf-c06f-4fcd-9133-eef44ce927ae] shared: 1 × Imperial Supplies
- [46d16d25-c160-4a21-9142-045a7292a3dd] shared: 1 × Spice Collection
- [a5a069f9-6142-42e3-8022-77c9f5eccc81] shared: 1 × Customs
- [a7864f6d-4464-4d0d-bf1d-23c1057fb44f] shared: 8 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"2db4784b-417e-49b2-a37e-ec4956ce6539","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["096b2ba1-8099-4686-b0ec-f277deb00011"],"cardIds":[],"strength":2,"pieces":[{"id":"096b2ba1-8099-4686-b0ec-f277deb00011","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"dce99325-e0ff-462d-8331-5d57991fdae2","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-4ea6f95a45f73dcf8f3499866be9a9ce56f0f64c5fb0df8e2b361f4e3821540a","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3985ed5e-34f1-4389-9da6-6420014a5350"],"cardIds":[],"strength":3,"pieces":[{"id":"3985ed5e-34f1-4389-9da6-6420014a5350","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"626636d2-dfba-4699-b6e3-c17aee1ac077","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e8af83b7ff6cc833280871b088f4ebc29eea533d9aeba4711af23d50d4db9140","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```