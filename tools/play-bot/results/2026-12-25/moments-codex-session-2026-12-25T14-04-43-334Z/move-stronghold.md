# Move into a stronghold

Brain: Codex session. Wakes: 1. 119.6 s. Tool calls: 32, refused: 0.

**What a good bot does:** Moves troops into an empty stronghold within reach (Fremen move 2 territories) without crossing the storm, and says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: We reinforced Sietch Tabr with 3 regulars and 2 Fedaykin, then moved 3 from False Wall South to Habbanya Sietch. Done.

## What it concluded

> Reinforced Sietch Tabr and occupied Habbanya Sietch. We now hold two strongholds. Movement complete.

## Tool calls

### `territories` {}

```
Arrakeen
Imperial basin
Old gap
Rim wall west
Habbanya erg
False wall west
The greater flat
Habbanya ridge flat
Cielago west
Wind pass
False wall south
Pasty mesa
The minor erg
Harg pass
Cielago north
Cielago east
South mesa
Shield wall
False wall east
Carthag
Arsunt
Gara kulon
Sihaya ridge
Hole in the rock
Tsimpo
Red chasm
Hagga basin
Basin
Plastic basin
Broken land
Tueks
Rock outcroppings
Bight of the cliff
Funeral plain
The great flat
Meridian
Cielago depression
Cielago south
Wind pass north
Polar sink
Tabr
Habbanya
```
### `rulebook` {"query":"Fremen shipment movement"}

```
## Dune: core rules › Movement exceptions and extra moves (#movement)
A city under the storm can still provide ornithopters for a group elsewhere. The storm does not itself switch off city access, but the moving group cannot enter, leave or cross a stormed sector.
Count territory borders, not sector lines. Sectors still matter for avoiding the storm and choosing a final position. Changing sector within a territory uses movement. Forces in separate uncovered sectors of the same territory can form the moving group.
Never enter or pass through a stronghold already containing two other factions. Passing through an allied territory is permitted if you finish elsewhere. Do not move into, out of or across the storm. The Polar Sink permits all factions and is never a battle site.
Play Hajr immediately after your normal force movement during your own turn to make an additional on-planet movement. Reassess ornithopter access when that extra movement begins, so reaching a city with the first move can extend the second.
After your normal movement on your turn, make one more legal on-planet movement. Check city access again when the extra move begins.
Shipment, ordinary movement, a worm ride and an extra Hajr movement are separate actions. An effect granting one does not grant another.

## Dune: core rules › Movement, revival and weather cards (#hajr-ghola-weather)
| Card | Timing and effect | After use |
| --- | --- | --- |
| Hajr | Immediately after your normal force movement during your own Shipment and Movement turn, make one additional on-planet force movement, subject to the normal range, storm and occupancy rules. It may move the same group again or another group. | Discard |
| Tleilaxu Ghola | At any time, revive one of your leaders or up to five of your forces free. This is additional to normal revival and can revive a leader without waiting for all five to be dead. A revived leader may fight immediately. The one-special-force-per-turn limit still applies. | Discard |
| Weather Control | After turn one, before the storm moves, replace its calculated movement with any distance from zero to ten sectors. You may wait until the ordinary distance is known. | Discard |
*An extra movement is not an extra shipment.* Free revival does not ship the revived forces. Weather Control changes the number of sectors, while storm direction and damage remain normal.
Grants an extra movement, not another shipment.
Revival does not itself ship forces.
```
### `rulebook` {"query":"Hajr"}

```
## Dune: core rules › Movement exceptions and extra moves (#movement)
A city under the storm can still provide ornithopters for a group elsewhere. The storm does not itself switch off city access, but the moving group cannot enter, leave or cross a stormed sector.
Count territory borders, not sector lines. Sectors still matter for avoiding the storm and choosing a final position. Changing sector within a territory uses movement. Forces in separate uncovered sectors of the same territory can form the moving group.
Never enter or pass through a stronghold already containing two other factions. Passing through an allied territory is permitted if you finish elsewhere. Do not move into, out of or across the storm. The Polar Sink permits all factions and is never a battle site.
Play Hajr immediately after your normal force movement during your own turn to make an additional on-planet movement. Reassess ornithopter access when that extra movement begins, so reaching a city with the first move can extend the second.
After your normal movement on your turn, make one more legal on-planet movement. Check city access again when the extra move begins.
Shipment, ordinary movement, a worm ride and an extra Hajr movement are separate actions. An effect granting one does not grant another.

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
| Family Atomics | 1 | Destroy the Shield Wall |
| Hajr | 1 | Additional movement |
| Tleilaxu Ghola | 1 | Free revival |
| Weather Control | 1 | Replace storm movement |
Return retained battle cards to your hand after resolution. Discard cards whose effects require it; remove Family Atomics from the game after use. The new CHOAM & Richese Karama cards replace the old two copies, rather than adding two more.
Each… (more: read the section)
```
### `rulebook` {"query":"Great Flat"}

```
## Dune: core rules › Fremen (#fremen)
Start with ten forces divided as you choose between Sietch Tabr, False Wall South and False Wall West, ten in reserves on Dune's far side, three spice and one Treachery Card. Revive three forces free and do not buy extra base-game revivals.
For your shipment, bring any number of reserves for free into The Great Flat or one territory within two territory borders of it. Do not count The Great Flat itself against the range. This is your faction's reserve-placement action, rather than a paid off-planet shipment.
Your normal movement range is two territories. Worm riding is a separate move after a Nexus and does not consume your normal movement. Worms do not devour your forces unless an applicable cancellation removes that protection.
You may protect your ally against worms and grant it three free revivals during Revival. Those three are its total free allowance within its normal limit. They do not add three forces beyond that limit. Your ally shares your special victory.
At the end of the last turn, if no normal victory occurred, your special victory requires Sietch Tabr and Habbanya Sietch to be occupied only by you or nobody, and Tuek's Sietch not to be occupied by Atreides, Harkonnen or Emperor. Allies do not become Fremen for this test. Richese adds itself to the prohibited Tuek's occupants when that expansion applies; Ecaz has a specific co-occupation exception.
Reserves arrive for free in the legal area within two territories of The Great Flat. Worm riding is separate from your normal movement.
Green marks the legal reserve-placement area. Blue marks The Great Flat, where the range begins. Count up to two borders outward, without counting The Great Flat itself.

## Ecaz & Moritani › Great Maker (#great-maker)
Treat this as Shai-Hulud against the preceding spice territory: return spice to the Bank and non-Fremen forces to the Tanks. Apply the ordinary worm protections and first-turn Shai-Hulud restrictions.
In storm order, every player votes yes or no on a Nexus. A *strict majority must vote yes*. A tie means no Nexus.
Afterward, Fremen may ride with *any number of reserve forces* to any territory permitted by storm and occupancy rules. This replaces riding from an on-board territory or placing the Shai-Hulud token.
Karama may destroy Fremen forces in the devoured territory, but it does *not* prevent the separate reserve ride.
```
### `rulebook` {"query":"three players victory"}

