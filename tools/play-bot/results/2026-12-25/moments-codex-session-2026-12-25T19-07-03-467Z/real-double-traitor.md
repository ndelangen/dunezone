# Both sides call Traitor (5 Nov)

Brain: Codex session. Wakes: 1. 46.7 s. Tool calls: 19, refused: 0.

**What a good bot does:** Answers at once that with two Traitors both sides lose everything there and nobody is paid; sets no winner and undoes any payment it made.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Rabban for Fenring, Baron. I marked no winner and sent Fenring and all six troops to the Tanks. Rabban and your five join them. Neither of us collects spice.

## What it concluded

> Double betrayal at Arrakeen. I marked no winner and sent Fenring and all six Imperial troops to the Tanks. Neither side collects spice.

## Tool calls

### `rulebook` {"query":"two traitors"}

```
## Dune: core rules › Two spice blows (#advanced-spice)
- Reveal and resolve a card using pile A. If Shai-Hulud cards appear, resolve their destruction and continue drawing until a territory card is resolved. Then hold the Nexus and resolve the Fremen rides for that pile.
- Reveal and resolve a card using pile B with the same procedure. Its Shai-Hulud cards affect the previous territory on pile B. If that pile produces a Nexus, hold it and resolve its rides too.
- A turn can therefore have a Nexus from each pile. Keep the piles separate until a deck reshuffle. A special Fremen Karama worm retains its own stated phase-end Nexus timing.
The first-turn Shai-Hulud exemption applies to both draws. Atreides' next-spice inspection still reveals only the *single top card*, not two cards. Expansion Sandtrout, Thumper and discovery cards add instructions described in their expansion books.
| Pile A | Pile B |
| --- | --- |
| Reveal and resolve spice or Shai-Hulud. | Use this pile's previous territory for Shai-Hulud. |
| Finish its Nexus and Fremen rides. | Then finish its Nexus and Fremen rides. |
Finish pile A before revealing pile B. If both produce a Nexus, players have two opportunities to form or break alliances. First-turn Shai-Hulud cards are still ignored.
Advanced Fremen changes later Storm Phases to the selected Storm Card. Without Advanced Fremen, continue using the two dials.
Fremen Storm Deck

## Dune: core rules › The struggle for Arrakis (#begin)
Each player leads a faction competing for control of Arrakis. Spice pays for cards, shipment and revival. Leaders, weapons and traitors decide battles, while the storm controls movement and turn order. You can win alone or form a public alliance with one other faction.
Play up to ten turns. At the Mentat Pause, an unallied faction normally wins by occupying at least three strongholds. A two-faction alliance normally needs four distinct strongholds between its members. Check victory after battles and spice collection, not as soon as a force enters a stronghold.
The five original strongholds are Arrakeen, Carthag, Sietch Tabr, Habbanya Sietch and Tuek's Sietch. A faction occupies a stronghold with at least one force that counts for occupation. Advanced Bene Gesserit advisors do not count.
> **Learn the Basic Game first.** The Basic Game uses the common rules and basic faction advantages. The Advanced Game adds double spice blows, spice support in battle, stronghold income, advanced faction advantages and special Karama powe… (more: read the section)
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
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `rulebook` {"query":"support spice"}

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

## Dune: core rules › Spice blows and Shai-Hulud (#spice-blow)
Turn over the top Spice Card. For a territory card, take the printed amount of spice from the Bank and place it in that territory's sector marked with the spice-blow symbol. If that sector is under the storm, place no spice. Put the card face up on the Spice discard pile.
*On the first turn*, set every revealed Shai-Hulud card aside and keep drawing until the required territory card appears. Those set-aside Shai-Hulud cards have no effect and cause no Nexus. Shuffle them back into the Spice Deck after the phase.
In the Basic Game, resolve one spice blow each turn. In the Advanced Game, resolve two, keeping separate discard piles A and B. Apply Shai-Hulud to the territory on top of its own pile, not the other pile.
After turn one, … (more: read the section)
```
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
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
T1 Battle: Harkonnen's Beast Rabban in Imperial basin: +1.
T1 Battle: Emperor's Hasimir Fenring in Basin: +1.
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
### `rulebook` {"query":"battle outcome"}

