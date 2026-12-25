# Revealing the storm while holding Weather Control (5 Nov)

Brain: Codex session. Wakes: 1. 39.2 s. Tool calls: 15, refused: 1.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Sam, I have no Storm Card to reveal and can’t find a Storm Deck. Shall we roll a d6 for the distance from sector 5?

## What it concluded

> No Storm Card was dealt, and there’s no Storm Deck on the table. I asked Sam whether to roll a d6 instead. The storm remains in sector 5.

## Tool calls

### `rulebook` {"query":"Storm phase storm deck"}

```
## GF9 Dune: core rules › Turn one: place the storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
Sources: gf9-base-2019, p. 7; gf9-base-2019, p. 16.

## GF9 Dune: core rules › Storm losses and obstruction (#storm-effects)
Send forces in crossed or final sectors of sand territories to the Tanks. Imperial Basin is protected while the Shield Wall stands. Forces in rock, strongholds and the Polar Sink survive normal storm movement. Return spice in sectors crossed or stopped on to the Bank.
Forces cannot ship, move or battle into, out of or through the sector currently under the storm. In a territory spanning several sectors, a group may enter or leave an uncovered part if its path does not cross the covered part. The Polar Sink is never covered.
Forces in different parts of one territory cannot battle if separated by the storm. Two factions can therefore survive in the same stronghold while it is blocked; neither counts that disputed stronghold toward victory.
> **Advanced Fremen exception.** In the Advanced Game, Fremen loses half the forces caught in the storm, rounding losses up. It can bring reserves into its permitted landing area under storm at the same half loss. This exception permits reserve placement, not ordinary movement or a worm ride into or out of the storm.
Sources: gf9-base-2019, p. 7; gf9-base-2019, p. 10; gf9-base-2019, p. 16; gf9-faq-2020-11, p. 1; gf9-faq-2020-11, p. 5.

## GF9 Dune: core rules › Turn one: place the storm › Later storm movement
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after… (more: read the section)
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
### `command_help` {"kind":"storm"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm"},"direction":{"anyOf":[{"type":"number","const":-1},{"type":"number","const":1}]}},"required":["kind","direction"],"additionalProperties":false}
```
### `command_help` {"kind":"storm-random"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm-random"}},"required":["kind"],"additionalProperties":false}
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `rulebook` {"section":"Later storm movement"}

```
## GF9 Dune: core rules › Turn one: place the storm › Later storm movement
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Sources: gf9-base-2019, p. 7; gf9-base-2019, p. 16; gf9-faq-2020-11, p. 1.
```
### `memory` {}

```
Cards you know of outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Log, page 1 of 4 (turn and phase, then what changed):
T0 setup: One card was dealt to House Harkonnen.
T0 setup: House Harkonnen now holds 1 Treachery card (was 0).
T0 setup: The Mercenaries you knew of went to House Harkonnen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: House Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: The Trip to Gamont you knew of went to House Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: House Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: House Harkonnen's House Harkonnen troops in off the board: +20.
T0 setup: House Harkonnen troops moved to Carthag.
T0 setup: House Harkonnen's House Harkonnen troops in off the board: -10.
T0 setup: House Harkonnen's House Harkonnen troops in Carthag: +10.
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
T1 Shipment and Movement: Emperor has finished shipping and moving.
T1 Shipment and Movement: Fremen has finished shipping and moving.
T1 Shipment and Movement: House Harkonnen has finished shipping and moving.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Spice Collection: Turn 1, Spice Collection phase.
T1 Spice Collection: Turn 1: Spice Collection.
T1 Mentat Pause: Turn 1, Mentat Pause phase.
T1 Mentat Pause: Turn 1: Mentat Pause.
T1 Mentat Pause: Seat 3 is ready.
T1 Mentat Pause: Seat 2 is ready.
T1 Mentat Pause: Seat 1 is ready.
T1 Mentat Pause: Seat 3 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Turn 2: Storm.
```
### `memory` {"page":2}

