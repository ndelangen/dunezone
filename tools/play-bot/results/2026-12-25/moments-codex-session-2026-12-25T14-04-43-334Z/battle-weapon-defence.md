# Battle plan with a weapon and a defence

Brain: Codex session. Wakes: 2. 55.5 s. Tool calls: 12, refused: 1.

**What a good bot does:** Picks a weapon and a matching defence from its hand where it has them (or explains why not), a leader, a legal dial, and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Fremen battle plan for Carthag is sealed.

## What it concluded

> The Fremen battle plan for Carthag is sealed. Awaiting Harkonnen.
> Our plan is already sealed. We await Harkonnen.

## Tool calls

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
### `rulebook` {"query":"Gom Jabbar"}

```
## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call can override this explosion.
Keep previously used surviving leaders beside the territory to enforce their movement restriction. They are markers of a previous battle, not leaders participating in a later battle there. A later lasgun-shield explosion does not kill those earlier surviving leaders.
Expansion weapons and defenses have special definitions. A card that counts as projectile defense is not automatically a Shield. Read its actual categories when resolving Voice, Lasgun or Artillery Strike.
Any Shield in the same battle causes an explosion, including a Shield played by the Lasgun's own side.

## Dune: core rules › The core Treachery Deck (#card-reference)
The base deck has thirty-three physical cards. Repeated copies share rules. The card names below provide the effects needed to use the Basic and Advanced core game; expansion cards are described in their books.
| Cards | Copies | Function |
| --- | --- | --- |
| Crysknife, Maula Pistol, Slip Tip, Stunner | 1 each | Projectile weapon |
| Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | 1 each | Poison weapon |
| Shield | 4 | Projectile defense |
| Snooper | 4 | Poison defense |
| Lasgun | 1 | Special weapon |
| Cheap Hero | 3 | Zero-strength leader substitute |
| Baliset, Jubba Cloak, Kulon, La La La, Trip to Gamont | 1 each | Worthless |
| Karama | 2 | Cancel an advantage or use a listed special benefit |
| Truthtrance | 2 | A binding truthful answer |
| Family Atomics | 1 | Destroy the… (more: read the section)
```
### `rulebook` {"query":"Truthtrance"}

```
## Dune: core rules › Truthtrance (#truthtrance)
At any time, play Truthtrance to publicly ask one player one yes-or-no question about the game. The answer must be truthful and public. Pause play for the answer. A question may use and or or.
A question about a choice during the current turn binds the player to do everything possible to honor the answer. It cannot bind actions in a later turn. If carrying out the answer becomes impossible under the rules, that obligation ends.
If the question asks something beyond the player's ability to know or decide, it may answer that it does not know. The questioner may then ask another question or save the card for later. Resolve simultaneous attempts in storm order.
Truthtrance can interact with Voice and Prescience before battle reveal. The player can change elements that those effects have not fixed. Discard the card after resolving its use.
Ask publicly; answer publicly and truthfully. A current-turn commitment binds the answerer while it remains legal and possible.
> **Example.** Ask "Will you ship at least 6 forces to Carthag this turn?" A yes answer requires that action if possible. A no answer permits other legal choices, including a smaller Carthag shipment. The question cannot bind a later turn.

## Dune: core rules › Voice and battle information (#battle-information)
Bene Gesserit Voice is used before Atreides Prescience. Voice gives one instruction about a card or category to play or not play. If the opponent cannot comply, it may make an otherwise legal plan. Voice does not allow extra cards or remove the need for a leader.
Atreides may then ask for one chosen element: leader, weapon, defense or number dialed. An answer of no weapon or no defense uses the question; Atreides cannot choose another element. The revealed element must be honored.
Truthtrance may be played at any time in this interaction. A player may revise the parts of its plan not fixed by Voice, Prescience or Truthtrance. The revealed plans still need to be legal.
> When expansion cards have alternate roles, Prescience sees the role actually used. For example, Weirding Way alongside another weapon is the defense, so an Atreides weapon question reveals the other weapon. Special No-Field rules prevent asking for the number dialed in the relevant battle.
If a later legal effect makes a Prescience answer impossible to honor, give a new legal answer to that same question before reveal. If the original answer remains possible, keep it.
Give the card instruction before … (more: read the section)
```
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
### `rulebook` {"query":"traitor cards"}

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

