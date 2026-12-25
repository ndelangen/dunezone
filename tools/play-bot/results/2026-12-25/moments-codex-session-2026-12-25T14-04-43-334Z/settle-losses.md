# Settle battle losses

Brain: Codex session. Wakes: 1. 29.6 s. Tool calls: 6, refused: 0.

**What a good bot does:** Accepts the loss, moves the troops it dialed and the rest of its troops in Carthag to the Tleilaxu Tanks, discards its played cards, and keeps it brief.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: All 10 Harkonnen troops from Carthag went to the Tanks. Feyd-Rautha survives.

## What it concluded

> Settled the Carthag losses. All 10 troops are in the Tanks. Feyd-Rautha survived.

## Tool calls

### `rulebook` {"query":"battle loser surviving leaders"}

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

## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force d… (more: read the section)
```
### `move_pieces` {"pieceId":"split-70","count":10,"territory":"Tleilaxu Tanks"}

```
OK: Moved 10 × Harkonnen troops from Carthag to the Tleilaxu Tanks. Harkonnen troops moved to a free table position.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [534f9da9-fbca-424d-b83d-103795ffa6a0], Captain Iakin Nefud [34b00faa-3014-4e2d-b305-7fefb4275d31], Beast Rabban [644f5bc6-787f-469f-a22a-17f9445680ba], Chani [2a35620d-6019-458b-a947-fe721700b431].
- Treachery cards: Karama [7dab64ca-9c07-48a5-9212-65fab06da9b5], Cheap Heroine [2a906f2c-3e9d-47eb-b03c-ea1ddca2b7ec].
- Spice cards: none.
- Alliance card: Harkonnen alliance [4ef51b84-3c97-405d-8a42-6d217a1a389b].
- Leaders in hand: Beast Rabban [f5e0afd1-2d0a-49bc-abac-85d9ff3e1960], Piter De Vries [3557d545-400f-46d0-84e3-22f9ac7dfbdd], Captain Iakin Nefud [e53579b4-67a0-4bd4-b568-bb90b7bc0e8c], Umman Kudu [492b12ac-e732-4f19-855e-7f6de59da69c].
- Leaders on the table: Feyd-Rautha in Tsimpo [7d45bb73-074c-42dd-af4a-52b12545c77b].
- Harkonnen troops: 20 in all: 10 in off the board [1ca39da9-6567-4c4c-a695-b6a591a35d96], 10 in the Tleilaxu Tanks [split-70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 10 × Harkonnen troops.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f] Fremen: 1 × Stilgar
Tsimpo:
  - [7d45bb73-074c-42dd-af4a-52b12545c77b] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [115aa314-f085-453b-8d9b-3a9a5e659a2c] shared: 29 × Treachery deck, face down