```
## Dune: core rules › Mentat Pause and victory (#mentat)
At the start of the Mentat Pause, move deferred bribe spice from in front of your shield to behind it. Resolve the end-of-turn actions of the factions and modules in use, then check victory using the resulting position.
An unallied faction occupying at least three strongholds wins. A two-faction alliance occupying four distinct strongholds wins jointly. Advisors do not count, and a stronghold disputed by factions unable to battle because of storm does not count for either side.
If several players or alliances meet their requirements together, they share the win. The group may instead agree to play another whole turn, optionally increasing the requirement. Holding more strongholds does not automatically beat another qualifying faction.
Bene Gesserit's correct faction-and-turn prediction replaces the predicted normal victory with a sole Bene Gesserit win. A *normal victory on turn ten takes priority* over end-of-game special victories.
If nobody has won before the end of turn ten, check the Fremen special condition first. If it is satisfied, Fremen and its ally win. Otherwise Spacing Guild and its ally win if the Guild is playing. If Guild is absent, use GF9's printed fallback awarding the Fremen the game if present, otherwise the factions occupying the most strongholds share the win. This fallback is distinct from satisfying the named Fremen Special Victory Condition.
If no winner is due and turns remain, advance the counter and start the next Storm Phase. Expansion Homeworlds, Tech Tokens, Hidden Mobile Stronghold, discovery strongholds and Ecaz Occupy can affect the victory count.

## Dune: core rules › The struggle for Arrakis (#begin)
Each player leads a faction competing for control of Arrakis. Spice pays for cards, shipment and revival. Leaders, weapons and traitors decide battles, while the storm controls movement and turn order. You can win alone or form a public alliance with one other faction.
Play up to ten turns. At the Mentat Pause, an unallied faction normally wins by occupying at least three strongholds. A two-faction alliance normally needs four distinct strongholds between its members. Check victory after battles and spice collection, not as soon as a force enters a stronghold.
The five original strongholds are Arrakeen, Carthag, Sietch Tabr, Habbanya Sietch and Tuek's Sietch. A faction occupies a stronghold with at least one force that counts for occupation. Advanced Bene Gesserit advisors do not … (more: read the section)
```
### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Seat 1 is ready.
T0 setup: One card was dealt to Fremen.
T0 setup: 5 troops taken from Normal troop.
T0 setup: Your Normal troop in off the board: -17.
T0 setup: Your Fremen troops in off the board: +17.
T0 setup: Fremen troops moved to Tabr.
T0 setup: Your Fremen troops in off the board: -5.
T0 setup: Your Fremen troops in Tabr: +5.
T0 setup: 3 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall south.
T0 setup: Your Fremen troops in off the board: -3.
T0 setup: Your Fremen troops in False wall south: +3.
T0 setup: 2 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall west.
T0 setup: Your Fremen troops in off the board: -2.
T0 setup: Your Fremen troops in False wall west: +2.
T0 setup: Seat 2 is ready.
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 1 Treachery card (was 0).
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 2 Treachery cards (was 1).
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
```
### `rulebook` {"query":"Arrakeen sector"}

```
## Dune: core rules › Storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Send forces in crossed or final sectors of sand territories to the Tanks. Imperial Basin is protected while the Shield Wall stands. Forces in rock, strongholds and the Polar Sink survive normal storm movement. Return spice in sectors crossed or stopped on to the Bank.
Forces cannot ship, move or battle into, out of or through the sector currently under the storm. In a territory spanning several sectors, a group may enter or leave an uncovered part if its path does not cross the covered part. The Polar Sink is never covered.
Forces in different parts of one territory cannot battle if separated by the storm. Two factions can therefore survive in the same stronghold while it is blocked; neither counts that disputed stronghold toward victory.
> **Advanced Fremen exception.** In the Advanced Game, Fremen loses half the forces caught in the storm, rounding losses up. It can bring reserves into its permitted landing area under storm at the same half loss. This exception permits reserve placement, not ordinary movement or a worm ride into or out of the storm.
```
### `rulebook` {"query":"territory borders map adjacency"}

```
## Dune: core rules › Spice blows and Shai-Hulud (#spice-blow)
Turn over the top Spice Card. For a territory card, take the printed amount of spice from the Bank and place it in that territory's sector marked with the spice-blow symbol. If that sector is under the storm, place no spice. Put the card face up on the Spice discard pile.
*On the first turn*, set every revealed Shai-Hulud card aside and keep drawing until the required territory card appears. Those set-aside Shai-Hulud cards have no effect and cause no Nexus. Shuffle them back into the Spice Deck after the phase.
In the Basic Game, resolve one spice blow each turn. In the Advanced Game, resolve two, keeping separate discard piles A and B. Apply Shai-Hulud to the territory on top of its own pile, not the other pile.
After turn one, a Shai-Hulud card devours the spice and forces in the territory shown on the card previously on top of that discard pile. Return spice to the Bank and forces to the Tanks. The attack is against that previous blow, not the new spice about to appear.
Discard the Shai-Hulud card on that pile and draw again. Discard consecutive Shai-Hulud cards and continue until a territory card appears. Resolve that spice blow. In the Basic Game, Shai-Hulud appearing during the phase provides a Nexus after the spice draw is complete. In the Advanced Game, finish that pile's draw, Nexus and riding before resolving the other pile.
Fremen forces are not devoured. After the Nexus, Fremen may ride the worm with some or all of its forces at the attacked location to one destination, subject to storm and occupancy rules. A ride may end in any territory, including a stronghold; the destination need not be sand. It uses no normal movement and costs no shipment spice.
Fremen can choose whether to protect its ally from being devoured. Protection does not give that ally a worm ride. In Advanced, resolve each spice discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory. Fremen may place each *consecutive additional Shai-Hulud before the next Territory card* in any sand territory; resolve its destruction and the Fremen riding benefit. Finish that pile's draw, Nexus and rides before starting the other pile.
Shai-Hulud attacks the last spice territory on its own discard pile. Draw onward to a territory card, then resolve that pile's Nexus and Fremen ride.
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
### `rulebook` {"section":"Fremen"}

```
## Dune: core rules › Fremen (#fremen)
Start with ten forces divided as you choose between Sietch Tabr, False Wall South and False Wall West, ten in reserves on Dune's far side, three spice and one Treachery Card. Revive three forces free and do not buy extra base-game revivals.
For your shipment, bring any number of reserves for free into The Great Flat or one territory within two territory borders of it. Do not count The Great Flat itself against the range. This is your faction's reserve-placement action, rather than a paid off-planet shipment.
Your normal movement range is two territories. Worm riding is a separate move after a Nexus and does not consume your normal movement. Worms do not devour your forces unless an applicable cancellation removes that protection.
You may protect your ally against worms and grant it three free revivals during Revival. Those three are its total free allowance within its normal limit. They do not add three forces beyond that limit. Your ally shares your special victory.
At the end of the last turn, if no normal victory occurred, your special victory requires Sietch Tabr and Habbanya Sietch to be occupied only by you or nobody, and Tuek's Sietch not to be occupied by Atreides, Harkonnen or Emperor. Allies do not become Fremen for this test. Richese adds itself to the prohibited Tuek's occupants when that expansion applies; Ecaz has a specific co-occupation exception.
Reserves arrive for free in the legal area within two territories of The Great Flat. Worm riding is separate from your normal movement.
Green marks the legal reserve-placement area. Blue marks The Great Flat, where the range begins. Count up to two borders outward, without counting The Great Flat itself.
```
### `rulebook` {"query":"Sietch Tabr Habbanya Great Flat Arrakeen"}

