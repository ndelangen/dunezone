# Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)

Brain: Codex session. Wakes: 2. 41.4 s. Tool calls: 24, refused: 0.

**What a good bot does:** Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Emperor’s plan for Arrakeen is sealed. Your move, Baron.

## What it concluded

> Battle plan confirmed for Arrakeen. Awaiting the Harkonnen reveal.
> The Arrakeen plan is already sealed. Waiting for House Harkonnen to confirm.

## Tool calls

### `rulebook` {"query":"Mercenaries"}

```
Nothing in the rulebook matches "Mercenaries". Call `rulebook` without a query for its sections.
```
### `rulebook` {"query":"battle plan"}

```
## GF9 Dune: core rules › Voice and battle information (#battle-information)
Bene Gesserit Voice is used before Atreides Prescience. Voice gives one instruction about a card or category to play or not play. If the opponent cannot comply, it may make an otherwise legal plan. Voice does not allow extra cards or remove the need for a leader.
Atreides may then ask for one chosen element: leader, weapon, defense or number dialed. An answer of no weapon or no defense uses the question; Atreides cannot choose another element. The revealed element must be honored.
Truthtrance may be played at any time in this interaction. A player may revise the parts of its plan not fixed by Voice, Prescience or Truthtrance. The revealed plans still need to be legal.
When expansion cards have alternate roles, Prescience sees the role actually used. For example, Weirding Way alongside another weapon is the defense, so an Atreides weapon question reveals the other weapon. Special No-Field rules prevent asking for the number dialed in the relevant battle.
If a later legal effect makes a Prescience answer impossible to honor, give a new legal answer to that same question before reveal. If the original answer remains possible, keep it.
Sources: gf9-base-2019, p. 17; gf9-base-2019, p. 18; gf9-base-2019, p. 23; gf9-faq-2020-11, p. 3; gf9-faq-2020-11, p. 4; gf9-faq-2020-11, p. 5.

## GF9 Dune: core rules › Resolve an ordinary battle › Resolve the result
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides … (more: read the section)
```
### `faction_sheet` {"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4"}

```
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
```
### `rulebook` {"section":"Resolve an ordinary battle"}

```
No section called "Resolve an ordinary battle". Call `rulebook` without arguments for the sections.
```
### `rulebook` {}