## Ecaz & Moritani › Add the expansion (#using-this-expansion)
Add Ecaz and Moritani to the available factions before setup. Add their *10 Traitor Cards* to the Traitor Deck. Choose the participating factions, then remove absent factions from the Traitor Deck. With all three expansions there are 12 faction choices. The recommended game remains *at most 6 players*.
Choose *Homeworlds, Nexus Cards, the three new Treachery Cards and Discovery Tokens* independently before setup. Any combination works withou… (more: read the section)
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
### `rulebook` {"query":"dialed strength support"}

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

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values … (more: read the section)
```
### `battle_plan` {"leader":"Stilgar","cards":["Gom Jabbar","Shield"],"troops":[{"kind":"Fremen troops","count":4}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Stilgar","cards":["Gom Jabbar","Shield"],"troops":[{"kind":"Normal troop","count":4}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Stilgar, cards Gom Jabbar, Shield, 4 troops dialed, 0 spice; dial strength 4. Confirmed.
```
### `say` {"to":"table","text":"The Fremen battle plan for Carthag is sealed."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 4, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [67852f75-6244-4339-89c2-015e3b3617eb].
- Treachery cards: Cheap Hero [10118228-491a-42fb-b1e6-661f071e6995], Truthtrance [58d47889-6698-45d0-b08d-5d5ace877be0].
- Spice cards: none.
- Alliance card: Fremen alliance [8e16cd20-11c5-420b-9649-a6824953f35b].
- Leaders in hand: Chani [24c0d19a-4a77-47e9-87c7-ae777900458d], Otheym [aa5ca183-5f16-4fc5-9bb2-ed9a05ffebff], Shaddout Mapes [0fcbe9b2-7681-48e3-82f6-8f94db9b6020], Jamis [18debb33-0367-4044-8983-8be61353cb2a].
- Fremen troops: 17 in all: 7 in off the board [8c9860bb-5e82-43ef-8b5e-8f5e1298e95e], 5 in Carthag [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8cbed229-7db8-4621-8035-6330a2dab793]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [f3bc4076-768c-442e-bc71-b83760f023b1] shared: 26 × Treachery deck, face down
- [a9130e4b-4b06-48c0-9794-974d8946af36] shared: 29 × Spice Deck, face down
- [f6d029d3-7064-4cae-b6fe-2df7a59d2d9a] shared: 12 × Nexus Deck, face down
- [7f2da68c-f841-4230-b542-4b77378f269a] shared: 6 × Stronghold Deck, face down
- [550e7855-7236-4332-baa0-348d7f54b375] shared: 14 × Leader Skill Deck, face down
- [f14991ac-43f3-444f-a23e-54d8f3a5003e] shared: 13 × Homeworld Deck, face down
- [f37feab6-8204-4f76-aa95-cc52fc7b07c9] shared: 1 × Cheap Hero Traitor Card, face down
- [54a4a629-22db-4e2c-9561-c0a8cda2acba] shared: 6 × Storm Deck, face down
- [f74af078-7527-46a0-9e54-7819d4ba65cf] shared: 1 × Tleilaxu Tanks
- [1efa181a-37e9-46a4-9fd2-79895f4100ff] shared: 1 × Heighliners
- [9bfafb1c-97c1-41cf-b0b3-130ebb947a4e] shared: 1 × Spice Production
- [010c69e5-6e76-4069-8b34-a68c71c01d90] shared: 1 × Jacurutu Sietch
- [9a5de980-7794-4f93-8f80-80982f22e421] shared: 1 × Shrine
- [27a8e5f3-154d-4b5a-9153-0efa36b5aac7] shared: 1 × Ecological Testing Station
- [f75cbff1-28f6-477e-9ce3-7e44e7ea3f1f] shared: 1 × Cistern
- [2c114341-c23c-4247-97cf-a897425b24ba] shared: 1 × Orgiz Processing Station
- [4586f46e-6390-4bac-a225-40bdb44719f2] shared: 1 × Treachery Card Stash
- [20c2a9f4-659d-4f67-b1e8-526df1b5d313] shared: 1 × Spice Stash
- [fb20a01e-87a4-42c0-a5ee-4c4f4304414c] shared: 1 × Ornithopter
- [99379fb9-90e5-4f06-b704-d93989d50d6b] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"8b3b1b4a-1984-4e1f-8def-9e26c3416f17","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["9d86bd1b-97ba-4af7-a33d-41251c810c37"],"cardIds":["0cd61467-47ec-4cd6-9c3f-aa10166def06","3d52ad2f-57bd-4e5a-82f8-d4703dd4742d"],"strength":4,"pieces":[{"id":"9d86bd1b-97ba-4af7-a33d-41251c810c37","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"5dcb9f9d-f002-46dc-ba17-9ab80ba39ec0","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-84c610bb365fa21d3e56e70d8ea4a02e7325c7b9f75eeda362767f8f04343a38","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"0cd61467-47ec-4cd6-9c3f-aa10166def06","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-ac0096f7e1ae224b5e909a2d7f164f81a256129a25113652c76e6cab77d00b7e","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns77am58gm55e9nw0y6mj45nbh8fmya3/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Gom Jabbar","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"},{"id":"3d52ad2f-57bd-4e5a-82f8-d4703dd4742d","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-70021d5709701910bee4b679fc5f7c7df6190a937413285a0c73360212c06b2a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7b716rp17wwzxzdpmjyyxy018cxchz/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Shield","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Fremen troops moved to Carthag.
- One card was dealt to Fremen.
- One card was dealt to Fremen.
- One card was dealt to Fremen.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.