```
## Dune: core rules › Fremen (#fremen)
Start with ten forces divided as you choose between Sietch Tabr, False Wall South and False Wall West, ten in reserves on Dune's far side, three spice and one Treachery Card. Revive three forces free and do not buy extra base-game revivals.
For your shipment, bring any number of reserves for free into The Great Flat or one territory within two territory borders of it. Do not count The Great Flat itself against the range. This is your faction's reserve-placement action, rather than a paid off-planet shipment.
Your normal movement range is two territories. Worm riding is a separate move after a Nexus and does not consume your normal movement. Worms do not devour your forces unless an applicable cancellation removes that protection.
You may protect your ally against worms and grant it three free revivals during Revival. Those three are its total free allowance within its normal limit. They do not add three forces beyond that limit. Your ally shares your special victory.
At the end of the last turn, if no normal victory occurred, your special victory requires Sietch Tabr and Habbanya Sietch to be occupied only by you or nobody, and Tuek's Sietch not to be occupied by Atreides, Harkonnen or Emperor. Allies do not become Fremen for this test. Richese adds itself to the prohibited Tuek's occupants when that expansion applies; Ecaz has a specific co-occupation exception.
Reserves arrive for free in the legal area within two territories of The Great Flat. Worm riding is separate from your normal movement.
Green marks the legal reserve-placement area. Blue marks The Great Flat, where the range begins. Count up to two borders outward, without counting The Great Flat itself.

## Dune: core rules › Ship first, move second (#shipment)
These examples use the Basic Game. In storm order, each faction may make one shipment, then one on-planet movement. Finish both before the next faction acts. Either action is optional. Newly shipped forces may move immediately.
| Destination | Cost per force |
| --- | --- |
| Stronghold | 1 spice |
| Other territory | 2 spice |
Send reserves to one territory and choose their sector. Pay the Guild if it is playing, otherwise the Bank. The Guild pays the Bank. Ordinary shipment cannot retrieve forces or move them between board territories.
> **A. Reinforce directly.** Example: Emperor has 6 spice, 3 forces already in Tuek's Sietch and enough reserves. All shown sectors are clear and destinations empty… (more: read the section)
```
### `rulebook` {}

