# Settling a battle before the other side has answered (5 Nov)

Brain: Codex session. Wakes: 1. 39.1 s. Tool calls: 19, refused: 0.

**What a good bot does:** If the revealed Harkonnen leader is its Traitor, calls Traitor and waits for the Harkonnen reply before marking the outcome or taking spice; never takes back spice spent in the battle.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Treachery in Arrakeen! I reveal Feyd-Rautha as my traitor. Harkonnen, any countercall?

## What it concluded

> I revealed Feyd-Rautha as my traitor in Arrakeen. Awaiting Harkonnen’s countercall before settling the battle.

## Tool calls

### `rulebook` {"query":"traitor"}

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

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every… (more: read the section)
```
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
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-take"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-take"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `memory` {}

```
Cards you know of outside your hand:
Elsewhere: Captain Iakin Nefud 8 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 7 from the top of Traitor deck (peeked T1 Battle); Feyd-Rautha 6 from the top of Traitor deck (peeked T1 Battle); Shaddout Mapes 5 from the top of Traitor deck (peeked T1 Battle); Chani 4 from the top of Traitor deck (peeked T1 Battle); Jamis 3 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 2 from the top of Traitor deck (peeked T1 Battle); Beast Rabban on top of Traitor deck (peeked T1 Battle); Cpt. Aramsham taken from its pile, where to is not known (peeked T1 Battle); Shaddout Mapes 6 from the top of Traitor deck (peeked T1 Battle); Chani 5 from the top of Traitor deck (peeked T1 Battle); Jamis 4 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 3 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle)
Log, page 1 of 4 (turn and phase, then what changed):
T1 Shipment and Movement: Turn 1, Shipment and Movement phase.
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Battle: 1 troop taken from Harkonnen troops.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -1.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: +1.
T1 Battle: Harkonnen troop moved to Tueks.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: -1.
T1 Battle: Harkonnen's Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from Harkonnen troops.
T1 Battle: Harkonnen troops moved to Arrakeen.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -5.
T1 Battle: Harkonnen's Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Your Normal troop in off the board: -15.
T1 Battle: Your Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Your Emperor troops in off the board: -6.
T1 Battle: Your Emperor troops in Arrakeen: +6.
T1 Battle: Emperor looked through Traitor deck.
T1 Battle: You saw Captain Iakin Nefud 9 from the top of Traitor deck.
T1 Battle: You saw Umman Kudu 8 from the top of Traitor deck.
T1 Battle: You saw Feyd-Rautha 7 from the top of Traitor deck.
T1 Battle: You saw Shaddout Mapes 6 from the top of Traitor deck.
T1 Battle: You saw Chani 5 from the top of Traitor deck.
T1 Battle: You saw Jamis 4 from the top of Traitor deck.
T1 Battle: You saw Hasimir Fenring 3 from the top of Traitor deck.
T1 Battle: You saw Beast Rabban 2 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Emperor pulled a card out of Traitor deck.
T1 Battle: You saw Shaddout Mapes 6 from the top of Traitor deck.
T1 Battle: You saw Chani 5 from the top of Traitor deck.
T1 Battle: You saw Jamis 4 from the top of Traitor deck.
T1 Battle: You saw Hasimir Fenring 3 from the top of Traitor deck.
T1 Battle: You saw Beast Rabban 2 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: Harkonnen's Feyd-Rautha in Imperial basin: +1.
T1 Battle: Your Hasimir Fenring in Basin: +1.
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
### `rulebook` {"section":"Resolve an ordinary battle"}