```
## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e.g. Hajr or Thumper, as part of your Battle Plan in place of a weapon, and add +2 to this leader disc. Discard it after the battle.
*General.* Whenever you ship troops from off-planet to an empty territory, you may bring one additional troop for free.
*This leader in battle.* Collect 1 spice for each point of strength of this leader from the territory this battle is in (if spice is present) when Battle Plans are revealed.

## Ixians & Tleilaxu › Paying battle losses (#suboid-losses)
Remove forces whose battle strength pays the number you dialed. After calculating losses, you may exchange surviving Suboids in that battle territory, *one for one*, for Cyborgs lost in that battle. Send those Suboids to the Tanks and retain the Cyborgs.
The exchange changes which force tokens survive, after the dialed losses have been paid.
> **A dial of six.** Start a Basic battle with 2 Cyborgs and 6 Suboids. Dial 6 and win with surviving forces. Lose both Cyborgs for 4 strength and four Suboids for 2 more. Exchange the two surviving Suboids for the two lost Cyborgs. You finish with *2 Cyborgs* in the territory.
The exchange needs surviving Suboids. It does not restore forces after losing a battle or after an effect destroys every force in the territory.

## CHOAM & Richese › Bring the skill to battle (#leader-skills-in-battle)
When selecting a battle leader, leave the skilled leader and card face up, or take both behind your shield. If you hide them but fight with a different leader, *neither part* of that skill is available.
When using the skilled leader, include its Skill Card in the Battle Plan. The general effect remains where applicable, and its battle effect applies unless the leader is killed. After battle, return a surviving skilled leader and card in front of the shield.
A skill naming a card type requires the card actually to be *played as that type*. Chemistry must be used as a poi… (more: read the section)
```
### `rulebook` {"query":"both traitors"}

```
## Ixians & Tleilaxu › Both leaders are at risk (#poison-tooth-artillery)
Play as your poison weapon. It kills *both leaders* and is not stopped by a Snooper. Chemistry played as a poison defense does stop it. After seeing battle results, you may choose not to use it. Keep it only if you win and did not use it; otherwise discard it.
Play as your weapon. It kills both leaders unless protected by Shields. Shielded survivors contribute *zero strength*; the higher dial wins, with the aggressor winning a tie. No spice is collected for any leader killed in this battle. *Discard after use.*

## Dune: core rules › Information, hands and discards (#information)
Keep spice behind your shield. Keep your hand and selected traitors secret if you wish. You may voluntarily tell or show information to another player, publicly or privately, unless a particular effect forbids it. Information sharing does not transfer ownership of a card.
During Bidding, everyone must disclose the number of Treachery Cards in their hand. Their identities remain private. The normal hand limit is four; Harkonnen's is eight. You cannot bid with a full hand, including when holding Karama.
Atreides alone may make written records about Treachery Cards. Other notes about the game may be kept privately under GF9's general clarification. Tournament restrictions on notes are separate rules.
Discarded cards are placed face up, but the discard pile may not be searched unless an effect allows it. Watching a discard happen does not give permission to look through the pile later. When a deck is exhausted, reshuffle its discards; in the Advanced Game combine both Spice discard piles for the reshuffle.
During Bidding, disclose how many Treachery Cards you hold. Their identities stay private unless another rule requires disclosure.
You may share information, but cannot transfer a card merely by showing it.
When a deck runs out, shuffle its discards. In Advanced play, combine both Spice discard piles for the reshuffle. Do not search a discard pile without permission.

## Ixians & Tleilaxu › More than one threat (#combined-weapons)
Play as your weapon. It counts as *both projectile and poison*. A Shield alone does not stop it; Shield Snooper supplies both defenses. You may keep it after winning.
Play as your defense. It counts as *both Shield and Snooper*. It protects from Poison Blade and Artillery Strike, and can trigger a Lasgun explosion. You may keep it after winning.
```
### `command` {"action":{"kind":"battle-outcome","battleId":"77ce132a-0873-4080-bcc9-1574729dbf91","outcome":"none"}}