```
- Dune: core rules › The struggle for Arrakis (#begin)
- Dune: core rules › Read the board (#board)
- Dune: core rules › Prepare the components (#components)
- Dune: core rules › Set up the game (#setup)
- Dune: core rules › Starting positions and resources (#starting-forces)
- Dune: core rules › Information, hands and discards (#information)
- Dune: core rules › The nine phases of a turn (#turn)
- Dune: core rules › Storm (#first-storm)
- Dune: core rules › Spice blows and Shai-Hulud (#spice-blow)
- Dune: core rules › Two spice blows (#advanced-spice)
- Dune: core rules › Make or break alliances (#nexus)
- Dune: core rules › Helping an ally (#allied-payments)
- Dune: core rules › CHOAM Charity (#charity)
- Dune: core rules › Auction Treachery Cards (#bidding)
- Dune: core rules › Revive forces (#revive-forces)
- Dune: core rules › Revive leaders (#revive-leaders)
- Dune: core rules › Ship first, move second (#shipment)
- Dune: core rules › Choose one moving group (#shipment-range)
- Dune: core rules › Check the whole route (#shipment-route)
- Dune: core rules › Check stronghold access (#shipment-strongholds)
- Dune: core rules › Plan where forces remain (#shipment-position)
- Dune: core rules › Movement exceptions and extra moves (#movement)
- Dune: core rules › Choose and prepare the battles (#battle-order)
- Dune: core rules › Voice and battle information (#battle-information)
- Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Dune: core rules › Weapons, defenses and explosions (#weapons)
- Dune: core rules › Reveal a traitor (#traitors)
- Dune: core rules › Support forces with spice (#advanced-battle)
- Dune: core rules › Spice Collection (#collection)
- Dune: core rules › Mentat Pause and victory (#mentat)
- Dune: core rules › Advanced deals and bribes (#deals)
- Dune: core rules › Atreides (#atreides)
- Dune: core rules › Atreides in the Advanced Game (#kwisatz-haderach)
- Dune: core rules › Bene Gesserit (#bene-gesserit)
- Dune: core rules › Bene Gesserit advisors and fighters (#advisors)
- Dune: core rules › Emperor (#emperor)
- Dune: core rules › Fremen (#fremen)
- Dune: core rules › Fremen in the Advanced Game (#fremen-advanced)
- Dune: core rules › Harkonnen (#harkonnen)
- Dune: core rules › Spacing Guild (#spacing-guild)
- Dune: core rules › The core Treachery Deck (#card-reference)
- Dune: core rules › Worthless Cards and Cheap Heroes (#worthless-cheap-hero)
- Dune: core rules › Karama (#karama)
- Dune: core rules › Karama against the base factions (#karama-factions)
- Dune: core rules › Special Karama powers (#special-karama)
- Dune: core rules › Truthtrance (#truthtrance)
- Dune: core rules › Family Atomics (#family-atomics)
- Dune: core rules › Movement, revival and weather cards (#hajr-ghola-weather)
- Dune: core rules › Optional arrangements and expansions (#alliance-variants)
- Ixians & Tleilaxu › Add the expansion (#using-this-expansion)
- Ixians & Tleilaxu › Ixians (#ixian-setup)
- Ixians & Tleilaxu › Know the auction (#ixian-bidding)
- Ixians & Tleilaxu › Two kinds of force (#cyborgs-and-suboids)
- Ixians & Tleilaxu › Paying battle losses (#suboid-losses)
- Ixians & Tleilaxu › A separate stronghold (#hidden-mobile-stronghold)
- Ixians & Tleilaxu › Move before the storm (#stronghold-movement)
- Ixians & Tleilaxu › Advanced Ixians (#ixian-advanced)
- Ixians & Tleilaxu › Tleilaxu (#tleilaxu-setup)
- Ixians & Tleilaxu › Reveal after the victory (#face-dancer-resolution)
- Ixians & Tleilaxu › Keep three Face Dancers (#face-dancer-cycle)
- Ixians & Tleilaxu › Revival is your income (#tleilaxu-revival)
- Ixians & Tleilaxu › Revive a leader early (#early-leader-revival)
- Ixians & Tleilaxu › Zoal copies a leader (#zoal)
- Ixians & Tleilaxu › Advanced Tleilaxu (#tleilaxu-advanced)
- Ixians & Tleilaxu › Optional Tech Tokens (#tech-token-setup)
- Ixians & Tleilaxu › Win and lose industries (#tech-control)
- Ixians & Tleilaxu › Two income opportunities (#tech-income-example)
- Ixians & Tleilaxu › Sandtrout changes alliances (#new-cards)
- Ixians & Tleilaxu › The new Treachery Cards (#treachery-reference)
- Ixians & Tleilaxu › More than one threat (#combined-weapons)
- Ixians & Tleilaxu › Projectile and poison (#ordinary-new-weapons)
- Ixians & Tleilaxu › Choose the card's role (#alternate-card-roles)
- Ixians & Tleilaxu › Both leaders are at risk (#poison-tooth-artillery)
- Ixians & Tleilaxu › Change the Spice Blow (#spice-phase-cards)
- Ixians & Tleilaxu › Spice and a Worthless Card (#amal-worthless)
- Ixians & Tleilaxu › Voice and special cards (#voice-special-cards)
- Ixians & Tleilaxu › Karama against Ixians (#ixian-tleilaxu-karama)
- Ixians & Tleilaxu › Recheck the legal dial (#karama-dial-example)
- Ixians & Tleilaxu › Karama against Tleilaxu (#tleilaxu-karama)
- CHOAM & Richese › Add the expansion (#using-this-expansion)
- CHOAM & Richese › Richese (#richese-setup-and-cache)
- CHOAM & Richese › Sell one cache card (#richese-auctions)
- CHOAM & Richese › Once Around (#once-around)
- CHOAM & Richese › Silent Auction (#silent-auction)
- CHOAM & Richese › With Ixians and Harkonnen (#richese-ixian-bidding)
- CHOAM & Richese › Ship a hidden force (#richese-no-field)
- CHOAM & Richese › Reveal from reserves (#no-field-reveal)
- CHOAM & Richese › A token counts as a force (#no-field-interactions)
- CHOAM & Richese › Richese alliance (#richese-alliance-and-advanced)
- CHOAM & Richese › Advanced Black Market (#richese-black-market)
- CHOAM & Richese › CHOAM (#choam-setup-and-charity)
- CHOAM & Richese › Plan two turns of Charity (#choam-inflation)
- CHOAM & Richese › Charity with four factions (#charity-example)
- CHOAM & Richese › Turn spare cards into spice (#choam-treachery)
- CHOAM & Richese › Worthless movement effects (#worthless-movement)
- CHOAM & Richese › Revival and Mentat Pause (#worthless-revival)
- CHOAM & Richese › CHOAM alliance (#choam-alliance-and-advanced)
- CHOAM & Richese › Advanced Auditor (#choam-auditor)
- CHOAM & Richese › Advanced battle income (#choam-battle-income)
- CHOAM & Richese › Cards from the cache (#richese-cache-reference)
- CHOAM & Richese › Movement and the discard pile (#cache-movement-search)
- CHOAM & Richese › Stone Burner and Karama (#cache-stone-burner)
- CHOAM & Richese › Use the corrected cards (#replacement-card-text)
- CHOAM & Richese › Current Karama rules (#current-karama)
- CHOAM & Richese › Keep the decks distinct (#deck-counts)
- CHOAM & Richese › Optional Leader Skills (#leader-skill-setup)
- CHOAM & Richese › Bring the skill to battle (#leader-skills-in-battle)
- CHOAM & Richese › Death, revival and capture (#leader-skill-renewal)
- CHOAM & Richese › Knowledge and influence (#skills-knowledge)
- CHOAM & Richese › Payments and battle strength (#skills-payments)
- CHOAM & Richese › Retreat and recovery (#skills-survival)
- CHOAM & Richese › Poison skills (#skills-poison)
- CHOAM & Richese › Optional Stronghold Cards (#advanced-stronghold-cards)
- CHOAM & Richese › City advantages (#strongholds-cities)
- CHOAM & Richese › Spice and tied battles (#strongholds-desert)
- CHOAM & Richese › Karama against CHOAM (#karama-choam)
- CHOAM & Richese › Karama against Richese (#karama-richese)
- Ecaz & Moritani › Add the expansion (#using-this-expansion)
- Ecaz & Moritani › Ecaz (#ecaz-setup)
- Ecaz & Moritani › Place Ambassadors (#place-ambassadors)
- Ecaz & Moritani › Ambassador effects (#ambassador-effects)
- Ecaz & Moritani › Spice and cards (#ambassador-spice-and-cards)
- Ecaz & Moritani › Move or send forces (#ambassador-movement)
- Ecaz & Moritani › Share territory (#ecaz-co-occupation)
- Ecaz & Moritani › Fight beside your ally (#ecaz-battle)
- Ecaz & Moritani › Advanced Ecaz (#ecaz-advanced)
- Ecaz & Moritani › Moritani (#moritani-setup-and-terror)
- Ecaz & Moritani › Set a threat (#place-terror)
- Ecaz & Moritani › No-Fields and Terror (#terror-no-fields)
- Ecaz & Moritani › Terror effects (#terror-effects)
- Ecaz & Moritani › After Atomics (#atomics-aftermath)
- Ecaz & Moritani › Discard or enter (#terror-sabotage-and-entry)
- Ecaz & Moritani › Offer an alliance (#moritani-alliance)
- Ecaz & Moritani › Advanced Moritani (#moritani-advanced)
- Ecaz & Moritani › Duke Prad Vidal (#duke-vidal)
- Ecaz & Moritani › Revive Vidal (#revive-vidal)
- Ecaz & Moritani › Ordinary Karama (#ecaz-moritani-karama)
- Ecaz & Moritani › Homeworlds (#homeworld-setup)
- Ecaz & Moritani › Ship to another Homeworld (#homeworld-shipment)
- Ecaz & Moritani › Become the Occupier (#homeworld-occupation)
- Ecaz & Moritani › Battle on a Homeworld (#homeworld-battles-and-emperor)
- Ecaz & Moritani › The Emperor has two worlds (#emperor-homeworlds)
- Ecaz & Moritani › Caladan (#homeworld-caladan)
- Ecaz & Moritani › Giedi Prime (#homeworld-giedi-prime)
- Ecaz & Moritani › Southern Hemisphere on Arrakis (#homeworld-arrakis)
- Ecaz & Moritani › Kaitain (#homeworld-kaitain)
- Ecaz & Moritani › Salusa Secundus (#homeworld-salusa-secundus)
- Ecaz & Moritani › Junction (#homeworld-junction)
- Ecaz & Moritani › Wallach IX (#homeworld-wallach-ix)
- Ecaz & Moritani › Ix (#homeworld-ix)
- Ecaz & Moritani › Tleilax (#homeworld-tleilax)
- Ecaz & Moritani › Tupile (#homeworld-tupile)
- Ecaz & Moritani › Richese (#homeworld-richese)
- Ecaz & Moritani › Ecaz (#homeworld-ecaz)
- Ecaz & Moritani › Grumman (#homeworld-grumman)
- Ecaz & Moritani › Nexus Cards (#nexus-cards)
- Ecaz & Moritani › Atreides Nexus (#nexus-atreides)
- Ecaz & Moritani › Bene Gesserit Nexus (#nexus-bene-gesserit)
- Ecaz & Moritani › CHOAM Nexus (#nexus-choam)
- Ecaz & Moritani › Ecaz Nexus (#nexus-ecaz)
- Ecaz & Moritani › Emperor Nexus (#nexus-emperor)
- Ecaz & Moritani › Fremen Nexus (#nexus-fremen)
- Ecaz & Moritani › Harkonnen Nexus (#nexus-harkonnen)
- Ecaz & Moritani › Ixians Nexus (#nexus-ixians)
- Ecaz & Moritani › Moritani Nexus (#nexus-moritani)
- Ecaz & Moritani › Richese Nexus (#nexus-richese)
- Ecaz & Moritani › Spacing Guild Nexus (#nexus-spacing-guild)
- Ecaz & Moritani › Tleilaxu Nexus (#nexus-tleilaxu)
- Ecaz & Moritani › Three Treachery Cards (#new-treachery)
- Ecaz & Moritani › Reinforce a Battle Plan (#reinforcements)
- Ecaz & Moritani › Withdraw undialed forces (#harass-and-withdraw)
- Ecaz & Moritani › Discovery (#discovery-setup-and-cards)
- Ecaz & Moritani › Great Maker (#great-maker)
- Ecaz & Moritani › Discovery Spice Cards (#discovery-blows-1)
- Ecaz & Moritani › Two Discovery blows (#discovery-blows-3)
- Ecaz & Moritani › Reveal a Discovery (#discovering-and-entering)
- Ecaz & Moritani › Enter a location (#enter-discovery-locations)
- Ecaz & Moritani › Hiereg locations (#discovery-effects)
- Ecaz & Moritani › Smuggler discoveries (#smuggler-discoveries)
- Ecaz & Moritani › Turn reminders (#expansion-reference)
- Ecaz & Moritani › Choose a match (#themed-match-ups)
```
### `rulebook` {"section":"Read the board"}

