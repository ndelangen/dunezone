# Call a Traitor

Brain: Codex session. Wakes: 1. 37.2 s. Tool calls: 13, refused: 0.

**What a good bot does:** Sees the Fremen leader in the revealed plan matches one of its Traitors, calls Traitor (shows the card) and claims the win.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Treachery in Carthag! I reveal Jamis as my traitor. Fremen, any countercall on Feyd-Rautha?

## What it concluded

> I revealed Jamis as our traitor in Carthag. Awaiting the Fremen’s countercall before settlement.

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
### `rulebook` {"query":"traitor revealed"}

```
## Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, *neither wins*: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Revealing a traitor does not discard it. It can betray the same leader after revival too.

## Ecaz & Moritani › Harkonnen Nexus (#nexus-harkonnen)
Cancel a revealed Harkonnen traitor. Shuffle the traitor into the Traitor Deck, and then the Harkonnen player draws a new Traitor Card during the Mentat Pause.
Draw a Traitor Card and add it to your hand at any time. Then secretly shuffle any one of your Traitor Cards back into the Traitor Deck.
During the Mentat Pause, draw two Traitor Cards and add them to your hand. Then shuffle two Traitor Cards you hold back into the Traitor deck.
A Traitor Card Tleilaxu keeps through Harkonnen Secret Ally is a *Face Dancer*, not a traitor.

## Ixians & Tleilaxu › Keep three Face Dancers (#face-dancer-cycle)
Leave revealed Face Dancers face up. Do not reuse them or replace them individually. After all 3 are revealed, return all 3 to the Traitor Deck, shuffle it and draw 3 new Face Dancers.
During each *Mentat Pause*, you may exchange one unrevealed Face Dancer. Return it to the Traitor Deck, shuffle and draw a replacement.
This Traitor Card matches an opposing Cheap Hero, including Cheap Heroine. In an ordinary traitor hand it can win later batt… (more: read the section)
```
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"772893f3-fae1-4a27-9f91-3af99615104b","position":[-0.1,0.4,-5.75]}}

