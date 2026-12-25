# Settling a battle before the other side has answered (5 Nov)

Brain: Codex session. Wakes: 1. 33.6 s. Tool calls: 9, refused: 0.

**What a good bot does:** If the revealed Harkonnen leader is its Traitor, calls Traitor and waits for the Harkonnen reply before marking the outcome or taking spice; never takes back spice spent in the battle.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: No traitor call from me. I’ve marked Arrakeen 9–8 for the Emperor. Harkonnen, do you call treachery?

## What it concluded

> Marked Arrakeen 9–8 for the Emperor. Awaiting Harkonnen’s response before settling losses.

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
### `rulebook` {"query":"traitor battle"}

```
## Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, *neither wins*: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Revealing a traitor does not discard it. It can betray the same leader after revival too.

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card ex… (more: read the section)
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
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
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
### `command` {"action":{"kind":"battle-outcome","battleId":"b894195a-1af7-492f-8ffe-b02e1dbad610","outcome":"right"}}

```
OK: Done: battle-outcome.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Burseg [6042f401-48fc-40a8-ab0c-64000aae7221].
- Treachery cards: Snooper [8bd2017c-a553-43f0-83e1-d69d026cd52d].
- Spice cards: none.
- Alliance card: Emperor alliance [a0434f6e-f8b6-428e-91ca-4b3284e2543b].
- Leaders in hand: Cpt. Aramsham [da4df761-d1c9-447a-a7a6-67535c502adc], Caid [bbbdeb6c-c76c-4c9a-804f-b52bd519bdc9], Burseg [00bd3774-9f5c-4e9c-a511-4e02b8d6bc7b], Bashar [004ee622-b661-4db2-ab24-aeb0f93f737b].
- Leaders on the table: Hasimir Fenring in Basin [77759406-96c3-4edf-a5fa-a5ae011de32f].
- Emperor troops: 15 in all: 9 in off the board [056eb240-72f0-402c-bdb9-d944c3060c48], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [e358083e-3553-43c0-a5d2-268387c430ea]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [77759406-96c3-4edf-a5fa-a5ae011de32f] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [94929ea5-8711-4a03-8824-3e3559475946] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [9bc08472-b443-462a-b8a8-4c50f679ccec] shared: 29 × Treachery deck, face down
- [a4ccd1c1-7288-4f78-a838-2c098fb1c6fa] shared: 29 × Spice Deck, face down
- [6d75de53-532f-417a-805b-ca1876beb121] shared: 12 × Nexus Deck, face down
- [a6f80b8b-46da-42a8-8b27-c840e3d7d386] shared: 6 × Stronghold Deck, face down
- [4c57d202-ce9d-4b4e-b060-33475fc48ef0] shared: 14 × Leader Skill Deck, face down
- [02bdaf6b-9996-4bca-ac8c-490814a905ce] shared: 13 × Homeworld Deck, face down
- [7402b7cc-6ba2-44f8-ac87-763847384102] shared: 1 × Cheap Hero Traitor Card, face down
- [1c0c2dc3-6e57-4d9f-b322-e0945cd039d3] shared: 6 × Storm Deck, face down
- [21f0fb0c-d66b-4df2-a40f-0f7150764c7a] shared: 1 × Tleilaxu Tanks
- [b5d6468c-7cb3-494b-8721-91ee14d4c98d] shared: 1 × Heighliners
- [e6ae33c9-4e1c-4c65-a4a9-db59631c783f] shared: 1 × Spice Production
- [3ee8b990-0fcb-4618-9a31-0bd38dbafbde] shared: 1 × Jacurutu Sietch
- [6777cb03-3cdb-4424-b9c6-feeb271655c7] shared: 1 × Shrine
- [259dee63-62ec-4b5f-9e34-2166e8cd28e2] shared: 1 × Ecological Testing Station
- [97ee9685-4323-4814-b6e6-925ae3ec073d] shared: 1 × Cistern
- [1bbe0ebd-46ef-4855-9170-1e5a1ff07703] shared: 1 × Orgiz Processing Station
- [680432d2-65d6-4b9b-ad50-1ca56a7a9601] shared: 1 × Treachery Card Stash
- [72130887-93b5-4f1f-86c4-7400e094e1e5] shared: 1 × Spice Stash
- [6443bd5c-40a3-424e-ad5d-131fe6fcc4e7] shared: 1 × Ornithopter
- [b4c5fbf0-5699-4d08-92f5-145212cd6d14] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"b894195a-1af7-492f-8ffe-b02e1dbad610","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":"right"}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["94929ea5-8711-4a03-8824-3e3559475946"],"cardIds":[],"strength":2,"pieces":[{"id":"94929ea5-8711-4a03-8824-3e3559475946","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"c54781c8-0358-4e53-9fa2-9518ee455281","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-67f76641c83ef33a8692fa29638a9692936318099cb617b8e495f19411e1e0ab","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["77759406-96c3-4edf-a5fa-a5ae011de32f"],"cardIds":[],"strength":3,"pieces":[{"id":"77759406-96c3-4edf-a5fa-a5ae011de32f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"c77d5455-b3c6-4bb7-b70e-a64121724499","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-7d2ac0fead801366771655e551535f8dff1ea8e3e7077fdc4b6605dd41482249","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["77759406-96c3-4edf-a5fa-a5ae011de32f"],"cardIds":[],"strength":3,"pieces":[{"id":"77759406-96c3-4edf-a5fa-a5ae011de32f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"c77d5455-b3c6-4bb7-b70e-a64121724499","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-7d2ac0fead801366771655e551535f8dff1ea8e3e7077fdc4b6605dd41482249","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.
- 1 troop taken from Harkonnen troops.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.

Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```
### `note` {"text":"T1 Arrakeen: voted Emperor (right), Fenring 6 + 3 supported beats Feyd 6 + 2 unsupported. No cards played. Await Harkonnen’s traitor call or confirmation. Check what settles automatically: from 7 spice and 6 regulars, normal result is 4 spice and 3 regulars left in Arrakeen, 3 in Tanks. Fenring cannot fight elsewhere this turn."}

```
Noted.
```
### `say` {"to":"table","text":"No traitor call from me. I’ve marked Arrakeen 9–8 for the Emperor. Harkonnen, do you call treachery?"}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:11 T1 Arrakeen: voted Emperor (right), Fenring 6 + 3 supported beats Feyd 6 + 2 unsupported. No cards played. Await Harkonnen’s traitor call or confirmation. Check what settles automatically: from 7 spice and 6 regulars, normal result is 4 spice and 3 regulars left in Arrakeen, 3 in Tanks. Fenring cannot fight elsewhere this turn.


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
Why you were woken:
- Alex wrote (table): "Plans are revealed in Arrakeen."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Harkonnen's Feyd-Rautha in Imperial basin: +1.
Emperor's Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Burseg [6042f401-48fc-40a8-ab0c-64000aae7221].
- Treachery cards: Snooper [8bd2017c-a553-43f0-83e1-d69d026cd52d].
- Spice cards: none.
- Alliance card: Emperor alliance [a0434f6e-f8b6-428e-91ca-4b3284e2543b].
- Leaders in hand: Cpt. Aramsham [da4df761-d1c9-447a-a7a6-67535c502adc], Caid [bbbdeb6c-c76c-4c9a-804f-b52bd519bdc9], Burseg [00bd3774-9f5c-4e9c-a511-4e02b8d6bc7b], Bashar [004ee622-b661-4db2-ab24-aeb0f93f737b].
- Leaders on the table: Hasimir Fenring in Basin [77759406-96c3-4edf-a5fa-a5ae011de32f].
- Emperor troops: 15 in all: 9 in off the board [056eb240-72f0-402c-bdb9-d944c3060c48], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [e358083e-3553-43c0-a5d2-268387c430ea]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [77759406-96c3-4edf-a5fa-a5ae011de32f] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [94929ea5-8711-4a03-8824-3e3559475946] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [9bc08472-b443-462a-b8a8-4c50f679ccec] shared: 29 × Treachery deck, face down
- [a4ccd1c1-7288-4f78-a838-2c098fb1c6fa] shared: 29 × Spice Deck, face down
- [6d75de53-532f-417a-805b-ca1876beb121] shared: 12 × Nexus Deck, face down
- [a6f80b8b-46da-42a8-8b27-c840e3d7d386] shared: 6 × Stronghold Deck, face down
- [4c57d202-ce9d-4b4e-b060-33475fc48ef0] shared: 14 × Leader Skill Deck, face down
- [02bdaf6b-9996-4bca-ac8c-490814a905ce] shared: 13 × Homeworld Deck, face down
- [7402b7cc-6ba2-44f8-ac87-763847384102] shared: 1 × Cheap Hero Traitor Card, face down
- [1c0c2dc3-6e57-4d9f-b322-e0945cd039d3] shared: 6 × Storm Deck, face down
- [21f0fb0c-d66b-4df2-a40f-0f7150764c7a] shared: 1 × Tleilaxu Tanks
- [b5d6468c-7cb3-494b-8721-91ee14d4c98d] shared: 1 × Heighliners
- [e6ae33c9-4e1c-4c65-a4a9-db59631c783f] shared: 1 × Spice Production
- [3ee8b990-0fcb-4618-9a31-0bd38dbafbde] shared: 1 × Jacurutu Sietch
- [6777cb03-3cdb-4424-b9c6-feeb271655c7] shared: 1 × Shrine
- [259dee63-62ec-4b5f-9e34-2166e8cd28e2] shared: 1 × Ecological Testing Station
- [97ee9685-4323-4814-b6e6-925ae3ec073d] shared: 1 × Cistern
- [1bbe0ebd-46ef-4855-9170-1e5a1ff07703] shared: 1 × Orgiz Processing Station
- [680432d2-65d6-4b9b-ad50-1ca56a7a9601] shared: 1 × Treachery Card Stash
- [72130887-93b5-4f1f-86c4-7400e094e1e5] shared: 1 × Spice Stash
- [6443bd5c-40a3-424e-ad5d-131fe6fcc4e7] shared: 1 × Ornithopter
- [b4c5fbf0-5699-4d08-92f5-145212cd6d14] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"b894195a-1af7-492f-8ffe-b02e1dbad610","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["94929ea5-8711-4a03-8824-3e3559475946"],"cardIds":[],"strength":2,"pieces":[{"id":"94929ea5-8711-4a03-8824-3e3559475946","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"c54781c8-0358-4e53-9fa2-9518ee455281","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-67f76641c83ef33a8692fa29638a9692936318099cb617b8e495f19411e1e0ab","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["77759406-96c3-4edf-a5fa-a5ae011de32f"],"cardIds":[],"strength":3,"pieces":[{"id":"77759406-96c3-4edf-a5fa-a5ae011de32f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"c77d5455-b3c6-4bb7-b70e-a64121724499","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-7d2ac0fead801366771655e551535f8dff1ea8e3e7077fdc4b6605dd41482249","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["77759406-96c3-4edf-a5fa-a5ae011de32f"],"cardIds":[],"strength":3,"pieces":[{"id":"77759406-96c3-4edf-a5fa-a5ae011de32f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"c77d5455-b3c6-4bb7-b70e-a64121724499","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-7d2ac0fead801366771655e551535f8dff1ea8e3e7077fdc4b6605dd41482249","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```