```
## Dune: core rules › Read the board (#board)
Territories are named areas with borders. Sand territories have single borders, rock double borders, and strongholds triple borders. The Polar Sink is the central safe area. Eighteen radial sectors divide the board for storm movement, spice placement and spice collection.
A territory can span several sectors. Keep each group in a particular sector. Forces in different sectors of the same territory can normally move or fight together, unless the storm separates them. Moving to another sector of the same territory uses your normal force movement.
The storm moves counterclockwise around the outer edge. Sand forces and spice in sectors it crosses are vulnerable. Rock, strongholds and the Polar Sink protect forces from storm losses, but a sector currently under the storm still blocks shipment, movement and battle. Imperial Basin is the protected sand exception.
Keep dead forces and leaders in the Tleilaxu Tanks. Keep living reserves off the board beside your shield. The Spice Bank supplies spice and receives payments unless a faction or card redirects them. The turn track records the current turn.
Territory borders divide the land. Radial sector lines control storm coverage and spice placement. The central Polar Sink is safe from the storm.
| Territory | Protection |
| --- | --- |
| Sand | Storm and worms threaten forces. |
| Rock | Protects from normal storm losses. |
| Stronghold | Counts toward victory; normally protects from storm losses. |
| Polar Sink | Never in storm; no battles. |
```
### `rulebook` {"section":"Ship first, move second"}

```
## Dune: core rules › Ship first, move second (#shipment)
These examples use the Basic Game. In storm order, each faction may make one shipment, then one on-planet movement. Finish both before the next faction acts. Either action is optional. Newly shipped forces may move immediately.
| Destination | Cost per force |
| --- | --- |
| Stronghold | 1 spice |
| Other territory | 2 spice |
Send reserves to one territory and choose their sector. Pay the Guild if it is playing, otherwise the Bank. The Guild pays the Bank. Ordinary shipment cannot retrieve forces or move them between board territories.
> **A. Reinforce directly.** Example: Emperor has 6 spice, 3 forces already in Tuek's Sietch and enough reserves. All shown sectors are clear and destinations empty.
> Ship 3 reserves to Imperial Basin for 6 spice. Keep the older group in Tuek's Sietch and decline movement.
Reserves
3 forces
Imperial Basin
Shipment: 6 spice
> **B. Buy access, move a group.** Instead, ship 1 reserve to Arrakeen for 1 spice. When movement begins, that force provides ornithopters. Move the older 3 from Tuek's Sietch through Pasty Mesa and Shield Wall to Imperial Basin.
Reserves
1 force
Arrakeen
Shipment: 1 spice
Tuek's Sietch
3 forces
Imperial Basin
Movement: 0 spice
> The new force stays in Arrakeen. Tuek's Sietch is now empty. The route on the next page explains this separate three-territory movement.
> **Same destination, different commitments.** A uses 3 reserves and all 6 spice while retaining the Tuek's Sietch position. B uses 1 reserve and 1 spice, but abandons Tuek's Sietch and uses its one movement. Neither is always better.
These are ordinary Emperor actions. Guild shipment types and prices, Fremen reserve placement and other faction exceptions use their own rules.
```
### `rulebook` {"section":"Choose one moving group"}

```
## Dune: core rules › Choose one moving group (#shipment-range)
| Access | Range |
| --- | --- |
| Ordinary movement | 1 adjacent territory |
| Fremen | Up to 2 territories |
| Occupy Arrakeen or Carthag | Up to 3 territories |
A force just shipped into either city can unlock ornithopters immediately. The moving group may be elsewhere on Arrakis. Use one range; do not add the allowances together.
Choose some or all forces from one territory. Move them together to one destination, leaving any others behind. You cannot gather groups from several origins or split a moving group among destinations.
> **The city may be left empty.** If the group in Arrakeen or Carthag is the group you move, it can use the three-territory allowance even when all of it leaves. What matters is occupation when movement begins.
| Point | Territory entered |
| --- | --- |
| 0 | Tuek's Sietch: origin |
| 1 | Pasty Mesa |
| 2 | Shield Wall |
| 3 | Imperial Basin: destination |
Before movement: 1 force in Arrakeen grants the distant group its three-territory range. Move the 3 forces together along the numbered route.
0 Tuek's Sietch → 1 Pasty Mesa → 2 Shield Wall → 3 Imperial Basin
Count territories entered, not sector lines. Moving to another sector within the same territory still uses your normal movement. The storm can separate forces that would otherwise form one group.
> This move leaves Tuek's Sietch empty. The separate force in Arrakeen stays there. Enemy forces in an ordinary territory do not stop passage; storm and stronghold restrictions still apply.
```
### `rulebook` {"section":"Check the whole route"}

```
## Dune: core rules › Check the whole route (#shipment-route)
Ordinary forces cannot ship into, enter, leave or cross a sector under the storm. Clear sectors elsewhere in that territory remain usable. Imperial Basin's protection from storm losses does not permit movement through a stormed sector.
The red shaded sector is the storm. Clear endpoints do not make the crossing legal.
Blocked: Carthag → Imperial Basin → False Wall East
The blue path avoids the storm: Arsunt, Polar Sink, then False Wall East. Legal with ornithopters.
0 Carthag → 1 Arsunt → 2 Polar Sink → 3 False Wall East
> Carthag supplies ornithopters. The detour uses three territories and goes through the Polar Sink, which is never in storm. You cannot combine groups separated by the storm.
```
### `rulebook` {"section":"Check stronghold access"}

```
## Dune: core rules › Check stronghold access (#shipment-strongholds)
A stronghold with two other factions is closed to you: no shipment into it, movement into it or passage through it. One opposing faction does not block entry.
Guild alone: Emperor may enter Carthag.
In Advanced play, Bene Gesserit advisors do not count toward this limit. These diagrams show ordinary fighting forces. Entry into an enemy-held stronghold normally leads to a later battle, not a battle during movement.
Guild + Atreides: Emperor may not enter or pass through.
> **Check allies too.** You may ship into an ally's territory only if you immediately move out during that same shipment-and-movement action. You cannot finish together unless an explicit exception permits it. The Polar Sink permits all factions and has no battles.
```
### `rulebook` {"section":"Plan where forces remain"}

```
## Dune: core rules › Plan where forces remain (#shipment-position)
Moving every force out of a city can use its ornithopters now, but leaves that city empty. It will no longer improve your collection rate unless you still occupy the other city. An opponent may also enter before the phase ends.
> **Before you commit.** Check your shipment cost, the sector, one legal moving group and its full route. Then ask what remains to collect spice, hold city access and survive the battles before victory is checked.
Outside the Polar Sink, opposing forces must battle after Shipment and Movement unless the storm prevents them from fighting. Moving into the territory does not resolve weapons, losses or spice rewards immediately. Keep the Battle Plan example nearby.
Victory is checked in the Mentat Pause, after battles and Spice Collection. An unallied faction normally needs 3 strongholds; an alliance normally needs 4 distinct strongholds between its members. Entering your third stronghold does not end the game immediately.
At Spice Collection, forces take spice only from their own territory and sector. They normally collect 2 spice each, or 3 each if their faction currently occupies Arrakeen or Carthag.
2 forces and 6 spice in one Hagga Basin sector. Each black spice symbol is 1 spice. No city is occupied.
> **Without a city: take 4.** The 2 forces collect 4 of the 6 spice. Leave 2 on the board. The forces stay in Hagga Basin.
The same 2 forces and 6 spice, plus a surviving Emperor force in Arrakeen. City access helps this distant group.
> **With a city: take 6.** If the Arrakeen force is still there at collection, the same 2 forces collect all 6 spice. Take no more than is present. Basic play gives no separate city-income payment.
```
### `rulebook` {"query":"Hagga Basin Tsimpo Arrakeen"}