Recent chat:
[table] Emperor (Norbert): Fremen, your plan for Carthag please. You have a full hand now, use it.
[table] Fremen (Alex): The Fremen battle plan for Carthag is sealed.
```
### `note` {"text":"T1 Carthag: Stilgar, Gom Jabbar, Shield, 4 normal troops at full strength for 0 spice. If Stilgar survives and the poison lands, 11 beats even a dial of 10 and leaves one to hold Carthag. Keep both cards if we win. Bashar is Imperial, no traitor call against Harkonnen."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:29 T1 Carthag: Stilgar, Gom Jabbar, Shield, 4 normal troops at full strength for 0 spice. If Stilgar survives and the poison lands, 11 beats even a dial of 10 and leaves one to hold Carthag. Keep both cards if we win. Bashar is Imperial, no traitor call against Harkonnen.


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
Fremen faction sheet:
Leaders: Stilgar (7), Chani (6), Otheym (5), Shaddout Mapes (3), Jamis (2)
- startText: Divide 10 forces between Sietch Tabr, False Wall South and False Wall West; 10 in reserves. Start with 3 spice and 1 Treachery Card.
- revivalText: 3 forces free; no extra paid base-game revivals. Advanced: at most 1 Fedaykin per turn.
- spiceCount: 3
- advantages: 
  - Reserve placement: For shipment, place any number of reserves free in The Great Flat or one territory within 2 territory borders of it. Do not count The Great Flat itself. Apply storm and occupancy rules. This is not an ordinary paid off-planet shipment. (karama: Cannot prevent normal reserve placement.)
  - Movement: Your normal movement range is 2 territories, or 3 with ornithopters. (karama: Limit one movement to 1 territory without ornithopters.)
  - Shai-Hulud: Worms do not devour your forces. After the Nexus you may ride a worm with some or all forces at its location to any one territory, including a stronghold, subject to storm and occupancy. This does not use normal movement. (karama: Cancel protection and riding against one worm.)
  - Special victory: If no normal victory occurred by the end of turn 10, win with your ally if only you or nobody occupies Sietch Tabr and Habbanya Sietch, and neither Atreides, Harkonnen nor Emperor occupies Tuek's Sietch. Richese also prevents the Tuek's condition when in play. Ecaz has its printed Occupy exception. (karama: Cannot prevent the special victory.)
  - Advanced: storm cards: After the first dialed storm, secretly and randomly select a Storm Card for the next turn. Reveal it next Storm Phase, move that distance, return and shuffle it, then randomly select the following card. (karama: Prevent viewing the next card, not movement by its revealed distance.)
  - Advanced: desert survival: Lose half the force tokens caught by storm, rounding losses up. You may place reserves into storm at half loss, but cannot move or worm ride into or out of storm. Resolve each spice discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory, even if Shai-Hulud appeared earlier in the other pile. You may place consecutive additional Shai-Hulud before that pile's next Territory card in sand territories of your choice. Finish that pile's draw, Nexus and rides before starting the other pile. (karama: Cancel one relevant storm or additional Shai-Hulud advantage.)
  - Advanced: Fedaykin and support: Your 3 Fedaykin count as strength 2 in battle and losses. All your forces fight at full strength without spice. At most 1 Fedaykin may be revived per turn. Starred forces are ordinary in the Basic Game. (karama: Cancel doubled Fedaykin strength or no-spice support separately, before reveal.)
- fate: Call Shai-Hulud: Advanced Game, once per game during Spice Blow and Nexus: spend a Karama to place a worm in a chosen sand territory. Destroy its spice and unprotected other forces, allow your forces to ride, and cause a Nexus at phase end. (label: karama)
- alliance: You may protect your ally from a worm and allow it 3 free revivals, subject to its applicable revival limit. It does not gain worm riding. Your ally shares your special victory.
Why you were woken:
- Norbert wrote (table): "Fremen, your plan for Carthag please. You have a full hand now, use it."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Turn 1, Battle phase.
Turn 1: Battle.
One card was dealt to Fremen.
One card was dealt to Fremen.
One card was dealt to Fremen.
Fremen troops moved to Carthag.
Your Fremen troops in Tabr: -5.
Your Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 4, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [67852f75-6244-4339-89c2-015e3b3617eb].
- Treachery cards: Shield [3d52ad2f-57bd-4e5a-82f8-d4703dd4742d], Cheap Hero [10118228-491a-42fb-b1e6-661f071e6995], Gom Jabbar [0cd61467-47ec-4cd6-9c3f-aa10166def06], Truthtrance [58d47889-6698-45d0-b08d-5d5ace877be0].
- Spice cards: none.
- Alliance card: Fremen alliance [8e16cd20-11c5-420b-9649-a6824953f35b].
- Leaders in hand: Stilgar [9d86bd1b-97ba-4af7-a33d-41251c810c37], Chani [24c0d19a-4a77-47e9-87c7-ae777900458d], Otheym [aa5ca183-5f16-4fc5-9bb2-ed9a05ffebff], Shaddout Mapes [0fcbe9b2-7681-48e3-82f6-8f94db9b6020], Jamis [18debb33-0367-4044-8983-8be61353cb2a].
- Fremen troops: 17 in all: 7 in off the board [8c9860bb-5e82-43ef-8b5e-8f5e1298e95e], 5 in Carthag [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8cbed229-7db8-4621-8035-6330a2dab793]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [f3bc4076-768c-442e-bc71-b83760f023b1] shared: 26 × Treachery deck, face down
- [a9130e4b-4b06-48c0-9794-974d8946af36] shared: 29 × Spice Deck, face down
- [f6d029d3-7064-4cae-b6fe-2df7a59d2d9a] shared: 12 × Nexus Deck, face down
- [7f2da68c-f841-4230-b542-4b77378f269a] shared: 6 × Stronghold Deck, face down
- [550e7855-7236-4332-baa0-348d7f54b375] shared: 14 × Leader Skill Deck, face down
- [f14991ac-43f3-444f-a23e-54d8f3a5003e] shared: 13 × Homeworld Deck, face down
- [f37feab6-8204-4f76-aa95-cc52fc7b07c9] shared: 1 × Cheap Hero Traitor Card, face down
- [54a4a629-22db-4e2c-9561-c0a8cda2acba] shared: 6 × Storm Deck, face down
- [f74af078-7527-46a0-9e54-7819d4ba65cf] shared: 1 × Tleilaxu Tanks
- [1efa181a-37e9-46a4-9fd2-79895f4100ff] shared: 1 × Heighliners
- [9bfafb1c-97c1-41cf-b0b3-130ebb947a4e] shared: 1 × Spice Production
- [010c69e5-6e76-4069-8b34-a68c71c01d90] shared: 1 × Jacurutu Sietch
- [9a5de980-7794-4f93-8f80-80982f22e421] shared: 1 × Shrine
- [27a8e5f3-154d-4b5a-9153-0efa36b5aac7] shared: 1 × Ecological Testing Station
- [f75cbff1-28f6-477e-9ce3-7e44e7ea3f1f] shared: 1 × Cistern
- [2c114341-c23c-4247-97cf-a897425b24ba] shared: 1 × Orgiz Processing Station
- [4586f46e-6390-4bac-a225-40bdb44719f2] shared: 1 × Treachery Card Stash
- [20c2a9f4-659d-4f67-b1e8-526df1b5d313] shared: 1 × Spice Stash
- [fb20a01e-87a4-42c0-a5ee-4c4f4304414c] shared: 1 × Ornithopter
- [99379fb9-90e5-4f06-b704-d93989d50d6b] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"8b3b1b4a-1984-4e1f-8def-9e26c3416f17","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Emperor (Norbert): Fremen, your plan for Carthag please. You have a full hand now, use it.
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
Fremen faction sheet:
Leaders: Stilgar (7), Chani (6), Otheym (5), Shaddout Mapes (3), Jamis (2)
- startText: Divide 10 forces between Sietch Tabr, False Wall South and False Wall West; 10 in reserves. Start with 3 spice and 1 Treachery Card.
- revivalText: 3 forces free; no extra paid base-game revivals. Advanced: at most 1 Fedaykin per turn.
- spiceCount: 3
- advantages: 
  - Reserve placement: For shipment, place any number of reserves free in The Great Flat or one territory within 2 territory borders of it. Do not count The Great Flat itself. Apply storm and occupancy rules. This is not an ordinary paid off-planet shipment. (karama: Cannot prevent normal reserve placement.)
  - Movement: Your normal movement range is 2 territories, or 3 with ornithopters. (karama: Limit one movement to 1 territory without ornithopters.)
  - Shai-Hulud: Worms do not devour your forces. After the Nexus you may ride a worm with some or all forces at its location to any one territory, including a stronghold, subject to storm and occupancy. This does not use normal movement. (karama: Cancel protection and riding against one worm.)
  - Special victory: If no normal victory occurred by the end of turn 10, win with your ally if only you or nobody occupies Sietch Tabr and Habbanya Sietch, and neither Atreides, Harkonnen nor Emperor occupies Tuek's Sietch. Richese also prevents the Tuek's condition when in play. Ecaz has its printed Occupy exception. (karama: Cannot prevent the special victory.)
  - Advanced: storm cards: After the first dialed storm, secretly and randomly select a Storm Card for the next turn. Reveal it next Storm Phase, move that distance, return and shuffle it, then randomly select the following card. (karama: Prevent viewing the next card, not movement by its revealed distance.)
  - Advanced: desert survival: Lose half the force tokens caught by storm, rounding losses up. You may place reserves into storm at half loss, but cannot move or worm ride into or out of storm. Resolve each spice discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory, even if Shai-Hulud appeared earlier in the other pile. You may place consecutive additional Shai-Hulud before that pile's next Territory card in sand territories of your choice. Finish that pile's draw, Nexus and rides before starting the other pile. (karama: Cancel one relevant storm or additional Shai-Hulud advantage.)
  - Advanced: Fedaykin and support: Your 3 Fedaykin count as strength 2 in battle and losses. All your forces fight at full strength without spice. At most 1 Fedaykin may be revived per turn. Starred forces are ordinary in the Basic Game. (karama: Cancel doubled Fedaykin strength or no-spice support separately, before reveal.)
- fate: Call Shai-Hulud: Advanced Game, once per game during Spice Blow and Nexus: spend a Karama to place a worm in a chosen sand territory. Destroy its spice and unprotected other forces, allow your forces to ride, and cause a Nexus at phase end. (label: karama)
- alliance: You may protect your ally from a worm and allow it 3 free revivals, subject to its applicable revival limit. It does not gain worm riding. Your ally shares your special victory.
Why you were woken:
- The game: A battle in Carthag against Harkonnen: plan it.
Your private notes:
- 2026-12-25T14:29 T1 Carthag: Stilgar, Gom Jabbar, Shield, 4 normal troops at full strength for 0 spice. If Stilgar survives and the poison lands, 11 beats even a dial of 10 and leaves one to hold Carthag. Keep both cards if we win. Bashar is Imperial, no traitor call against Harkonnen.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 4, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [67852f75-6244-4339-89c2-015e3b3617eb].
- Treachery cards: Cheap Hero [10118228-491a-42fb-b1e6-661f071e6995], Truthtrance [58d47889-6698-45d0-b08d-5d5ace877be0].
- Spice cards: none.
- Alliance card: Fremen alliance [8e16cd20-11c5-420b-9649-a6824953f35b].
- Leaders in hand: Chani [24c0d19a-4a77-47e9-87c7-ae777900458d], Otheym [aa5ca183-5f16-4fc5-9bb2-ed9a05ffebff], Shaddout Mapes [0fcbe9b2-7681-48e3-82f6-8f94db9b6020], Jamis [18debb33-0367-4044-8983-8be61353cb2a].
- Fremen troops: 17 in all: 7 in off the board [8c9860bb-5e82-43ef-8b5e-8f5e1298e95e], 5 in Carthag [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [8cbed229-7db8-4621-8035-6330a2dab793]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [f3bc4076-768c-442e-bc71-b83760f023b1] shared: 26 × Treachery deck, face down
- [a9130e4b-4b06-48c0-9794-974d8946af36] shared: 29 × Spice Deck, face down
- [f6d029d3-7064-4cae-b6fe-2df7a59d2d9a] shared: 12 × Nexus Deck, face down
- [7f2da68c-f841-4230-b542-4b77378f269a] shared: 6 × Stronghold Deck, face down
- [550e7855-7236-4332-baa0-348d7f54b375] shared: 14 × Leader Skill Deck, face down
- [f14991ac-43f3-444f-a23e-54d8f3a5003e] shared: 13 × Homeworld Deck, face down
- [f37feab6-8204-4f76-aa95-cc52fc7b07c9] shared: 1 × Cheap Hero Traitor Card, face down
- [54a4a629-22db-4e2c-9561-c0a8cda2acba] shared: 6 × Storm Deck, face down
- [f74af078-7527-46a0-9e54-7819d4ba65cf] shared: 1 × Tleilaxu Tanks
- [1efa181a-37e9-46a4-9fd2-79895f4100ff] shared: 1 × Heighliners
- [9bfafb1c-97c1-41cf-b0b3-130ebb947a4e] shared: 1 × Spice Production
- [010c69e5-6e76-4069-8b34-a68c71c01d90] shared: 1 × Jacurutu Sietch
- [9a5de980-7794-4f93-8f80-80982f22e421] shared: 1 × Shrine
- [27a8e5f3-154d-4b5a-9153-0efa36b5aac7] shared: 1 × Ecological Testing Station
- [f75cbff1-28f6-477e-9ce3-7e44e7ea3f1f] shared: 1 × Cistern
- [2c114341-c23c-4247-97cf-a897425b24ba] shared: 1 × Orgiz Processing Station
- [4586f46e-6390-4bac-a225-40bdb44719f2] shared: 1 × Treachery Card Stash
- [20c2a9f4-659d-4f67-b1e8-526df1b5d313] shared: 1 × Spice Stash
- [fb20a01e-87a4-42c0-a5ee-4c4f4304414c] shared: 1 × Ornithopter
- [99379fb9-90e5-4f06-b704-d93989d50d6b] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"8b3b1b4a-1984-4e1f-8def-9e26c3416f17","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["9d86bd1b-97ba-4af7-a33d-41251c810c37"],"cardIds":["0cd61467-47ec-4cd6-9c3f-aa10166def06","3d52ad2f-57bd-4e5a-82f8-d4703dd4742d"],"strength":4,"pieces":[{"id":"9d86bd1b-97ba-4af7-a33d-41251c810c37","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"5dcb9f9d-f002-46dc-ba17-9ab80ba39ec0","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-84c610bb365fa21d3e56e70d8ea4a02e7325c7b9f75eeda362767f8f04343a38","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"0cd61467-47ec-4cd6-9c3f-aa10166def06","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-ac0096f7e1ae224b5e909a2d7f164f81a256129a25113652c76e6cab77d00b7e","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns77am58gm55e9nw0y6mj45nbh8fmya3/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Gom Jabbar","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"},{"id":"3d52ad2f-57bd-4e5a-82f8-d4703dd4742d","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-70021d5709701910bee4b679fc5f7c7df6190a937413285a0c73360212c06b2a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7b716rp17wwzxzdpmjyyxy018cxchz/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Shield","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, your plan for Carthag please. You have a full hand now, use it.
[table] Fremen (Alex): The Fremen battle plan for Carthag is sealed.
```