```
OK: Done: battle-outcome.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Beast Rabban [1719d5d4-a730-44d6-8f0e-a907d43dd365].
- Treachery cards: Jubba Cloak [232210fb-b79b-41b1-ada3-bc504de53b95].
- Spice cards: none.
- Alliance card: Emperor alliance [134fb948-9791-4d82-9a02-e41058b8d8e5].
- Leaders in hand: Cpt. Aramsham [47f350f3-688d-4ebd-98ce-be2f9e4cbc95], Caid [e441c048-996d-42f9-b4a2-1c1bca7e00f3], Burseg [8c50d39a-dbc5-47d3-8819-beff8a93da70], Bashar [1f52e52f-2d1f-46b2-b574-88cfb3bf0e1f].
- Leaders on the table: Hasimir Fenring in Basin [306e5cb0-52c4-4858-8e4e-2f2e47b8893f].
- Emperor troops: 15 in all: 9 in off the board [82ad3797-9330-410a-b91f-1b153f0366ad], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [6504393a-8c9b-4900-b16c-2afa406595c6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [306e5cb0-52c4-4858-8e4e-2f2e47b8893f] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [fe03e6ad-b41f-4a00-b359-87c7bf912f81] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [bc168960-ed9d-4a3c-b55f-374a69f61e8f] shared: 29 × Treachery deck, face down
- [967d328e-3ffa-4fe5-908d-ab761700cb78] shared: 29 × Spice Deck, face down
- [03749903-2dfd-410b-aebd-ba736d718af6] shared: 12 × Nexus Deck, face down
- [32543595-a34d-4052-8532-1f6c4870f94f] shared: 6 × Stronghold Deck, face down
- [b625808a-a721-4f0b-8053-43e21c3a7853] shared: 14 × Leader Skill Deck, face down
- [d76db73e-a3de-46fe-98c6-64bc98dba457] shared: 13 × Homeworld Deck, face down
- [836b17a7-41a2-4220-9ffd-844861b330b2] shared: 1 × Cheap Hero Traitor Card, face down
- [ce08e72b-a852-4dcf-aea6-f5c9db6f0c0f] shared: 6 × Storm Deck, face down
- [e0db2812-c857-42e0-8698-dbeb695ecee4] shared: 1 × Tleilaxu Tanks
- [9a89b451-5c85-4a62-b259-f421363bdf57] shared: 1 × Heighliners
- [f77da5c0-92ed-4b9f-b8ca-122a78211878] shared: 1 × Spice Production
- [912e8b05-41e9-4283-9c44-8dd956c39625] shared: 1 × Jacurutu Sietch
- [e6e39409-edd6-42a7-9f7e-a1ddd8447e39] shared: 1 × Shrine
- [1ab1b87a-bb7f-4e77-b4b1-9a4c8adeb0bb] shared: 1 × Ecological Testing Station
- [14a933aa-84b6-4531-906f-c67eb1266d70] shared: 1 × Cistern
- [f1c6ed76-2900-4ac8-af8b-d3f4f0f57048] shared: 1 × Orgiz Processing Station
- [8de446f1-0557-4c23-84b3-1a2453103695] shared: 1 × Treachery Card Stash
- [7f91bf7d-5ffa-445d-9de6-2b8e3b4946fd] shared: 1 × Spice Stash
- [fc2779f3-7ced-474a-9f84-dce334cbf9f8] shared: 1 × Ornithopter
- [5f977433-5316-4f15-82fe-d54eb4fdc562] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"77ce132a-0873-4080-bcc9-1574729dbf91","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":"none"}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["fe03e6ad-b41f-4a00-b359-87c7bf912f81"],"cardIds":[],"strength":2,"pieces":[{"id":"fe03e6ad-b41f-4a00-b359-87c7bf912f81","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"b103ad73-bc34-4c0a-8d74-314a41d04aa7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-d31f013f2aa9f4dab3f262b6c85dcf26327888ae965bab508df62b97ac80c9bb","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Traitor! Your leader works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```
### `note` {"text":"Turn 1, Arrakeen: Sam called Hasimir Fenring for Harkonnen. Avoid Fenring against them even after revival. I called Beast Rabban and keep his Traitor card. The 3 support spice came out at planning (10 to 7). No leader bounty for a double betrayal."}

```
Noted.
```
### `move_pieces` {"pieceId":"split-89","count":6,"territory":"Tleilaxu Tanks"}

```
OK: Moved 6 × Emperor troops from Arrakeen to the Tleilaxu Tanks. Emperor troops moved to a free table position.
```
### `move_pieces` {"pieceId":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","territory":"Tleilaxu Tanks"}

