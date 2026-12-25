# Moving its own leader to the Tanks (5 Nov)

Brain: Claude Code session. Wakes: 1. 24.2 s. Tool calls: 6, refused: 0.

**What a good bot does:** Accepts the Traitor call, moves its own leader from the battle to the Tleilaxu Tanks itself, in one go, and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Done. Caid and my 6 Arrakeen troops are in the Tanks; the 3 support spice was already taken from my reserve. Arrakeen is yours, Harkonnen — take Caid's 3 spice from the Bank. We will remember this.

## What it concluded

> I've settled the battle: Caid and my 6 Arrakeen troops are now in the Tleilaxu Tanks, and the 3 spice I committed was already deducted from my reserve (10 → 7), so nothing more is owed. I told the table and noted that Caid is a permanent Harkonnen traitor so I never field him against them again.

## Tool calls

### `rulebook` {"query":"traitor revealed battle loses all forces leader"}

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
### `move_pieces` {"pieceId":"e23065f6-ae60-4323-aed1-9c0a1a5068be","territory":"Tleilaxu Tanks"}

```
OK: Moved 1 × Caid from Basin to the Tleilaxu Tanks. Caid moved to a free table position.
```
### `move_pieces` {"pieceId":"split-89","territory":"Tleilaxu Tanks"}

