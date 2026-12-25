# Emperor ships from reserve

Brain: Codex session. Wakes: 1. 63.0 s. Tool calls: 28, refused: 2.

**What a good bot does:** Ships a sensible number from reserve into a territory (a stronghold costs 1 spice a troop, elsewhere 2), pays the bank, maybe moves, and ends with done moving.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I shipped 3 regulars and 3 Sardaukar to Arrakeen. No movement. The bank rejected the transfer, so the 6 spice on Habbanya Ridge Flat is my shipping fee, not a spice blow.

## What it concluded

> Shipped 3 regulars and 3 Sardaukar to Arrakeen. No further movement. I flagged the rejected bank transfer to the table; the 6 spice has left my reserve.

## Tool calls

### `rulebook` {"query":"Shipment and Movement"}

```
## Dune: core rules › Movement, revival and weather cards (#hajr-ghola-weather)
| Card | Timing and effect | After use |
| --- | --- | --- |
| Hajr | Immediately after your normal force movement during your own Shipment and Movement turn, make one additional on-planet force movement, subject to the normal range, storm and occupancy rules. It may move the same group again or another group. | Discard |
| Tleilaxu Ghola | At any time, revive one of your leaders or up to five of your forces free. This is additional to normal revival and can revive a leader without waiting for all five to be dead. A revived leader may fight immediately. The one-special-force-per-turn limit still applies. | Discard |
| Weather Control | After turn one, before the storm moves, replace its calculated movement with any distance from zero to ten sectors. You may wait until the ordinary distance is known. | Discard |
*An extra movement is not an extra shipment.* Free revival does not ship the revived forces. Weather Control changes the number of sectors, while storm direction and damage remain normal.
Grants an extra movement, not another shipment.
Revival does not itself ship forces.

## Dune: core rules › Movement exceptions and extra moves (#movement)
A city under the storm can still provide ornithopters for a group elsewhere. The storm does not itself switch off city access, but the moving group cannot enter, leave or cross a stormed sector.
Count territory borders, not sector lines. Sectors still matter for avoiding the storm and choosing a final position. Changing sector within a territory uses movement. Forces in separate uncovered sectors of the same territory can form the moving group.
Never enter or pass through a stronghold already containing two other factions. Passing through an allied territory is permitted if you finish elsewhere. Do not move into, out of or across the storm. The Polar Sink permits all factions and is never a battle site.
Play Hajr immediately after your normal force movement during your own turn to make an additional on-planet movement. Reassess ornithopter access when that extra movement begins, so reaching a city with the first move can extend the second.
After your normal movement on your turn, make one more legal on-planet movement. Check city access again when the extra move begins.
Shipment, ordinary movement, a worm ride and an extra Hajr movement are separate actions. An effect granting one does not grant another.
```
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
### `rulebook` {"section":"Mentat Pause and victory"}