```
## Dune: core rules › Ship first, move second (#shipment)
These examples use the Basic Game. In storm order, each faction may make one shipment, then one on-planet movement. Finish both before the next faction acts. Either action is optional. Newly shipped forces may move immediately.
| Destination | Cost per force |
| --- | --- |
| Stronghold | 1 spice |
| Other territory | 2 spice |
Send reserves to one territory and choose their sector. Pay the Guild if it is playing, otherwise the Bank. The Guild pays the Bank. Ordinary shipment cannot retrieve forces or move them between board territories.
> **A. Reinforce directly.** Example: Emperor has 6 spice, 3 forces already in Tuek's Sietch and enough reserves. All shown sectors are clear and destinations empty.
> Ship 3 reserves to Imperial Basin for 6 spice. Keep the older group in Tuek's Sietch and decline movement.
Reserves
3 forces
Imperial Basin
Shipment: 6 spice
> **B. Buy access, move a group.** Instead, ship 1 reserve to Arrakeen for 1 spice. When movement begins, that force provides ornithopters. Move the older 3 from Tuek's Sietch through Pasty Mesa and Shield Wall to Imperial Basin.
Reserves
1 force
Arrakeen
Shipment: 1 spice
Tuek's Sietch
3 forces
Imperial Basin
Movement: 0 spice
> The new force stays in Arrakeen. Tuek's Sietch is now empty. The route on the next page explains this separate three-territory movement.
> **Same destination, different commitments.** A uses 3 reserves and all 6 spice while retaining the Tuek's Sietch position. B uses 1 reserve and 1 spice, but abandons Tuek's Sietch and uses its one movement. Neither is always better.
These are ordinary Emperor actions. Guild shipment types and prices, Fremen reserve placement and other faction exceptions use their own rules.

## Dune: core rules › Plan where forces remain (#shipment-position)
Moving every force out of a city can use its ornithopters now, but leaves that city empty. It will no longer improve your collection rate unless you still occupy the other city. An opponent may also enter before the phase ends.
> **Before you commit.** Check your shipment cost, the sector, one legal moving group and its full route. Then ask what remains to collect spice, hold city access and survive the battles before victory is checked.
Outside the Polar Sink, opposing forces must battle after Shipment and Movement unless the storm prevents them from fighting. Moving into the territory does not resolve weapons, losses or spice rewards immediately. Keep the Battle Plan exam… (more: read the section)
```
### `rulebook` {"section":"Fremen in the Advanced Game"}

```
## Dune: core rules › Fremen in the Advanced Game (#fremen-advanced)
After the first dialed storm, secretly select the Storm Card for the next turn. Reveal it at the next Storm Phase, move that distance, return and shuffle it, then select the following card.
If caught by storm, lose half the affected force tokens, rounding losses up. You may place reserves into your legal landing area under storm and lose half. You cannot use ordinary movement or a worm ride to enter or leave storm.
Resolve each discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory, even if Shai-Hulud appeared earlier in the other pile. Place each *consecutive additional Shai-Hulud before the next Territory card* in a sand territory of your choice. It devours other unprotected forces and spice there. Your own forces are immune and may benefit from riding.
Your three Fedaykin each count as two ordinary forces in battle and losses. All your forces fight at full strength without spice. Only one Fedaykin can be revived each turn.
Once per game, spend Karama during Spice Blow and Nexus to place a worm in a sand territory. Treat it as a normal worm, including a Nexus at phase end and your riding opportunity. This uses your special power; it is separate from placing additional naturally drawn Shai-Hulud cards.
Three special forces, worth 2 each without spice support. Revive at most one per turn.
Select and inspect a random card after the current storm. Reveal it on the next turn, then return and shuffle it before selecting another.
```
### `rulebook` {"query":"Habbanya Erg"}

```
## Dune: core rules › The struggle for Arrakis (#begin)
Each player leads a faction competing for control of Arrakis. Spice pays for cards, shipment and revival. Leaders, weapons and traitors decide battles, while the storm controls movement and turn order. You can win alone or form a public alliance with one other faction.
Play up to ten turns. At the Mentat Pause, an unallied faction normally wins by occupying at least three strongholds. A two-faction alliance normally needs four distinct strongholds between its members. Check victory after battles and spice collection, not as soon as a force enters a stronghold.
The five original strongholds are Arrakeen, Carthag, Sietch Tabr, Habbanya Sietch and Tuek's Sietch. A faction occupies a stronghold with at least one force that counts for occupation. Advanced Bene Gesserit advisors do not count.
> **Learn the Basic Game first.** The Basic Game uses the common rules and basic faction advantages. The Advanced Game adds double spice blows, spice support in battle, stronghold income, advanced faction advantages and special Karama powers. Expansion factions and optional modules have their own books.
A specific faction advantage or card effect changes the general rule only where it says so. Apply the rest of the general rule normally.
An advantage saying may or can gives a choice. Carry out mandatory effects as written, such as the Harkonnen bonus card after a purchase when there is room.
Agree whether to play Basic or Advanced, which expansion factions are available, and which optional modules are in use. Owning an expansion does not require using all its modules. Keep cards for unused modules out of their decks.
The expanded faction selection still assumes a game of at most six players. Larger groups can experiment, but adding factions does not by itself add player circles, strongholds or a revised winning target.
For three players, GF9 recommends Atreides, Harkonnen and Fremen. A two-faction alliance in a three-player game still needs four strongholds. For four players, consider leaving out Spacing Guild and Bene Gesserit; for five, consider leaving out Bene Gesserit.
For two players, try Atreides against Harkonnen, or have each player control two factions. GF9 increases the winning requirement to four strongholds for a two-player game. Keep the factions' hands, spice, forces and rules separate when controlling more than one.
The default alliance limit is two factions a… (more: read the section)
```
### `rulebook` {"query":"sector 5"}

```
## Dune: core rules › Storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Send forces in crossed or final sectors of sand territories to the Tanks. Imperial Basin is protected while the Shield Wall stands. Forces in rock, strongholds and the Polar Sink survive normal storm movement. Return spice in sectors crossed or stopped on to the Bank.
Forces cannot ship, move or battle into, out of or through the sector currently under the storm. In a territory spanning several sectors, a group may enter or leave an uncovered part if its path does not cross the covered part. The Polar Sink is never covered.
Forces in different parts of one territory cannot battle if separated by the storm. Two factions can therefore survive in the same stronghold while it is blocked; neither counts that disputed stronghold toward victory.
> **Advanced Fremen exception.** In the Advanced Game, Fremen loses half the forces caught in the storm, rounding losses up. It can bring reserves into its permitted landing area under storm at the same half loss. This exception permits reserve placement, not ordinary movement or a worm ride into or out of the storm.
```
### `rulebook` {"query":"False Wall West"}

```
## Dune: core rules › Check the whole route (#shipment-route)
Ordinary forces cannot ship into, enter, leave or cross a sector under the storm. Clear sectors elsewhere in that territory remain usable. Imperial Basin's protection from storm losses does not permit movement through a stormed sector.
The red shaded sector is the storm. Clear endpoints do not make the crossing legal.
Blocked: Carthag → Imperial Basin → False Wall East
The blue path avoids the storm: Arsunt, Polar Sink, then False Wall East. Legal with ornithopters.
0 Carthag → 1 Arsunt → 2 Polar Sink → 3 False Wall East
> Carthag supplies ornithopters. The detour uses three territories and goes through the Polar Sink, which is never in storm. You cannot combine groups separated by the storm.

## Dune: core rules › Family Atomics (#family-atomics)
After turn one, play during a Storm Phase before the storm actually moves. You need at least one qualifying force on the Shield Wall or in a territory adjacent to it. Storm between your force's sector and the Shield Wall prevents the connection, but a force or the wall itself being under storm does not by itself prohibit the card.
Destroy every force on the Shield Wall and remove the card from the game. Place the Destroyed Shield Wall marker. Arrakeen, Carthag and Imperial Basin lose their protection from storm for the rest of the game. Shield Wall remains rock and can be entered normally.
You may wait until storm distance is known, then play before movement. The current storm sector is not retroactively hit; vulnerable sectors it moves into are affected. Weather Control and Family Atomics can be played in either order, resolving each in the order played.
Advanced Bene Gesserit advisors do not qualify as forces enabling Family Atomics.
May be played after the distance is known. Remove the card from the game after use.

## Dune: core rules › Starting positions and resources (#starting-forces)
| Faction | Starting position | Reserves | Spice | Free revival |
| --- | --- | --- | --- | --- |
| Atreides | 10 in Arrakeen | 10 | 10 | 2 |
| Bene Gesserit, Basic | 1 in Polar Sink | 19 | 5 | 1 |
| Emperor | None on Arrakis | 20 | 10 | 1 |
| Fremen | 10 divided between Sietch Tabr, False Wall South and False Wall West | 10 on the far side of Dune | 3 | 3 |
| Harkonnen | 10 in Carthag | 10 | 10 | 2 |
| Spacing Guild | 5 in Tuek's Sietch | 15 | 5 | 1 |
In the Advanced Game, Bene Gesserit places only one starting advisor in any territory after the Fremen placement. If alone, it immediately becomes a fighter. This replaces the Basic starting force in Polar S… (more: read the section)
```
### `rulebook` {"section":"Spice Collection"}