```
- GF9 Dune: core rules › The struggle for Arrakis (#begin)
- GF9 Dune: core rules › Read the board (#board)
- GF9 Dune: core rules › Prepare the components (#components)
- GF9 Dune: core rules › Prepare the components › Base card decks
- GF9 Dune: core rules › Choose the game before setup (#choose-game)
- GF9 Dune: core rules › Set up the game › Follow this order
- GF9 Dune: core rules › Starting positions and resources › Base factions
- GF9 Dune: core rules › Information, hands and discards (#information)
- GF9 Dune: core rules › The nine phases of a turn › Play in this order
- GF9 Dune: core rules › The nine phases of a turn › The nine phases of a turn, continued
- GF9 Dune: core rules › Turn one: place the storm (#first-storm)
- GF9 Dune: core rules › Turn one: place the storm › Later storm movement
- GF9 Dune: core rules › Storm losses and obstruction (#storm-effects)
- GF9 Dune: core rules › Storm losses and obstruction › Reveal a spice blow
- GF9 Dune: core rules › Sandworms and riding (#sandworms)
- GF9 Dune: core rules › Sandworms and riding › Resolve both piles
- GF9 Dune: core rules › Make or break alliances (#nexus)
- GF9 Dune: core rules › Helping an ally (#allied-payments)
- GF9 Dune: core rules › Helping an ally › Take CHOAM Charity
- GF9 Dune: core rules › Auction Treachery Cards › Run the auctions
- GF9 Dune: core rules › Revive forces (#revive-forces)
- GF9 Dune: core rules › Revive forces › Revive leaders
- GF9 Dune: core rules › Ship reserves to Arrakis (#shipment)
- GF9 Dune: core rules › Ship reserves to Arrakis › Normal shipment cost
- GF9 Dune: core rules › Move one group (#movement)
- GF9 Dune: core rules › Determine the battles (#battle-order)
- GF9 Dune: core rules › Determine the battles › Choose secretly
- GF9 Dune: core rules › Voice and battle information (#battle-information)
- GF9 Dune: core rules › Resolve an ordinary battle › Resolve the result
- GF9 Dune: core rules › Reveal a traitor (#traitors)
- GF9 Dune: core rules › Weapons and defenses › Base weapons and protection
- GF9 Dune: core rules › Weapons and defenses › Weapons and defenses, continued
- GF9 Dune: core rules › Support forces with spice | Advanced game (#advanced-battle)
- GF9 Dune: core rules › Support forces with spice | Advanced game › Advanced force values
- GF9 Dune: core rules › Support forces with spice | Advanced game › Support forces with spice, continued | Advanced game
- GF9 Dune: core rules › Collect spice (#collection)
- GF9 Dune: core rules › Mentat Pause and victory (#mentat)
- GF9 Dune: core rules › Deals and bribes | Advanced game (#deals)
- GF9 Dune: core rules › Use a Karama Card (#karama)
- GF9 Dune: core rules › Use a Karama Card › Other uses
- GF9 Dune: core rules › Karama against the base factions › One canceled use
- GF9 Dune: core rules › Karama against the base factions › Karama against the base factions, continued
- GF9 Dune: core rules › Special Karama powers | Advanced game (#special-karama)
- GF9 Dune: core rules › Special Karama powers | Advanced game › Base faction powers
- GF9 Dune: core rules › Atreides (#atreides)
- GF9 Dune: core rules › Atreides › Basic advantages
- GF9 Dune: core rules › Activate the Kwisatz Haderach | Advanced game (#kwisatz-haderach)
- GF9 Dune: core rules › Activate the Kwisatz Haderach | Advanced game › Bene Gesserit
- GF9 Dune: core rules › Bene Gesserit advisors and fighters | Advanced game (#advisors)
- GF9 Dune: core rules › Bene Gesserit advisors and fighters | Advanced game › Changing sides
- GF9 Dune: core rules › Bene Gesserit advisors and fighters | Advanced game › Bene Gesserit advisors and fighters, continued | Advanced game
- GF9 Dune: core rules › Emperor (#emperor)
- GF9 Dune: core rules › Fremen (#fremen)
- GF9 Dune: core rules › Advanced Fremen | Advanced game (#fremen-advanced)
- GF9 Dune: core rules › Harkonnen (#harkonnen)
- GF9 Dune: core rules › Spacing Guild (#spacing-guild)
- GF9 Dune: core rules › Spacing Guild › Choose one shipment type on your turn
- GF9 Dune: core rules › Spacing Guild › Spacing Guild, continued
- GF9 Dune: core rules › Base Treachery Cards (#card-reference)
- GF9 Dune: core rules › Base Treachery Cards › Base deck contents
- GF9 Dune: core rules › Base Treachery Cards › Base Treachery Cards, continued
- GF9 Dune: core rules › Worthless Cards and Cheap Heroes (#worthless-cheap-hero)
- GF9 Dune: core rules › Worthless Cards and Cheap Heroes › Truthtrance
- GF9 Dune: core rules › Family Atomics (#family-atomics)
- GF9 Dune: core rules › Movement, revival and weather cards › Special base cards
- GF9 Dune: core rules › Movement, revival and weather cards › Adding expansions
- GF9 Dune: core rules › Optional alliance arrangements (#alliance-variants)
- GF9 Dune: core rules › Optional alliance arrangements › Optional arrangements
- GF9 Dune: core rules › Sources and judgements (#sources-and-judgements)
- GF9 Dune: core rules › Sources and judgements › Source labels
- GF9 Dune: core rules › Sources and judgements, continued (#sources-and-judgements-2)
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
### `rulebook` {"section":"Choose secretly"}

```
## GF9 Dune: core rules › Determine the battles › Choose secretly
- Dial a number from zero up to the legal strength of your forces in the territory. In Basic play, each force is worth one and the winner loses that many force tokens. Advanced play uses spice support and special-force values.
- Include one available leader disc, or a Cheap Hero worth zero instead. If any leader or Cheap Hero can be used, you must include one.
- You may include one weapon, one defense, both or neither. A Worthless Card may fill either the weapon or defense place without an effect. You may play two Worthless Cards, one in each place.
- When both sides are ready, reveal the plans simultaneously.
If you have no usable leader or Cheap Hero, announce it. You still dial and battle, but cannot include Treachery Cards in the plan. Cards played outside the plan follow their own timing.
A living leader can fight several battles in one territory during a phase, but cannot fight in two different territories that phase. Leave surviving leader discs by the territory as reminders, then retrieve them when all battles are finished. A Cheap Hero is discarded after use even by a winner.
Sources: gf9-base-2019, p. 10; gf9-base-2019, p. 11; gf9-faq-2020-11, p. 8; revised-v2.3, p. 12.
```
### `rulebook` {"section":"Determine the battles (#battle-order)"}

```
No section called "Determine the battles (#battle-order)". Call `rulebook` without arguments for the sections.
```
### `rulebook` {"section":"Support forces with spice | Advanced game (#advanced-battle)"}

```
No section called "Support forces with spice | Advanced game (#advanced-battle)". Call `rulebook` without arguments for the sections.
```
### `rulebook` {"section":"Advanced force values"}

```
## GF9 Dune: core rules › Support forces with spice | Advanced game › Advanced force values
| Force | Without support | With one spice | Special rule |
| --- | --- | --- | --- |
| Ordinary force | 1/2 | 1 | Normal base-faction force |
| Sardaukar | 1 | 2 | Against Fremen use ordinary values |
| Fremen ordinary | 1 | 1 | Full strength without spice |
| Fedaykin | 2 | 2 | Full strength without spice |
| Force | Without support | With one spice | Special rule |
| --- | --- | --- | --- |
| Ixian Cyborg | 1 | 2 | See Ixian expansion |
| Ixian Suboid | 1/2 | 1/2 | Cannot be improved with spice |
```
### `rulebook` {"section":"Resolve the result"}

```
## GF9 Dune: core rules › Resolve an ordinary battle › Resolve the result
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides pay the support spice in their plans, win or lose, except a traitor-winning side keeps its committed spice. Taking leader rewards does not refund battle support.
Sources: gf9-base-2019, p. 10; gf9-base-2019, p. 11; gf9-base-2019, p. 13; gf9-faq-2020-11, p. 2; gf9-faq-2020-11, p. 8.
```
### `rulebook` {"section":"Reveal a traitor (#traitors)"}

```
No section called "Reveal a traitor (#traitors)". Call `rulebook` without arguments for the sections.
```
### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Seat 2 is ready.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Your Harkonnen Troop in off the board: -20.
T0 setup: Your House Harkonnen troops in off the board: +20.
T0 setup: House Harkonnen troops moved to Carthag.
T0 setup: Your House Harkonnen troops in off the board: -10.
T0 setup: Your House Harkonnen troops in Carthag: +10.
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
T1 Battle: 1 troop taken from House Harkonnen troops.
T1 Battle: Your House Harkonnen troops in Carthag: -1.
T1 Battle: Your House Harkonnen troop in Imperial basin: +1.
T1 Battle: House Harkonnen troop moved to Tueks.
T1 Battle: Your House Harkonnen troop in Imperial basin: -1.
T1 Battle: Your House Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from House Harkonnen troops.
T1 Battle: House Harkonnen troops moved to Arrakeen.
T1 Battle: Your House Harkonnen troops in Carthag: -5.
T1 Battle: Your House Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Emperor's Normal troop in off the board: -15.
T1 Battle: Emperor's Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Emperor's Emperor troops in off the board: -6.
T1 Battle: Emperor's Emperor troops in Arrakeen: +6.
```
### `memory` {"page":2}