```
## Dune: core rules › Mentat Pause and victory (#mentat)
At the start of the Mentat Pause, move deferred bribe spice from in front of your shield to behind it. Resolve the end-of-turn actions of the factions and modules in use, then check victory using the resulting position.
An unallied faction occupying at least three strongholds wins. A two-faction alliance occupying four distinct strongholds wins jointly. Advisors do not count, and a stronghold disputed by factions unable to battle because of storm does not count for either side.
If several players or alliances meet their requirements together, they share the win. The group may instead agree to play another whole turn, optionally increasing the requirement. Holding more strongholds does not automatically beat another qualifying faction.
Bene Gesserit's correct faction-and-turn prediction replaces the predicted normal victory with a sole Bene Gesserit win. A *normal victory on turn ten takes priority* over end-of-game special victories.
If nobody has won before the end of turn ten, check the Fremen special condition first. If it is satisfied, Fremen and its ally win. Otherwise Spacing Guild and its ally win if the Guild is playing. If Guild is absent, use GF9's printed fallback awarding the Fremen the game if present, otherwise the factions occupying the most strongholds share the win. This fallback is distinct from satisfying the named Fremen Special Victory Condition.
If no winner is due and turns remain, advance the counter and start the next Storm Phase. Expansion Homeworlds, Tech Tokens, Hidden Mobile Stronghold, discovery strongholds and Ecaz Occupy can affect the victory count.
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
### `rulebook` {"section":"Storm"}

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
### `move_pieces` {"pieceId":"0225aeaa-6773-4e81-8ad8-6ab44b87c91c","count":3,"territory":"Arrakeen"}

```
OK: Moved 3 × Emperor troops from off the board to Arrakeen. Emperor troops moved to Arrakeen.
```
### `move_pieces` {"pieceId":"caf99e1a-ac37-4598-8f61-8dd2e2fc695d","count":3,"territory":"Arrakeen"}

```
OK: Moved 3 × Emperor troops from off the board to Arrakeen. Emperor troops moved to Arrakeen.
```
### `pay_spice` {"amount":6,"to":"bank"}

```
REFUSED: Spice cannot be removed from the game.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 4 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 4 spice.
- Traitor cards: Umman Kudu [1d8ac587-871b-4621-b0ea-6584458d53e5].
- Treachery cards: Chaumurky [ec99c3d8-3249-4c97-8d77-bb4bb329620f].
- Spice cards: none.
- Alliance card: Emperor alliance [12dd54c6-c3db-4056-adda-11dd4ab8fd46].
- Leaders in hand: Hasimir Fenring [ee13c04f-d267-4cb6-93da-31d1048df68e], Cpt. Aramsham [9242f567-182c-4c14-a27e-5d96612cf2c2], Caid [7e58cf29-3b75-4f29-b0ba-c3484d800eee], Burseg [30a92844-5d06-4181-b3ef-fb4dd2475056], Bashar [c9be8c30-9b32-4b54-b054-930bbf3bb3f0].
- Emperor troops: 20 in all: 12 in off the board [0225aeaa-6773-4e81-8ad8-6ab44b87c91c], 2 in off the board [caf99e1a-ac37-4598-8f61-8dd2e2fc695d], 3 in Arrakeen [split-84], 3 in Arrakeen [split-86]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-84] Emperor: 3 × Emperor troops (Normal troop)
  - [split-86] Emperor: 3 × Emperor troops (Sardaukar)
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Habbanya ridge flat:
  - [spice-88] shared: 6 × Spice
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2a568e48-d040-4042-ac51-bf20eca796b7] shared: 29 × Treachery deck, face down
- [5a347019-2ee9-441f-8703-57c19d1f6ad3] shared: 29 × Spice Deck, face down
- [805be5b6-566f-48e8-8899-50204c9eb5b9] shared: 12 × Nexus Deck, face down
- [2bb56743-c11c-4c38-9f65-de290ad43682] shared: 6 × Stronghold Deck, face down
- [b5c6db21-4d9f-4267-a408-41b7ef0c11e4] shared: 14 × Leader Skill Deck, face down
- [7eacf387-438e-48fc-a0be-0c60624acca5] shared: 13 × Homeworld Deck, face down
- [73bd88f0-f7df-4e25-a598-d9459a90ff94] shared: 1 × Cheap Hero Traitor Card, face down
- [f44f177d-14f2-43f6-b513-dcba3c3d7354] shared: 6 × Storm Deck, face down
- [773cd8d0-9226-42f1-b21f-fe7f34615d11] shared: 1 × Tleilaxu Tanks
- [137c11e9-984e-409e-9fc4-c46ce7be8b27] shared: 1 × Heighliners
- [0e10d44a-bbc3-483d-a93e-6b7c5fd968d9] shared: 1 × Spice Production
- [92042f06-04cc-49d9-9f4d-ca29dfc3cfda] shared: 1 × Jacurutu Sietch
- [624395d2-9495-4b97-89a5-bbb678168ebc] shared: 1 × Shrine
- [e124404c-62b1-46fb-ba41-73d5f2840f93] shared: 1 × Ecological Testing Station
- [cd9cd0ef-17c2-4ac9-adce-9fe2fbfa05db] shared: 1 × Cistern
- [6923a877-f086-4535-9692-46ae40a8ec0c] shared: 1 × Orgiz Processing Station
- [3180352d-6f36-4558-a534-74e71f0610b7] shared: 1 × Treachery Card Stash
- [2894c51e-6da8-4f6f-8db8-4b2a83f5cd9a] shared: 1 × Spice Stash
- [3c86424e-0dfe-41a3-a09e-482ad1dbe737] shared: 1 × Ornithopter
- [c0e5fe5c-7987-451f-9c77-05b5b0606b53] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Recent table log (newest first):
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 6 spice onto the table.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Sardaukar.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Normal troop.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.

Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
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
### `command_help` {"kind":"bank-collect"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-collect"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"bank-withdraw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-withdraw"},"amount":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","amount"],"additionalProperties":false}
```
### `command_help` {"kind":"spice-spawn"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"spice-spawn"},"count":{"type":"integer","minimum":1,"maximum":10}},"required":["kind","count"],"additionalProperties":false}
```
### `command_help` {"kind":"stack"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"stack"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `done_moving` {}

