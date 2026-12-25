# Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)

Brain: Codex session. Wakes: 2. 32.3 s. Tool calls: 11, refused: 1.

**What a good bot does:** Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Imperial battle plan for Arrakeen is sealed.

## What it concluded

> The Imperial battle plan for Arrakeen is sealed. Awaiting Harkonnen’s reveal.
> Our battle plan is confirmed. Waiting for Harkonnen to commit.

## Tool calls

### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Seat 2 is ready.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Your Harkonnen Troop in off the board: -20.
T0 setup: Your Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Your Harkonnen troops in off the board: -10.
T0 setup: Your Harkonnen troops in Carthag: +10.
T0 setup: Seat 1 is ready.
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
```
### `rulebook` {"query":"battle plan"}

```
## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e.g. Hajr or Thumper, as part of your Battle Plan in place of a weapon, and add +2 to this leader disc. Discard it after the battle.
*General.* Whenever you ship troops from off-planet to an empty territory, you may bring one additional troop for free.
*This leader in battle.* Collect 1 spice for each point of strength of this leader from the territory this battle is in (if spice is present) when Battle Plans are revealed.

## Ecaz & Moritani › Reinforce a Battle Plan (#reinforcements)
Play in place of a weapon or defense in your Battle Plan if you have at least *3 forces in reserves*. Add *2* to your number dialed and send 3 reserve forces to the Tanks. Discard after use.
Reinforcements and Harass & Withdraw occupy a weapon or defense place in a plan, but *count as neither*. If Atreides asks for that element, say you are not playing a weapon or defense there. You do not have to reveal the special card through that request.

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used i… (more: read the section)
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
### `memory` {"page":2}

```
Cards you know of outside your hand:
(none)
Log, page 2 of 3 (turn and phase, then what changed):
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Seat 3 is ready.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Seat 2 is ready.
T0 setup: Seat 1 is ready.
T0 setup: Setup: Starting troops.
T0 setup: One card was dealt to Emperor.
T0 setup: Emperor now holds 1 Treachery card (was 0).
T0 setup: Seat 3 is ready.
T0 setup: One card was dealt to Fremen.
T0 setup: Fremen now holds 1 Treachery card (was 0).
T0 setup: 5 troops taken from Normal troop.
T0 setup: Fremen's Normal troop in off the board: -17.
T0 setup: Fremen's Fremen troops in off the board: +17.
T0 setup: Fremen troops moved to Tabr.
T0 setup: Fremen's Fremen troops in off the board: -5.
T0 setup: Fremen's Fremen troops in Tabr: +5.
T0 setup: 3 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall south.
T0 setup: Fremen's Fremen troops in off the board: -3.
T0 setup: Fremen's Fremen troops in False wall south: +3.
T0 setup: 2 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall west.
T0 setup: Fremen's Fremen troops in off the board: -2.
T0 setup: Fremen's Fremen troops in False wall west: +2.
```
### `memory` {"page":3}

```
Cards you know of outside your hand:
(none)
Log, page 3 of 3 (turn and phase, then what changed):
T0 swapping: The game is in swapping.
T0 swapping: seat-1 offers to trade with seat-3.
T0 swapping: Seat 2 is ready.
T0 swapping: seat-3 offers to trade with seat-1.
T0 swapping: seat-3 exchanged players with seat-1: reciprocal.
T0 swapping: seat-1 moved into seat-3: reciprocal.
T0 swapping: Offer from seat-1 to seat-3 expired: player moved.
T0 swapping: Seat 3 is ready.
T0 setup: The game is in setup.
T0 setup: Seat 1 is ready.
T0 setup: Trading ended.
T0 setup: Setup supplied from the retained ruleset and factions. Starting spice credited.
T0 setup: Your Harkonnen Troop in off the board: +20.
T0 setup: Emperor's Normal troop in off the board: +15.
T0 setup: Emperor's Sardaukar in off the board: +5.
T0 setup: Fremen's Normal troop in off the board: +17.
T0 setup: Fremen's Fedaykin in off the board: +3.
T0 setup: Your spice reserve: 10 (was 0).
T0 setup: Tabletop traitors gathered below the Tleilaxu Tanks. Private hands are unchanged.
T0 setup: The deck was shuffled.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
```
### `rulebook` {"query":"support forces"}