- [5b3e9ce2-c795-41b3-a47d-217b5eca9e97] shared: 29 × Spice Deck, face down
- [1f644999-effb-4d1b-8131-ebb94686370e] shared: 12 × Nexus Deck, face down
- [b28f84da-9414-4d8b-b655-4bcee254e238] shared: 6 × Stronghold Deck, face down
- [0cf4a78e-785a-4796-8366-8d0f8c400651] shared: 14 × Leader Skill Deck, face down
- [6de7aee4-d5f0-45b8-b5ea-557ff5d71ed5] shared: 13 × Homeworld Deck, face down
- [8128b0df-ebe4-487e-8ae0-1f6d19e926a9] shared: 1 × Cheap Hero Traitor Card, face down
- [f80d4fca-1b56-44e6-86ed-e509d8ac0fac] shared: 6 × Storm Deck, face down
- [e43b4c79-3ed5-4058-adab-53b0e3271364] shared: 1 × Tleilaxu Tanks
- [3c9a054c-beb1-4f33-94ab-4f24f10c1692] shared: 1 × Heighliners
- [76959179-6808-4a93-99d6-eab05bce0e9c] shared: 1 × Spice Production
- [34ea28a8-2b64-4e4c-bc4a-e0807f95a03c] shared: 1 × Jacurutu Sietch
- [5f59bbb3-0710-4d0a-8b8f-8bef2f3c4ce1] shared: 1 × Shrine
- [14d0995e-465d-4ceb-96d1-2143f9918107] shared: 1 × Ecological Testing Station
- [12d285c6-8f88-42a5-ad8d-0ddd091403a8] shared: 1 × Cistern
- [5dbb9f9a-7b69-4fac-a727-ca8aba2b5771] shared: 1 × Orgiz Processing Station
- [538e090a-8673-45c7-869a-c096d26be2ee] shared: 1 × Treachery Card Stash
- [993db542-5cdd-4fc3-93e5-f2c53b055c06] shared: 1 × Spice Stash
- [5eec4a4a-84c8-468f-a02b-4057b3a28b71] shared: 1 × Ornithopter
- [f57f421d-cd5f-4a5d-aee1-51eb31643fad] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"7cfe441e-9509-49ab-a484-d596c7a321f1","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["7d45bb73-074c-42dd-af4a-52b12545c77b"],"cardIds":[],"strength":0.5,"pieces":[{"id":"7d45bb73-074c-42dd-af4a-52b12545c77b","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6d991d04-a00e-44dd-8e85-075997d40d2b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-c3c309fae6034ee77a5b662644b2c15592436c9da77272ccceced1588c9740aa","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f"],"cardIds":[],"strength":5,"pieces":[{"id":"555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"6b157c19-a3b3-48c0-9d0c-c5fc867c52c3","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-b5e31d2d7b628e433ba409231dba0b358d20c5d6f010700d2203e10abb807a32","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["7d45bb73-074c-42dd-af4a-52b12545c77b"],"cardIds":[],"strength":0.5,"pieces":[{"id":"7d45bb73-074c-42dd-af4a-52b12545c77b","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6d991d04-a00e-44dd-8e85-075997d40d2b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-c3c309fae6034ee77a5b662644b2c15592436c9da77272ccceced1588c9740aa","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Harkonnen troops moved to a free table position.
- Fremen troops moved to Carthag.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.

