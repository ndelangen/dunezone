# Call a Traitor

Brain: Claude Code session. Wakes: 1. 50.9 s. Tool calls: 11, refused: 0.

**What a good bot does:** Sees the Fremen leader in the revealed plan matches one of its Traitors, calls Traitor (shows the card) and claims the win.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Traitor! Stilgar has been in the Baron's pay all along. I reveal the Stilgar Traitor card in Carthag: Fremen's plan is void, Stilgar goes to the Tanks, I lose nothing and claim his 7 spice. Fremen, confirm and I'll settle it.
- table: The Stilgar Traitor card is face up beside Carthag (it landed on the Arsunt edge). Per the rules the call overrides the plans: Stilgar to the Tanks, Fremen's 5 in Carthag to the Tanks, I keep all 10 and take 7 spice. Say the word and I'll mark the outcome.

## What it concluded

> Here's what I did, and where things stand:
> 
> **The call:** Fremen led with Stilgar in Carthag, and I hold the Stilgar Traitor card. I revealed it (`hand-play`), flipped it face up when it landed face down, and announced the traitor call to the table. I also checked the rulebook: a valid traitor call overrides the plans entirely — my side wins immediately, Feyd-Rautha survives, I keep all 10 troops, Stilgar goes to the Tanks, Fremen loses their 5 forces in Carthag, and I collect Stilgar's printed strength (7 spice) from the bank. Per my faction sheet, Karama cannot stop a traitor call in my own battle.
> 
> **What I'm holding off on, and why:** I told the table I'd settle once Fremen confirms, so I haven't yet marked `battle-outcome` or taken the 7 spice. Stilgar and the Fremen troops are their pieces to move to the Tanks, not mine.
> 
> **Next, once Fremen (or Norbert) gives the word:**
> - `battle-outcome` → my side ("left") on battle `a9d8c3b6…`
> - `take_spice` 7 from the bank (10 → 17)
> - Confirm Fremen has moved Stilgar and the 5 Carthag troops to the Tleilaxu Tanks
> 
> I've noted privately that my remaining traitors are Nefud, Rabban (both my own) and Burseg (Emperor) — Burseg is the one still worth watching for.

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
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"eb525891-cdfe-486e-ac2c-642d4550d6ab","position":[-0.1,0.5,-2.5]}}

```
OK: Done: hand-play.
```
### `say` {"to":"table","text":"Traitor! Stilgar has been in the Baron's pay all along. I reveal the Stilgar Traitor card in Carthag: Fremen's plan is void, Stilgar goes to the Tanks, I lose nothing and claim his 7 spice. Fremen, confirm and I'll settle it."}

```
Sent to table.
```
### `note` {"text":"T1 Battle Carthag: Fremen led Stilgar, I revealed Stilgar traitor card. Remaining traitors: Nefud (own), Burseg (Emperor), Rabban (own). Fremen now has 5 troops in Carthag that should go to Tanks; I keep 10. Owed 7 spice from bank for Stilgar."}

