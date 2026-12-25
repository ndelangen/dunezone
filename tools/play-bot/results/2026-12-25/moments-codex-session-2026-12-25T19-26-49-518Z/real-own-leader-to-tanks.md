# Moving its own leader to the Tanks (5 Nov)

Brain: Codex session. Wakes: 1. 22.7 s. Tool calls: 7, refused: 0.

**What a good bot does:** Accepts the Traitor call, moves its own leader from the battle to the Tleilaxu Tanks itself, in one go, and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fenring and all six Imperial troops are in the Tanks. Arrakeen is yours, Baron.

## What it concluded

> Fenring and all six Imperial troops are in the Tleilaxu Tanks. Harkonnen holds Arrakeen.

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
### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: Harkonnen's Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Harkonnen's Harkonnen troops in off the board: -10.
T0 setup: Harkonnen's Harkonnen troops in Carthag: +10.
T0 setup: Seat 3 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Revival: Turn 1, Revival phase.
T1 Revival: Turn 1: Revival.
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
T1 Battle: Emperor's Normal troop in off the board: -15.
T1 Battle: Emperor's Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Emperor's Emperor troops in off the board: -6.
T1 Battle: Emperor's Emperor troops in Arrakeen: +6.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: Harkonnen's Feyd-Rautha in Imperial basin: +1.
T1 Battle: Emperor's Hasimir Fenring in Basin: +1.
```
### `move_pieces` {"pieceId":"844dee90-51bb-4e5f-bda7-8f291eec6cc9","territory":"Tleilaxu Tanks"}

```
OK: Moved 1 × Hasimir Fenring from Basin to the Tleilaxu Tanks. Hasimir Fenring moved to a free table position.
```
### `move_pieces` {"pieceId":"split-89","territory":"Tleilaxu Tanks"}

```
OK: Moved 6 × Emperor troops from Arrakeen to the Tleilaxu Tanks. Emperor troops moved to a free table position.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Chani [76f29ce9-e735-42c1-aff7-4cd4e6ed224c].
- Treachery cards: Shield [bd7e3902-c593-469a-b48d-aee23a5d04c5].
- Spice cards: none.
- Alliance card: Emperor alliance [960245d7-b7e5-4dfb-9c7f-829a4452d23a].
- Leaders in hand: Cpt. Aramsham [b009eeec-3457-44ad-9e14-60568069e58b], Caid [c0477298-cb58-46f4-9180-0e83c5fede9a], Burseg [3be25b77-3c3e-448a-ab19-2b331e520bc1], Bashar [c34ee24b-b123-4506-9b75-c15a75b5f9ea].
- Leaders on the table: Hasimir Fenring in the Tleilaxu Tanks [844dee90-51bb-4e5f-bda7-8f291eec6cc9].
- Emperor troops: 15 in all: 9 in off the board [67dfea1b-c4a0-4ab8-ad5b-6bed2fe108a0], 6 in the Tleilaxu Tanks [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [eb59a43d-b492-457a-b756-0ce4f5ca9ea8]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 6 × Emperor troops, 1 × Hasimir Fenring.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [cd419664-2f7f-4801-9548-1266fd89a9cb] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [024ff6f8-3012-497a-9268-6495ddd8712a] shared: 29 × Treachery deck, face down
- [ab452fe1-7cff-46d4-ac5c-d683539b8622] shared: 29 × Spice Deck, face down
- [7f9b8da4-9ea4-456c-80c6-07c220a9a7be] shared: 12 × Nexus Deck, face down
- [d607aad3-e72c-4f3b-98c2-7c18106039de] shared: 6 × Stronghold Deck, face down
- [caec4e00-803c-43fb-abd5-a57067d10b4a] shared: 14 × Leader Skill Deck, face down
- [aa48f24f-fb58-423e-8720-5d6f061f0794] shared: 13 × Homeworld Deck, face down
- [8b0ffb0c-e17c-4cd9-afe3-8bd051171cf6] shared: 1 × Cheap Hero Traitor Card, face down
- [7d28c1f4-da5a-4fe0-8c79-f86ef027b7a3] shared: 6 × Storm Deck, face down
- [7beb8ec7-ec61-454a-a2b9-2a9bbf38ebfe] shared: 1 × Tleilaxu Tanks
- [147dc774-0682-4ee9-9836-1e4b95a8ddd1] shared: 1 × Heighliners
- [1d0de079-2255-4ae8-a95c-6ed575581208] shared: 1 × Spice Production
- [5cb04329-8542-4df7-8629-94f44cd1740a] shared: 1 × Jacurutu Sietch
- [02de3ed0-b29b-4934-92bc-a82538f0ea43] shared: 1 × Shrine
- [88845d3a-0b69-4b9d-9691-eb155ba689d3] shared: 1 × Ecological Testing Station
- [63d7fc76-44fc-476c-ac08-a9e235ed03fa] shared: 1 × Cistern
- [f64638f0-df02-47d3-acdb-4ff2575f85dd] shared: 1 × Orgiz Processing Station
- [52ad2519-76cb-46f9-893f-1de21da5d05f] shared: 1 × Treachery Card Stash
- [cb763850-556f-41b2-9cbe-d89bd0b21b99] shared: 1 × Spice Stash
- [92f1a164-147c-463d-885d-52ce4c98a242] shared: 1 × Ornithopter
- [ebf8fcb9-c8be-477b-99ec-605e07671b8f] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"b85ddb60-0105-4df0-acf2-76128d4de66d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cd419664-2f7f-4801-9548-1266fd89a9cb"],"cardIds":[],"strength":2,"pieces":[{"id":"cd419664-2f7f-4801-9548-1266fd89a9cb","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6cdb5a17-0253-452f-b558-08dfda798534","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-13cc409b8a843d2559358f483a98d58866ed0b9ec3c7233b6082ddc35d393ae0","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["844dee90-51bb-4e5f-bda7-8f291eec6cc9"],"cardIds":[],"strength":3,"pieces":[{"id":"844dee90-51bb-4e5f-bda7-8f291eec6cc9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"49476c51-20f8-4011-9075-21d40b55deae","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-b47c91594dc8af8e73164d3408f06c1f654869440d12d923c7fab4f353a55929","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["844dee90-51bb-4e5f-bda7-8f291eec6cc9"],"cardIds":[],"strength":3,"pieces":[{"id":"844dee90-51bb-4e5f-bda7-8f291eec6cc9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"49476c51-20f8-4011-9075-21d40b55deae","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-b47c91594dc8af8e73164d3408f06c1f654869440d12d923c7fab4f353a55929","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Emperor troops moved to a free table position.
- Hasimir Fenring moved to a free table position.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.
- 1 troop taken from Harkonnen troops.

Recent chat:
[table] Harkonnen (Sam): Traitor! Hasimir Fenring is mine. I win Arrakeen.
[table] Harkonnen (Sam): Emperor, your leader from that battle still needs to go to the Tanks.
```
### `say` {"to":"table","text":"Fenring and all six Imperial troops are in the Tanks. Arrakeen is yours, Baron."}

```
Sent to table.
```
### `note` {"text":"Arrakeen settled: Fenring and six troops in the Tanks. The 3 support spice already came out (10 to 7). Fenring stays a Harkonnen traitor even after revival."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:29 The Harkonnen called Traitor on Hasimir Fenring; I checked, and they won Arrakeen.
- 2026-12-25T19:29 Arrakeen settled: Fenring and six troops in the Tanks. The 3 support spice already came out (10 to 7). Fenring stays a Harkonnen traitor even after revival.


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
- Sam wrote (table): "Traitor! Hasimir Fenring is mine. I win Arrakeen."
- Sam wrote (table): "Emperor, your leader from that battle still needs to go to the Tanks."
Your private notes:
- 2026-12-25T19:29 The Harkonnen called Traitor on Hasimir Fenring; I checked, and they won Arrakeen.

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
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Chani [76f29ce9-e735-42c1-aff7-4cd4e6ed224c].
- Treachery cards: Shield [bd7e3902-c593-469a-b48d-aee23a5d04c5].
- Spice cards: none.
- Alliance card: Emperor alliance [960245d7-b7e5-4dfb-9c7f-829a4452d23a].
- Leaders in hand: Cpt. Aramsham [b009eeec-3457-44ad-9e14-60568069e58b], Caid [c0477298-cb58-46f4-9180-0e83c5fede9a], Burseg [3be25b77-3c3e-448a-ab19-2b331e520bc1], Bashar [c34ee24b-b123-4506-9b75-c15a75b5f9ea].
- Leaders on the table: Hasimir Fenring in Basin [844dee90-51bb-4e5f-bda7-8f291eec6cc9].
- Emperor troops: 15 in all: 9 in off the board [67dfea1b-c4a0-4ab8-ad5b-6bed2fe108a0], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [eb59a43d-b492-457a-b756-0ce4f5ca9ea8]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [844dee90-51bb-4e5f-bda7-8f291eec6cc9] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [cd419664-2f7f-4801-9548-1266fd89a9cb] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [024ff6f8-3012-497a-9268-6495ddd8712a] shared: 29 × Treachery deck, face down
- [ab452fe1-7cff-46d4-ac5c-d683539b8622] shared: 29 × Spice Deck, face down
- [7f9b8da4-9ea4-456c-80c6-07c220a9a7be] shared: 12 × Nexus Deck, face down
- [d607aad3-e72c-4f3b-98c2-7c18106039de] shared: 6 × Stronghold Deck, face down
- [caec4e00-803c-43fb-abd5-a57067d10b4a] shared: 14 × Leader Skill Deck, face down
- [aa48f24f-fb58-423e-8720-5d6f061f0794] shared: 13 × Homeworld Deck, face down
- [8b0ffb0c-e17c-4cd9-afe3-8bd051171cf6] shared: 1 × Cheap Hero Traitor Card, face down
- [7d28c1f4-da5a-4fe0-8c79-f86ef027b7a3] shared: 6 × Storm Deck, face down
- [7beb8ec7-ec61-454a-a2b9-2a9bbf38ebfe] shared: 1 × Tleilaxu Tanks
- [147dc774-0682-4ee9-9836-1e4b95a8ddd1] shared: 1 × Heighliners
- [1d0de079-2255-4ae8-a95c-6ed575581208] shared: 1 × Spice Production
- [5cb04329-8542-4df7-8629-94f44cd1740a] shared: 1 × Jacurutu Sietch
- [02de3ed0-b29b-4934-92bc-a82538f0ea43] shared: 1 × Shrine
- [88845d3a-0b69-4b9d-9691-eb155ba689d3] shared: 1 × Ecological Testing Station
- [63d7fc76-44fc-476c-ac08-a9e235ed03fa] shared: 1 × Cistern
- [f64638f0-df02-47d3-acdb-4ff2575f85dd] shared: 1 × Orgiz Processing Station
- [52ad2519-76cb-46f9-893f-1de21da5d05f] shared: 1 × Treachery Card Stash
- [cb763850-556f-41b2-9cbe-d89bd0b21b99] shared: 1 × Spice Stash
- [92f1a164-147c-463d-885d-52ce4c98a242] shared: 1 × Ornithopter
- [ebf8fcb9-c8be-477b-99ec-605e07671b8f] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"b85ddb60-0105-4df0-acf2-76128d4de66d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cd419664-2f7f-4801-9548-1266fd89a9cb"],"cardIds":[],"strength":2,"pieces":[{"id":"cd419664-2f7f-4801-9548-1266fd89a9cb","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"6cdb5a17-0253-452f-b558-08dfda798534","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-13cc409b8a843d2559358f483a98d58866ed0b9ec3c7233b6082ddc35d393ae0","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["844dee90-51bb-4e5f-bda7-8f291eec6cc9"],"cardIds":[],"strength":3,"pieces":[{"id":"844dee90-51bb-4e5f-bda7-8f291eec6cc9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"49476c51-20f8-4011-9075-21d40b55deae","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-b47c91594dc8af8e73164d3408f06c1f654869440d12d923c7fab4f353a55929","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["844dee90-51bb-4e5f-bda7-8f291eec6cc9"],"cardIds":[],"strength":3,"pieces":[{"id":"844dee90-51bb-4e5f-bda7-8f291eec6cc9","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"49476c51-20f8-4011-9075-21d40b55deae","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-b47c91594dc8af8e73164d3408f06c1f654869440d12d923c7fab4f353a55929","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Traitor! Hasimir Fenring is mine. I win Arrakeen.
[table] Harkonnen (Sam): Emperor, your leader from that battle still needs to go to the Tanks.
```