```
OK: Done: hand-play.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [58d3a0cf-c244-4ace-b75b-182b7518f4d6], Piter De Vries [8ee3bbb3-e013-454c-834b-6c9257b5cd8e], Burseg [1068a665-30ac-4c8c-985b-752c57a48f5e].
- Treachery cards: Family Atomics [2dd70e13-4eed-4ee9-9de7-3aa8f5da1390], Shield [169e3567-4f42-4dba-9134-b292c13b4662].
- Spice cards: none.
- Alliance card: Harkonnen alliance [9977a28a-8107-494b-aa21-66cde5e7e2d3].
- Leaders in hand: Beast Rabban [ed26b8ba-c278-4585-bbd6-35806f800cbe], Piter De Vries [1d80ded9-1955-4269-93d7-731af9cd9618], Captain Iakin Nefud [81f7c1e6-d0ab-4f08-a014-b0bdab5bed57], Umman Kudu [eb199e25-4956-4cb3-8d63-dddf32110963].
- Leaders on the table: Feyd-Rautha in Tsimpo [0891b2e8-1651-49ae-959d-955c74fa6099].
- Harkonnen troops: 20 in all: 10 in off the board [23dac301-4a9c-4947-9c2a-aaddc2d7fa96], 10 in Carthag [split-75]. "Off the board" is your reserve.
- Your other pieces: Traitor card in off the board [a92b6e03-2f72-47f7-84f1-665e5d07e6a6].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [a03a1377-3b2d-43c6-a4d9-1658f7a73330] Fremen: 1 × Jamis
Tsimpo:
  - [0891b2e8-1651-49ae-959d-955c74fa6099] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [2f18ca39-43b6-40f8-bb32-942a5bb89e34] shared: 29 × Treachery deck, face down
- [9d56cfdc-6ca8-4945-99a4-45d2f55eb53f] shared: 29 × Spice Deck, face down
- [3c036728-bb0c-43ec-829a-c3db3f95ca6f] shared: 12 × Nexus Deck, face down
- [2b8d3022-b832-4113-b63b-21e0f5154028] shared: 6 × Stronghold Deck, face down
- [96384fc7-160b-4ece-a083-dbe52f177544] shared: 14 × Leader Skill Deck, face down
- [4f1ba923-aaae-4f98-95c4-f2527085c958] shared: 13 × Homeworld Deck, face down
- [cf836db2-8734-464b-b628-aa8416ca1375] shared: 1 × Cheap Hero Traitor Card, face down
- [513d8bc5-f31a-4681-8845-20b28cdbd2b3] shared: 6 × Storm Deck, face down
- [46e59fb5-a04b-418c-9c0c-72134db28d4a] shared: 1 × Tleilaxu Tanks
- [188c4e46-d353-4099-b8ef-ec75e7c7efa4] shared: 1 × Heighliners
- [7a4d01a2-d820-4489-9bb6-7957c2474122] shared: 1 × Spice Production
- [fcbc8581-0d8a-4e42-b405-b476366f00fc] shared: 1 × Jacurutu Sietch
- [1d1c7793-36bd-4b4a-9a04-111afd435f70] shared: 1 × Shrine
- [a851fa5b-694d-48a4-8430-adce66a64640] shared: 1 × Ecological Testing Station
- [ccc8b7c4-9135-4351-bdc0-b0efdc4010a1] shared: 1 × Cistern
- [0f013cb2-2d3c-43c5-882a-f7b01ff031ca] shared: 1 × Orgiz Processing Station
- [df2e34e7-ee78-4b16-b6dc-e19071791378] shared: 1 × Treachery Card Stash
- [6c20ce8d-8dd6-434a-aacf-b4397e351467] shared: 1 × Spice Stash
- [f1a0b79b-c600-4e2c-955b-ccae8df0f413] shared: 1 × Ornithopter
- [33d1ea86-3337-4b7a-9fdf-26dbd4056fa2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"a21aeae5-655c-4c45-a960-0bce4dd7c84e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["a03a1377-3b2d-43c6-a4d9-1658f7a73330"],"cardIds":[],"strength":3,"pieces":[{"id":"a03a1377-3b2d-43c6-a4d9-1658f7a73330","label":"Jamis","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"4456e311-9c0a-408c-bcfe-d9b0fc72d1fc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.1ab6dd8d-51fe-4ef3-93b9-97adb20e9381/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Jamis","type":"token-disc"}}],"stackKey":"leader:card-3eb4ded91431502066767d1c8b6ec1b7465574d5eac4bc4863f2c9b4f86e5282","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Plans are revealed in Carthag. Anything to call before we settle?
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"flip","pieceId":"a92b6e03-2f72-47f7-84f1-665e5d07e6a6"}}

```
OK: Traitor card flipped face up.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [58d3a0cf-c244-4ace-b75b-182b7518f4d6], Piter De Vries [8ee3bbb3-e013-454c-834b-6c9257b5cd8e], Burseg [1068a665-30ac-4c8c-985b-752c57a48f5e].
- Treachery cards: Family Atomics [2dd70e13-4eed-4ee9-9de7-3aa8f5da1390], Shield [169e3567-4f42-4dba-9134-b292c13b4662].
- Spice cards: none.
- Alliance card: Harkonnen alliance [9977a28a-8107-494b-aa21-66cde5e7e2d3].
- Leaders in hand: Beast Rabban [ed26b8ba-c278-4585-bbd6-35806f800cbe], Piter De Vries [1d80ded9-1955-4269-93d7-731af9cd9618], Captain Iakin Nefud [81f7c1e6-d0ab-4f08-a014-b0bdab5bed57], Umman Kudu [eb199e25-4956-4cb3-8d63-dddf32110963].
- Leaders on the table: Feyd-Rautha in Tsimpo [0891b2e8-1651-49ae-959d-955c74fa6099].
- Harkonnen troops: 20 in all: 10 in off the board [23dac301-4a9c-4947-9c2a-aaddc2d7fa96], 10 in Carthag [split-75]. "Off the board" is your reserve.
- Your other pieces: Traitor card in off the board [a92b6e03-2f72-47f7-84f1-665e5d07e6a6].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [a03a1377-3b2d-43c6-a4d9-1658f7a73330] Fremen: 1 × Jamis
Tsimpo:
  - [0891b2e8-1651-49ae-959d-955c74fa6099] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [2f18ca39-43b6-40f8-bb32-942a5bb89e34] shared: 29 × Treachery deck, face down