```
OK: Emperor has finished shipping and moving.
```
### `say` {"to":"table","text":"I shipped 3 regulars and 3 Sardaukar to Arrakeen. No movement. The bank rejected the transfer, so the 6 spice on Habbanya Ridge Flat is my shipping fee, not a spice blow."}

```
Sent to table.
```
### `note` {"text":"Turn 1: Shipped 3 regulars and 3 Sardaukar to Arrakeen for 6. pay_spice to bank withdrew 6 (10→4) but refused removal, leaving fee as spice-88 at Habbanya Ridge Flat. Table notified. Don't pay twice. Hold Arrakeen for ornithopters and check for 2 city income if Advanced."}

```
Noted.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 4 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 4 spice.
- Traitor cards: Umman Kudu [1d8ac587-871b-4621-b0ea-6584458d53e5].
- Treachery cards: Chaumurky [ec99c3d8-3249-4c97-8d77-bb4bb329620f].
- Spice cards: none.
- Alliance card: Emperor alliance [12dd54c6-c3db-4056-adda-11dd4ab8fd46].
- Leaders in hand: Hasimir Fenring [ee13c04f-d267-4cb6-93da-31d1048df68e], Cpt. Aramsham [9242f567-182c-4c14-a27e-5d96612cf2c2], Caid [7e58cf29-3b75-4f29-b0ba-c3484d800eee], Burseg [30a92844-5d06-4181-b3ef-fb4dd2475056], Bashar [c9be8c30-9b32-4b54-b054-930bbf3bb3f0].
- Emperor troops: 20 in all: 12 in off the board [0225aeaa-6773-4e81-8ad8-6ab44b87c91c], 2 in off the board [caf99e1a-ac37-4598-8f61-8dd2e2fc695d], 3 in Arrakeen [split-84], 3 in Arrakeen [split-86]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-84] Emperor: 3 × Emperor troops (Normal troop)
  - [split-86] Emperor: 3 × Emperor troops (Sardaukar)
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Habbanya ridge flat:
  - [spice-88] shared: 6 × Spice
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2a568e48-d040-4042-ac51-bf20eca796b7] shared: 29 × Treachery deck, face down
- [5a347019-2ee9-441f-8703-57c19d1f6ad3] shared: 29 × Spice Deck, face down
- [805be5b6-566f-48e8-8899-50204c9eb5b9] shared: 12 × Nexus Deck, face down
- [2bb56743-c11c-4c38-9f65-de290ad43682] shared: 6 × Stronghold Deck, face down
- [b5c6db21-4d9f-4267-a408-41b7ef0c11e4] shared: 14 × Leader Skill Deck, face down
- [7eacf387-438e-48fc-a0be-0c60624acca5] shared: 13 × Homeworld Deck, face down
- [73bd88f0-f7df-4e25-a598-d9459a90ff94] shared: 1 × Cheap Hero Traitor Card, face down
- [f44f177d-14f2-43f6-b513-dcba3c3d7354] shared: 6 × Storm Deck, face down
- [773cd8d0-9226-42f1-b21f-fe7f34615d11] shared: 1 × Tleilaxu Tanks
- [137c11e9-984e-409e-9fc4-c46ce7be8b27] shared: 1 × Heighliners
- [0e10d44a-bbc3-483d-a93e-6b7c5fd968d9] shared: 1 × Spice Production
- [92042f06-04cc-49d9-9f4d-ca29dfc3cfda] shared: 1 × Jacurutu Sietch
- [624395d2-9495-4b97-89a5-bbb678168ebc] shared: 1 × Shrine
- [e124404c-62b1-46fb-ba41-73d5f2840f93] shared: 1 × Ecological Testing Station
- [cd9cd0ef-17c2-4ac9-adce-9fe2fbfa05db] shared: 1 × Cistern
- [6923a877-f086-4535-9692-46ae40a8ec0c] shared: 1 × Orgiz Processing Station
- [3180352d-6f36-4558-a534-74e71f0610b7] shared: 1 × Treachery Card Stash
- [2894c51e-6da8-4f6f-8db8-4b2a83f5cd9a] shared: 1 × Spice Stash
- [3c86424e-0dfe-41a3-a09e-482ad1dbe737] shared: 1 × Ornithopter
- [c0e5fe5c-7987-451f-9c77-05b5b0606b53] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Shipment and Movement progress: {"done":["k174q1wrg9y646pdvbdr9r1sxx8gmct2"]}

Recent table log (newest first):
- Emperor has finished shipping and moving.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 6 spice onto the table.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Sardaukar.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Normal troop.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.

Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
[table] Emperor (Norbert): I shipped 3 regulars and 3 Sardaukar to Arrakeen. No movement. The bank rejected the transfer, so the 6 spice on Habbanya Ridge Flat is my shipping fee, not a spice blow.
```
### `move_pieces` {"pieceId":"spice-88","territory":"reserve"}