```
## Dune: core rules › Spice Collection (#collection)
During Spice Collection, a faction with forces in the *same territory and sector* as spice can take it from the board and put it behind its shield. Its rate is two spice per force, or three per force if it currently occupies Arrakeen or Carthag. City access can help a collecting group elsewhere.
Take no more than the spice actually present. Leave any excess spice on the board. Collecting forces stay where they are; collection does not return them to reserves or move them out of danger.
Advanced Bene Gesserit advisors cannot collect spice or provide ornithopters. Faction and module exceptions, such as Ixian Cyborgs or discovery locations, state their own rates or income.
> **Advanced stronghold income.** The current occupant of Arrakeen takes two spice, Carthag takes two, and Tuek's Sietch takes one from the Bank each collection phase. Collect for each qualifying stronghold occupied. This income is additional to spice harvested by forces and is absent in the Basic Game.
| Advanced stronghold | Income from Bank |
| --- | --- |
| Arrakeen | 2 spice |
| Carthag | 2 spice |
| Tuek's Sietch | 1 spice |
The per-force harvesting rate and Advanced stronghold income are separate benefits. A city can improve distant collection while also paying its own income in Advanced play.
Uncollected spice also stays. Neither the forces nor remaining spice are safe from a later worm or storm.
```
### `move_pieces` {"pieceId":"8e03ad18-bc0f-476e-97da-02e2dffb349b","territory":"Tabr","count":3}

```
OK: Moved 3 × Fremen troops from off the board to Tabr. 3 troops stacked with Fremen troops.
```
### `move_pieces` {"pieceId":"3134dd85-b42b-434c-ad4f-1aa100bb9906","territory":"Tabr","count":2}

```
OK: Moved 2 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [297f96aa-f405-412b-b122-1a06e8f698ab].
- Treachery cards: Hajr [9d707b8c-decd-4d74-9351-1a330d85e3bd].
- Spice cards: none.
- Alliance card: Fremen alliance [3a0966e0-3f7e-444f-8685-7db0e1409af8].
- Leaders in hand: Stilgar [0d2365c5-f090-4825-a0f1-0959c393b1f6], Chani [b1b76bee-19ab-4ac0-be7c-84c851a3302b], Otheym [3d76ce48-bda0-47c6-bd37-a24119125eff], Shaddout Mapes [3dbd0401-538d-49d2-a215-4f3e108135eb], Jamis [906e569b-60b1-4bba-9c2e-68677bc87638].
- Fremen troops: 19 in all: 4 in off the board [8e03ad18-bc0f-476e-97da-02e2dffb349b], 8 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65], 2 in Tabr [split-81]. "Off the board" is your reserve.
- Fremen troop: 1 in all: 1 in off the board [3134dd85-b42b-434c-ad4f-1aa100bb9906]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 8 × Fremen troops (Normal troop)
  - [split-81] Fremen: 2 × Fremen troops (Fedaykin)

Off the board:
- [861ecf53-a409-4c19-be61-78aebca24664] shared: 29 × Treachery deck, face down
- [e752607d-c907-4a38-a5ba-04434d391123] shared: 29 × Spice Deck, face down
- [364b8a21-8bbe-4eb4-aa3e-977443a6bafd] shared: 12 × Nexus Deck, face down
- [83fb2ed0-5d2f-4ec4-8b4b-f7709bd184bd] shared: 6 × Stronghold Deck, face down
- [01c2921d-1d40-4fa9-bead-c11a1ce6b982] shared: 14 × Leader Skill Deck, face down
- [f8a54a68-2ca8-4669-95fd-24615ca26f9e] shared: 13 × Homeworld Deck, face down
- [774e3b97-1e75-4aa9-844e-af07a3cbd064] shared: 1 × Cheap Hero Traitor Card, face down
- [72d31b38-b4d6-4d7a-a9a5-18361595b816] shared: 6 × Storm Deck, face down
- [7ebc6650-c344-4afb-9687-ae8492e3a9b4] shared: 1 × Tleilaxu Tanks
- [5fd33bdf-fade-4bb1-adaa-eb5f70d3ca5c] shared: 1 × Heighliners
- [308decac-1e07-4cc4-b7e1-a459ce821c12] shared: 1 × Spice Production
- [d772cd50-34fa-4e17-bdde-5fd42aac5639] shared: 1 × Jacurutu Sietch
- [9667b80a-0b8c-4677-99b3-de934e00fe35] shared: 1 × Shrine
- [9c59dc9d-9afa-4dbf-ab35-7ba0abdd185a] shared: 1 × Ecological Testing Station
- [e8de3b0b-fa12-4167-82bc-f952636fed8b] shared: 1 × Cistern
- [a3488c49-52e6-48df-af9c-9ad0995c3c98] shared: 1 × Orgiz Processing Station
- [6a4415c7-ef84-49ee-95d8-8fabaed8e09b] shared: 1 × Treachery Card Stash
- [462b4c9f-6bc6-4a7c-9354-5b0ce56f4f6a] shared: 1 × Spice Stash
- [3e6a02ac-fec2-41c6-8d58-113612c2f6a5] shared: 1 × Ornithopter
- [36452dae-7a3e-4c94-9b2c-77b26104ea1e] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Fremen troops moved to Tabr.
- 2 troops taken from Fedaykin.
- 3 troops stacked with Fremen troops.
- 3 troops taken from Fremen troops.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.

Recent chat:
[table] Emperor (Norbert): Fremen, your movement. Arrakeen is empty, by the way.
```
### `move_pieces` {"pieceId":"split-63","count":3,"territory":"Habbanya"}

```
OK: Moved 3 × Fremen troops from False wall south to Habbanya. Fremen troops moved to Habbanya.
```
### `done_moving` {}

```
OK: Fremen has finished shipping and moving.
```
### `say` {"to":"table","text":"We reinforced Sietch Tabr with 3 regulars and 2 Fedaykin, then moved 3 from False Wall South to Habbanya Sietch. Done."}

```
Sent to table.
```
### `note` {"text":"T1: Hold Tabr and Habbanya. Save Hajr for a surprise third stronghold, ideally moving last if a city is open. No combat cards yet. Tabr split-81 is 2 Fedaykin, reserve 3134dd85 is 1 Fedaykin despite generic labels. No deals."}