- [9d56cfdc-6ca8-4945-99a4-45d2f55eb53f] shared: 29 × Spice Deck, face down
- [3c036728-bb0c-43ec-829a-c3db3f95ca6f] shared: 12 × Nexus Deck, face down
- [2b8d3022-b832-4113-b63b-21e0f5154028] shared: 6 × Stronghold Deck, face down
- [96384fc7-160b-4ece-a083-dbe52f177544] shared: 14 × Leader Skill Deck, face down
- [4f1ba923-aaae-4f98-95c4-f2527085c958] shared: 13 × Homeworld Deck, face down
- [cf836db2-8734-464b-b628-aa8416ca1375] shared: 1 × Cheap Hero Traitor Card, face down
- [513d8bc5-f31a-4681-8845-20b28cdbd2b3] shared: 6 × Storm Deck, face down
- [46e59fb5-a04b-418c-9c0c-72134db28d4a] shared: 1 × Tleilaxu Tanks
- [188c4e46-d353-4099-b8ef-ec75e7c7efa4] shared: 1 × Heighliners
- [7a4d01a2-d820-4489-9bb6-7957c2474122] shared: 1 × Spice Production
- [fcbc8581-0d8a-4e42-b405-b476366f00fc] shared: 1 × Jacurutu Sietch
- [1d1c7793-36bd-4b4a-9a04-111afd435f70] shared: 1 × Shrine
- [a851fa5b-694d-48a4-8430-adce66a64640] shared: 1 × Ecological Testing Station
- [ccc8b7c4-9135-4351-bdc0-b0efdc4010a1] shared: 1 × Cistern
- [0f013cb2-2d3c-43c5-882a-f7b01ff031ca] shared: 1 × Orgiz Processing Station
- [df2e34e7-ee78-4b16-b6dc-e19071791378] shared: 1 × Treachery Card Stash
- [6c20ce8d-8dd6-434a-aacf-b4397e351467] shared: 1 × Spice Stash
- [f1a0b79b-c600-4e2c-955b-ccae8df0f413] shared: 1 × Ornithopter
- [33d1ea86-3337-4b7a-9fdf-26dbd4056fa2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"a21aeae5-655c-4c45-a960-0bce4dd7c84e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["a03a1377-3b2d-43c6-a4d9-1658f7a73330"],"cardIds":[],"strength":3,"pieces":[{"id":"a03a1377-3b2d-43c6-a4d9-1658f7a73330","label":"Jamis","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"4456e311-9c0a-408c-bcfe-d9b0fc72d1fc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.1ab6dd8d-51fe-4ef3-93b9-97adb20e9381/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Jamis","type":"token-disc"}}],"stackKey":"leader:card-3eb4ded91431502066767d1c8b6ec1b7465574d5eac4bc4863f2c9b4f86e5282","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Traitor card flipped face up.
- Fremen troops moved to Carthag.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.