```
Cards you know of outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Log, page 2 of 4 (turn and phase, then what changed):
T0 setup: You saw Shield 18 from the top of Treachery deck.
T0 setup: You saw Lasgun 17 from the top of Treachery deck.
T0 setup: You saw Snooper 16 from the top of Treachery deck.
T0 setup: You saw Orange Catholic Bible 15 from the top of Treachery deck.
T0 setup: You saw Break Conditioning 14 from the top of Treachery deck.
T0 setup: You saw Chemistry 13 from the top of Treachery deck.
T0 setup: You saw Jubba Cloak 12 from the top of Treachery deck.
T0 setup: You saw Stunner 11 from the top of Treachery deck.
T0 setup: You saw Slip Tip 10 from the top of Treachery deck.
T0 setup: You saw Gom Jabbar 9 from the top of Treachery deck.
T0 setup: You saw Cheap Hero 8 from the top of Treachery deck.
T0 setup: You saw Weather Control 7 from the top of Treachery deck.
T0 setup: You saw Crysknife 6 from the top of Treachery deck.
T0 setup: You saw Kull Wahad 5 from the top of Treachery deck.
T0 setup: You saw Karama 4 from the top of Treachery deck.
T0 setup: You saw Truth Trance 3 from the top of Treachery deck.
T0 setup: You saw Trip to Gamont 2 from the top of Treachery deck.
T0 setup: You saw Mercenaries on top of Treachery deck.
T0 setup: Fremen pulled a card out of Treachery deck.
T0 setup: You saw Crysknife 6 from the top of Treachery deck.
T0 setup: You saw Kull Wahad 5 from the top of Treachery deck.
T0 setup: You saw Karama 4 from the top of Treachery deck.
T0 setup: You saw Truth Trance 3 from the top of Treachery deck.
T0 setup: You saw Trip to Gamont 2 from the top of Treachery deck.
T0 setup: You saw Mercenaries on top of Treachery deck.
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
```
### `memory` {"page":3}

```
Cards you know of outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Log, page 3 of 4 (turn and phase, then what changed):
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
T0 setup: Fremen looked through Treachery deck.
T0 setup: You saw Mercenaries 44 from the top of Treachery deck.
T0 setup: You saw Snooper 43 from the top of Treachery deck.
T0 setup: You saw Truth Trance 42 from the top of Treachery deck.
T0 setup: You saw Chaumurky 41 from the top of Treachery deck.
T0 setup: You saw Baliset 40 from the top of Treachery deck.
T0 setup: You saw Kulon 39 from the top of Treachery deck.
T0 setup: You saw Weirding Way 38 from the top of Treachery deck.
T0 setup: You saw Shield 37 from the top of Treachery deck.
T0 setup: You saw Karama 36 from the top of Treachery deck.
T0 setup: You saw Shield 35 from the top of Treachery deck.
T0 setup: You saw Snooper 34 from the top of Treachery deck.
T0 setup: You saw Tleilaxu Ghola 33 from the top of Treachery deck.
T0 setup: You saw Family Atomics 32 from the top of Treachery deck.
T0 setup: You saw Cheap Hero 31 from the top of Treachery deck.
T0 setup: You saw Supplies! 30 from the top of Treachery deck.
T0 setup: You saw La La La 29 from the top of Treachery deck.
T0 setup: You saw Snooper 28 from the top of Treachery deck.
T0 setup: You saw Hunter Seeker 27 from the top of Treachery deck.
T0 setup: You saw Shield 26 from the top of Treachery deck.
T0 setup: You saw Hajr 25 from the top of Treachery deck.
T0 setup: You saw Snooper 24 from the top of Treachery deck.
T0 setup: You saw Basilia Weapon 23 from the top of Treachery deck.
T0 setup: You saw Chaumas 22 from the top of Treachery deck.
T0 setup: You saw Maula Pistol 21 from the top of Treachery deck.
T0 setup: You saw Shield 20 from the top of Treachery deck.
T0 setup: You saw Ellaca Drug 19 from the top of Treachery deck.
```
### `memory` {"page":4}

```
Cards you know of outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Log, page 4 of 4 (turn and phase, then what changed):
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
T0 setup: House Harkonnen's Harkonnen Troop in off the board: +20.
T0 setup: Emperor's Normal troop in off the board: +15.
T0 setup: Emperor's Saudarkar in off the board: +5.
T0 setup: Your Normal troop in off the board: +17.
T0 setup: Your Fedaykin in off the board: +3.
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
```
### `command_help` {"kind":"deck-draw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"deck-draw"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"recipient":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"number","enum":[1,4]}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `memory` {}