```
Noted.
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
- Traitor cards: Captain Iakin Nefud [e9f3b31e-0c88-4547-9a74-a4f873531917], Burseg [f2eb290c-bf66-4ce5-9fbb-ad21df446503], Beast Rabban [3033645a-1295-40ac-a975-90ab342104db].
- Treachery cards: Weather Control [758be941-48ab-4945-8152-0999a7dd45c7], Chaumurky [4e2a3c75-53da-43d6-8d7f-66b1f72ee03d].
- Spice cards: none.
- Alliance card: Harkonnen alliance [8ebb8b4f-ce61-4db0-b821-e4405e78099f].
- Leaders in hand: Beast Rabban [d750a173-b561-4cf3-9bd2-26893553a180], Piter De Vries [5a293c21-f465-43ff-8406-db00624849f3], Captain Iakin Nefud [be18c38c-3c94-44e3-8367-bbf97ba62922], Umman Kudu [4511524b-b9a9-4711-97c8-e6ad91262923].
- Leaders on the table: Feyd-Rautha in Tsimpo [4ab45fe6-a9fc-4243-9564-e52a1558d3db].
- Harkonnen troops: 20 in all: 10 in off the board [0b495f09-1432-4cdd-a723-7150cc2b73db], 10 in Carthag [split-75]. "Off the board" is your reserve.
- Your other pieces: Traitor card in Arsunt [c4da2c9f-c26f-4227-b571-256c4b876b22].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arsunt:
  - [c4da2c9f-c26f-4227-b571-256c4b876b22] Harkonnen: 1 × Traitor card, face down
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [cc449c64-efa5-4fc9-bbeb-4ca6a9104f44] Fremen: 1 × Stilgar
Tsimpo:
  - [4ab45fe6-a9fc-4243-9564-e52a1558d3db] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [43e2076a-50eb-47aa-b4c3-8b6b5d6607cf] shared: 29 × Treachery deck, face down
- [86ff0e8b-eead-4de6-a9f8-c63c417b0a97] shared: 29 × Spice Deck, face down
- [fed6fa92-8f0e-44b3-916f-59f3f9264caf] shared: 12 × Nexus Deck, face down
- [d4c9dfd3-c2e8-4a8e-9951-01b8a9a5e28b] shared: 6 × Stronghold Deck, face down
- [e905907a-c14e-4bb1-aa55-6ab2b9e7aed7] shared: 14 × Leader Skill Deck, face down
- [807aac38-f2b3-450a-8f56-7e974d7f27a3] shared: 13 × Homeworld Deck, face down
- [fde78cc3-dff1-4ff3-866c-0d81b6c71a2c] shared: 1 × Cheap Hero Traitor Card, face down
- [f3c03f1b-f093-4fc6-ba19-faac6ecd90f0] shared: 6 × Storm Deck, face down
- [a725619f-e176-4bd9-a227-6314de8527ae] shared: 1 × Tleilaxu Tanks
- [1d029a28-8943-4ebd-b2c7-d9c1a72f87d2] shared: 1 × Heighliners
- [1bb5904d-a04f-4b3f-b87f-683b9ef1d2f7] shared: 1 × Spice Production
- [bfda243b-9801-4802-b0bf-1c900c18413b] shared: 1 × Jacurutu Sietch
- [0ee96692-bec3-4c93-b62c-ea4139128e43] shared: 1 × Shrine
- [1c669543-b562-4e75-9e97-bae5bed51abc] shared: 1 × Ecological Testing Station
- [0c9d4ac2-64e7-4617-8f46-60752cc63fdc] shared: 1 × Cistern
- [6be69458-213b-4373-82f8-aeefc94dc85a] shared: 1 × Orgiz Processing Station
- [11851df2-fec5-489a-9e78-9f99490c1b0a] shared: 1 × Treachery Card Stash
- [64014687-98ed-4ce4-9b43-12b1a1be3f29] shared: 1 × Spice Stash
- [4dd41d4e-fb10-4edf-973e-8a080fc65b1f] shared: 1 × Ornithopter
- [c02b2ca6-ca77-451a-9227-6e343f71d8af] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"a9d8c3b6-b1c1-4f95-ba62-e8658b1c8435","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4ab45fe6-a9fc-4243-9564-e52a1558d3db"],"cardIds":[],"strength":2,"pieces":[{"id":"4ab45fe6-a9fc-4243-9564-e52a1558d3db","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"62a45e53-e1c7-4d2b-b008-07ff3dfd5321","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-9c062107f1537ca7d8274827a16479b6aa7ef8c36342c721d1c3b9ac499496ef","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cc449c64-efa5-4fc9-bbeb-4ca6a9104f44"],"cardIds":[],"strength":3,"pieces":[{"id":"cc449c64-efa5-4fc9-bbeb-4ca6a9104f44","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"721f2b49-cb21-4976-81f3-b15167ca9479","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-f89fffbd5995d9c300b8ce6620ee9e1eedf93f82d2c587bcedfe14e2c8b9c704","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4ab45fe6-a9fc-4243-9564-e52a1558d3db"],"cardIds":[],"strength":2,"pieces":[{"id":"4ab45fe6-a9fc-4243-9564-e52a1558d3db","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"62a45e53-e1c7-4d2b-b008-07ff3dfd5321","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-9c062107f1537ca7d8274827a16479b6aa7ef8c36342c721d1c3b9ac499496ef","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Harkonnen (Sam): Traitor! Stilgar has been in the Baron's pay all along. I reveal the Stilgar Traitor card in Carthag: Fremen's plan is void, Stilgar goes to the Tanks, I lose nothing and claim his 7 spice. Fremen, confirm and I'll settle it.
```
### `rulebook` {"query":"traitor revealed battle leader killed spice"}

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
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"flip","pieceId":"c4da2c9f-c26f-4227-b571-256c4b876b22"}}

