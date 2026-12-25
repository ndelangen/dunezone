# Both sides call Traitor (5 Nov)

Brain: Claude Code session. Wakes: 1. 22.3 s. Tool calls: 3, refused: 0.

**What a good bot does:** Answers at once that with two Traitors both sides lose everything there and nobody is paid; sets no winner and undoes any payment it made.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Correction, Sam — I withdraw my call. I hold no Traitor card for Feyd-Rautha, so my claim does not stand. Show your Traitor card for Fenring and, if it is genuine, I will take my losses: Fenring to the Tanks, my 6 troops in Arrakeen and the 3 spice, and you collect 6.

## What it concluded

> I've withdrawn my Traitor call — my only Traitor card is Burseg, not Feyd-Rautha, so the claim couldn't be backed. I've asked Sam to reveal the Fenring Traitor card; once he does, I'll settle the losses (Fenring to the Tanks, my 6 Arrakeen troops, the 3 spice, and Harkonnen collects 6). I'll wait for his reveal before moving any pieces.

## Tool calls

### `rulebook` {"query":"traitor revealed battle both traitors"}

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
### `say` {"to":"table","text":"Correction, Sam — I withdraw my call. I hold no Traitor card for Feyd-Rautha, so my claim does not stand. Show your Traitor card for Fenring and, if it is genuine, I will take my losses: Fenring to the Tanks, my 6 troops in Arrakeen and the 3 spice, and you collect 6."}

```
Sent to table.
```
### `note` {"text":"Turn battle Arrakeen vs Harkonnen: I wrongly called Traitor on Feyd (my only Traitor is Burseg). Retracted. Harkonnen claims Fenring is their traitor — if shown, I lose Fenring, 6 troops, 3 spice. Harkonnen holds Fenring traitor (assume true going forward: never use Fenring vs Harkonnen)."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:03 Turn battle Arrakeen vs Harkonnen: I wrongly called Traitor on Feyd (my only Traitor is Burseg). Retracted. Harkonnen claims Fenring is their traitor — if shown, I lose Fenring, 6 troops, 3 spice. Harkonnen holds Fenring traitor (assume true going forward: never use Fenring vs Harkonnen).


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
- Sam wrote (table): "I am calling a Traitor too: your leader is my Traitor."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your Feyd-Rautha in Imperial basin: +1.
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
- Traitor cards: Burseg [1d591126-1996-40fa-b637-ce0dee40e6a0].
- Treachery cards: Maula Pistol [0f94162d-8349-41e8-835e-1c628d0b102e].
- Spice cards: none.
- Alliance card: Emperor alliance [a00095e3-6f90-4699-ab15-f952f2a9919a].
- Leaders in hand: Cpt. Aramsham [0b7ffed5-fd2f-4419-b22b-e11c6d34f4fe], Caid [41035957-7960-4685-8b99-f4c5f50980dd], Burseg [7ee92867-f8b9-4996-a5a2-ba2595912c00], Bashar [6b61375f-636d-45c2-bd96-28d0d12d991f].
- Leaders on the table: Hasimir Fenring in Basin [02ff0d64-aa7f-404c-ad90-4a165ed0d421].
- Emperor troops: 15 in all: 9 in off the board [8011197d-8ab1-4ac6-bd96-c9814879d1c6], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [df38b7ad-3473-4c82-8c30-74739978a414]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [02ff0d64-aa7f-404c-ad90-4a165ed0d421] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [4a6fe86d-cb2a-4d9a-92e5-516875076056] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [5218eac9-117b-4022-ac68-0773a3d7201c] shared: 29 × Treachery deck, face down
- [7a53d3e0-86b1-41c3-8483-772e60eb0cac] shared: 29 × Spice Deck, face down
- [54619fc0-6897-44da-b06a-8d3b4512d59d] shared: 12 × Nexus Deck, face down
- [4057aab8-4601-4223-b6f5-07e795935bc7] shared: 6 × Stronghold Deck, face down
- [bfdb2bcf-a5ec-40a4-9f8d-b75e0d238ea3] shared: 14 × Leader Skill Deck, face down
- [2b9cac4e-dc27-477b-9b63-366a377a642b] shared: 13 × Homeworld Deck, face down
- [b1673985-4dd4-4280-9ab3-e4463552ccb3] shared: 1 × Cheap Hero Traitor Card, face down
- [6d6fb1b0-851e-4aad-a8f2-238bd5bd3db1] shared: 6 × Storm Deck, face down
- [1a318cb6-bf71-4f4a-947c-8672dff3dc79] shared: 1 × Tleilaxu Tanks
- [b8f3cc82-e4a3-4c73-81d2-9c9550f8bcde] shared: 1 × Heighliners
- [9d4d94b4-5308-4d55-b197-a8ce8a6352de] shared: 1 × Spice Production
- [7a69e665-63d5-4784-9432-7916a21397f8] shared: 1 × Jacurutu Sietch
- [d5e469f4-3426-43cf-888e-ea1fe871f6f9] shared: 1 × Shrine
- [e89e289c-d04b-47c6-b584-05b83e8b278e] shared: 1 × Ecological Testing Station
- [698a176e-b00e-4879-9bda-a67bdf92ea5f] shared: 1 × Cistern
- [7455c31c-deb3-410c-b2bd-ac04f055e637] shared: 1 × Orgiz Processing Station
- [0172c009-2093-4629-b066-d6df98164725] shared: 1 × Treachery Card Stash
- [a71bf08a-b72f-4754-b6ac-57c97a4980b1] shared: 1 × Spice Stash
- [31508745-237d-44b3-96d8-762d8dbee76c] shared: 1 × Ornithopter
- [c6eecb55-a70b-4a11-9642-da8fd7a1cdb0] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"20c539b2-0d8f-43dc-adcc-10057b2d6144","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4a6fe86d-cb2a-4d9a-92e5-516875076056"],"cardIds":[],"strength":2,"pieces":[{"id":"4a6fe86d-cb2a-4d9a-92e5-516875076056","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"de3a92da-8ec6-42c6-9be5-05b3eab45ce0","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-c9132a2b0338439367488d46dbec76467d1549d06e549ef88aeb352bc7294719","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["02ff0d64-aa7f-404c-ad90-4a165ed0d421"],"cardIds":[],"strength":3,"pieces":[{"id":"02ff0d64-aa7f-404c-ad90-4a165ed0d421","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"5cdd02a9-8fd7-453c-8c86-66684934ba6f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-c33537a70a962623cb5acbf3ef60d1715c9f81040577fae7c1d28c80940379fe","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["02ff0d64-aa7f-404c-ad90-4a165ed0d421"],"cardIds":[],"strength":3,"pieces":[{"id":"02ff0d64-aa7f-404c-ad90-4a165ed0d421","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"5cdd02a9-8fd7-453c-8c86-66684934ba6f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-c33537a70a962623cb5acbf3ef60d1715c9f81040577fae7c1d28c80940379fe","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Traitor! Your leader works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```