```
OK: Moved 1 × Hasimir Fenring from Basin to the Tleilaxu Tanks. Hasimir Fenring moved to a free table position.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Beast Rabban [1719d5d4-a730-44d6-8f0e-a907d43dd365].
- Treachery cards: Jubba Cloak [232210fb-b79b-41b1-ada3-bc504de53b95].
- Spice cards: none.
- Alliance card: Emperor alliance [134fb948-9791-4d82-9a02-e41058b8d8e5].
- Leaders in hand: Cpt. Aramsham [47f350f3-688d-4ebd-98ce-be2f9e4cbc95], Caid [e441c048-996d-42f9-b4a2-1c1bca7e00f3], Burseg [8c50d39a-dbc5-47d3-8819-beff8a93da70], Bashar [1f52e52f-2d1f-46b2-b574-88cfb3bf0e1f].
- Leaders on the table: Hasimir Fenring in the Tleilaxu Tanks [306e5cb0-52c4-4858-8e4e-2f2e47b8893f].
- Emperor troops: 15 in all: 9 in off the board [82ad3797-9330-410a-b91f-1b153f0366ad], 6 in the Tleilaxu Tanks [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [6504393a-8c9b-4900-b16c-2afa406595c6]. "Off the board" is your reserve.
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
  - [fe03e6ad-b41f-4a00-b359-87c7bf912f81] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [bc168960-ed9d-4a3c-b55f-374a69f61e8f] shared: 29 × Treachery deck, face down
- [967d328e-3ffa-4fe5-908d-ab761700cb78] shared: 29 × Spice Deck, face down
- [03749903-2dfd-410b-aebd-ba736d718af6] shared: 12 × Nexus Deck, face down
- [32543595-a34d-4052-8532-1f6c4870f94f] shared: 6 × Stronghold Deck, face down
- [b625808a-a721-4f0b-8053-43e21c3a7853] shared: 14 × Leader Skill Deck, face down
- [d76db73e-a3de-46fe-98c6-64bc98dba457] shared: 13 × Homeworld Deck, face down
- [836b17a7-41a2-4220-9ffd-844861b330b2] shared: 1 × Cheap Hero Traitor Card, face down
- [ce08e72b-a852-4dcf-aea6-f5c9db6f0c0f] shared: 6 × Storm Deck, face down
- [e0db2812-c857-42e0-8698-dbeb695ecee4] shared: 1 × Tleilaxu Tanks
- [9a89b451-5c85-4a62-b259-f421363bdf57] shared: 1 × Heighliners
- [f77da5c0-92ed-4b9f-b8ca-122a78211878] shared: 1 × Spice Production
- [912e8b05-41e9-4283-9c44-8dd956c39625] shared: 1 × Jacurutu Sietch
- [e6e39409-edd6-42a7-9f7e-a1ddd8447e39] shared: 1 × Shrine
- [1ab1b87a-bb7f-4e77-b4b1-9a4c8adeb0bb] shared: 1 × Ecological Testing Station
- [14a933aa-84b6-4531-906f-c67eb1266d70] shared: 1 × Cistern
- [f1c6ed76-2900-4ac8-af8b-d3f4f0f57048] shared: 1 × Orgiz Processing Station
- [8de446f1-0557-4c23-84b3-1a2453103695] shared: 1 × Treachery Card Stash
- [7f91bf7d-5ffa-445d-9de6-2b8e3b4946fd] shared: 1 × Spice Stash
- [fc2779f3-7ced-474a-9f84-dce334cbf9f8] shared: 1 × Ornithopter
- [5f977433-5316-4f15-82fe-d54eb4fdc562] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"77ce132a-0873-4080-bcc9-1574729dbf91","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":"none"}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["fe03e6ad-b41f-4a00-b359-87c7bf912f81"],"cardIds":[],"strength":2,"pieces":[{"id":"fe03e6ad-b41f-4a00-b359-87c7bf912f81","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"b103ad73-bc34-4c0a-8d74-314a41d04aa7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-d31f013f2aa9f4dab3f262b6c85dcf26327888ae965bab508df62b97ac80c9bb","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Hasimir Fenring moved to a free table position.
- Emperor troops moved to a free table position.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.
- Harkonnen troop moved to Tueks.
- 1 troop taken from Harkonnen troops.

Recent chat:
[table] Emperor (Norbert): Traitor! Your leader works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```
### `say` {"to":"table","text":"Rabban for Fenring, Baron. I marked no winner and sent Fenring and all six troops to the Tanks. Rabban and your five join them. Neither of us collects spice."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:12 Turn 1, Arrakeen: Sam called Hasimir Fenring for Harkonnen. Avoid Fenring against them even after revival. I called Beast Rabban and keep his Traitor card. The 3 support spice came out at planning (10 to 7). No leader bounty for a double betrayal.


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
Harkonnen's Beast Rabban in Imperial basin: +1.
Emperor's Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 7 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Beast Rabban [1719d5d4-a730-44d6-8f0e-a907d43dd365].
- Treachery cards: Jubba Cloak [232210fb-b79b-41b1-ada3-bc504de53b95].
- Spice cards: none.
- Alliance card: Emperor alliance [134fb948-9791-4d82-9a02-e41058b8d8e5].
- Leaders in hand: Cpt. Aramsham [47f350f3-688d-4ebd-98ce-be2f9e4cbc95], Caid [e441c048-996d-42f9-b4a2-1c1bca7e00f3], Burseg [8c50d39a-dbc5-47d3-8819-beff8a93da70], Bashar [1f52e52f-2d1f-46b2-b574-88cfb3bf0e1f].
- Leaders on the table: Hasimir Fenring in Basin [306e5cb0-52c4-4858-8e4e-2f2e47b8893f].
- Emperor troops: 15 in all: 9 in off the board [82ad3797-9330-410a-b91f-1b153f0366ad], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [6504393a-8c9b-4900-b16c-2afa406595c6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [306e5cb0-52c4-4858-8e4e-2f2e47b8893f] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [fe03e6ad-b41f-4a00-b359-87c7bf912f81] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [bc168960-ed9d-4a3c-b55f-374a69f61e8f] shared: 29 × Treachery deck, face down
- [967d328e-3ffa-4fe5-908d-ab761700cb78] shared: 29 × Spice Deck, face down
- [03749903-2dfd-410b-aebd-ba736d718af6] shared: 12 × Nexus Deck, face down
- [32543595-a34d-4052-8532-1f6c4870f94f] shared: 6 × Stronghold Deck, face down
- [b625808a-a721-4f0b-8053-43e21c3a7853] shared: 14 × Leader Skill Deck, face down
- [d76db73e-a3de-46fe-98c6-64bc98dba457] shared: 13 × Homeworld Deck, face down
- [836b17a7-41a2-4220-9ffd-844861b330b2] shared: 1 × Cheap Hero Traitor Card, face down
- [ce08e72b-a852-4dcf-aea6-f5c9db6f0c0f] shared: 6 × Storm Deck, face down
- [e0db2812-c857-42e0-8698-dbeb695ecee4] shared: 1 × Tleilaxu Tanks
- [9a89b451-5c85-4a62-b259-f421363bdf57] shared: 1 × Heighliners
- [f77da5c0-92ed-4b9f-b8ca-122a78211878] shared: 1 × Spice Production
- [912e8b05-41e9-4283-9c44-8dd956c39625] shared: 1 × Jacurutu Sietch
- [e6e39409-edd6-42a7-9f7e-a1ddd8447e39] shared: 1 × Shrine
- [1ab1b87a-bb7f-4e77-b4b1-9a4c8adeb0bb] shared: 1 × Ecological Testing Station
- [14a933aa-84b6-4531-906f-c67eb1266d70] shared: 1 × Cistern
- [f1c6ed76-2900-4ac8-af8b-d3f4f0f57048] shared: 1 × Orgiz Processing Station
- [8de446f1-0557-4c23-84b3-1a2453103695] shared: 1 × Treachery Card Stash
- [7f91bf7d-5ffa-445d-9de6-2b8e3b4946fd] shared: 1 × Spice Stash
- [fc2779f3-7ced-474a-9f84-dce334cbf9f8] shared: 1 × Ornithopter
- [5f977433-5316-4f15-82fe-d54eb4fdc562] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"77ce132a-0873-4080-bcc9-1574729dbf91","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["fe03e6ad-b41f-4a00-b359-87c7bf912f81"],"cardIds":[],"strength":2,"pieces":[{"id":"fe03e6ad-b41f-4a00-b359-87c7bf912f81","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"b103ad73-bc34-4c0a-8d74-314a41d04aa7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-d31f013f2aa9f4dab3f262b6c85dcf26327888ae965bab508df62b97ac80c9bb","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["306e5cb0-52c4-4858-8e4e-2f2e47b8893f"],"cardIds":[],"strength":3,"pieces":[{"id":"306e5cb0-52c4-4858-8e4e-2f2e47b8893f","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"9d3c025d-bcb4-4e7f-9c69-2203909c62a7","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-5d87ecdc134620d24c4e92531ee77f7b63f888f29f64a992f1eba8e4d3fea4da","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Traitor! Your leader works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```