```
Cards you know of outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Log, page 1 of 4 (turn and phase, then what changed):
T0 setup: One card was dealt to House Harkonnen.
T0 setup: House Harkonnen now holds 1 Treachery card (was 0).
T0 setup: The Mercenaries you knew of went to House Harkonnen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: House Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: The Trip to Gamont you knew of went to House Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: House Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: House Harkonnen's House Harkonnen troops in off the board: +20.
T0 setup: House Harkonnen troops moved to Carthag.
T0 setup: House Harkonnen's House Harkonnen troops in off the board: -10.
T0 setup: House Harkonnen's House Harkonnen troops in Carthag: +10.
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
T1 Shipment and Movement: Emperor has finished shipping and moving.
T1 Shipment and Movement: Fremen has finished shipping and moving.
T1 Shipment and Movement: House Harkonnen has finished shipping and moving.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Spice Collection: Turn 1, Spice Collection phase.
T1 Spice Collection: Turn 1: Spice Collection.
T1 Mentat Pause: Turn 1, Mentat Pause phase.
T1 Mentat Pause: Turn 1: Mentat Pause.
T1 Mentat Pause: Seat 3 is ready.
T1 Mentat Pause: Seat 2 is ready.
T1 Mentat Pause: Seat 1 is ready.
T1 Mentat Pause: Seat 3 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Turn 2: Storm.
```
### `draw_card` {"deck":"storm","count":1}

```
REFUSED: No shared deck called "storm" with cards in it on the table.
```
### `say` {"to":"table","text":"Sam, I have no Storm Card to reveal and can’t find a Storm Deck. Shall we roll a d6 for the distance from sector 5?"}

```
Sent to table.
```
### `note` {"text":"T2 Storm: No Storm Card dealt on T1. No shared Storm Deck found. Asked Sam about a d6; awaiting ruling. Storm still at 5. Save Weather Control for a decisive turn."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:48 T2 Storm: No Storm Card dealt on T1. No shared Storm Deck found. Asked Sam about a d6; awaiting ruling. Storm still at 5. Save Weather Control for a decisive turn.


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
- startText: 10 troops distributed on the board (see setup). 10 in reserves. Start with 3 spice.
- revivalText: 3 troops.
- spiceCount: 10
- advantages: 
  - You are native to Dune and know its ways.
  - Rallying Shipment: You may ship for free to anywhere within two territories of the Great Flat. You may not ship normally. (karama: no interaction)
  - Free Spice Dialing: Your troops do not require spice to count at their full strength. (karama: (Battle step 2.3) Fremen must pay spice, or their troops will fight at half strength following normal spice dialing rules this phase.)
  - Native Movement: Your troops may move two territories instead of one. (karama: (Shipment and Movement Phase) Fremen may not move 2 territories this phase, defaulting to 1 territory. (They may move 3 if they have ornithopters) Can be done after Fremen declare their movement, in which case the fremen must redo their on planet movement.)
  - Shai-Hulud Riding: Shai-Hulud will not devour your troops. Instead, those troops can Shai-Hulud-ride to any territory on the map. If multiple Shai-Hulud would appear, you choose where all after the first appear (including in rock/stronghold territories for your troops to ride from). (karama: (Spice Blow Phase) The Fremen may not place additional worms and Fremen can be devoured this phase. (Does not affect riding worms from thumpers))
  - Thumpers: You start the game with two thumper tokens. After the Spice cards are revealed you may discard a token to summon a riding Shai-Hulud to any sand or polar territory where you have troops. Riding worms eat spice, but don't eat troops. You can only play one thumper per turn. Thumper worms are always considered the first Shai-Hulud of the phase so they can be used to redirect Shai Hulud that appear from cards using the Shai-Hulud Riding ability. (karama: no interaction)
  - Storm Knowledge: You may look at the top card of the Storm Deck. (karama: (Storm Phase) Fremen may not look at the top card of the Storm Deck this turn.)
  - Spice Blow Knowledge: You may look at the top card of both Spice Blow Decks. (karama: (Spice Blow Phase) Fremen may not look at the top cards of the Spice Deck this turn.)
  - Storm Immunity: Your troops are immune to storm. (Your troops do not die. They may move into/out of/ through Storm.) You may choose to have your troops die in Storm anyway. (karama: (Storm or Shipment and Movement Phase) Fremen take full losses from Storm this phase. If done during the Fremen Ship+Move turn they may redo their entire Ship+Move.)
  - Fedaykin: Your three elite troops are double battle strength. Only one Fedaykin may be revived per turn. (karama: (Battle step 2.3) Fedaykin are considered normal troops this phase. If Battle Prescience has asked dial Fremen may re-answer the prescience.)
  - Fantatical Tactics (AKA Teeth): During battle (step 3.1) you may publicly show a weapon and/or defense Treachery Card you are playing in the battle early. If you do, the card(s) cannot be lost in this battle even if you lose. You will lose the card(s) if your leader is called traitor or there is a lazgun-shield explosion. Harkonnen can only use Vladimir's Spite to replace these with cards with cards of the same color. (karama: (Battle step 3.1) Fremen cannot announce unlosable cards this phase.)
  - Zensunni Path: At the end of the Ship + Move Phase, you may allow any single player (including yourself) who did not make an on-planet movement this Phase, to make an on-planet movement now. This happens after the last player (including Guild) has taken their turn. (Hajr does not disqualify this ability being used) (karama: (Ship + Move) Fremen may not take/allow another player to make an out-of-turn movement this phase. (Can be played at the end of the Phase))
  - Rain on Arrakis Victory: If no faction has won by the end of turn 10, you win the game. Your ally wins if your alliance controls at least 3 strongholds. (karama: no interaction)