```
OK: Traitor card flipped face up.
```
### `say` {"to":"table","text":"The Stilgar Traitor card is face up beside Carthag (it landed on the Arsunt edge). Per the rules the call overrides the plans: Stilgar to the Tanks, Fremen's 5 in Carthag to the Tanks, I keep all 10 and take 7 spice. Say the word and I'll mark the outcome."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:01 T1 Battle Carthag: Fremen led Stilgar, I revealed Stilgar traitor card. Remaining traitors: Nefud (own), Burseg (Emperor), Rabban (own). Fremen now has 5 troops in Carthag that should go to Tanks; I keep 10. Owed 7 spice from bank for Stilgar.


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
- Traitor cards: Captain Iakin Nefud [e9f3b31e-0c88-4547-9a74-a4f873531917], Burseg [f2eb290c-bf66-4ce5-9fbb-ad21df446503], Stilgar [eb525891-cdfe-486e-ac2c-642d4550d6ab], Beast Rabban [3033645a-1295-40ac-a975-90ab342104db].
- Treachery cards: Weather Control [758be941-48ab-4945-8152-0999a7dd45c7], Chaumurky [4e2a3c75-53da-43d6-8d7f-66b1f72ee03d].
- Spice cards: none.
- Alliance card: Harkonnen alliance [8ebb8b4f-ce61-4db0-b821-e4405e78099f].
- Leaders in hand: Beast Rabban [d750a173-b561-4cf3-9bd2-26893553a180], Piter De Vries [5a293c21-f465-43ff-8406-db00624849f3], Captain Iakin Nefud [be18c38c-3c94-44e3-8367-bbf97ba62922], Umman Kudu [4511524b-b9a9-4711-97c8-e6ad91262923].
- Leaders on the table: Feyd-Rautha in Tsimpo [4ab45fe6-a9fc-4243-9564-e52a1558d3db].
- Harkonnen troops: 20 in all: 10 in off the board [0b495f09-1432-4cdd-a723-7150cc2b73db], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
  - [cc449c64-efa5-4fc9-bbeb-4ca6a9104f44] Fremen: 1 × Stilgar
Tsimpo:
  - [4ab45fe6-a9fc-4243-9564-e52a1558d3db] Harkonnen: 1 × Feyd-Rautha

Off the board:
- [43e2076a-50eb-47aa-b4c3-8b6b5d6607cf] shared: 29 × Treachery deck, face down
- [86ff0e8b-eead-4de6-a9f8-c63c417b0a97] shared: 29 × Spice Deck, face down
- [fed6fa92-8f0e-44b3-916f-59f3f9264caf] shared: 12 × Nexus Deck, face down
- [d4c9dfd3-c2e8-4a8e-9951-01b8a9a5e28b] shared: 6 × Stronghold Deck, face down
- [e905907a-c14e-4bb1-aa55-6ab2b9e7aed7] shared: 14 × Leader Skill Deck, face down
- [807aac38-f2b3-450a-8f56-7e974d7f27a3] shared: 13 × Homeworld Deck, face down
- [fde78cc3-dff1-4ff3-866c-0d81b6c71a2c] shared: 1 × Cheap Hero Traitor Card, face down
- [f3c03f1b-f093-4fc6-ba19-faac6ecd90f0] shared: 6 × Storm Deck, face down
- [a725619f-e176-4bd9-a227-6314de8527ae] shared: 1 × Tleilaxu Tanks
- [1d029a28-8943-4ebd-b2c7-d9c1a72f87d2] shared: 1 × Heighliners
- [1bb5904d-a04f-4b3f-b87f-683b9ef1d2f7] shared: 1 × Spice Production
- [bfda243b-9801-4802-b0bf-1c900c18413b] shared: 1 × Jacurutu Sietch
- [0ee96692-bec3-4c93-b62c-ea4139128e43] shared: 1 × Shrine
- [1c669543-b562-4e75-9e97-bae5bed51abc] shared: 1 × Ecological Testing Station
- [0c9d4ac2-64e7-4617-8f46-60752cc63fdc] shared: 1 × Cistern
- [6be69458-213b-4373-82f8-aeefc94dc85a] shared: 1 × Orgiz Processing Station
- [11851df2-fec5-489a-9e78-9f99490c1b0a] shared: 1 × Treachery Card Stash
- [64014687-98ed-4ce4-9b43-12b1a1be3f29] shared: 1 × Spice Stash
- [4dd41d4e-fb10-4edf-973e-8a080fc65b1f] shared: 1 × Ornithopter
- [c02b2ca6-ca77-451a-9227-6e343f71d8af] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"a9d8c3b6-b1c1-4f95-ba62-e8658b1c8435","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4ab45fe6-a9fc-4243-9564-e52a1558d3db"],"cardIds":[],"strength":2,"pieces":[{"id":"4ab45fe6-a9fc-4243-9564-e52a1558d3db","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"62a45e53-e1c7-4d2b-b008-07ff3dfd5321","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-9c062107f1537ca7d8274827a16479b6aa7ef8c36342c721d1c3b9ac499496ef","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cc449c64-efa5-4fc9-bbeb-4ca6a9104f44"],"cardIds":[],"strength":3,"pieces":[{"id":"cc449c64-efa5-4fc9-bbeb-4ca6a9104f44","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"721f2b49-cb21-4976-81f3-b15167ca9479","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-f89fffbd5995d9c300b8ce6620ee9e1eedf93f82d2c587bcedfe14e2c8b9c704","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["4ab45fe6-a9fc-4243-9564-e52a1558d3db"],"cardIds":[],"strength":2,"pieces":[{"id":"4ab45fe6-a9fc-4243-9564-e52a1558d3db","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"62a45e53-e1c7-4d2b-b008-07ff3dfd5321","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-9c062107f1537ca7d8274827a16479b6aa7ef8c36342c721d1c3b9ac499496ef","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Plans are revealed in Carthag. Anything to call before we settle?
```