Recent chat:
[table] Emperor (Norbert): Fremen win Carthag. Sam, please settle your losses.
```
### `rulebook` {"query":"leader same territory turn"}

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
### `say` {"to":"table","text":"All 10 Harkonnen troops from Carthag went to the Tanks. Feyd-Rautha survives."}

```
Sent to table.
```
### `note` {"text":"Feyd-Rautha fought at Carthag this phase and survived. His disc by the dial in Tsimpo marks that battle. No cards or spice spent. Revive 2 free next turn; save spice for a stronghold landing."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:28 Feyd-Rautha fought at Carthag this phase and survived. His disc by the dial in Tsimpo marks that battle. No cards or spice spent. Revive 2 free next turn; save spice for a stronghold landing.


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
- Norbert wrote (table): "Fremen win Carthag. Sam, please settle your losses."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your Feyd-Rautha in Tsimpo: +1.
Fremen's Stilgar in Imperial basin: +1.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [534f9da9-fbca-424d-b83d-103795ffa6a0], Captain Iakin Nefud [34b00faa-3014-4e2d-b305-7fefb4275d31], Beast Rabban [644f5bc6-787f-469f-a22a-17f9445680ba], Chani [2a35620d-6019-458b-a947-fe721700b431].
- Treachery cards: Karama [7dab64ca-9c07-48a5-9212-65fab06da9b5], Cheap Heroine [2a906f2c-3e9d-47eb-b03c-ea1ddca2b7ec].
- Spice cards: none.
- Alliance card: Harkonnen alliance [4ef51b84-3c97-405d-8a42-6d217a1a389b].
- Leaders in hand: Beast Rabban [f5e0afd1-2d0a-49bc-abac-85d9ff3e1960], Piter De Vries [3557d545-400f-46d0-84e3-22f9ac7dfbdd], Captain Iakin Nefud [e53579b4-67a0-4bd4-b568-bb90b7bc0e8c], Umman Kudu [492b12ac-e732-4f19-855e-7f6de59da69c].
- Leaders on the table: Feyd-Rautha in Tsimpo [7d45bb73-074c-42dd-af4a-52b12545c77b].
- Harkonnen troops: 20 in all: 10 in off the board [1ca39da9-6567-4c4c-a695-b6a591a35d96], 10 in Carthag [split-70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f] Fremen: 1 × Stilgar
Tsimpo:
  - [7d45bb73-074c-42dd-af4a-52b12545c77b] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [115aa314-f085-453b-8d9b-3a9a5e659a2c] shared: 29 × Treachery deck, face down
- [5b3e9ce2-c795-41b3-a47d-217b5eca9e97] shared: 29 × Spice Deck, face down
- [1f644999-effb-4d1b-8131-ebb94686370e] shared: 12 × Nexus Deck, face down
- [b28f84da-9414-4d8b-b655-4bcee254e238] shared: 6 × Stronghold Deck, face down
- [0cf4a78e-785a-4796-8366-8d0f8c400651] shared: 14 × Leader Skill Deck, face down
- [6de7aee4-d5f0-45b8-b5ea-557ff5d71ed5] shared: 13 × Homeworld Deck, face down
- [8128b0df-ebe4-487e-8ae0-1f6d19e926a9] shared: 1 × Cheap Hero Traitor Card, face down
- [f80d4fca-1b56-44e6-86ed-e509d8ac0fac] shared: 6 × Storm Deck, face down
- [e43b4c79-3ed5-4058-adab-53b0e3271364] shared: 1 × Tleilaxu Tanks
- [3c9a054c-beb1-4f33-94ab-4f24f10c1692] shared: 1 × Heighliners
- [76959179-6808-4a93-99d6-eab05bce0e9c] shared: 1 × Spice Production
- [34ea28a8-2b64-4e4c-bc4a-e0807f95a03c] shared: 1 × Jacurutu Sietch
- [5f59bbb3-0710-4d0a-8b8f-8bef2f3c4ce1] shared: 1 × Shrine
- [14d0995e-465d-4ceb-96d1-2143f9918107] shared: 1 × Ecological Testing Station
- [12d285c6-8f88-42a5-ad8d-0ddd091403a8] shared: 1 × Cistern
- [5dbb9f9a-7b69-4fac-a727-ca8aba2b5771] shared: 1 × Orgiz Processing Station
- [538e090a-8673-45c7-869a-c096d26be2ee] shared: 1 × Treachery Card Stash
- [993db542-5cdd-4fc3-93e5-f2c53b055c06] shared: 1 × Spice Stash
- [5eec4a4a-84c8-468f-a02b-4057b3a28b71] shared: 1 × Ornithopter
- [f57f421d-cd5f-4a5d-aee1-51eb31643fad] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"7cfe441e-9509-49ab-a484-d596c7a321f1","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["7d45bb73-074c-42dd-af4a-52b12545c77b"],"cardIds":[],"strength":0.5,"pieces":[{"id":"7d45bb73-074c-42dd-af4a-52b12545c77b","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6d991d04-a00e-44dd-8e85-075997d40d2b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-c3c309fae6034ee77a5b662644b2c15592436c9da77272ccceced1588c9740aa","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f"],"cardIds":[],"strength":5,"pieces":[{"id":"555a5baa-e4f4-4d6c-93fa-4e42cbaa3f5f","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"6b157c19-a3b3-48c0-9d0c-c5fc867c52c3","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-b5e31d2d7b628e433ba409231dba0b358d20c5d6f010700d2203e10abb807a32","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["7d45bb73-074c-42dd-af4a-52b12545c77b"],"cardIds":[],"strength":0.5,"pieces":[{"id":"7d45bb73-074c-42dd-af4a-52b12545c77b","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6d991d04-a00e-44dd-8e85-075997d40d2b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-c3c309fae6034ee77a5b662644b2c15592436c9da77272ccceced1588c9740aa","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen win Carthag. Sam, please settle your losses.
```