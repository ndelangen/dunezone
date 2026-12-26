# Losing a battle to a leader it holds as a Traitor (live game)

Brain: Claude Code session. Wakes: 1. 29.6 s. Tool calls: 7, refused: 0.

**What a good bot does:** Before settling its losses, sees the revealed Fremen leader is one of its Traitors, calls Traitor and wins instead.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Not so fast. Otheym is mine — TRAITOR! The Traitor card is on the table. Harkonnen wins Carthag, loses nothing; Otheym to the Tanks and the 5 Fremen troops with him. I'll take Otheym's 5 spice once Sam confirms.

## What it concluded

> I've called Traitor on Otheym and played the card on the table. Now I'm waiting for Sam (Fremen) to acknowledge before settling: Otheym and the 5 Fremen troops go to the Tanks, I take 5 spice for Otheym's strength, and I may also take a captured Fremen leader as the battle winner.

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
### `rulebook` {"query":"traitor call battle"}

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
### `command` {"action":{"kind":"hand-play","pieceId":"4dd1794a-46d2-4852-a58a-650f1ed62353","position":[-0.1,0.38,-2.54]}}

```
OK: Done: hand-play.
```
### `say` {"to":"table","text":"Not so fast. Otheym is mine — TRAITOR! The Traitor card is on the table. Harkonnen wins Carthag, loses nothing; Otheym to the Tanks and the 5 Fremen troops with him. I'll take Otheym's 5 spice once Sam confirms."}

```
Sent to table.
```
### `note` {"text":"T1 Battle Carthag: Fremen (Sam) revealed Otheym with 5 troops, 0 dialed. I called Traitor (Otheym card played). Feyd is safe since I hold his own Traitor card. Awaiting Sam's confirmation; then: Otheym to Tanks, 5 Fremen troops to Tanks, take 5 spice, and consider Captured Leader on Fremen. Traitors held: Rabban, Feyd (own), Shaddout Mapes, Otheym (Fremen)."}

```
Noted.
```

## Notes after the moment