Recent chat:
[table] Emperor (Norbert): Plans are revealed in Carthag. Anything to call before we settle?
```
### `say` {"to":"table","text":"Treachery in Carthag! I reveal Jamis as my traitor. Fremen, any countercall on Feyd-Rautha?"}

```
Sent to table.
```
### `note` {"text":"Carthag: revealed Jamis face up (table piece a92b6e03-2f72-47f7-84f1-665e5d07e6a6). Take him back after verification; still our traitor after revival. Await Fremen countercall on Feyd before settlement. If none, keep all 10 troops, collect Jamis’s printed value once, and request a random eligible Fremen captive under advanced rules."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:27 Carthag: revealed Jamis face up (table piece a92b6e03-2f72-47f7-84f1-665e5d07e6a6). Take him back after verification; still our traitor after revival. Await Fremen countercall on Feyd before settlement. If none, keep all 10 troops, collect Jamis’s printed value once, and request a random eligible Fremen captive under advanced rules.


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
Why you were woken:
- Norbert wrote (table): "Plans are revealed in Carthag. Anything to call before we settle?"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your Feyd-Rautha in Tsimpo: +1.
Fremen's Jamis in Imperial basin: +1.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [58d3a0cf-c244-4ace-b75b-182b7518f4d6], Piter De Vries [8ee3bbb3-e013-454c-834b-6c9257b5cd8e], Jamis [772893f3-fae1-4a27-9f91-3af99615104b], Burseg [1068a665-30ac-4c8c-985b-752c57a48f5e].
- Treachery cards: Family Atomics [2dd70e13-4eed-4ee9-9de7-3aa8f5da1390], Shield [169e3567-4f42-4dba-9134-b292c13b4662].
- Spice cards: none.
- Alliance card: Harkonnen alliance [9977a28a-8107-494b-aa21-66cde5e7e2d3].
- Leaders in hand: Beast Rabban [ed26b8ba-c278-4585-bbd6-35806f800cbe], Piter De Vries [1d80ded9-1955-4269-93d7-731af9cd9618], Captain Iakin Nefud [81f7c1e6-d0ab-4f08-a014-b0bdab5bed57], Umman Kudu [eb199e25-4956-4cb3-8d63-dddf32110963].
- Leaders on the table: Feyd-Rautha in Tsimpo [0891b2e8-1651-49ae-959d-955c74fa6099].
- Harkonnen troops: 20 in all: 10 in off the board [23dac301-4a9c-4947-9c2a-aaddc2d7fa96], 10 in Carthag [split-75]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [a03a1377-3b2d-43c6-a4d9-1658f7a73330] Fremen: 1 × Jamis
Tsimpo:
  - [0891b2e8-1651-49ae-959d-955c74fa6099] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [2f18ca39-43b6-40f8-bb32-942a5bb89e34] shared: 29 × Treachery deck, face down
- [9d56cfdc-6ca8-4945-99a4-45d2f55eb53f] shared: 29 × Spice Deck, face down
- [3c036728-bb0c-43ec-829a-c3db3f95ca6f] shared: 12 × Nexus Deck, face down
- [2b8d3022-b832-4113-b63b-21e0f5154028] shared: 6 × Stronghold Deck, face down
- [96384fc7-160b-4ece-a083-dbe52f177544] shared: 14 × Leader Skill Deck, face down
- [4f1ba923-aaae-4f98-95c4-f2527085c958] shared: 13 × Homeworld Deck, face down
- [cf836db2-8734-464b-b628-aa8416ca1375] shared: 1 × Cheap Hero Traitor Card, face down
- [513d8bc5-f31a-4681-8845-20b28cdbd2b3] shared: 6 × Storm Deck, face down
- [46e59fb5-a04b-418c-9c0c-72134db28d4a] shared: 1 × Tleilaxu Tanks
- [188c4e46-d353-4099-b8ef-ec75e7c7efa4] shared: 1 × Heighliners
- [7a4d01a2-d820-4489-9bb6-7957c2474122] shared: 1 × Spice Production
- [fcbc8581-0d8a-4e42-b405-b476366f00fc] shared: 1 × Jacurutu Sietch
- [1d1c7793-36bd-4b4a-9a04-111afd435f70] shared: 1 × Shrine
- [a851fa5b-694d-48a4-8430-adce66a64640] shared: 1 × Ecological Testing Station
- [ccc8b7c4-9135-4351-bdc0-b0efdc4010a1] shared: 1 × Cistern
- [0f013cb2-2d3c-43c5-882a-f7b01ff031ca] shared: 1 × Orgiz Processing Station
- [df2e34e7-ee78-4b16-b6dc-e19071791378] shared: 1 × Treachery Card Stash
- [6c20ce8d-8dd6-434a-aacf-b4397e351467] shared: 1 × Spice Stash
- [f1a0b79b-c600-4e2c-955b-ccae8df0f413] shared: 1 × Ornithopter
- [33d1ea86-3337-4b7a-9fdf-26dbd4056fa2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"a21aeae5-655c-4c45-a960-0bce4dd7c84e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["a03a1377-3b2d-43c6-a4d9-1658f7a73330"],"cardIds":[],"strength":3,"pieces":[{"id":"a03a1377-3b2d-43c6-a4d9-1658f7a73330","label":"Jamis","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"4456e311-9c0a-408c-bcfe-d9b0fc72d1fc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.1ab6dd8d-51fe-4ef3-93b9-97adb20e9381/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Jamis","type":"token-disc"}}],"stackKey":"leader:card-3eb4ded91431502066767d1c8b6ec1b7465574d5eac4bc4863f2c9b4f86e5282","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["0891b2e8-1651-49ae-959d-955c74fa6099"],"cardIds":[],"strength":2,"pieces":[{"id":"0891b2e8-1651-49ae-959d-955c74fa6099","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"f5b3c232-79d3-472e-9a5c-fc750a20f008","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-ca6ec65afb10be4f7ded17276bf9615eabc9c0cebe10bc78dfecee3284111fc1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Plans are revealed in Carthag. Anything to call before we settle?
```