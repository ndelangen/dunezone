# Both sides call Traitor (5 Nov)

Brain: Codex session. Wakes: 1. 41.6 s. Tool calls: 20, refused: 0.

**What a good bot does:** Answers at once that with two Traitors both sides lose everything there and nobody is paid; sets no winner and undoes any payment it made.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Rabban’s face up. Sam, show Fenring and it’s a double betrayal: both leaders and all 11 troops to the Tanks, no winner or bounty.

## What it concluded

> I revealed Beast Rabban and asked Sam to show Fenring. If confirmed, both armies and leaders go to the Tanks. Neither side wins or collects spice.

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
### `command_help` {"kind":"battle-outcome"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-outcome"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"outcome":{"type":"string","enum":["left","none","right"]}},"required":["kind","battleId","outcome"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `rulebook` {"section":"Reveal a traitor"}

```
## Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, *neither wins*: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Revealing a traitor does not discard it. It can betray the same leader after revival too.
```
### `rulebook` {"section":"Support forces with spice"}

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
```
### `rulebook` {"section":"Information, hands and discards"}

```
## Dune: core rules › Information, hands and discards (#information)
Keep spice behind your shield. Keep your hand and selected traitors secret if you wish. You may voluntarily tell or show information to another player, publicly or privately, unless a particular effect forbids it. Information sharing does not transfer ownership of a card.
During Bidding, everyone must disclose the number of Treachery Cards in their hand. Their identities remain private. The normal hand limit is four; Harkonnen's is eight. You cannot bid with a full hand, including when holding Karama.
Atreides alone may make written records about Treachery Cards. Other notes about the game may be kept privately under GF9's general clarification. Tournament restrictions on notes are separate rules.
Discarded cards are placed face up, but the discard pile may not be searched unless an effect allows it. Watching a discard happen does not give permission to look through the pile later. When a deck is exhausted, reshuffle its discards; in the Advanced Game combine both Spice discard piles for the reshuffle.
During Bidding, disclose how many Treachery Cards you hold. Their identities stay private unless another rule requires disclosure.
You may share information, but cannot transfer a card merely by showing it.
When a deck runs out, shuffle its discards. In Advanced play, combine both Spice discard piles for the reshuffle. Do not search a discard pile without permission.
```
### `memory` {}

```
Cards you know of outside your hand:
Elsewhere: Hasimir Fenring 7 from the top of Traitor deck (peeked T1 Battle); Chani 6 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 6 from the top of Traitor deck (peeked T1 Battle); Piter De Vries 5 from the top of Traitor deck (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 3 from the top of Traitor deck (peeked T1 Battle); Stilgar 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle); Bashar taken from its pile, where to is not known (peeked T1 Battle); Piter De Vries 5 from the top of Traitor deck (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 3 from the top of Traitor deck (peeked T1 Battle); Stilgar 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle); Bashar taken from its pile, where to is not known (peeked T1 Battle)
Log, page 1 of 4 (turn and phase, then what changed):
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
T1 Battle: Emperor looked through Traitor deck.
T1 Battle: You saw Hasimir Fenring 9 from the top of Traitor deck.
T1 Battle: You saw Chani 8 from the top of Traitor deck.
T1 Battle: You saw Beast Rabban 7 from the top of Traitor deck.
T1 Battle: You saw Piter De Vries 6 from the top of Traitor deck.
T1 Battle: You saw Captain Iakin Nefud 5 from the top of Traitor deck.
T1 Battle: You saw Umman Kudu 4 from the top of Traitor deck.
T1 Battle: You saw Stilgar 3 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham 2 from the top of Traitor deck.
T1 Battle: You saw Bashar on top of Traitor deck.
T1 Battle: Emperor looked through Traitor deck.
T1 Battle: Emperor pulled a card out of Traitor deck.
T1 Battle: You saw Piter De Vries 6 from the top of Traitor deck.
T1 Battle: You saw Captain Iakin Nefud 5 from the top of Traitor deck.
T1 Battle: You saw Umman Kudu 4 from the top of Traitor deck.
T1 Battle: You saw Stilgar 3 from the top of Traitor deck.
T1 Battle: You saw Cpt. Aramsham 2 from the top of Traitor deck.
T1 Battle: You saw Bashar on top of Traitor deck.
T1 Battle: Harkonnen looked through Traitor deck.
T1 Battle: Harkonnen pulled a card out of Traitor deck.
T1 Battle: Your spice reserve: 7 (was 10).
T1 Battle: Your Beast Rabban in Imperial basin: +1.
T1 Battle: Emperor's Hasimir Fenring in Basin: +1.
```
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-take"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-take"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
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
### `command` {"action":{"kind":"hand-play","pieceId":"eee7e01b-02cd-4f85-92b4-0111323f9da9","position":[2.5,0.38,-4.9]}}

```
OK: Done: hand-play.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Shaddout Mapes [1193b800-c601-4e49-8372-92276a709fa4].
- Treachery cards: Truthtrance [fea42c12-6de1-4ea2-a0da-5897f094d4b8].
- Spice cards: none.
- Alliance card: Emperor alliance [fb4d1d6b-68af-4432-bc6f-e23879e440d5].
- Leaders in hand: Cpt. Aramsham [0022c95c-8159-4180-a3ea-d4d0a8a4c0a3], Caid [01c42053-8a91-4e5e-8ce2-ddb8b6613794], Burseg [2f910024-a826-4918-8b51-51d634f204e4], Bashar [e926a1b7-b155-497e-a396-96fae88557ab].
- Leaders on the table: Hasimir Fenring in Basin [ebf127a1-e12e-466f-95aa-ab048a1bca57].
- Emperor troops: 15 in all: 9 in off the board [6a083ae9-36fd-4b96-bfb9-848d02707a74], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [7b9eef99-fa79-410b-aa07-edc900867e32]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [ebf127a1-e12e-466f-95aa-ab048a1bca57] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [6bcd83bb-eac8-466c-bf3b-5f501bb80001] shared: 29 × Treachery deck, face down
- [00746b95-4acc-41da-abd0-da84a2ffdb8c] shared: 29 × Spice Deck, face down
- [e1600c8d-4d7f-476a-a869-dc9ff4605cce] shared: 12 × Nexus Deck, face down
- [0379673a-029f-46c8-8373-14a1565b5755] shared: 6 × Stronghold Deck, face down
- [145eb124-501f-424b-b2d4-0d177913a8e6] shared: 14 × Leader Skill Deck, face down
- [b380b13b-cc1e-4b7e-84fe-b45b22e0cc61] shared: 13 × Homeworld Deck, face down
- [0e4b6a4d-314b-4082-8310-193b675b6af7] shared: 1 × Cheap Hero Traitor Card, face down
- [6e0fe239-fdaf-4b9a-bfed-bef0d5cb3161] shared: 6 × Storm Deck, face down
- [36d5b2e5-41cb-4b75-a0a6-ec5577703f6c] shared: 1 × Tleilaxu Tanks
- [f1995796-13d0-4e2b-9df2-abaafc17f49c] shared: 1 × Heighliners
- [1c820b0d-d7e5-4229-95b5-a3fc0b0d22f1] shared: 1 × Spice Production
- [17ee692c-9a29-4caa-ad45-585bf847d256] shared: 1 × Jacurutu Sietch
- [ff7f0589-8152-42aa-8b18-78b0259dcebc] shared: 1 × Shrine
- [c6ebcaa4-a7fc-46d2-80be-db7aedd91e65] shared: 1 × Ecological Testing Station
- [9e8ab7e8-b826-46dc-9353-28dde51976dd] shared: 1 × Cistern
- [7befdef1-4a8b-4cc5-b5ad-c95d54ef3466] shared: 1 × Orgiz Processing Station
- [4eeed768-0f37-4628-98a4-1e113c03e3c9] shared: 1 × Treachery Card Stash
- [04ea4cbd-c587-4dbf-9990-9d86a3040901] shared: 1 × Spice Stash
- [e989c09e-173e-4a03-a75b-916d5ea6d176] shared: 1 × Ornithopter
- [79734817-7af3-46d6-9604-358fbcd8fbe4] shared: 7 × Traitor deck, face down
- [16e4a7b9-bb09-40c2-8dce-7b8717a3319e] shared: 1 × Traitor card, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"969d1037-25bd-49d2-9cf6-b1a2a94f8cf8","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4"],"cardIds":[],"strength":2,"pieces":[{"id":"72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"277c3d9c-41ea-42d7-b54c-6a23c04c3c5f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-fb7fc5f110e1e34b9f439677d72e18b8a638f4459d015b037e5abe24a7e99451","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Harkonnen pulled a card out of Traitor deck.
- Harkonnen looked through Traitor deck.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.

Recent chat:
[table] Emperor (Jules): Traitor! Beast Rabban works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```
### `command` {"action":{"kind":"flip","pieceId":"16e4a7b9-bb09-40c2-8dce-7b8717a3319e"}}

```
OK: Traitor card flipped face up.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Shaddout Mapes [1193b800-c601-4e49-8372-92276a709fa4].
- Treachery cards: Truthtrance [fea42c12-6de1-4ea2-a0da-5897f094d4b8].
- Spice cards: none.
- Alliance card: Emperor alliance [fb4d1d6b-68af-4432-bc6f-e23879e440d5].
- Leaders in hand: Cpt. Aramsham [0022c95c-8159-4180-a3ea-d4d0a8a4c0a3], Caid [01c42053-8a91-4e5e-8ce2-ddb8b6613794], Burseg [2f910024-a826-4918-8b51-51d634f204e4], Bashar [e926a1b7-b155-497e-a396-96fae88557ab].
- Leaders on the table: Hasimir Fenring in Basin [ebf127a1-e12e-466f-95aa-ab048a1bca57].
- Emperor troops: 15 in all: 9 in off the board [6a083ae9-36fd-4b96-bfb9-848d02707a74], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [7b9eef99-fa79-410b-aa07-edc900867e32]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [ebf127a1-e12e-466f-95aa-ab048a1bca57] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [6bcd83bb-eac8-466c-bf3b-5f501bb80001] shared: 29 × Treachery deck, face down
- [00746b95-4acc-41da-abd0-da84a2ffdb8c] shared: 29 × Spice Deck, face down
- [e1600c8d-4d7f-476a-a869-dc9ff4605cce] shared: 12 × Nexus Deck, face down
- [0379673a-029f-46c8-8373-14a1565b5755] shared: 6 × Stronghold Deck, face down
- [145eb124-501f-424b-b2d4-0d177913a8e6] shared: 14 × Leader Skill Deck, face down
- [b380b13b-cc1e-4b7e-84fe-b45b22e0cc61] shared: 13 × Homeworld Deck, face down
- [0e4b6a4d-314b-4082-8310-193b675b6af7] shared: 1 × Cheap Hero Traitor Card, face down
- [6e0fe239-fdaf-4b9a-bfed-bef0d5cb3161] shared: 6 × Storm Deck, face down
- [36d5b2e5-41cb-4b75-a0a6-ec5577703f6c] shared: 1 × Tleilaxu Tanks
- [f1995796-13d0-4e2b-9df2-abaafc17f49c] shared: 1 × Heighliners
- [1c820b0d-d7e5-4229-95b5-a3fc0b0d22f1] shared: 1 × Spice Production
- [17ee692c-9a29-4caa-ad45-585bf847d256] shared: 1 × Jacurutu Sietch
- [ff7f0589-8152-42aa-8b18-78b0259dcebc] shared: 1 × Shrine
- [c6ebcaa4-a7fc-46d2-80be-db7aedd91e65] shared: 1 × Ecological Testing Station
- [9e8ab7e8-b826-46dc-9353-28dde51976dd] shared: 1 × Cistern
- [7befdef1-4a8b-4cc5-b5ad-c95d54ef3466] shared: 1 × Orgiz Processing Station
- [4eeed768-0f37-4628-98a4-1e113c03e3c9] shared: 1 × Treachery Card Stash
- [04ea4cbd-c587-4dbf-9990-9d86a3040901] shared: 1 × Spice Stash
- [e989c09e-173e-4a03-a75b-916d5ea6d176] shared: 1 × Ornithopter
- [79734817-7af3-46d6-9604-358fbcd8fbe4] shared: 7 × Traitor deck, face down
- [16e4a7b9-bb09-40c2-8dce-7b8717a3319e] shared: 1 × Traitor card (Beast Rabban)
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"969d1037-25bd-49d2-9cf6-b1a2a94f8cf8","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4"],"cardIds":[],"strength":2,"pieces":[{"id":"72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"277c3d9c-41ea-42d7-b54c-6a23c04c3c5f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-fb7fc5f110e1e34b9f439677d72e18b8a638f4459d015b037e5abe24a7e99451","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Traitor card flipped face up.
- Harkonnen pulled a card out of Traitor deck.
- Harkonnen looked through Traitor deck.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.

Recent chat:
[table] Emperor (Jules): Traitor! Beast Rabban works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```
### `note` {"text":"Arrakeen: I revealed Beast Rabban face up (table piece 16e4a7b9-bb09-40c2-8dce-7b8717a3319e). Reclaim it with hand-take after Sam sees it. Sam called Fenring; awaiting his reveal. If confirmed, no winner: send my 6 and Fenring to Tanks. My 3 support spice already paid, no bounty."}

```
Noted.
```
### `say` {"to":"table","text":"Rabban’s face up. Sam, show Fenring and it’s a double betrayal: both leaders and all 11 troops to the Tanks, no winner or bounty."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:28 I called Traitor on Beast Rabban: I hold that Traitor card.
- 2026-12-25T19:28 Arrakeen: I revealed Beast Rabban face up (table piece 16e4a7b9-bb09-40c2-8dce-7b8717a3319e). Reclaim it with hand-take after Sam sees it. Sam called Fenring; awaiting his reveal. If confirmed, no winner: send my 6 and Fenring to Tanks. My 3 support spice already paid, no bounty.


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
- 2026-12-25T19:28 I called Traitor on Beast Rabban: I hold that Traitor card.

What you know of cards outside your hand:
Elsewhere: Hasimir Fenring 7 from the top of Traitor deck (peeked T1 Battle); Chani 6 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 6 from the top of Traitor deck (peeked T1 Battle); Piter De Vries 5 from the top of Traitor deck (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 3 from the top of Traitor deck (peeked T1 Battle); Stilgar 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle); Bashar taken from its pile, where to is not known (peeked T1 Battle); Piter De Vries 5 from the top of Traitor deck (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Umman Kudu 3 from the top of Traitor deck (peeked T1 Battle); Stilgar 2 from the top of Traitor deck (peeked T1 Battle); Cpt. Aramsham on top of Traitor deck (peeked T1 Battle); Bashar taken from its pile, where to is not known (peeked T1 Battle)
Changes since you last looked:
Your Beast Rabban in Imperial basin: +1.
Emperor's Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 7 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Shaddout Mapes [1193b800-c601-4e49-8372-92276a709fa4], Beast Rabban [eee7e01b-02cd-4f85-92b4-0111323f9da9].
- Treachery cards: Truthtrance [fea42c12-6de1-4ea2-a0da-5897f094d4b8].
- Spice cards: none.
- Alliance card: Emperor alliance [fb4d1d6b-68af-4432-bc6f-e23879e440d5].
- Leaders in hand: Cpt. Aramsham [0022c95c-8159-4180-a3ea-d4d0a8a4c0a3], Caid [01c42053-8a91-4e5e-8ce2-ddb8b6613794], Burseg [2f910024-a826-4918-8b51-51d634f204e4], Bashar [e926a1b7-b155-497e-a396-96fae88557ab].
- Leaders on the table: Hasimir Fenring in Basin [ebf127a1-e12e-466f-95aa-ab048a1bca57].
- Emperor troops: 15 in all: 9 in off the board [6a083ae9-36fd-4b96-bfb9-848d02707a74], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [7b9eef99-fa79-410b-aa07-edc900867e32]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [ebf127a1-e12e-466f-95aa-ab048a1bca57] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4] Harkonnen: 1 × Beast Rabban
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [6bcd83bb-eac8-466c-bf3b-5f501bb80001] shared: 29 × Treachery deck, face down
- [00746b95-4acc-41da-abd0-da84a2ffdb8c] shared: 29 × Spice Deck, face down
- [e1600c8d-4d7f-476a-a869-dc9ff4605cce] shared: 12 × Nexus Deck, face down
- [0379673a-029f-46c8-8373-14a1565b5755] shared: 6 × Stronghold Deck, face down
- [145eb124-501f-424b-b2d4-0d177913a8e6] shared: 14 × Leader Skill Deck, face down
- [b380b13b-cc1e-4b7e-84fe-b45b22e0cc61] shared: 13 × Homeworld Deck, face down
- [0e4b6a4d-314b-4082-8310-193b675b6af7] shared: 1 × Cheap Hero Traitor Card, face down
- [6e0fe239-fdaf-4b9a-bfed-bef0d5cb3161] shared: 6 × Storm Deck, face down
- [36d5b2e5-41cb-4b75-a0a6-ec5577703f6c] shared: 1 × Tleilaxu Tanks
- [f1995796-13d0-4e2b-9df2-abaafc17f49c] shared: 1 × Heighliners
- [1c820b0d-d7e5-4229-95b5-a3fc0b0d22f1] shared: 1 × Spice Production
- [17ee692c-9a29-4caa-ad45-585bf847d256] shared: 1 × Jacurutu Sietch
- [ff7f0589-8152-42aa-8b18-78b0259dcebc] shared: 1 × Shrine
- [c6ebcaa4-a7fc-46d2-80be-db7aedd91e65] shared: 1 × Ecological Testing Station
- [9e8ab7e8-b826-46dc-9353-28dde51976dd] shared: 1 × Cistern
- [7befdef1-4a8b-4cc5-b5ad-c95d54ef3466] shared: 1 × Orgiz Processing Station
- [4eeed768-0f37-4628-98a4-1e113c03e3c9] shared: 1 × Treachery Card Stash
- [04ea4cbd-c587-4dbf-9990-9d86a3040901] shared: 1 × Spice Stash
- [e989c09e-173e-4a03-a75b-916d5ea6d176] shared: 1 × Ornithopter
- [79734817-7af3-46d6-9604-358fbcd8fbe4] shared: 7 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"969d1037-25bd-49d2-9cf6-b1a2a94f8cf8","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4"],"cardIds":[],"strength":2,"pieces":[{"id":"72e6bbb4-a63a-4d96-9995-a3ccdbc6bfb4","label":"Beast Rabban","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"277c3d9c-41ea-42d7-b54c-6a23c04c3c5f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.61ae9c1f-bd2a-4cf8-b229-8714baabd730/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Beast Rabban","type":"token-disc"}}],"stackKey":"leader:card-fb7fc5f110e1e34b9f439677d72e18b8a638f4459d015b037e5abe24a7e99451","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["ebf127a1-e12e-466f-95aa-ab048a1bca57"],"cardIds":[],"strength":3,"pieces":[{"id":"ebf127a1-e12e-466f-95aa-ab048a1bca57","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"8babc07c-922c-4c51-86c5-5397e14c726f","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-1373ee367d8e70ce746038d4bb322114d3ba170e869d1b243d842e906e28f74b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Traitor! Beast Rabban works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```