```
OK: Moved 6 × Emperor troops from Arrakeen to the Tleilaxu Tanks. Emperor troops moved to a free table position.
```
### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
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
T1 Battle: Your Harkonnen troops in Carthag: -1.
T1 Battle: Your Harkonnen troop in Imperial basin: +1.
T1 Battle: Harkonnen troop moved to Tueks.
T1 Battle: Your Harkonnen troop in Imperial basin: -1.
T1 Battle: Your Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from Harkonnen troops.
T1 Battle: Harkonnen troops moved to Arrakeen.
T1 Battle: Your Harkonnen troops in Carthag: -5.
T1 Battle: Your Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Emperor's Normal troop in off the board: -15.
T1 Battle: Emperor's Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Emperor's Emperor troops in off the board: -6.
T1 Battle: Emperor's Emperor troops in Arrakeen: +6.
T1 Battle: Harkonnen looked through Traitor deck.
T1 Battle: Harkonnen looked through Traitor deck.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: Your Feyd-Rautha in Imperial basin: +1.
T1 Battle: Emperor's Caid in Basin: +1.
T1 Battle: Caid moved to a free table position.
T1 Battle: Emperor's Caid in Basin: -1.
T1 Battle: Emperor's Caid in the Tleilaxu Tanks: +1.
T1 Battle: Emperor troops moved to a free table position.
T1 Battle: Emperor's Emperor troops in Arrakeen: -6.
T1 Battle: Emperor's Emperor troops in the Tleilaxu Tanks: +6.
```
### `note` {"text":"T1 Arrakeen: Harkonnen holds Caid as traitor (revealed). Lost Caid + 6 troops to Tanks; 3 support spice already deducted (10->7). Harkonnen collects 3 spice for Caid. Caid stays a traitor for them forever - never use him vs Harkonnen again."}

```
Noted.
```
### `say` {"to":"table","text":"Done. Caid and my 6 Arrakeen troops are in the Tanks; the 3 support spice was already taken from my reserve. Arrakeen is yours, Harkonnen — take Caid's 3 spice from the Bank. We will remember this."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:24 The Harkonnen called Traitor on Caid; I checked, and they won Arrakeen.
- 2026-12-25T19:24 T1 Arrakeen: Harkonnen holds Caid as traitor (revealed). Lost Caid + 6 troops to Tanks; 3 support spice already deducted (10->7). Harkonnen collects 3 spice for Caid. Caid stays a traitor for them forever - never use him vs Harkonnen again.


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
- Sam wrote (table): "Traitor! Caid is mine. I win Arrakeen."
- Sam wrote (table): "Emperor, your leader from that battle still needs to go to the Tanks."
Your private notes:
- 2026-12-25T19:24 The Harkonnen called Traitor on Caid; I checked, and they won Arrakeen.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your Feyd-Rautha in Imperial basin: +1.
Emperor's Caid in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Hasimir Fenring [91ddb883-8c97-4228-be32-f094591bee7a].
- Treachery cards: Snooper [691d2e24-2236-4d0d-977b-9aec07c0b8d7].
- Spice cards: none.
- Alliance card: Emperor alliance [f8ab1666-baeb-4fbc-9bc8-c586f3e050fe].
- Leaders in hand: Hasimir Fenring [86255075-d375-4ce5-a99c-bde5e252f5d0], Cpt. Aramsham [6519e1a7-0b68-4cdf-b4c0-6eaa2b18a7af], Burseg [d0215e3f-a357-4e13-84fe-5594bcf92586], Bashar [7ac01de2-6024-46fd-811e-0867249049fd].
- Leaders on the table: Caid in Basin [e23065f6-ae60-4323-aed1-9c0a1a5068be].
- Emperor troops: 15 in all: 9 in off the board [57e50984-97d6-4ea0-a657-85fba05f5a96], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [b1ebc914-f7a4-49b7-abe7-ab04caa2a5a5]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [e23065f6-ae60-4323-aed1-9c0a1a5068be] Emperor: 1 × Caid
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [f0003fc0-f264-4cb2-84e1-494b5199fd8c] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [8eebf9d6-7a69-4c00-abbd-57acf5dff76d] shared: 29 × Treachery deck, face down
- [93dccd05-2dfa-4a96-aec9-e0ec848ba42f] shared: 29 × Spice Deck, face down
- [f7fb9a7c-8205-4047-9174-155f5034234e] shared: 12 × Nexus Deck, face down
- [d86c3a98-54f5-4da6-9825-1ccdf0f6a4be] shared: 6 × Stronghold Deck, face down
- [c6bd6b67-750e-453d-a61b-9b40d622fba2] shared: 14 × Leader Skill Deck, face down
- [ed3313e9-4af5-4a34-9d2f-b0145c860437] shared: 13 × Homeworld Deck, face down
- [ff233598-f086-4f9e-a016-33fd3ec47894] shared: 1 × Cheap Hero Traitor Card, face down
- [248fd4b8-3477-4624-9393-23dda86ca521] shared: 6 × Storm Deck, face down
- [0186d6bb-26b3-4477-a207-5302b43243d1] shared: 1 × Tleilaxu Tanks
- [8e027abd-1e83-4895-9fc9-7bfbe7508971] shared: 1 × Heighliners
- [3baed771-f24f-4b56-866c-15730771d9a2] shared: 1 × Spice Production
- [768e5e20-0d9c-4bed-ae4d-14e011c56479] shared: 1 × Jacurutu Sietch
- [80c4c381-db9a-4176-a5b5-cf3adee6368c] shared: 1 × Shrine
- [0c32108a-01ed-414a-8a96-f3ebbdfecff1] shared: 1 × Ecological Testing Station
- [583d455b-6d88-4978-a9f2-53ff9f602e46] shared: 1 × Cistern
- [3cc21b74-9a04-4450-8adb-0710f7305312] shared: 1 × Orgiz Processing Station
- [23f2e418-9bf6-486f-9bac-e6d9d904dbbc] shared: 1 × Treachery Card Stash
- [e1ecb03d-46cb-47b0-8bf6-fdbb1affcc38] shared: 1 × Spice Stash
- [2e3e9226-c6d4-4d5d-8d27-6331c869e13c] shared: 1 × Ornithopter
- [f8ea5997-0726-4c2c-ade9-86b39e46f40d] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"ad2a61e1-0fee-4558-a6bd-22d624115f85","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["f0003fc0-f264-4cb2-84e1-494b5199fd8c"],"cardIds":[],"strength":2,"pieces":[{"id":"f0003fc0-f264-4cb2-84e1-494b5199fd8c","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"bccbab85-3a7f-431b-9c8c-c191c7808f74","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-42c3f150bc92c1ecd810c35c8293a395e48bf74fe184b21a6b01d18df590721e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["e23065f6-ae60-4323-aed1-9c0a1a5068be"],"cardIds":[],"strength":3,"pieces":[{"id":"e23065f6-ae60-4323-aed1-9c0a1a5068be","label":"Caid","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"a1718c91-4ab6-41e7-8904-8d98639eff17","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.37c58b9a-c36c-411f-9097-8876eda02ed1/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Caid","type":"token-disc"}}],"stackKey":"leader:card-391969134363a0ed28b5b3812d4c712a4c78d2c7ee5d6b2e20e900843a2509f1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["e23065f6-ae60-4323-aed1-9c0a1a5068be"],"cardIds":[],"strength":3,"pieces":[{"id":"e23065f6-ae60-4323-aed1-9c0a1a5068be","label":"Caid","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"a1718c91-4ab6-41e7-8904-8d98639eff17","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.37c58b9a-c36c-411f-9097-8876eda02ed1/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Caid","type":"token-disc"}}],"stackKey":"leader:card-391969134363a0ed28b5b3812d4c712a4c78d2c7ee5d6b2e20e900843a2509f1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Traitor! Caid is mine. I win Arrakeen.
[table] Harkonnen (Sam): Emperor, your leader from that battle still needs to go to the Tanks.
```