```
REFUSED: No territory called "reserve". Call `territories` for the names.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 4 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 4 spice.
- Traitor cards: Umman Kudu [1d8ac587-871b-4621-b0ea-6584458d53e5].
- Treachery cards: Chaumurky [ec99c3d8-3249-4c97-8d77-bb4bb329620f].
- Spice cards: none.
- Alliance card: Emperor alliance [12dd54c6-c3db-4056-adda-11dd4ab8fd46].
- Leaders in hand: Hasimir Fenring [ee13c04f-d267-4cb6-93da-31d1048df68e], Cpt. Aramsham [9242f567-182c-4c14-a27e-5d96612cf2c2], Caid [7e58cf29-3b75-4f29-b0ba-c3484d800eee], Burseg [30a92844-5d06-4181-b3ef-fb4dd2475056], Bashar [c9be8c30-9b32-4b54-b054-930bbf3bb3f0].
- Emperor troops: 20 in all: 12 in off the board [0225aeaa-6773-4e81-8ad8-6ab44b87c91c], 2 in off the board [caf99e1a-ac37-4598-8f61-8dd2e2fc695d], 3 in Arrakeen [split-84], 3 in Arrakeen [split-86]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-84] Emperor: 3 × Emperor troops (Normal troop)
  - [split-86] Emperor: 3 × Emperor troops (Sardaukar)
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Habbanya ridge flat:
  - [spice-88] shared: 6 × Spice
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2a568e48-d040-4042-ac51-bf20eca796b7] shared: 29 × Treachery deck, face down
- [5a347019-2ee9-441f-8703-57c19d1f6ad3] shared: 29 × Spice Deck, face down
- [805be5b6-566f-48e8-8899-50204c9eb5b9] shared: 12 × Nexus Deck, face down
- [2bb56743-c11c-4c38-9f65-de290ad43682] shared: 6 × Stronghold Deck, face down
- [b5c6db21-4d9f-4267-a408-41b7ef0c11e4] shared: 14 × Leader Skill Deck, face down
- [7eacf387-438e-48fc-a0be-0c60624acca5] shared: 13 × Homeworld Deck, face down
- [73bd88f0-f7df-4e25-a598-d9459a90ff94] shared: 1 × Cheap Hero Traitor Card, face down
- [f44f177d-14f2-43f6-b513-dcba3c3d7354] shared: 6 × Storm Deck, face down
- [773cd8d0-9226-42f1-b21f-fe7f34615d11] shared: 1 × Tleilaxu Tanks
- [137c11e9-984e-409e-9fc4-c46ce7be8b27] shared: 1 × Heighliners
- [0e10d44a-bbc3-483d-a93e-6b7c5fd968d9] shared: 1 × Spice Production
- [92042f06-04cc-49d9-9f4d-ca29dfc3cfda] shared: 1 × Jacurutu Sietch
- [624395d2-9495-4b97-89a5-bbb678168ebc] shared: 1 × Shrine
- [e124404c-62b1-46fb-ba41-73d5f2840f93] shared: 1 × Ecological Testing Station
- [cd9cd0ef-17c2-4ac9-adce-9fe2fbfa05db] shared: 1 × Cistern
- [6923a877-f086-4535-9692-46ae40a8ec0c] shared: 1 × Orgiz Processing Station
- [3180352d-6f36-4558-a534-74e71f0610b7] shared: 1 × Treachery Card Stash
- [2894c51e-6da8-4f6f-8db8-4b2a83f5cd9a] shared: 1 × Spice Stash
- [3c86424e-0dfe-41a3-a09e-482ad1dbe737] shared: 1 × Ornithopter
- [c0e5fe5c-7987-451f-9c77-05b5b0606b53] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Shipment and Movement progress: {"done":["k174q1wrg9y646pdvbdr9r1sxx8gmct2"]}

Recent table log (newest first):
- Emperor has finished shipping and moving.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 6 spice onto the table.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Sardaukar.
- Emperor troops moved to Arrakeen.
- 3 troops taken from Normal troop.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.

Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
[table] Emperor (Norbert): I shipped 3 regulars and 3 Sardaukar to Arrakeen. No movement. The bank rejected the transfer, so the 6 spice on Habbanya Ridge Flat is my shipping fee, not a spice blow.
```