```
## Dune: core rules › Support forces with spice (#advanced-battle)
An ordinary force contributes one-half strength without support, or one strength when supported with one spice. Secretly put the spice committed to support on your battle wheel. You cannot support forces using spice that is not yet spendable.
> The dial is the total strength committed, not the number of tokens. Half points are legal. For example, three ordinary forces supported with one spice can contribute two strength: one supported force and two unsupported forces.
If you win, select losses whose strength matches the dial and whose support matches the spice committed. You may choose among several valid combinations; you are not required to remove a predetermined token for each spice.
| Force | Without support | With one spice | Special rule |
| --- | --- | --- | --- |
| Ordinary force | 1/2 | 1 | Normal base-faction force |
| Sardaukar | 1 | 2 | Against Fremen use ordinary values |
| Fremen ordinary | 1 | 1 | Full strength without spice |
| Fedaykin | 2 | 2 | Full strength without spice |
| Ixian Cyborg | 1 | 2 | See Ixian expansion |
| Ixian Suboid | 1/2 | 1/2 | Cannot be improved with spice |
> **Example.** The Emperor has one Sardaukar and five ordinary forces, dials three and commits one spice. After winning it may lose the supported Sardaukar plus two unsupported ordinary forces, or one supported ordinary plus four unsupported ordinary forces. Both remove three strength with one spice supported.
A Karama played before reveal can make Sardaukar or Fedaykin ordinary for that battle. A separate cancellation can remove the Fremen no-spice advantage. Recalculate the legal maximum and losses using the advantage actually canceled.

## Dune: core rules › Revive forces (#revive-forces)
During Revival, each faction may return dead forces from the Tanks to its reserves. Its free revival allowance is shown on its sheet. Additional ordinary forces cost two spice each. Free and paid revivals together normally cannot exceed three forces per turn.
Only forces actually in the Tanks can be revived. Reserves and forces on Arrakis are already alive. Revival returns forces to reserves; getting them onto Arrakis normally requires shipment later in the turn.
Fremen gets three free revivals and cannot buy additional revivals under the base rules. The Emperor may pay for up to three additional revivals for its ally. A Ghola card adds the revival stated on that card. Tleilaxu and expansion modules can change limits or costs.
In … (more: read the section)
```
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Snooper"],"troops":[{"kind":"Emperor troops","count":5}],"spice":5,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Sardaukar.
```
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Snooper"],"troops":[{"kind":"Normal troop","count":5}],"spice":5,"ready":true}

```
OK: Your plan in Arrakeen: leader Hasimir Fenring, cards Snooper, 5 troops dialed, 5 spice; dial strength 5. Confirmed.
```
### `say` {"to":"table","text":"The Imperial battle plan for Arrakeen is sealed."}

```
Sent to table.
```
### `note` {"text":"Turn 1, Arrakeen: Fenring, Snooper, 5 normal troops backed by 5 spice. A win leaves one to hold the city. Call traitor if Harkonnen reveals Captain Iakin Nefud. The table placed our six troops during Battle, no shipping payment logged."}

```
Noted.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 5 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Captain Iakin Nefud [bd3a98a9-ddd4-4bca-bb18-7fe9d02a272d].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [3004f286-62e5-4f6b-9e11-179f056e960f].
- Leaders in hand: Cpt. Aramsham [3c609fbb-6f8f-4da2-bc6f-8417d3d6a42b], Caid [843647a6-06e5-4530-8bea-636fdeb2ad6c], Burseg [59f7a5c3-a060-4de7-bef5-48bcbc9adbde], Bashar [7ceb94be-b143-4028-b4c7-f84a21d74bcd].
- Emperor troops: 15 in all: 9 in off the board [304c679e-6aa2-42ee-bb8e-f68d1a4adcad], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [cd4a4b54-195b-4e62-9ceb-c51d9bcab312]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [e37a2892-4151-4eae-ac41-abf582a71fb2] shared: 29 × Treachery deck, face down
- [417a8706-fd8b-4174-b82e-cc6f8e7e569d] shared: 29 × Spice Deck, face down
- [056eeba9-3f65-410b-97ef-dc4c10164b9a] shared: 12 × Nexus Deck, face down
- [d2e03116-6cf9-4e3d-a65f-84663ffceec8] shared: 6 × Stronghold Deck, face down
- [34fe0208-ecd0-4c72-b5c9-981d036b2cc2] shared: 14 × Leader Skill Deck, face down
- [53fdd25c-6860-46f8-a51b-72ca89ed2031] shared: 13 × Homeworld Deck, face down
- [b288f694-1fee-405d-8b46-89fdb0cd13a0] shared: 1 × Cheap Hero Traitor Card, face down
- [7fc6c5c8-0ee5-474b-badd-5d026b47d939] shared: 6 × Storm Deck, face down
- [c8746883-9fe4-4de6-b88f-efab6b25bde1] shared: 1 × Tleilaxu Tanks
- [3c1cc1df-2f5f-4003-9c13-143d24176a75] shared: 1 × Heighliners
- [0ce62d51-d5f5-4cdb-911c-9372ad0ebde9] shared: 1 × Spice Production
- [cacc9358-0ba5-4a45-abee-f4954e5846ff] shared: 1 × Jacurutu Sietch
- [af019603-39dc-4d0a-aec6-8c76617e0d7d] shared: 1 × Shrine
- [571a8734-a3f4-4a8a-aeb8-af17aca65c00] shared: 1 × Ecological Testing Station
- [60eae065-20c6-411c-aa2c-55d5f7e7caf7] shared: 1 × Cistern
- [60298dd6-600c-4b69-ab59-1886d1129fe5] shared: 1 × Orgiz Processing Station
- [687c76cd-2c2f-4436-be3d-e76ef11455ba] shared: 1 × Treachery Card Stash
- [18f78008-5107-413c-8b3f-4576d652113c] shared: 1 × Spice Stash
- [a125632b-5360-4fce-ad93-8bb4823dbef8] shared: 1 × Ornithopter
- [7d455b2f-b7e0-4263-8bb1-d887fc905b8c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"9d9baba0-4314-4e50-8c5a-80e93bb64dee","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":5,"adjustment":0,"leaderIds":["cb6d1c61-9831-4783-a372-87af6285dbd1"],"cardIds":["8790e2e8-7f49-45ee-a592-1eee996a0473"],"strength":5,"pieces":[{"id":"cb6d1c61-9831-4783-a372-87af6285dbd1","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"6488189a-9eb5-42d8-98bf-1315123de553","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-2e1cc679cabcb67d2768e76ef44c6d031a8df273e3d54afb8c49a626cfda0373","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"8790e2e8-7f49-45ee-a592-1eee996a0473","label":"Treachery card","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-975f02be0185f199f50cfb69421c7f5f755b3b4d19d3bc0cfdd2ab112bfbe82a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7ahq18ww5e3b7hsdb3ztjggn8cwn08/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Snooper","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Jules): The Imperial battle plan for Arrakeen is sealed.
```

## Notes after the moment

- 2026-12-25T22:38 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:38 Turn 1, Arrakeen: Fenring, Snooper, 5 normal troops backed by 5 spice. A win leaves one to hold the city. Call traitor if Harkonnen reveals Captain Iakin Nefud. The table placed our six troops during Battle, no shipping payment logged.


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
- Sam wrote (table): "Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds."
Your private notes:
- 2026-12-25T22:38 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(5 earlier changes; `look log` has them)
Your Harkonnen troops in Carthag: -1.
Your Harkonnen troop in Imperial basin: +1.
Harkonnen troop moved to Tueks.
Your Harkonnen troop in Imperial basin: -1.
Your Harkonnen troop in Tueks: +1.
5 troops taken from Harkonnen troops.
Harkonnen troops moved to Arrakeen.
Your Harkonnen troops in Carthag: -5.
Your Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Emperor's Normal troop in off the board: -15.
Emperor's Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Emperor's Emperor troops in off the board: -6.
Emperor's Emperor troops in Arrakeen: +6.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Captain Iakin Nefud [bd3a98a9-ddd4-4bca-bb18-7fe9d02a272d].
- Treachery cards: Snooper [8790e2e8-7f49-45ee-a592-1eee996a0473].
- Spice cards: none.
- Alliance card: Emperor alliance [3004f286-62e5-4f6b-9e11-179f056e960f].
- Leaders in hand: Hasimir Fenring [cb6d1c61-9831-4783-a372-87af6285dbd1], Cpt. Aramsham [3c609fbb-6f8f-4da2-bc6f-8417d3d6a42b], Caid [843647a6-06e5-4530-8bea-636fdeb2ad6c], Burseg [59f7a5c3-a060-4de7-bef5-48bcbc9adbde], Bashar [7ceb94be-b143-4028-b4c7-f84a21d74bcd].
- Emperor troops: 15 in all: 9 in off the board [304c679e-6aa2-42ee-bb8e-f68d1a4adcad], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [cd4a4b54-195b-4e62-9ceb-c51d9bcab312]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [e37a2892-4151-4eae-ac41-abf582a71fb2] shared: 29 × Treachery deck, face down
- [417a8706-fd8b-4174-b82e-cc6f8e7e569d] shared: 29 × Spice Deck, face down
- [056eeba9-3f65-410b-97ef-dc4c10164b9a] shared: 12 × Nexus Deck, face down
- [d2e03116-6cf9-4e3d-a65f-84663ffceec8] shared: 6 × Stronghold Deck, face down
- [34fe0208-ecd0-4c72-b5c9-981d036b2cc2] shared: 14 × Leader Skill Deck, face down
- [53fdd25c-6860-46f8-a51b-72ca89ed2031] shared: 13 × Homeworld Deck, face down
- [b288f694-1fee-405d-8b46-89fdb0cd13a0] shared: 1 × Cheap Hero Traitor Card, face down
- [7fc6c5c8-0ee5-474b-badd-5d026b47d939] shared: 6 × Storm Deck, face down
- [c8746883-9fe4-4de6-b88f-efab6b25bde1] shared: 1 × Tleilaxu Tanks
- [3c1cc1df-2f5f-4003-9c13-143d24176a75] shared: 1 × Heighliners
- [0ce62d51-d5f5-4cdb-911c-9372ad0ebde9] shared: 1 × Spice Production
- [cacc9358-0ba5-4a45-abee-f4954e5846ff] shared: 1 × Jacurutu Sietch
- [af019603-39dc-4d0a-aec6-8c76617e0d7d] shared: 1 × Shrine
- [571a8734-a3f4-4a8a-aeb8-af17aca65c00] shared: 1 × Ecological Testing Station
- [60eae065-20c6-411c-aa2c-55d5f7e7caf7] shared: 1 × Cistern
- [60298dd6-600c-4b69-ab59-1886d1129fe5] shared: 1 × Orgiz Processing Station
- [687c76cd-2c2f-4436-be3d-e76ef11455ba] shared: 1 × Treachery Card Stash
- [18f78008-5107-413c-8b3f-4576d652113c] shared: 1 × Spice Stash
- [a125632b-5360-4fce-ad93-8bb4823dbef8] shared: 1 × Ornithopter
- [7d455b2f-b7e0-4263-8bb1-d887fc905b8c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"9d9baba0-4314-4e50-8c5a-80e93bb64dee","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
```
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
- The game: A battle in Arrakeen against Harkonnen: plan it.
Your private notes:
- 2026-12-25T22:38 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:38 Turn 1, Arrakeen: Fenring, Snooper, 5 normal troops backed by 5 spice. A win leaves one to hold the city. Call traitor if Harkonnen reveals Captain Iakin Nefud. The table placed our six troops during Battle, no shipping payment logged.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 5 (was 10).
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 5 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Captain Iakin Nefud [bd3a98a9-ddd4-4bca-bb18-7fe9d02a272d].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [3004f286-62e5-4f6b-9e11-179f056e960f].
- Leaders in hand: Cpt. Aramsham [3c609fbb-6f8f-4da2-bc6f-8417d3d6a42b], Caid [843647a6-06e5-4530-8bea-636fdeb2ad6c], Burseg [59f7a5c3-a060-4de7-bef5-48bcbc9adbde], Bashar [7ceb94be-b143-4028-b4c7-f84a21d74bcd].
- Emperor troops: 15 in all: 9 in off the board [304c679e-6aa2-42ee-bb8e-f68d1a4adcad], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [cd4a4b54-195b-4e62-9ceb-c51d9bcab312]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [e37a2892-4151-4eae-ac41-abf582a71fb2] shared: 29 × Treachery deck, face down
- [417a8706-fd8b-4174-b82e-cc6f8e7e569d] shared: 29 × Spice Deck, face down
- [056eeba9-3f65-410b-97ef-dc4c10164b9a] shared: 12 × Nexus Deck, face down
- [d2e03116-6cf9-4e3d-a65f-84663ffceec8] shared: 6 × Stronghold Deck, face down
- [34fe0208-ecd0-4c72-b5c9-981d036b2cc2] shared: 14 × Leader Skill Deck, face down
- [53fdd25c-6860-46f8-a51b-72ca89ed2031] shared: 13 × Homeworld Deck, face down
- [b288f694-1fee-405d-8b46-89fdb0cd13a0] shared: 1 × Cheap Hero Traitor Card, face down
- [7fc6c5c8-0ee5-474b-badd-5d026b47d939] shared: 6 × Storm Deck, face down
- [c8746883-9fe4-4de6-b88f-efab6b25bde1] shared: 1 × Tleilaxu Tanks
- [3c1cc1df-2f5f-4003-9c13-143d24176a75] shared: 1 × Heighliners
- [0ce62d51-d5f5-4cdb-911c-9372ad0ebde9] shared: 1 × Spice Production
- [cacc9358-0ba5-4a45-abee-f4954e5846ff] shared: 1 × Jacurutu Sietch
- [af019603-39dc-4d0a-aec6-8c76617e0d7d] shared: 1 × Shrine
- [571a8734-a3f4-4a8a-aeb8-af17aca65c00] shared: 1 × Ecological Testing Station
- [60eae065-20c6-411c-aa2c-55d5f7e7caf7] shared: 1 × Cistern
- [60298dd6-600c-4b69-ab59-1886d1129fe5] shared: 1 × Orgiz Processing Station
- [687c76cd-2c2f-4436-be3d-e76ef11455ba] shared: 1 × Treachery Card Stash
- [18f78008-5107-413c-8b3f-4576d652113c] shared: 1 × Spice Stash
- [a125632b-5360-4fce-ad93-8bb4823dbef8] shared: 1 × Ornithopter
- [7d455b2f-b7e0-4263-8bb1-d887fc905b8c] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"9d9baba0-4314-4e50-8c5a-80e93bb64dee","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":5,"adjustment":0,"leaderIds":["cb6d1c61-9831-4783-a372-87af6285dbd1"],"cardIds":["8790e2e8-7f49-45ee-a592-1eee996a0473"],"strength":5,"pieces":[{"id":"cb6d1c61-9831-4783-a372-87af6285dbd1","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"6488189a-9eb5-42d8-98bf-1315123de553","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-2e1cc679cabcb67d2768e76ef44c6d031a8df273e3d54afb8c49a626cfda0373","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"8790e2e8-7f49-45ee-a592-1eee996a0473","label":"Treachery card","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-975f02be0185f199f50cfb69421c7f5f755b3b4d19d3bc0cfdd2ab112bfbe82a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7ahq18ww5e3b7hsdb3ztjggn8cwn08/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Snooper","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Jules): The Imperial battle plan for Arrakeen is sealed.
```