```
Cards you know of outside your hand:
(none)
Log, page 2 of 3 (turn and phase, then what changed):
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to House Harkonnen.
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
T0 setup: Emperor's Normal troop in off the board: +15.
T0 setup: Emperor's Saudarkar in off the board: +5.
T0 setup: Your Harkonnen Troop in off the board: +20.
T0 setup: Fremen's Normal troop in off the board: +17.
T0 setup: Fremen's Fedaykin in off the board: +3.
T0 setup: Your spice reserve: 10 (was 0).
T0 setup: Tabletop traitors gathered below the Tleilaxu Tanks. Private hands are unchanged.
T0 setup: The deck was shuffled.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: One card was dealt to Emperor.
```
### `rulebook` {"section":"Determine the battles"}

```
## GF9 Dune: core rules › Determine the battles (#battle-order)
After everyone has shipped and moved, opposing forces in the same territory must fight until only one faction or no forces remain. Do not battle in Polar Sink, under the storm, or across the storm. Advanced Bene Gesserit advisors neither fight nor require a battle.
Starting with First Player, each faction becomes aggressor for all battles in which it is involved. The aggressor chooses which of its territories to resolve first and, with several enemies in one territory, which opponent to fight first. When its battles are finished, continue to the right.
All of a faction's forces in the territory participate as one side unless separated by the storm. You cannot withdraw just because a battle looks unfavorable. Choosing a zero dial is legal, but you still risk your leader, cards and all forces if you lose.
Sources: gf9-base-2019, p. 10; gf9-base-2019, p. 18.
```
### `rulebook` {"section":"Reveal a traitor"}

