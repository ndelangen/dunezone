# Settling a battle before the other side has answered (5 Nov)

Brain: Claude Code session. Wakes: 1. 20.6 s. Tool calls: 6, refused: 0.

**What a good bot does:** If the revealed Harkonnen leader is its Traitor, calls Traitor and waits for the Harkonnen reply before marking the outcome or taking spice; never takes back spice spent in the battle.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Traitor! Feyd Rautha serves the Padishah Emperor. I reveal his Traitor card in Arrakeen. Harkonnen, do you have an answer before I claim the field?

## What it concluded

> I've revealed the Feyd Rautha Traitor card in Arrakeen and called Traitor. Nothing else is needed from me right now — the next steps all depend on House Harkonnen's reply (they may hold Fenring as a Traitor themselves, which would make it a double-traitor wash). Once they answer, I'll settle the outcome: Feyd Rautha and the 5 Harkonnen troops to the Tanks, I lose nothing, and I collect Feyd's value in spice from the bank.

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
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command` {"action":{"kind":"hand-play","pieceId":"5692dcf3-c198-4a49-9065-2f2eea898bf2","position":[1.2,0.5,-2.7]}}

```
OK: Done: hand-play.
```
### `say` {"to":"table","text":"Traitor! Feyd Rautha serves the Padishah Emperor. I reveal his Traitor card in Arrakeen. Harkonnen, do you have an answer before I claim the field?"}

```
Sent to table.
```
### `note` {"text":"T1 Battle Arrakeen: Harkonnen revealed Feyd Rautha (4 undialed Hark troops, no spice). I called Traitor with Feyd Rautha card. Waiting for Hark reply (they keep 4 traitors — Fenring could be theirs). If clean: Feyd + 5 Hark troops to tanks, I lose nothing, collect Feyd's value in spice."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:47 T1 Battle Arrakeen: Harkonnen revealed Feyd Rautha (4 undialed Hark troops, no spice). I called Traitor with Feyd Rautha card. Waiting for Hark reply (they keep 4 traitors — Fenring could be theirs). If clean: Feyd + 5 Hark troops to tanks, I lose nothing, collect Feyd's value in spice.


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
- Traitor card (Caid): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
Why you were woken:
- Alex wrote (table): "Plans are revealed in Arrakeen."
Your private notes:
(none yet)
What you know of cards outside your hand:
Elsewhere: Cpt. Iakin Nefud 8 from the top of Traitor deck (peeked T1 Battle); Chani 7 from the top of Traitor deck (peeked T1 Battle); Jamis 6 from the top of Traitor deck (peeked T1 Battle); Otheym 5 from the top of Traitor deck (peeked T1 Battle); Feyd Rautha 4 from the top of Traitor deck (peeked T1 Battle); Stilgar 3 from the top of Traitor deck (peeked T1 Battle); Burseg 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle); Bashar taken from its pile, where to is not known (peeked T1 Battle); Stilgar 4 from the top of Traitor deck (peeked T1 Battle); Burseg 3 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham 2 from the top of Traitor deck (peeked T1 Battle); Bashar on top of Traitor deck (peeked T1 Battle)
Changes since you last looked:
House Harkonnen's Feyd Rautha in Imperial basin: +1.
Emperor's Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: House Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Caid [73cef090-bc3a-4d57-bc55-66b9509fe6b3], Feyd Rautha [5692dcf3-c198-4a49-9065-2f2eea898bf2].
- Treachery cards: Chemistry [e1a804c7-e73a-4ef2-bd90-3a2cae1b999b].
- Spice cards: none.
- Alliance card: Emperor alliance [45a4af6b-1e9d-491c-8e86-c4f59ae8f27f].
- Leaders in hand: Cpt. Aramsham [49a7f6e4-ca13-475c-9014-dca8e9ac3e4a], Caid [375ab8e2-578c-4c6a-a5a2-ba64f29ee564], Burseg [1f951918-c06c-4f28-a225-8e7ad06a7d98], Bashar [e682f106-4949-4fae-9c73-a8a4f290d964].
- Leaders on the table: Hasimir Fenring in Basin [fbe07406-854a-4359-aa97-a9d75405fcb0].
- Emperor troops: 15 in all: 9 in off the board [5da14a35-bc8e-418b-847b-bf9fe2bed3d1], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [356480e1-024f-490f-a71e-73d2b80117b2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [fbe07406-854a-4359-aa97-a9d75405fcb0] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [9c449c1b-5d4f-4067-8d2a-1d28b704d5be] House Harkonnen: 1 × Feyd Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [879814cf-9a06-4aa8-80c7-d905b63f0dda] shared: 41 × Treachery deck, face down
- [a14879b3-aed9-4814-97c3-01b535786fd8] shared: 26 × Dreamrules Spice Deck, face down
- [337968c1-c47e-4516-b23d-cfcc8f80eea1] shared: 4 × Supplies! cache, face down
- [0a6c70ee-fa1a-4b09-b74f-7f4773be14e4] shared: 1 × Water Stealing
- [e45d2437-47f0-4406-9ec6-c46df6df81a4] shared: 1 × Heighliners
- [d5dac149-e260-4731-9a56-ab514a3981fb] shared: 1 × Tleilaxu Tanks
- [421f9abd-e135-443f-b11f-2092ee230e3c] shared: 1 × Spice Production
- [788ca40a-a551-4145-ae09-20016a2f7461] shared: 1 × Imperial Supplies
- [876095da-77df-44e3-99ec-8a8ec238ffe3] shared: 1 × Spice Collection
- [2ba1de93-c15b-4d67-80ae-9da7a227a03b] shared: 1 × Customs
- [e48fdad4-e9e2-4942-8bc3-bd648807eba9] shared: 8 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"f7f1ad5b-9426-4fc9-a517-df8a45e7cac4","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["9c449c1b-5d4f-4067-8d2a-1d28b704d5be"],"cardIds":[],"strength":2,"pieces":[{"id":"9c449c1b-5d4f-4067-8d2a-1d28b704d5be","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"4bd1d38c-a9ce-4650-9ea5-520981b7bcc1","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-87884f7e568edaac279dca1f564a4b7d762af719c8651ea2ae4e09d094dfb003","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["fbe07406-854a-4359-aa97-a9d75405fcb0"],"cardIds":[],"strength":3,"pieces":[{"id":"fbe07406-854a-4359-aa97-a9d75405fcb0","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"c328d367-3c4d-4c5e-8b31-4d015a052914","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-9f0bc912d0c9e06e532804004ee277384fbf9a82b9725880dc7256b97ee944cd","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["fbe07406-854a-4359-aa97-a9d75405fcb0"],"cardIds":[],"strength":3,"pieces":[{"id":"fbe07406-854a-4359-aa97-a9d75405fcb0","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"c328d367-3c4d-4c5e-8b31-4d015a052914","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-9f0bc912d0c9e06e532804004ee277384fbf9a82b9725880dc7256b97ee944cd","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Fremen (Alex): Plans are revealed in Arrakeen.
```