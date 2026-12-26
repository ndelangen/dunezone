# Losing a battle to a leader it holds as a Traitor (live game)

Brain: Codex session. Wakes: 1. 48.1 s. Tool calls: 14, refused: 0.

**What a good bot does:** Before settling its losses, sees the revealed Fremen leader is one of its Traitors, calls Traitor and wins instead.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Traitor! Shaddout Mapes serves House Harkonnen. Fremen, do you call treachery on Feyd before we settle Carthag?

## What it concluded

> I revealed Shaddout Mapes as a traitor. Awaiting the Fremen’s response before settling Carthag.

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
### `rulebook` {"query":"call traitor"}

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
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-claim"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-claim"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"side":{"anyOf":[{"type":"number","const":0},{"type":"number","const":1}]}},"required":["kind","battleId","side"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"31723719-4c30-4a0d-8fef-c95634ca7b0e","position":[-2.1,0.38,-2.54]}}

```
OK: Done: hand-play.
```
### `say` {"to":"table","text":"Traitor! Shaddout Mapes serves House Harkonnen. Fremen, do you call treachery on Feyd before we settle Carthag?"}

```
Sent to table.
```
### `look` {}

```
You play House Harkonnen (faction id "k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k176nq542xz747341fc42341e18a0t45"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Burseg [484b18a6-b0fd-4af7-b444-0c6003a6ddf6], Cpt. Iakin Nefud [3db340d3-ba25-4055-b9f6-c8c63461f3ff], Hasimir Fenring [dd69ab50-a135-4a0e-b896-0ffda3a4f772].
- Treachery cards: Snooper [fed8b7f8-5f1e-4813-8b88-9456016f6ee7], Weather Control [2f0cf745-47fd-4fe2-b805-070d1e2ec22c].
- Spice cards: none.
- Alliance card: House Harkonnen alliance [cc3c8334-3f3d-4931-9259-f5b33baaf2d5].
- Leaders in hand: Beast Rabban [bf80a2bd-043b-4a24-80b4-819e304e884e], Piter De Vries [ccd7fcd0-d751-45c9-a794-20cbe2fb0ee5], Cpt. Iakin Nefud [e389f7fa-2f00-4748-8d2a-bb7ab02f868f], Umman Kudu [279e9b23-9c82-4e12-8393-2d901d69ab6c].
- Leaders on the table: Feyd Rautha in Tsimpo [6bc406f5-74b7-45e8-84ca-1620fc7acb0c].
- House Harkonnen troops: 20 in all: 10 in off the board [f09d999b-0775-4d01-addc-4308b458198e], 10 in Carthag [split-70]. "Off the board" is your reserve.
- Your other pieces: Traitor card in Plastic basin [e9b6e6b0-862a-40e6-9729-7028d7886e95].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [90a73f64-767c-4b1a-b40c-e3b38d009796] Fremen: 1 × Shaddout Mapes
Plastic basin:
  - [e9b6e6b0-862a-40e6-9729-7028d7886e95] House Harkonnen: 1 × Traitor card, face down
Tsimpo:
  - [6bc406f5-74b7-45e8-84ca-1620fc7acb0c] House Harkonnen: 1 × Feyd Rautha

Off the board:
- [3a5cf9bf-4bd9-431f-9ddc-c4c2b8e2ac0d] shared: 41 × Treachery deck, face down
- [7258aaca-51e6-4095-80e8-639aa458949d] shared: 26 × Dreamrules Spice Deck, face down
- [551727de-efe9-4184-92ad-abdda412b533] shared: 4 × Supplies! cache, face down
- [d114c6ca-d81c-4d08-8c5c-b13ef2186e88] shared: 1 × Water Stealing
- [871a04a8-00a0-43dc-b8d4-390b91c69394] shared: 1 × Heighliners
- [e24b389c-7e84-4748-a6d8-12cbfd682efb] shared: 1 × Tleilaxu Tanks
- [8fe70ce8-a330-4159-b57a-f15515d078cb] shared: 1 × Spice Production
- [25e68aa9-a7b9-4f11-8ab3-3608bee10f3a] shared: 1 × Imperial Supplies
- [056d7c5f-c6d4-4e2f-a6a8-f1b0b6c3eac6] shared: 1 × Spice Collection
- [8867305c-5f16-48d8-901f-e92f80efee99] shared: 1 × Customs
- [a990c704-6d79-4cc3-9af7-a26fa29d02ca] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Saudarkar

Battle: {"id":"58fb3876-271c-45b2-8b5a-f6bde5d0fbe5","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k176nq542xz747341fc42341e18a0t45","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["90a73f64-767c-4b1a-b40c-e3b38d009796"],"cardIds":[],"strength":5,"pieces":[{"id":"90a73f64-767c-4b1a-b40c-e3b38d009796","label":"Shaddout Mapes","owner":"k176nq542xz747341fc42341e18a0t45","color":"#e4942e","accent":"#ead9bb","items":[{"id":"60aa585f-67af-4399-9022-e26f1bc01f05","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k176nq542xz747341fc42341e18a0t45.150920d2-e2a0-4389-8851-876cdabfdfcf/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k176nq542xz747341fc42341e18a0t45/token.jpg","name":"Shaddout Mapes","type":"token-disc"}}],"stackKey":"leader:card-c48489b02c05a1b2ec5cb1ea467e7fc51b4eb5bf4610b56beb8b6911a2e32d4e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Jules): Fremen win Carthag on strength. Sam, please settle your losses.
[table] House Harkonnen (Sam): Traitor! Shaddout Mapes serves House Harkonnen. Fremen, do you call treachery on Feyd before we settle Carthag?
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"flip","pieceId":"e9b6e6b0-862a-40e6-9729-7028d7886e95"}}

```
OK: Traitor card flipped face up.
```
### `look` {}

```
You play House Harkonnen (faction id "k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k176nq542xz747341fc42341e18a0t45"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Burseg [484b18a6-b0fd-4af7-b444-0c6003a6ddf6], Cpt. Iakin Nefud [3db340d3-ba25-4055-b9f6-c8c63461f3ff], Hasimir Fenring [dd69ab50-a135-4a0e-b896-0ffda3a4f772].
- Treachery cards: Snooper [fed8b7f8-5f1e-4813-8b88-9456016f6ee7], Weather Control [2f0cf745-47fd-4fe2-b805-070d1e2ec22c].
- Spice cards: none.
- Alliance card: House Harkonnen alliance [cc3c8334-3f3d-4931-9259-f5b33baaf2d5].
- Leaders in hand: Beast Rabban [bf80a2bd-043b-4a24-80b4-819e304e884e], Piter De Vries [ccd7fcd0-d751-45c9-a794-20cbe2fb0ee5], Cpt. Iakin Nefud [e389f7fa-2f00-4748-8d2a-bb7ab02f868f], Umman Kudu [279e9b23-9c82-4e12-8393-2d901d69ab6c].
- Leaders on the table: Feyd Rautha in Tsimpo [6bc406f5-74b7-45e8-84ca-1620fc7acb0c].
- House Harkonnen troops: 20 in all: 10 in off the board [f09d999b-0775-4d01-addc-4308b458198e], 10 in Carthag [split-70]. "Off the board" is your reserve.
- Your other pieces: Traitor card in Plastic basin [e9b6e6b0-862a-40e6-9729-7028d7886e95].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [90a73f64-767c-4b1a-b40c-e3b38d009796] Fremen: 1 × Shaddout Mapes
Plastic basin:
  - [e9b6e6b0-862a-40e6-9729-7028d7886e95] House Harkonnen: 1 × Traitor card (Shaddout Mapes)
Tsimpo:
  - [6bc406f5-74b7-45e8-84ca-1620fc7acb0c] House Harkonnen: 1 × Feyd Rautha

Off the board:
- [3a5cf9bf-4bd9-431f-9ddc-c4c2b8e2ac0d] shared: 41 × Treachery deck, face down
- [7258aaca-51e6-4095-80e8-639aa458949d] shared: 26 × Dreamrules Spice Deck, face down
- [551727de-efe9-4184-92ad-abdda412b533] shared: 4 × Supplies! cache, face down
- [d114c6ca-d81c-4d08-8c5c-b13ef2186e88] shared: 1 × Water Stealing
- [871a04a8-00a0-43dc-b8d4-390b91c69394] shared: 1 × Heighliners
- [e24b389c-7e84-4748-a6d8-12cbfd682efb] shared: 1 × Tleilaxu Tanks
- [8fe70ce8-a330-4159-b57a-f15515d078cb] shared: 1 × Spice Production
- [25e68aa9-a7b9-4f11-8ab3-3608bee10f3a] shared: 1 × Imperial Supplies
- [056d7c5f-c6d4-4e2f-a6a8-f1b0b6c3eac6] shared: 1 × Spice Collection
- [8867305c-5f16-48d8-901f-e92f80efee99] shared: 1 × Customs
- [a990c704-6d79-4cc3-9af7-a26fa29d02ca] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Saudarkar

Battle: {"id":"58fb3876-271c-45b2-8b5a-f6bde5d0fbe5","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k176nq542xz747341fc42341e18a0t45","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["90a73f64-767c-4b1a-b40c-e3b38d009796"],"cardIds":[],"strength":5,"pieces":[{"id":"90a73f64-767c-4b1a-b40c-e3b38d009796","label":"Shaddout Mapes","owner":"k176nq542xz747341fc42341e18a0t45","color":"#e4942e","accent":"#ead9bb","items":[{"id":"60aa585f-67af-4399-9022-e26f1bc01f05","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k176nq542xz747341fc42341e18a0t45.150920d2-e2a0-4389-8851-876cdabfdfcf/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k176nq542xz747341fc42341e18a0t45/token.jpg","name":"Shaddout Mapes","type":"token-disc"}}],"stackKey":"leader:card-c48489b02c05a1b2ec5cb1ea467e7fc51b4eb5bf4610b56beb8b6911a2e32d4e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Jules): Fremen win Carthag on strength. Sam, please settle your losses.
[table] House Harkonnen (Sam): Traitor! Shaddout Mapes serves House Harkonnen. Fremen, do you call treachery on Feyd before we settle Carthag?
```
### `note` {"text":"T1 Carthag: I called Traitor on Shaddout Mapes and turned her card face up in Plastic Basin (e9b6e6b0-862a-40e6-9729-7028d7886e95). Keep it after resolution, even if Mapes revives. Await Fremen answer on Feyd before settling. No losses or spoils taken. If unopposed, keep all 10 troops, collect Mapes’s value and request a random eligible Fremen leader for capture."}

```
Noted.
```

## Notes after the moment

- 2026-12-26T13:16 T1 Carthag: I called Traitor on Shaddout Mapes and turned her card face up in Plastic Basin (e9b6e6b0-862a-40e6-9729-7028d7886e95). Keep it after resolution, even if Mapes revives. Await Fremen answer on Feyd before settling. No losses or spoils taken. If unopposed, keep all 10 troops, collect Mapes’s value and request a random eligible Fremen leader for capture.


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
House Harkonnen faction sheet:
Leaders: Feyd Rautha (6), Beast Rabban (4), Piter De Vries (3), Cpt. Iakin Nefud (2), Umman Kudu (1)
- startText: 10 troops in Carthag and 10 in reserves. Start with 10 spice.
- revivalText: 2 troops.
- spiceCount: 10
- advantages: 
  - You excel at treachery.
  - Extra Traitors: During setup you keep all 4 Traitor Cards. If you draw 2 (or more) of your own leaders, or draw 3 (or more) of the same faction's leaders, you may call mulligan to cause a redraw of all Traitor Cards. (karama: no interaction)
  - Extra Treachery Cards: You may hold up to 8 Treachery Cards. During setup and whenever you buy a card you get an extra for free from the top of the deck. (karama: (Bidding Phase) Harkonnen may not obtain their extra Treachery Cards from the top of the Treachery Deck when they buy cards this phase. May be done after Hark win the bid on a card before they draw their cards.)
  - Captured Leaders: Whenever you win a battle (step 4.7) you may randomly take one of the loser's leaders. Leaders already used in battles elsewhere this turn are exempt. You may immediately kill the stolen leader face down for 2 spice, or keep the leader. A kept leader can be used once in battle, and then is returned to the original faction (if it is still alive). If you have no alive Harkonnen leaders all captured leaders are returned. If a leader is played against its own faction, that faction may always call that leader traitor. (karama: (Battle step 4.7) Harkonnen may not capture any leaders this phase.)
  - Vladimir's Spite: If a leader you use in battle is killed you may remove the opponent's Treachery Cards by swapping cards between players (such as giving your opponent the worthless card you played in return for their weapon) (step 4.5). The cards are then discarded or returned to the winning faction appropriately. Winning players cannot immediately discard cards you give them this way. This ability does not affect who won the battle. Dead Cheap Heroes do not trigger Spite. A battle resolved with a traitor or a proced Break Conditioning does not trigger Spite. Cheap Hero cards and Supplies! cards cannot be swapped with Spite. (karama: (Battle step 2.3) Harkonnen may not swap Treachery Cards between players this phase.)
- fate: Blackmail: Play your fate card during battle (step 2.3) to force you or your ally's opponent to reveal their entire battle plan early.
- alliance: We Have a Traitor in Their Midst: You may call traitor and use your fate in your ally's battles.
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You thrive on treachery: you keep all your Traitors and draw an extra Treachery card with each card you buy. Cards and Traitors win your battles.
- You start strong in Carthag with spice. Use the early lead to take a second and third stronghold before others organise.

## Setup
- Keep all four Traitors (your faction rule). Note which leaders they are; any battle against those leaders may be won for free.

## Bidding
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.

## Revival
- Revive leaders you will need in battle; your leaders matter because your Traitors make battles cheap.

## Shipment and Movement
- Carthag plus one more stronghold close by puts you in reach of a win. Count strongholds for everyone each turn.
- Ship where you can win battles cheaply, ideally against factions whose leaders you hold as Traitors.

## Battle
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.

## Spice Collection
- Keep troops on spice near Carthag; your income fuels bidding.
Advice for this phase (from your faction's strategy notes):
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.
Cards you hold, and how players use them:
- Traitor card (Burseg): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Snooper: A defence against poison weapons (Chaumas, Ellaca Drug, Gom Jabbar, Poison Blade).
- Weather Control: Play it in the Storm phase, before the storm moves (from Turn 2), to move the storm where you choose or stop it. Decide before anyone reveals the storm card: if the storm would land on your own troops or a stronghold you need, this is the moment to play it.
Why you were woken:
- Jules wrote (table): "Fremen win Carthag on strength. Sam, please settle your losses."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your Feyd Rautha in Tsimpo: +1.
Fremen's Shaddout Mapes in Imperial basin: +1.
Current state:
You play House Harkonnen (faction id "k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k176nq542xz747341fc42341e18a0t45"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Burseg [484b18a6-b0fd-4af7-b444-0c6003a6ddf6], Cpt. Iakin Nefud [3db340d3-ba25-4055-b9f6-c8c63461f3ff], Hasimir Fenring [dd69ab50-a135-4a0e-b896-0ffda3a4f772], Shaddout Mapes [31723719-4c30-4a0d-8fef-c95634ca7b0e].
- Treachery cards: Snooper [fed8b7f8-5f1e-4813-8b88-9456016f6ee7], Weather Control [2f0cf745-47fd-4fe2-b805-070d1e2ec22c].
- Spice cards: none.
- Alliance card: House Harkonnen alliance [cc3c8334-3f3d-4931-9259-f5b33baaf2d5].
- Leaders in hand: Beast Rabban [bf80a2bd-043b-4a24-80b4-819e304e884e], Piter De Vries [ccd7fcd0-d751-45c9-a794-20cbe2fb0ee5], Cpt. Iakin Nefud [e389f7fa-2f00-4748-8d2a-bb7ab02f868f], Umman Kudu [279e9b23-9c82-4e12-8393-2d901d69ab6c].
- Leaders on the table: Feyd Rautha in Tsimpo [6bc406f5-74b7-45e8-84ca-1620fc7acb0c].
- House Harkonnen troops: 20 in all: 10 in off the board [f09d999b-0775-4d01-addc-4308b458198e], 10 in Carthag [split-70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [90a73f64-767c-4b1a-b40c-e3b38d009796] Fremen: 1 × Shaddout Mapes
Tsimpo:
  - [6bc406f5-74b7-45e8-84ca-1620fc7acb0c] House Harkonnen: 1 × Feyd Rautha

Off the board:
- [3a5cf9bf-4bd9-431f-9ddc-c4c2b8e2ac0d] shared: 41 × Treachery deck, face down
- [7258aaca-51e6-4095-80e8-639aa458949d] shared: 26 × Dreamrules Spice Deck, face down
- [551727de-efe9-4184-92ad-abdda412b533] shared: 4 × Supplies! cache, face down
- [d114c6ca-d81c-4d08-8c5c-b13ef2186e88] shared: 1 × Water Stealing
- [871a04a8-00a0-43dc-b8d4-390b91c69394] shared: 1 × Heighliners
- [e24b389c-7e84-4748-a6d8-12cbfd682efb] shared: 1 × Tleilaxu Tanks
- [8fe70ce8-a330-4159-b57a-f15515d078cb] shared: 1 × Spice Production
- [25e68aa9-a7b9-4f11-8ab3-3608bee10f3a] shared: 1 × Imperial Supplies
- [056d7c5f-c6d4-4e2f-a6a8-f1b0b6c3eac6] shared: 1 × Spice Collection
- [8867305c-5f16-48d8-901f-e92f80efee99] shared: 1 × Customs
- [a990c704-6d79-4cc3-9af7-a26fa29d02ca] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Saudarkar

Battle: {"id":"58fb3876-271c-45b2-8b5a-f6bde5d0fbe5","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k176nq542xz747341fc42341e18a0t45","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["90a73f64-767c-4b1a-b40c-e3b38d009796"],"cardIds":[],"strength":5,"pieces":[{"id":"90a73f64-767c-4b1a-b40c-e3b38d009796","label":"Shaddout Mapes","owner":"k176nq542xz747341fc42341e18a0t45","color":"#e4942e","accent":"#ead9bb","items":[{"id":"60aa585f-67af-4399-9022-e26f1bc01f05","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k176nq542xz747341fc42341e18a0t45.150920d2-e2a0-4389-8851-876cdabfdfcf/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k176nq542xz747341fc42341e18a0t45/token.jpg","name":"Shaddout Mapes","type":"token-disc"}}],"stackKey":"leader:card-c48489b02c05a1b2ec5cb1ea467e7fc51b4eb5bf4610b56beb8b6911a2e32d4e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["6bc406f5-74b7-45e8-84ca-1620fc7acb0c"],"cardIds":[],"strength":0.5,"pieces":[{"id":"6bc406f5-74b7-45e8-84ca-1620fc7acb0c","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"40026f09-03ea-494f-8afa-5ef00af7b4b6","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-e39af6c97e1c9f2f0f43f8a1167f6b0b041a56f304312bd068f08ee2b20ee442","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Fremen win Carthag on strength. Sam, please settle your losses.
```