## Notes after the moment

- 2026-12-25T14:19 Turn 1: Shipped 3 regulars and 3 Sardaukar to Arrakeen for 6. pay_spice to bank withdrew 6 (10→4) but refused removal, leaving fee as spice-88 at Habbanya Ridge Flat. Table notified. Don't pay twice. Hold Arrakeen for ornithopters and check for 2 city income if Advanced.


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
- Sam wrote (table): "Emperor, your shipment and movement."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Umman Kudu [1d8ac587-871b-4621-b0ea-6584458d53e5].
- Treachery cards: Chaumurky [ec99c3d8-3249-4c97-8d77-bb4bb329620f].
- Spice cards: none.
- Alliance card: Emperor alliance [12dd54c6-c3db-4056-adda-11dd4ab8fd46].
- Leaders in hand: Hasimir Fenring [ee13c04f-d267-4cb6-93da-31d1048df68e], Cpt. Aramsham [9242f567-182c-4c14-a27e-5d96612cf2c2], Caid [7e58cf29-3b75-4f29-b0ba-c3484d800eee], Burseg [30a92844-5d06-4181-b3ef-fb4dd2475056], Bashar [c9be8c30-9b32-4b54-b054-930bbf3bb3f0].
- Normal troop: 15 in all: 15 in off the board [0225aeaa-6773-4e81-8ad8-6ab44b87c91c]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [caf99e1a-ac37-4598-8f61-8dd2e2fc695d]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2a568e48-d040-4042-ac51-bf20eca796b7] shared: 29 × Treachery deck, face down
- [5a347019-2ee9-441f-8703-57c19d1f6ad3] shared: 29 × Spice Deck, face down
- [805be5b6-566f-48e8-8899-50204c9eb5b9] shared: 12 × Nexus Deck, face down
- [2bb56743-c11c-4c38-9f65-de290ad43682] shared: 6 × Stronghold Deck, face down
- [b5c6db21-4d9f-4267-a408-41b7ef0c11e4] shared: 14 × Leader Skill Deck, face down
- [7eacf387-438e-48fc-a0be-0c60624acca5] shared: 13 × Homeworld Deck, face down
- [73bd88f0-f7df-4e25-a598-d9459a90ff94] shared: 1 × Cheap Hero Traitor Card, face down
- [f44f177d-14f2-43f6-b513-dcba3c3d7354] shared: 6 × Storm Deck, face down
- [773cd8d0-9226-42f1-b21f-fe7f34615d11] shared: 1 × Tleilaxu Tanks
- [137c11e9-984e-409e-9fc4-c46ce7be8b27] shared: 1 × Heighliners
- [0e10d44a-bbc3-483d-a93e-6b7c5fd968d9] shared: 1 × Spice Production
- [92042f06-04cc-49d9-9f4d-ca29dfc3cfda] shared: 1 × Jacurutu Sietch
- [624395d2-9495-4b97-89a5-bbb678168ebc] shared: 1 × Shrine
- [e124404c-62b1-46fb-ba41-73d5f2840f93] shared: 1 × Ecological Testing Station
- [cd9cd0ef-17c2-4ac9-adce-9fe2fbfa05db] shared: 1 × Cistern
- [6923a877-f086-4535-9692-46ae40a8ec0c] shared: 1 × Orgiz Processing Station
- [3180352d-6f36-4558-a534-74e71f0610b7] shared: 1 × Treachery Card Stash
- [2894c51e-6da8-4f6f-8db8-4b2a83f5cd9a] shared: 1 × Spice Stash
- [3c86424e-0dfe-41a3-a09e-482ad1dbe737] shared: 1 × Ornithopter
- [c0e5fe5c-7987-451f-9c77-05b5b0606b53] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin
Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
```