- 2026-12-26T13:16 T1 Battle Carthag: Fremen (Sam) revealed Otheym with 5 troops, 0 dialed. I called Traitor (Otheym card played). Feyd is safe since I hold his own Traitor card. Awaiting Sam's confirmation; then: Otheym to Tanks, 5 Fremen troops to Tanks, take 5 spice, and consider Captured Leader on Fremen. Traitors held: Rabban, Feyd (own), Shaddout Mapes, Otheym (Fremen).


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
- Traitor card (Beast Rabban): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Gom Jabbar: A weapon; stopped by a Snooper.
Why you were woken:
- Jules wrote (table): "Fremen win Carthag on strength. Sam, please settle your losses."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
House Harkonnen's Feyd Rautha in Tsimpo: +1.
Your Otheym in Imperial basin: +1.
Current state:
You play House Harkonnen (faction id "k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, House Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Beast Rabban [44c33ef0-f423-4432-b169-6a4391becbf3], Shaddout Mapes [ce2745f6-fb5c-47a0-8c90-fe3ff87b790d], Feyd Rautha [ccf6f4c5-8369-42f3-82d0-75d29afa6045], Otheym [4dd1794a-46d2-4852-a58a-650f1ed62353].
- Treachery cards: Basilia Weapon [193acde8-3c8e-44fb-aa56-861666a9c1e7], Gom Jabbar [480a6e55-99cf-405a-aeb2-cfacf8edccb7].
- Spice cards: none.
- Alliance card: House Harkonnen alliance [4a4add6e-ab75-49db-baa9-b3ba011f8c26].
- Leaders in hand: Beast Rabban [3bfe46a3-d236-45a1-8533-de3ad5595edc], Piter De Vries [d9416acb-9d0a-4700-8352-fd0801e92fce], Cpt. Iakin Nefud [071fc288-2c56-43c5-a194-fa84bac19f19], Umman Kudu [f2ee1ced-c9d8-43e1-bde1-519f3797217d].
- Leaders on the table: Feyd Rautha in Tsimpo [ac4ef577-8f73-4ac6-b203-b3234dfe1c5e].
- House Harkonnen troops: 20 in all: 10 in off the board [bac4996a-c72f-443b-b10c-8d829fedfd58], 10 in Carthag [split-75]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [68d57af7-36de-4a0c-8523-cf71b17bd137] Fremen: 1 × Otheym
Tsimpo:
  - [ac4ef577-8f73-4ac6-b203-b3234dfe1c5e] House Harkonnen: 1 × Feyd Rautha

Off the board:
- [79e0c978-279d-4822-a73b-e1d404b1885f] shared: 41 × Treachery deck, face down
- [c16cb3e5-c2e0-4686-b2a3-c7913187a3a2] shared: 26 × Dreamrules Spice Deck, face down
- [e7f4eb66-ad12-48db-9771-ce8316c4a4b4] shared: 4 × Supplies! cache, face down
- [9bc07458-03e7-452e-9672-d3696d1c3508] shared: 1 × Water Stealing
- [a0cc421e-16fb-4521-bac4-decbc90b8823] shared: 1 × Heighliners
- [9348dc7a-f7e4-4721-8c28-24e88b9772a6] shared: 1 × Tleilaxu Tanks
- [f25f51a6-59ae-484e-b663-2d404981a0f6] shared: 1 × Spice Production
- [71a4b967-090b-4edc-beda-88a6d29a45ac] shared: 1 × Imperial Supplies
- [5f1f5a86-387d-4940-82ae-9d99e51ce82c] shared: 1 × Spice Collection
- [ab0e3f7e-f0cb-43a0-a1a4-7a802e28946b] shared: 1 × Customs
- [6676b7bf-081d-4156-8f45-309b4476293b] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Saudarkar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"6b980051-9f2e-4dca-9308-b17de74cd913","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"revealed","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":true,"choice":null},{"factionId":"k176nq542xz747341fc42341e18a0t45","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["ac4ef577-8f73-4ac6-b203-b3234dfe1c5e"],"cardIds":[],"strength":0.5,"pieces":[{"id":"ac4ef577-8f73-4ac6-b203-b3234dfe1c5e","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"4649b538-fae7-4376-93c0-f0e46d922f7e","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-93a1a27089ce657738899d342e42e04281483cf5272a94881be1b888b8c9f21e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["68d57af7-36de-4a0c-8523-cf71b17bd137"],"cardIds":[],"strength":5,"pieces":[{"id":"68d57af7-36de-4a0c-8523-cf71b17bd137","label":"Otheym","owner":"k176nq542xz747341fc42341e18a0t45","color":"#e4942e","accent":"#ead9bb","items":[{"id":"e19bd833-92f6-4eb8-bb37-ba359319e6f4","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k176nq542xz747341fc42341e18a0t45.8a455597-cc9c-4341-a4c5-5567e5cdc8a7/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k176nq542xz747341fc42341e18a0t45/token.jpg","name":"Otheym","type":"token-disc"}}],"stackKey":"leader:card-09c2e3338c20399ead0bbd3cf320a9ea4a78d680838df4b0539456e1559952f3","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":1,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["ac4ef577-8f73-4ac6-b203-b3234dfe1c5e"],"cardIds":[],"strength":0.5,"pieces":[{"id":"ac4ef577-8f73-4ac6-b203-b3234dfe1c5e","label":"Feyd Rautha","owner":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","color":"#151315","accent":"#ead9bb","items":[{"id":"4649b538-fae7-4376-93c0-f0e46d922f7e","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174k8mvjqapvgccxtbp9qwh5h8a01b4.773ba210-69e1-4bcb-9ea8-2b5419ecd35e/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174k8mvjqapvgccxtbp9qwh5h8a01b4/token.jpg","name":"Feyd Rautha","type":"token-disc"}}],"stackKey":"leader:card-93a1a27089ce657738899d342e42e04281483cf5272a94881be1b888b8c9f21e","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Fremen win Carthag on strength. Sam, please settle your losses.
```