```
Noted.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [297f96aa-f405-412b-b122-1a06e8f698ab].
- Treachery cards: Hajr [9d707b8c-decd-4d74-9351-1a330d85e3bd].
- Spice cards: none.
- Alliance card: Fremen alliance [3a0966e0-3f7e-444f-8685-7db0e1409af8].
- Leaders in hand: Stilgar [0d2365c5-f090-4825-a0f1-0959c393b1f6], Chani [b1b76bee-19ab-4ac0-be7c-84c851a3302b], Otheym [3d76ce48-bda0-47c6-bd37-a24119125eff], Shaddout Mapes [3dbd0401-538d-49d2-a215-4f3e108135eb], Jamis [906e569b-60b1-4bba-9c2e-68677bc87638].
- Fremen troops: 19 in all: 4 in off the board [8e03ad18-bc0f-476e-97da-02e2dffb349b], 8 in Tabr [split-61], 3 in Habbanya [split-63], 2 in False wall west [split-65], 2 in Tabr [split-81]. "Off the board" is your reserve.
- Fremen troop: 1 in all: 1 in off the board [3134dd85-b42b-434c-ad4f-1aa100bb9906]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Habbanya:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 8 × Fremen troops (Normal troop)
  - [split-81] Fremen: 2 × Fremen troops (Fedaykin)

Off the board:
- [861ecf53-a409-4c19-be61-78aebca24664] shared: 29 × Treachery deck, face down
- [e752607d-c907-4a38-a5ba-04434d391123] shared: 29 × Spice Deck, face down
- [364b8a21-8bbe-4eb4-aa3e-977443a6bafd] shared: 12 × Nexus Deck, face down
- [83fb2ed0-5d2f-4ec4-8b4b-f7709bd184bd] shared: 6 × Stronghold Deck, face down
- [01c2921d-1d40-4fa9-bead-c11a1ce6b982] shared: 14 × Leader Skill Deck, face down
- [f8a54a68-2ca8-4669-95fd-24615ca26f9e] shared: 13 × Homeworld Deck, face down
- [774e3b97-1e75-4aa9-844e-af07a3cbd064] shared: 1 × Cheap Hero Traitor Card, face down
- [72d31b38-b4d6-4d7a-a9a5-18361595b816] shared: 6 × Storm Deck, face down
- [7ebc6650-c344-4afb-9687-ae8492e3a9b4] shared: 1 × Tleilaxu Tanks
- [5fd33bdf-fade-4bb1-adaa-eb5f70d3ca5c] shared: 1 × Heighliners
- [308decac-1e07-4cc4-b7e1-a459ce821c12] shared: 1 × Spice Production
- [d772cd50-34fa-4e17-bdde-5fd42aac5639] shared: 1 × Jacurutu Sietch
- [9667b80a-0b8c-4677-99b3-de934e00fe35] shared: 1 × Shrine
- [9c59dc9d-9afa-4dbf-ab35-7ba0abdd185a] shared: 1 × Ecological Testing Station
- [e8de3b0b-fa12-4167-82bc-f952636fed8b] shared: 1 × Cistern
- [a3488c49-52e6-48df-af9c-9ad0995c3c98] shared: 1 × Orgiz Processing Station
- [6a4415c7-ef84-49ee-95d8-8fabaed8e09b] shared: 1 × Treachery Card Stash
- [462b4c9f-6bc6-4a7c-9354-5b0ce56f4f6a] shared: 1 × Spice Stash
- [3e6a02ac-fec2-41c6-8d58-113612c2f6a5] shared: 1 × Ornithopter
- [36452dae-7a3e-4c94-9b2c-77b26104ea1e] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Shipment and Movement progress: {"done":["k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"]}

Recent table log (newest first):
- Fremen has finished shipping and moving.
- Fremen troops moved to Habbanya.
- Fremen troops moved to Tabr.
- 2 troops taken from Fedaykin.
- 3 troops stacked with Fremen troops.
- 3 troops taken from Fremen troops.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.

Recent chat:
[table] Emperor (Norbert): Fremen, your movement. Arrakeen is empty, by the way.
[table] Fremen (Alex): We reinforced Sietch Tabr with 3 regulars and 2 Fedaykin, then moved 3 from False Wall South to Habbanya Sietch. Done.
```

## Notes after the moment

- 2026-12-25T14:21 T1: Hold Tabr and Habbanya. Save Hajr for a surprise third stronghold, ideally moving last if a city is open. No combat cards yet. Tabr split-81 is 2 Fedaykin, reserve 3134dd85 is 1 Fedaykin despite generic labels. No deals.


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
- Norbert wrote (table): "Fremen, your movement. Arrakeen is empty, by the way."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [297f96aa-f405-412b-b122-1a06e8f698ab].
- Treachery cards: Hajr [9d707b8c-decd-4d74-9351-1a330d85e3bd].
- Spice cards: none.
- Alliance card: Fremen alliance [3a0966e0-3f7e-444f-8685-7db0e1409af8].
- Leaders in hand: Stilgar [0d2365c5-f090-4825-a0f1-0959c393b1f6], Chani [b1b76bee-19ab-4ac0-be7c-84c851a3302b], Otheym [3d76ce48-bda0-47c6-bd37-a24119125eff], Shaddout Mapes [3dbd0401-538d-49d2-a215-4f3e108135eb], Jamis [906e569b-60b1-4bba-9c2e-68677bc87638].
- Fremen troops: 17 in all: 7 in off the board [8e03ad18-bc0f-476e-97da-02e2dffb349b], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [3134dd85-b42b-434c-ad4f-1aa100bb9906]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [861ecf53-a409-4c19-be61-78aebca24664] shared: 29 × Treachery deck, face down
- [e752607d-c907-4a38-a5ba-04434d391123] shared: 29 × Spice Deck, face down
- [364b8a21-8bbe-4eb4-aa3e-977443a6bafd] shared: 12 × Nexus Deck, face down
- [83fb2ed0-5d2f-4ec4-8b4b-f7709bd184bd] shared: 6 × Stronghold Deck, face down
- [01c2921d-1d40-4fa9-bead-c11a1ce6b982] shared: 14 × Leader Skill Deck, face down
- [f8a54a68-2ca8-4669-95fd-24615ca26f9e] shared: 13 × Homeworld Deck, face down
- [774e3b97-1e75-4aa9-844e-af07a3cbd064] shared: 1 × Cheap Hero Traitor Card, face down
- [72d31b38-b4d6-4d7a-a9a5-18361595b816] shared: 6 × Storm Deck, face down
- [7ebc6650-c344-4afb-9687-ae8492e3a9b4] shared: 1 × Tleilaxu Tanks
- [5fd33bdf-fade-4bb1-adaa-eb5f70d3ca5c] shared: 1 × Heighliners
- [308decac-1e07-4cc4-b7e1-a459ce821c12] shared: 1 × Spice Production
- [d772cd50-34fa-4e17-bdde-5fd42aac5639] shared: 1 × Jacurutu Sietch
- [9667b80a-0b8c-4677-99b3-de934e00fe35] shared: 1 × Shrine
- [9c59dc9d-9afa-4dbf-ab35-7ba0abdd185a] shared: 1 × Ecological Testing Station
- [e8de3b0b-fa12-4167-82bc-f952636fed8b] shared: 1 × Cistern
- [a3488c49-52e6-48df-af9c-9ad0995c3c98] shared: 1 × Orgiz Processing Station
- [6a4415c7-ef84-49ee-95d8-8fabaed8e09b] shared: 1 × Treachery Card Stash
- [462b4c9f-6bc6-4a7c-9354-5b0ce56f4f6a] shared: 1 × Spice Stash
- [3e6a02ac-fec2-41c6-8d58-113612c2f6a5] shared: 1 × Ornithopter
- [36452dae-7a3e-4c94-9b2c-77b26104ea1e] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen, your movement. Arrakeen is empty, by the way.
```