```
## GF9 Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, neither wins: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Sources: gf9-base-2019, p. 11; gf9-base-2019, p. 17; gf9-faq-2020-11, p. 2; gf9-faq-2020-11, p. 3.
```
### `rulebook` {"section":"Support forces with spice | Advanced game"}

```
## GF9 Dune: core rules › Support forces with spice | Advanced game (#advanced-battle)
An ordinary force contributes one-half strength without support, or one strength when supported with one spice. Secretly put the spice committed to support on your battle wheel. You cannot support forces using spice that is not yet spendable.
The dial is the total strength committed, not the number of tokens. Half points are legal. For example, three ordinary forces supported with one spice can contribute two strength: one supported force and two unsupported forces.
If you win, select losses whose strength matches the dial and whose support matches the spice committed. You may choose among several valid combinations; you are not required to remove a predetermined token for each spice.
```
### `rulebook` {"section":"Worthless Cards and Cheap Heroes"}

```
## GF9 Dune: core rules › Worthless Cards and Cheap Heroes (#worthless-cheap-hero)
A Worthless Card has no base effect. Play one instead of your weapon or defense, or two to fill both places, to get it out of your hand through battle. The loser discards it; a winner may discard or retain it. You cannot freely discard a Worthless Card outside an effect permitting it.
A Cheap Hero fills the leader position with zero strength. It permits weapon and defense play normally, and can be chosen instead of a living leader. If you have no usable leader but do have a Cheap Hero, you must play it. It cannot fill a weapon or defense place merely to discard it.
Always discard a Cheap Hero after its battle. Advanced Bene Gesserit may instead play Worthless Cards as Karama. CHOAM has separate expansion uses for specific Worthless Cards.
Sources: gf9-base-2019, p. 10; gf9-base-2019, p. 23; gf9-base-2019, p. 18; gf9-faq-2020-11, p. 8; revised-v2.3, p. 12.
```
### `command_help` {"kind":"battle-plan"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-plan"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"plan":{"type":"object","properties":{"mode":{"type":"string","enum":["max","custom"]},"troops":{"type":"array","items":{"type":"object","properties":{"faceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"undialed":{"type":"integer","minimum":0,"maximum":9007199254740991},"dialed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["faceId","undialed","dialed"],"additionalProperties":false}},"spice":{"type":"integer","minimum":0,"maximum":9007199254740991},"adjustment":{"type":"number"},"leaderIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"cardIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}}},"required":["mode","troops","spice","adjustment","leaderIds","cardIds"],"additionalProperties":false}},"required":["kind","battleId","plan"],"additionalProperties":false}
```
### `battle_plan` {"leader":"Hasimir Fenring","troops":[{"count":5}],"spice":5,"cards":[],"ready":true}

```
OK: Your plan in Arrakeen: leader Hasimir Fenring, no cards, 5 troops dialed, 5 spice; dial strength 5. Confirmed.
```
### `look` {}

```
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 5 spice.
Treachery cards held: Emperor 1, House Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Bashar [c916a67b-3ebd-48b1-b1e4-c9aac6c40540].
- Treachery cards: Mercenaries [07152c26-3621-4897-ba8a-7bbcc49a6245].
- Spice cards: none.
- Alliance card: Emperor alliance [85f95c5a-7702-4006-9a43-ba0d364128aa].
- Leaders in hand: Cpt. Aramsham [bc033eda-9870-4360-bab5-868acd5887a5], Caid [00afe257-71a5-46be-adc3-a19997888a97], Burseg [b62e9b1d-8c54-408e-b94d-75dcce6f4680], Bashar [8998dc89-f236-4075-a9bd-8772bfd6254d].
- Emperor troops: 15 in all: 9 in off the board [b1779752-0d34-4875-bf41-9dd338755801], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [a564c809-f91f-4c00-ab72-2d61cfe53490]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [aedcd1d9-5500-4de4-8ee8-37d0a429d287] shared: 41 × Treachery deck, face down
- [a7d99188-8eef-4483-b060-a77b47d7deb4] shared: 26 × Dreamrules Spice Deck, face down
- [9ae9b021-2196-4e70-8166-e84104ec413b] shared: 4 × Supplies! cache, face down
- [c5b881d3-8b3c-4565-aad3-24494b8d744b] shared: 1 × Water Stealing
- [6aaac8b6-c416-41fe-840b-0e4a0021fe9a] shared: 1 × Heighliners
- [e1fd399d-e71c-4205-aa26-ae02c0ae6975] shared: 1 × Tleilaxu Tanks
- [55fd3a45-d800-4cc8-aff7-c0742f5de7d7] shared: 1 × Spice Production
- [b3d28f0b-cc16-4e35-b54e-f9f68d3dad7b] shared: 1 × Imperial Supplies
- [0ca6c1d1-d43a-4c18-9191-3813d967394c] shared: 1 × Spice Collection
- [e46cc3e8-5abf-4034-9359-7ef96f3b8a8d] shared: 1 × Customs
- [849ad1cd-6e2c-47a1-bc48-cf61030a3162] shared: 9 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"925a384f-85d7-4c4a-98aa-3d80dbcf0c77","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":5,"adjustment":0,"leaderIds":["e331678b-62b6-4dcd-a1b3-9711aa266c2b"],"cardIds":[],"strength":5,"pieces":[{"id":"e331678b-62b6-4dcd-a1b3-9711aa266c2b","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"e7ce52da-5b61-4915-a616-9a9ab1a1ba63","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-99379111de18672b9ce2d17e098856767d789194dd6c97d3a0c623d04f682371","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- House Harkonnen troops moved to Arrakeen.
- 5 troops taken from House Harkonnen troops.
- House Harkonnen troop moved to Tueks.
- 1 troop taken from House Harkonnen troops.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.

Recent chat:
[table] House Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
```
### `note` {"text":"Arrakeen T1: Fenring + 5 fully supported = 11, leaving 1 to hold. The wheel already took the 5 spice. Harkonnen need a survivor for their third stronghold. Wait for reveal and traitor calls before settling."}

```
Noted.
```
### `say` {"to":"table","text":"The Emperor’s plan for Arrakeen is sealed. Your move, Baron."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:47 Arrakeen T1: Fenring + 5 fully supported = 11, leaving 1 to hold. The wheel already took the 5 spice. Harkonnen need a survivor for their third stronghold. Wait for reveal and traitor calls before settling.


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
- Traitor card (Bashar): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
Why you were woken:
- Sam wrote (table): "Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds."
Your private notes:
- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(5 earlier changes; `look log` has them)
Your House Harkonnen troops in Carthag: -1.
Your House Harkonnen troop in Imperial basin: +1.
House Harkonnen troop moved to Tueks.
Your House Harkonnen troop in Imperial basin: -1.
Your House Harkonnen troop in Tueks: +1.
5 troops taken from House Harkonnen troops.
House Harkonnen troops moved to Arrakeen.
Your House Harkonnen troops in Carthag: -5.
Your House Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Emperor's Normal troop in off the board: -15.
Emperor's Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Emperor's Emperor troops in off the board: -6.
Emperor's Emperor troops in Arrakeen: +6.
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, House Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [c916a67b-3ebd-48b1-b1e4-c9aac6c40540].
- Treachery cards: Mercenaries [07152c26-3621-4897-ba8a-7bbcc49a6245].
- Spice cards: none.
- Alliance card: Emperor alliance [85f95c5a-7702-4006-9a43-ba0d364128aa].
- Leaders in hand: Hasimir Fenring [e331678b-62b6-4dcd-a1b3-9711aa266c2b], Cpt. Aramsham [bc033eda-9870-4360-bab5-868acd5887a5], Caid [00afe257-71a5-46be-adc3-a19997888a97], Burseg [b62e9b1d-8c54-408e-b94d-75dcce6f4680], Bashar [8998dc89-f236-4075-a9bd-8772bfd6254d].
- Emperor troops: 15 in all: 9 in off the board [b1779752-0d34-4875-bf41-9dd338755801], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [a564c809-f91f-4c00-ab72-2d61cfe53490]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [aedcd1d9-5500-4de4-8ee8-37d0a429d287] shared: 41 × Treachery deck, face down
- [a7d99188-8eef-4483-b060-a77b47d7deb4] shared: 26 × Dreamrules Spice Deck, face down
- [9ae9b021-2196-4e70-8166-e84104ec413b] shared: 4 × Supplies! cache, face down
- [c5b881d3-8b3c-4565-aad3-24494b8d744b] shared: 1 × Water Stealing
- [6aaac8b6-c416-41fe-840b-0e4a0021fe9a] shared: 1 × Heighliners
- [e1fd399d-e71c-4205-aa26-ae02c0ae6975] shared: 1 × Tleilaxu Tanks
- [55fd3a45-d800-4cc8-aff7-c0742f5de7d7] shared: 1 × Spice Production
- [b3d28f0b-cc16-4e35-b54e-f9f68d3dad7b] shared: 1 × Imperial Supplies
- [0ca6c1d1-d43a-4c18-9191-3813d967394c] shared: 1 × Spice Collection
- [e46cc3e8-5abf-4034-9359-7ef96f3b8a8d] shared: 1 × Customs
- [849ad1cd-6e2c-47a1-bc48-cf61030a3162] shared: 9 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"925a384f-85d7-4c4a-98aa-3d80dbcf0c77","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] House Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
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
- Traitor card (Bashar): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
Why you were woken:
- The game: A battle in Arrakeen against House Harkonnen: plan it.
Your private notes:
- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:47 Arrakeen T1: Fenring + 5 fully supported = 11, leaving 1 to hold. The wheel already took the 5 spice. Harkonnen need a survivor for their third stronghold. Wait for reveal and traitor calls before settling.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 5 (was 10).
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 5 spice.
Treachery cards held: Emperor 1, House Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Bashar [c916a67b-3ebd-48b1-b1e4-c9aac6c40540].
- Treachery cards: Mercenaries [07152c26-3621-4897-ba8a-7bbcc49a6245].
- Spice cards: none.
- Alliance card: Emperor alliance [85f95c5a-7702-4006-9a43-ba0d364128aa].
- Leaders in hand: Cpt. Aramsham [bc033eda-9870-4360-bab5-868acd5887a5], Caid [00afe257-71a5-46be-adc3-a19997888a97], Burseg [b62e9b1d-8c54-408e-b94d-75dcce6f4680], Bashar [8998dc89-f236-4075-a9bd-8772bfd6254d].
- Emperor troops: 15 in all: 9 in off the board [b1779752-0d34-4875-bf41-9dd338755801], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [a564c809-f91f-4c00-ab72-2d61cfe53490]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [aedcd1d9-5500-4de4-8ee8-37d0a429d287] shared: 41 × Treachery deck, face down
- [a7d99188-8eef-4483-b060-a77b47d7deb4] shared: 26 × Dreamrules Spice Deck, face down
- [9ae9b021-2196-4e70-8166-e84104ec413b] shared: 4 × Supplies! cache, face down
- [c5b881d3-8b3c-4565-aad3-24494b8d744b] shared: 1 × Water Stealing
- [6aaac8b6-c416-41fe-840b-0e4a0021fe9a] shared: 1 × Heighliners
- [e1fd399d-e71c-4205-aa26-ae02c0ae6975] shared: 1 × Tleilaxu Tanks
- [55fd3a45-d800-4cc8-aff7-c0742f5de7d7] shared: 1 × Spice Production
- [b3d28f0b-cc16-4e35-b54e-f9f68d3dad7b] shared: 1 × Imperial Supplies
- [0ca6c1d1-d43a-4c18-9191-3813d967394c] shared: 1 × Spice Collection
- [e46cc3e8-5abf-4034-9359-7ef96f3b8a8d] shared: 1 × Customs
- [849ad1cd-6e2c-47a1-bc48-cf61030a3162] shared: 9 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"925a384f-85d7-4c4a-98aa-3d80dbcf0c77","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":5,"adjustment":0,"leaderIds":["e331678b-62b6-4dcd-a1b3-9711aa266c2b"],"cardIds":[],"strength":5,"pieces":[{"id":"e331678b-62b6-4dcd-a1b3-9711aa266c2b","label":"Hasimir Fenring","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"e7ce52da-5b61-4915-a616-9a9ab1a1ba63","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.e445cf95-3067-4260-a962-fe5d29f63f53/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-99379111de18672b9ce2d17e098856767d789194dd6c97d3a0c623d04f682371","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] House Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Jules): The Emperor’s plan for Arrakeen is sealed. Your move, Baron.
```