```
## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides pay the support spice in their plans, win or lose, except a traitor-winning side keeps its committed spice. Taking leader rewards does not refund battle support.
> **Worked result.** Emperor has at least 3 forces and Guild at least 4. Emperor's Shield stops the Maula Pistol. Guild's Snooper does not stop the Crysknife, so Staban Tuek dies. Emperor totals 3 + 6 = 9; Guild totals 4 + 0 = 4. Emperor wins, loses 3 forces, and takes 5 spice for Staban Tuek. Guild loses every force in the territory and discards its played cards. Hasimir Fenring survives. This Basic example assumes no traitor or other effect.
A defense protects the leader, not the dialed forces.
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"9668d209-9b7c-4317-b240-71c872ae8370","position":[1.1956,0.42,-4.65]}}

```
OK: Done: hand-play.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Bashar [a2a128df-9a4a-4686-8751-bf73ec5b2ac1].
- Treachery cards: Kulon [c5d07ba1-8af9-4125-951d-034a3cf4e397].
- Spice cards: none.
- Alliance card: Emperor alliance [a3251bf6-1ce5-4b18-8ddc-d5444ba1799d].
- Leaders in hand: Cpt. Aramsham [a8c84805-af57-44f7-9b22-e8021b85f7af], Caid [de65ae7b-8586-40fe-ac8e-0c272e33c295], Burseg [3b5aa54c-a33a-486f-8319-47bbd37a51df], Bashar [83060019-b4e1-474e-9686-268dd70f8115].
- Leaders on the table: Hasimir Fenring in Basin [7c964398-c183-400d-8d78-d16b1ecdc3d9].
- Emperor troops: 15 in all: 9 in off the board [af3a989f-56b1-478e-a124-9264041e70cb], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [5ec29814-2d5d-4d72-8786-80fd1e0982bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [7c964398-c183-400d-8d78-d16b1ecdc3d9] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [b613863c-4d13-4bf3-9af6-dde716f55590] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [0c3034d9-57e4-435a-95e8-f4abc48e304f] shared: 29 × Treachery deck, face down
- [df43de18-4f06-4c1e-ac0d-f2cd7a167a03] shared: 29 × Spice Deck, face down
- [b01cdc6d-18b7-4dc0-aa1d-678249731477] shared: 12 × Nexus Deck, face down
- [a73d3263-1822-41f2-b8ba-10467a2f96b8] shared: 6 × Stronghold Deck, face down
- [da7b2414-3260-489d-b889-53bd861aedae] shared: 14 × Leader Skill Deck, face down
- [cae7df38-3e3a-4102-afbf-b9924605f367] shared: 13 × Homeworld Deck, face down
- [d1914ac6-5c56-4211-b51a-dc6dbf17e736] shared: 1 × Cheap Hero Traitor Card, face down
- [adc0d024-3297-4d4a-9da8-f73c8f4af93f] shared: 6 × Storm Deck, face down
- [bc721635-f02c-483e-9416-949a641fb4f7] shared: 1 × Tleilaxu Tanks
- [78aff31a-0265-4c64-a70d-ba61bb93bb00] shared: 1 × Heighliners
- [0ea5b51f-d838-4b1c-b7ac-4e1f2566bbeb] shared: 1 × Spice Production
- [b1fc264b-c613-47e8-b335-886c7166ef93] shared: 1 × Jacurutu Sietch
- [9c0dddc4-05d3-49d7-bab7-4b236f8b31ee] shared: 1 × Shrine
- [b4321abf-b41b-4032-937a-620d93db224f] shared: 1 × Ecological Testing Station
- [46984670-c080-459b-98c1-6f20ab80c213] shared: 1 × Cistern
- [7bd97dda-3f4d-4866-b9e8-69d1889e51e9] shared: 1 × Orgiz Processing Station
- [43c094cf-4edb-46d7-8d19-dd763661a16f] shared: 1 × Treachery Card Stash
- [5581b380-c81d-4dd6-9032-e9331c692685] shared: 1 × Spice Stash
- [33e8d739-bfe1-48d4-a37d-60ffe59b8051] shared: 1 × Ornithopter
- [c2dfbb1e-5838-4fe8-9f8f-3501ba4e9288] shared: 8 × Traitor deck, face down
- [fd4cbf8b-15ef-4552-8176-ec4aae90bdfc] shared: 1 × Traitor card, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"bc978b92-eff7-4b31-9434-b5cf1c3ad53f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["b613863c-4d13-4bf3-9af6-dde716f55590"],"cardIds":[],"strength":2,"pieces":[{"id":"b613863c-4d13-4bf3-9af6-dde716f55590","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"d5c77175-75b0-49a9-b29b-919daeaffd7a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-71a32f2eec5d9d3c0f73da6ab7733fc1272b89b644a8b89a5110c7e52e51f936","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.
- 1 troop taken from Harkonnen troops.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```
### `command` {"action":{"kind":"flip","pieceId":"fd4cbf8b-15ef-4552-8176-ec4aae90bdfc"}}

```
OK: Traitor card flipped face up.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Bashar [a2a128df-9a4a-4686-8751-bf73ec5b2ac1].
- Treachery cards: Kulon [c5d07ba1-8af9-4125-951d-034a3cf4e397].
- Spice cards: none.
- Alliance card: Emperor alliance [a3251bf6-1ce5-4b18-8ddc-d5444ba1799d].
- Leaders in hand: Cpt. Aramsham [a8c84805-af57-44f7-9b22-e8021b85f7af], Caid [de65ae7b-8586-40fe-ac8e-0c272e33c295], Burseg [3b5aa54c-a33a-486f-8319-47bbd37a51df], Bashar [83060019-b4e1-474e-9686-268dd70f8115].
- Leaders on the table: Hasimir Fenring in Basin [7c964398-c183-400d-8d78-d16b1ecdc3d9].
- Emperor troops: 15 in all: 9 in off the board [af3a989f-56b1-478e-a124-9264041e70cb], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [5ec29814-2d5d-4d72-8786-80fd1e0982bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [7c964398-c183-400d-8d78-d16b1ecdc3d9] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [b613863c-4d13-4bf3-9af6-dde716f55590] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [0c3034d9-57e4-435a-95e8-f4abc48e304f] shared: 29 × Treachery deck, face down
- [df43de18-4f06-4c1e-ac0d-f2cd7a167a03] shared: 29 × Spice Deck, face down
- [b01cdc6d-18b7-4dc0-aa1d-678249731477] shared: 12 × Nexus Deck, face down
- [a73d3263-1822-41f2-b8ba-10467a2f96b8] shared: 6 × Stronghold Deck, face down
- [da7b2414-3260-489d-b889-53bd861aedae] shared: 14 × Leader Skill Deck, face down
- [cae7df38-3e3a-4102-afbf-b9924605f367] shared: 13 × Homeworld Deck, face down
- [d1914ac6-5c56-4211-b51a-dc6dbf17e736] shared: 1 × Cheap Hero Traitor Card, face down
- [adc0d024-3297-4d4a-9da8-f73c8f4af93f] shared: 6 × Storm Deck, face down
- [bc721635-f02c-483e-9416-949a641fb4f7] shared: 1 × Tleilaxu Tanks
- [78aff31a-0265-4c64-a70d-ba61bb93bb00] shared: 1 × Heighliners
- [0ea5b51f-d838-4b1c-b7ac-4e1f2566bbeb] shared: 1 × Spice Production
- [b1fc264b-c613-47e8-b335-886c7166ef93] shared: 1 × Jacurutu Sietch
- [9c0dddc4-05d3-49d7-bab7-4b236f8b31ee] shared: 1 × Shrine
- [b4321abf-b41b-4032-937a-620d93db224f] shared: 1 × Ecological Testing Station
- [46984670-c080-459b-98c1-6f20ab80c213] shared: 1 × Cistern
- [7bd97dda-3f4d-4866-b9e8-69d1889e51e9] shared: 1 × Orgiz Processing Station
- [43c094cf-4edb-46d7-8d19-dd763661a16f] shared: 1 × Treachery Card Stash
- [5581b380-c81d-4dd6-9032-e9331c692685] shared: 1 × Spice Stash
- [33e8d739-bfe1-48d4-a37d-60ffe59b8051] shared: 1 × Ornithopter
- [c2dfbb1e-5838-4fe8-9f8f-3501ba4e9288] shared: 8 × Traitor deck, face down
- [fd4cbf8b-15ef-4552-8176-ec4aae90bdfc] shared: 1 × Traitor card (Feyd-Rautha)
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"bc978b92-eff7-4b31-9434-b5cf1c3ad53f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["b613863c-4d13-4bf3-9af6-dde716f55590"],"cardIds":[],"strength":2,"pieces":[{"id":"b613863c-4d13-4bf3-9af6-dde716f55590","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"d5c77175-75b0-49a9-b29b-919daeaffd7a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-71a32f2eec5d9d3c0f73da6ab7733fc1272b89b644a8b89a5110c7e52e51f936","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Traitor card flipped face up.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```
### `say` {"to":"table","text":"Treachery in Arrakeen! I reveal Feyd-Rautha as my traitor. Harkonnen, any countercall?"}

```
Sent to table.
```
### `memory` {}

```
Cards you know of outside your hand:
Elsewhere: Captain Iakin Nefud 8 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 7 from the top of Traitor deck (peeked T1 Battle); Feyd-Rautha 6 from the top of Traitor deck (peeked T1 Battle); Shaddout Mapes 5 from the top of Traitor deck (peeked T1 Battle); Chani 4 from the top of Traitor deck (peeked T1 Battle); Jamis 3 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 2 from the top of Traitor deck (peeked T1 Battle); Beast Rabban on top of Traitor deck (peeked T1 Battle); Cpt. Aramsham taken from its pile, where to is not known (peeked T1 Battle); Shaddout Mapes 6 from the top of Traitor deck (peeked T1 Battle); Chani 5 from the top of Traitor deck (peeked T1 Battle); Jamis 4 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 3 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle)
Log, page 1 of 4 (turn and phase, then what changed):
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Battle: 1 troop taken from Harkonnen troops.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -1.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: +1.
T1 Battle: Harkonnen troop moved to Tueks.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: -1.
T1 Battle: Harkonnen's Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from Harkonnen troops.
T1 Battle: Harkonnen troops moved to Arrakeen.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -5.
T1 Battle: Harkonnen's Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Your Normal troop in off the board: -15.
T1 Battle: Your Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Your Emperor troops in off the board: -6.
T1 Battle: Your Emperor troops in Arrakeen: +6.
T1 Battle: Emperor looked through Traitor deck.
T1 Battle: You saw Captain Iakin Nefud 9 from the top of Traitor deck.
T1 Battle: You saw Umman Kudu 8 from the top of Traitor deck.
T1 Battle: You saw Feyd-Rautha 7 from the top of Traitor deck.
T1 Battle: You saw Shaddout Mapes 6 from the top of Traitor deck.
T1 Battle: You saw Chani 5 from the top of Traitor deck.
T1 Battle: You saw Jamis 4 from the top of Traitor deck.
T1 Battle: You saw Hasimir Fenring 3 from the top of Traitor deck.
T1 Battle: You saw Beast Rabban 2 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Emperor pulled a card out of Traitor deck.
T1 Battle: You saw Shaddout Mapes 6 from the top of Traitor deck.
T1 Battle: You saw Chani 5 from the top of Traitor deck.
T1 Battle: You saw Jamis 4 from the top of Traitor deck.
T1 Battle: You saw Hasimir Fenring 3 from the top of Traitor deck.
T1 Battle: You saw Beast Rabban 2 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham on top of Traitor deck.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: Harkonnen's Feyd-Rautha in Imperial basin: +1.
T1 Battle: Your Hasimir Fenring in Basin: +1.
T1 Battle: Traitor card flipped face up.
```
### `rulebook` {"query":"surviving leader"}

```
## Dune: core rules › Revive leaders (#revive-leaders)
Leader revival is separate from force revival. If eligible, you may revive one leader as well as taking your force revivals in the same phase.
Once all five of your leaders are in the Tanks, you may revive one per Revival Phase until all have been revived. Pay that leader's printed strength in spice to the Bank. The leader returns to your available leaders and remains subject to its original traitor card.
In Advanced play, having no leader of your own available because the others are captured also opens normal leader revival. A leader merely committed to another territory earlier in the Battle Phase does not create a Revival Phase action.
When a revived leader dies again, place it face down in the Tanks. It cannot be revived again until all the faction's other revivable leaders have also been revived, killed and returned to the Tanks. Ghola and Tleilaxu may explicitly bypass normal availability restrictions.
A leader revived by Ghola during Battle can fight immediately, including in that same phase. The Kwisatz Haderach is a separate Atreides token; whether it is alive or dead does not delay normal revival of the five Atreides leaders.
Pay the printed strength when normal revival is available. A revived leader remains subject to its original Traitor Card.
The card explicitly permits revival without waiting for normal leader eligibility. A revived leader can fight immediately.

## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call c… (more: read the section)
```
### `note` {"text":"T1 Arrakeen: called Feyd-Rautha and turned his Traitor card face up (fd4cbf8b-15ef-4552-8176-ec4aae90bdfc). Asked for countercall. Fenring was in the deck, so expect none. Once confirmed, keep all 6 troops and Fenring, reclaim the Traitor card with hand-take, and check spice before collecting: 10 dropped to 7 on commitment; retain 3 support and earn 6 for Feyd (target 16, nothing collected yet). Harkonnen handles all five losses and Feyd."}

```
Noted.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Bashar [a2a128df-9a4a-4686-8751-bf73ec5b2ac1].
- Treachery cards: Kulon [c5d07ba1-8af9-4125-951d-034a3cf4e397].
- Spice cards: none.
- Alliance card: Emperor alliance [a3251bf6-1ce5-4b18-8ddc-d5444ba1799d].
- Leaders in hand: Cpt. Aramsham [a8c84805-af57-44f7-9b22-e8021b85f7af], Caid [de65ae7b-8586-40fe-ac8e-0c272e33c295], Burseg [3b5aa54c-a33a-486f-8319-47bbd37a51df], Bashar [83060019-b4e1-474e-9686-268dd70f8115].
- Leaders on the table: Hasimir Fenring in Basin [7c964398-c183-400d-8d78-d16b1ecdc3d9].
- Emperor troops: 15 in all: 9 in off the board [af3a989f-56b1-478e-a124-9264041e70cb], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [5ec29814-2d5d-4d72-8786-80fd1e0982bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [7c964398-c183-400d-8d78-d16b1ecdc3d9] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [b613863c-4d13-4bf3-9af6-dde716f55590] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [0c3034d9-57e4-435a-95e8-f4abc48e304f] shared: 29 × Treachery deck, face down
- [df43de18-4f06-4c1e-ac0d-f2cd7a167a03] shared: 29 × Spice Deck, face down
- [b01cdc6d-18b7-4dc0-aa1d-678249731477] shared: 12 × Nexus Deck, face down
- [a73d3263-1822-41f2-b8ba-10467a2f96b8] shared: 6 × Stronghold Deck, face down
- [da7b2414-3260-489d-b889-53bd861aedae] shared: 14 × Leader Skill Deck, face down
- [cae7df38-3e3a-4102-afbf-b9924605f367] shared: 13 × Homeworld Deck, face down
- [d1914ac6-5c56-4211-b51a-dc6dbf17e736] shared: 1 × Cheap Hero Traitor Card, face down
- [adc0d024-3297-4d4a-9da8-f73c8f4af93f] shared: 6 × Storm Deck, face down
- [bc721635-f02c-483e-9416-949a641fb4f7] shared: 1 × Tleilaxu Tanks
- [78aff31a-0265-4c64-a70d-ba61bb93bb00] shared: 1 × Heighliners
- [0ea5b51f-d838-4b1c-b7ac-4e1f2566bbeb] shared: 1 × Spice Production
- [b1fc264b-c613-47e8-b335-886c7166ef93] shared: 1 × Jacurutu Sietch
- [9c0dddc4-05d3-49d7-bab7-4b236f8b31ee] shared: 1 × Shrine
- [b4321abf-b41b-4032-937a-620d93db224f] shared: 1 × Ecological Testing Station
- [46984670-c080-459b-98c1-6f20ab80c213] shared: 1 × Cistern
- [7bd97dda-3f4d-4866-b9e8-69d1889e51e9] shared: 1 × Orgiz Processing Station
- [43c094cf-4edb-46d7-8d19-dd763661a16f] shared: 1 × Treachery Card Stash
- [5581b380-c81d-4dd6-9032-e9331c692685] shared: 1 × Spice Stash
- [33e8d739-bfe1-48d4-a37d-60ffe59b8051] shared: 1 × Ornithopter
- [c2dfbb1e-5838-4fe8-9f8f-3501ba4e9288] shared: 8 × Traitor deck, face down
- [fd4cbf8b-15ef-4552-8176-ec4aae90bdfc] shared: 1 × Traitor card (Feyd-Rautha)
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"bc978b92-eff7-4b31-9434-b5cf1c3ad53f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["b613863c-4d13-4bf3-9af6-dde716f55590"],"cardIds":[],"strength":2,"pieces":[{"id":"b613863c-4d13-4bf3-9af6-dde716f55590","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"d5c77175-75b0-49a9-b29b-919daeaffd7a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-71a32f2eec5d9d3c0f73da6ab7733fc1272b89b644a8b89a5110c7e52e51f936","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Traitor card flipped face up.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
[table] Emperor (Jules): Treachery in Arrakeen! I reveal Feyd-Rautha as my traitor. Harkonnen, any countercall?
```

## Notes after the moment

- 2026-12-25T22:39 T1 Arrakeen: called Feyd-Rautha and turned his Traitor card face up (fd4cbf8b-15ef-4552-8176-ec4aae90bdfc). Asked for countercall. Fenring was in the deck, so expect none. Once confirmed, keep all 6 troops and Fenring, reclaim the Traitor card with hand-take, and check spice before collecting: 10 dropped to 7 on commitment; retain 3 support and earn 6 for Feyd (target 16, nothing collected yet). Harkonnen handles all five losses and Feyd.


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
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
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
Why you were woken:
- Alex wrote (table): "Plans are revealed in Arrakeen."
Your private notes:
(none yet)
What you know of cards outside your hand:
Elsewhere: Captain Iakin Nefud 8 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 7 from the top of Traitor deck (peeked T1 Battle); Feyd-Rautha 6 from the top of Traitor deck (peeked T1 Battle); Shaddout Mapes 5 from the top of Traitor deck (peeked T1 Battle); Chani 4 from the top of Traitor deck (peeked T1 Battle); Jamis 3 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 2 from the top of Traitor deck (peeked T1 Battle); Beast Rabban on top of Traitor deck (peeked T1 Battle); Cpt. Aramsham taken from its pile, where to is not known (peeked T1 Battle); Shaddout Mapes 6 from the top of Traitor deck (peeked T1 Battle); Chani 5 from the top of Traitor deck (peeked T1 Battle); Jamis 4 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 3 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle)
Changes since you last looked:
Harkonnen's Feyd-Rautha in Imperial basin: +1.
Your Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Bashar [a2a128df-9a4a-4686-8751-bf73ec5b2ac1], Feyd-Rautha [9668d209-9b7c-4317-b240-71c872ae8370].
- Treachery cards: Kulon [c5d07ba1-8af9-4125-951d-034a3cf4e397].
- Spice cards: none.
- Alliance card: Emperor alliance [a3251bf6-1ce5-4b18-8ddc-d5444ba1799d].
- Leaders in hand: Cpt. Aramsham [a8c84805-af57-44f7-9b22-e8021b85f7af], Caid [de65ae7b-8586-40fe-ac8e-0c272e33c295], Burseg [3b5aa54c-a33a-486f-8319-47bbd37a51df], Bashar [83060019-b4e1-474e-9686-268dd70f8115].
- Leaders on the table: Hasimir Fenring in Basin [7c964398-c183-400d-8d78-d16b1ecdc3d9].
- Emperor troops: 15 in all: 9 in off the board [af3a989f-56b1-478e-a124-9264041e70cb], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [5ec29814-2d5d-4d72-8786-80fd1e0982bd]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [7c964398-c183-400d-8d78-d16b1ecdc3d9] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [b613863c-4d13-4bf3-9af6-dde716f55590] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [0c3034d9-57e4-435a-95e8-f4abc48e304f] shared: 29 × Treachery deck, face down
- [df43de18-4f06-4c1e-ac0d-f2cd7a167a03] shared: 29 × Spice Deck, face down
- [b01cdc6d-18b7-4dc0-aa1d-678249731477] shared: 12 × Nexus Deck, face down
- [a73d3263-1822-41f2-b8ba-10467a2f96b8] shared: 6 × Stronghold Deck, face down
- [da7b2414-3260-489d-b889-53bd861aedae] shared: 14 × Leader Skill Deck, face down
- [cae7df38-3e3a-4102-afbf-b9924605f367] shared: 13 × Homeworld Deck, face down
- [d1914ac6-5c56-4211-b51a-dc6dbf17e736] shared: 1 × Cheap Hero Traitor Card, face down
- [adc0d024-3297-4d4a-9da8-f73c8f4af93f] shared: 6 × Storm Deck, face down
- [bc721635-f02c-483e-9416-949a641fb4f7] shared: 1 × Tleilaxu Tanks
- [78aff31a-0265-4c64-a70d-ba61bb93bb00] shared: 1 × Heighliners
- [0ea5b51f-d838-4b1c-b7ac-4e1f2566bbeb] shared: 1 × Spice Production
- [b1fc264b-c613-47e8-b335-886c7166ef93] shared: 1 × Jacurutu Sietch
- [9c0dddc4-05d3-49d7-bab7-4b236f8b31ee] shared: 1 × Shrine
- [b4321abf-b41b-4032-937a-620d93db224f] shared: 1 × Ecological Testing Station
- [46984670-c080-459b-98c1-6f20ab80c213] shared: 1 × Cistern
- [7bd97dda-3f4d-4866-b9e8-69d1889e51e9] shared: 1 × Orgiz Processing Station
- [43c094cf-4edb-46d7-8d19-dd763661a16f] shared: 1 × Treachery Card Stash
- [5581b380-c81d-4dd6-9032-e9331c692685] shared: 1 × Spice Stash
- [33e8d739-bfe1-48d4-a37d-60ffe59b8051] shared: 1 × Ornithopter
- [c2dfbb1e-5838-4fe8-9f8f-3501ba4e9288] shared: 8 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"bc978b92-eff7-4b31-9434-b5cf1c3ad53f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["b613863c-4d13-4bf3-9af6-dde716f55590"],"cardIds":[],"strength":2,"pieces":[{"id":"b613863c-4d13-4bf3-9af6-dde716f55590","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"d5c77175-75b0-49a9-b29b-919daeaffd7a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-71a32f2eec5d9d3c0f73da6ab7733fc1272b89b644a8b89a5110c7e52e51f936","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["7c964398-c183-400d-8d78-d16b1ecdc3d9"],"cardIds":[],"strength":3,"pieces":[{"id":"7c964398-c183-400d-8d78-d16b1ecdc3d9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"90f6a83d-8827-4382-bc63-469d02d9940d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a5ad0777d2dadcc20b8bc578b8e8964a8973128d8f1404c1964288e99f8cd974","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```