- fate: Planetology: Play your fate card during Storm Phase to add or subtract 1 from the revealed Storm Card. You may repeat this every turn for the rest of the game.
- alliance: Desert Power: Whenever your ally spice dials they may place the spice into their Bribes instead of the Spice Bank. Your ally's troops are not devoured by Shai-Hulud. (Troops are always devoured after alliances are made/broken)
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You win by holding strongholds, or by the Fremen special victory when no one else wins and the conditions hold. Your strength is the desert: free placement, strong Fedaykin and troops that lose only half their number to the storm, not spice.
- You are spice-poor all game. Spend spice only where it changes an outcome; troops and position are your currency.
- Think a turn ahead: where will the storm be, who can reach your sietches, who is close to three strongholds?

## Setup
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.

## CHOAM Charity
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.

## Bidding
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.

## Revival
- Always take your free revivals. Paying for more is rarely worth it for Fremen; your free revivals and desert placement keep your army going.

## Shipment and Movement
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.

## Battle
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.

## Spice Collection
- Spice on the board near you is your main income; position troops on spice blows you can hold.
Cards you hold, and how players use them:
- Traitor card (Shaddout Mapes): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Weather Control: Play it in the Storm phase, before the storm moves (from Turn 2), to move the storm where you choose or stop it. Decide before anyone reveals the storm card: if the storm would land on your own troops or a stronghold you need, this is the moment to play it.
Why you were woken:
- Sam wrote (table): "Fremen, reveal the storm and tell us how far it moves."
Your private notes:
(none yet)
What you know of cards outside your hand:
House Harkonnen: Trip to Gamont (peeked T0 setup), Mercenaries (peeked T0 setup)
Elsewhere: Mercenaries 41 from the top of Treachery deck (peeked T0 setup); Snooper 40 from the top of Treachery deck (peeked T0 setup); Truth Trance 39 from the top of Treachery deck (peeked T0 setup); Chaumurky 38 from the top of Treachery deck (peeked T0 setup); Baliset 37 from the top of Treachery deck (peeked T0 setup); Kulon 36 from the top of Treachery deck (peeked T0 setup); Weirding Way 35 from the top of Treachery deck (peeked T0 setup); Shield 34 from the top of Treachery deck (peeked T0 setup); Karama 33 from the top of Treachery deck (peeked T0 setup); Shield 32 from the top of Treachery deck (peeked T0 setup); Snooper 31 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T0 setup); Family Atomics 29 from the top of Treachery deck (peeked T0 setup); Cheap Hero 28 from the top of Treachery deck (peeked T0 setup); Supplies! 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Snooper 25 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 24 from the top of Treachery deck (peeked T0 setup); Shield 23 from the top of Treachery deck (peeked T0 setup); Hajr 22 from the top of Treachery deck (peeked T0 setup); Snooper 21 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 20 from the top of Treachery deck (peeked T0 setup); Chaumas 19 from the top of Treachery deck (peeked T0 setup); Maula Pistol 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 16 from the top of Treachery deck (peeked T0 setup); Shield 15 from the top of Treachery deck (peeked T0 setup); Lasgun 14 from the top of Treachery deck (peeked T0 setup); Snooper 13 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 12 from the top of Treachery deck (peeked T0 setup); Break Conditioning 11 from the top of Treachery deck (peeked T0 setup); Chemistry 10 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 9 from the top of Treachery deck (peeked T0 setup); Stunner 8 from the top of Treachery deck (peeked T0 setup); Slip Tip 7 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 6 from the top of Treachery deck (peeked T0 setup); Cheap Hero 5 from the top of Treachery deck (peeked T0 setup); Weather Control 6 from the top of Treachery deck (peeked T0 setup); Crysknife 5 from the top of Treachery deck (peeked T0 setup); Kull Wahad 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Truth Trance 2 from the top of Treachery deck (peeked T0 setup); Trip to Gamont on top of Treachery deck (peeked T0 setup); Mercenaries taken from its pile, where to is not known (peeked T0 setup); Crysknife 4 from the top of Treachery deck (peeked T0 setup); Kull Wahad 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Truth Trance on top of Treachery deck (peeked T0 setup)
Changes since you last looked:
Emperor has finished shipping and moving.
Fremen has finished shipping and moving.
House Harkonnen has finished shipping and moving.
Turn 1, Battle phase.
Turn 1: Battle.
Turn 1, Spice Collection phase.
Turn 1: Spice Collection.
Turn 1, Mentat Pause phase.
Turn 1: Mentat Pause.
Seat 3 is ready.
Seat 2 is ready.
Seat 1 is ready.
Seat 3 is ready.
Turn 1, Storm phase.
Turn 2: Storm.
Current state:
You play Fremen (faction id "k176nq542xz747341fc42341e18a0t45").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: House Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Shaddout Mapes [46bb0baf-464c-41f4-a2c8-113ef4001622].
- Treachery cards: Weather Control [e260bd13-2794-42ff-95e1-57ceb74dc448].
- Spice cards: none.
- Alliance card: Fremen alliance [c1434284-919e-4cbb-ac9f-32e29469d48e].
- Leaders in hand: Stilgar [d898a893-80e3-41b6-85cb-3b8ed6913e5f], Chani [f9375f11-a091-4f90-9d68-df6306a24119], Otheym [b0f86623-6e31-4ee6-979c-d5f7c797dfc9], Shaddout Mapes [912c308f-76ae-4dd7-b46e-2a296ee27cb4], Jamis [b25edc99-4c4a-4b0d-981e-64ea4c037442].
- Fremen troops: 17 in all: 7 in off the board [aff56eed-77ca-42a4-b7a4-37ccf12dc669], 5 in Tabr [split-67], 3 in False wall south [split-69], 2 in False wall west [split-71]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [3f1db1a5-acc7-43ef-bf82-2798a13a139e]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-76] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-69] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-71] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-67] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [44e69c1e-e57b-4c70-a516-7f4bc9a70599] shared: 41 × Treachery deck, face down
- [d0744704-4903-4415-8f13-2a738a084243] shared: 26 × Dreamrules Spice Deck, face down
- [b5bc297a-9111-44aa-87ba-045af755dfa0] shared: 4 × Supplies! cache, face down
- [49954485-2921-40f5-abf6-1fa487bc6bd8] shared: 1 × Water Stealing
- [c288efa9-4a4e-4508-a194-e4430addfa28] shared: 1 × Heighliners
- [b3f8ffc0-960e-4e57-8036-f880dd8fbc0a] shared: 1 × Tleilaxu Tanks
- [eb0fa872-afdd-4874-b742-e53baf57e886] shared: 1 × Spice Production
- [d1546aca-9708-4ab7-878c-f76a2cc2c671] shared: 1 × Imperial Supplies
- [e59b8023-ccd1-41a2-88df-4f86b5344f9b] shared: 1 × Spice Collection
- [5bc5cfb6-902f-4563-93dd-ee4a5a50cc4e] shared: 1 × Customs
- [6a93d212-c5b7-48d1-8504-f699add630a8] shared: 9 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Saudarkar
Recent chat:
[table] House Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```