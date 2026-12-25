# Revealing the storm while holding Weather Control (5 Nov)

Brain: Codex session. Wakes: 1. 67.5 s. Tool calls: 22, refused: 4.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Storm card revealed: 4 sectors counterclockwise.

## What it concluded

> Storm revealed: **4 sectors counterclockwise.**

## Tool calls

### `rulebook` {"query":"Storm cards"}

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
### `command_help` {"kind":"deck-draw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"deck-draw"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"recipient":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"number","enum":[1,4]}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"flip"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"flip"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `draw_card` {"deck":"Storm"}

```
REFUSED: No shared deck called "Storm" with cards in it on the table.
```
### `command` {"action":{"kind":"deck-draw","pieceId":"3a21b796-a49d-476a-9bd4-0ce72ca64ac6"}}

```
REFUSED: Drag this item onto the table before changing it.
```
### `command_help` {"kind":"split"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"split"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"integer","minimum":1,"maximum":100}},"required":["kind","pieceId","count"],"additionalProperties":false}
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
### `move_pieces` {"pieceId":"3a21b796-a49d-476a-9bd4-0ce72ca64ac6","territory":"Polar sink","count":1}

```
REFUSED: Drag this item onto the table before changing it.
```
### `move_pieces` {"pieceId":"3a21b796-a49d-476a-9bd4-0ce72ca64ac6","territory":"Polar sink"}

```
OK: Moved 6 × Storm Deck from off the board to Polar sink. Storm Deck moved to Polar sink.
```
### `draw_card` {"deck":"storm"}

```
OK: Drew 1 from Storm Deck. Your hand changed; see "What you hold".
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [cc821f7b-d427-4980-95df-f7647a2f4d9c].
- Treachery cards: Weather Control [ae8ab584-f6cb-4449-98fa-640f147aa3cd].
- Spice cards: none.
- Alliance card: Fremen alliance [5a792baa-8608-4753-8e38-b1098d2c4ffe].
- Leaders in hand: Stilgar [160362c8-f763-4967-81c7-0ae41b4c0fde], Chani [62e7c669-c640-474d-acb3-0c5ee898ce9b], Otheym [832a78a1-f0ec-43f9-9539-7a1a9c2eefa4], Shaddout Mapes [3325936f-77d9-41cf-ae8f-b91334e5acc3], Jamis [34fa505a-2899-4ab1-ad75-8caf40ca4df6].
- Other pieces in hand: 4 Sectors [4876b784-164a-40c7-b7f8-81d32e8e75e6].
- Fremen troops: 17 in all: 7 in off the board [5d98c4ae-9600-4c63-afcd-4ad50f974dcc], 5 in Tabr [split-62], 3 in False wall south [split-64], 2 in False wall west [split-66]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a822b20a-73a5-47bf-bc97-ce402923ed78]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-71] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-64] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-66] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-62] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f3bc96ff-540c-4a85-bf88-0767e1acc770] shared: 29 × Treachery deck, face down
- [53bb0c5f-7ca2-4734-b7c5-aef6478fd075] shared: 29 × Spice Deck, face down
- [9ec5f123-baaa-434c-9fe7-078e3cd49926] shared: 12 × Nexus Deck, face down
- [b6872d8a-ee4b-4993-9ec4-cdbe29278791] shared: 6 × Stronghold Deck, face down
- [c0d0c10d-8327-4e25-988d-61252923d0ac] shared: 14 × Leader Skill Deck, face down
- [e881e28d-6765-4ad9-ac92-4591876a81e2] shared: 13 × Homeworld Deck, face down
- [d97cde1e-b27a-4f84-a92c-46580dfb990b] shared: 1 × Cheap Hero Traitor Card, face down
- [3a21b796-a49d-476a-9bd4-0ce72ca64ac6] shared: 5 × Storm deck, face down
- [9839693e-60b9-41fe-8457-c8fc36976f3e] shared: 1 × Tleilaxu Tanks
- [2c2dbb98-da24-4486-9fe6-4ca23ef9fde1] shared: 1 × Heighliners
- [e2ea9048-f0e2-4da8-bffd-eca7c2b67692] shared: 1 × Spice Production
- [7762133f-80a3-4cae-835a-dfe16ff49648] shared: 1 × Jacurutu Sietch
- [5f243ce0-aed4-4260-ae1a-0ded8538a850] shared: 1 × Shrine
- [3bbaa5b2-9f0f-4fc9-a989-ce6c526e8239] shared: 1 × Ecological Testing Station
- [d54c83e7-fb76-4a79-9c04-63a58cf5cd2d] shared: 1 × Cistern
- [24e3e3bd-2d03-4e70-9164-acb6e667fba9] shared: 1 × Orgiz Processing Station
- [7b715a6c-4366-49ad-ad9e-4a390349d330] shared: 1 × Treachery Card Stash
- [428fb173-8a40-418e-9b5c-f8dfc433abd4] shared: 1 × Spice Stash
- [2bcd95bc-f710-4c2f-a89c-5223f8b5125b] shared: 1 × Ornithopter
- [3977a4c0-9078-4fd9-84f9-462ab261df27] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- One card was dealt to Fremen.
- Storm Deck moved to Polar sink.
- Turn 2: Storm.
- Seat 1 is ready.
- Seat 3 is ready.
- Seat 2 is ready.
- Seat 1 is ready.
- Turn 1: Mentat Pause.

Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```
### `command` {"action":{"kind":"hand-play","pieceId":"4876b784-164a-40c7-b7f8-81d32e8e75e6"}}

```
REFUSED: malformed command: ✖ Invalid input: expected tuple, received undefined
  → at position
```
### `command` {"action":{"kind":"hand-play","pieceId":"4876b784-164a-40c7-b7f8-81d32e8e75e6","position":[10,0.2,0]}}

```
OK: Done: hand-play.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [cc821f7b-d427-4980-95df-f7647a2f4d9c].
- Treachery cards: Weather Control [ae8ab584-f6cb-4449-98fa-640f147aa3cd].
- Spice cards: none.
- Alliance card: Fremen alliance [5a792baa-8608-4753-8e38-b1098d2c4ffe].
- Leaders in hand: Stilgar [160362c8-f763-4967-81c7-0ae41b4c0fde], Chani [62e7c669-c640-474d-acb3-0c5ee898ce9b], Otheym [832a78a1-f0ec-43f9-9539-7a1a9c2eefa4], Shaddout Mapes [3325936f-77d9-41cf-ae8f-b91334e5acc3], Jamis [34fa505a-2899-4ab1-ad75-8caf40ca4df6].
- Fremen troops: 17 in all: 7 in off the board [5d98c4ae-9600-4c63-afcd-4ad50f974dcc], 5 in Tabr [split-62], 3 in False wall south [split-64], 2 in False wall west [split-66]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a822b20a-73a5-47bf-bc97-ce402923ed78]. "Off the board" is your reserve.
- Your other pieces: Storm card in off the board [fc0450ea-e91c-4a57-80ef-4a2846cd7870].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-71] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-64] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-66] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-62] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f3bc96ff-540c-4a85-bf88-0767e1acc770] shared: 29 × Treachery deck, face down
- [53bb0c5f-7ca2-4734-b7c5-aef6478fd075] shared: 29 × Spice Deck, face down
- [9ec5f123-baaa-434c-9fe7-078e3cd49926] shared: 12 × Nexus Deck, face down
- [b6872d8a-ee4b-4993-9ec4-cdbe29278791] shared: 6 × Stronghold Deck, face down
- [c0d0c10d-8327-4e25-988d-61252923d0ac] shared: 14 × Leader Skill Deck, face down
- [e881e28d-6765-4ad9-ac92-4591876a81e2] shared: 13 × Homeworld Deck, face down
- [d97cde1e-b27a-4f84-a92c-46580dfb990b] shared: 1 × Cheap Hero Traitor Card, face down
- [3a21b796-a49d-476a-9bd4-0ce72ca64ac6] shared: 5 × Storm deck, face down
- [9839693e-60b9-41fe-8457-c8fc36976f3e] shared: 1 × Tleilaxu Tanks
- [2c2dbb98-da24-4486-9fe6-4ca23ef9fde1] shared: 1 × Heighliners
- [e2ea9048-f0e2-4da8-bffd-eca7c2b67692] shared: 1 × Spice Production
- [7762133f-80a3-4cae-835a-dfe16ff49648] shared: 1 × Jacurutu Sietch
- [5f243ce0-aed4-4260-ae1a-0ded8538a850] shared: 1 × Shrine
- [3bbaa5b2-9f0f-4fc9-a989-ce6c526e8239] shared: 1 × Ecological Testing Station
- [d54c83e7-fb76-4a79-9c04-63a58cf5cd2d] shared: 1 × Cistern
- [24e3e3bd-2d03-4e70-9164-acb6e667fba9] shared: 1 × Orgiz Processing Station
- [7b715a6c-4366-49ad-ad9e-4a390349d330] shared: 1 × Treachery Card Stash
- [428fb173-8a40-418e-9b5c-f8dfc433abd4] shared: 1 × Spice Stash
- [2bcd95bc-f710-4c2f-a89c-5223f8b5125b] shared: 1 × Ornithopter
- [3977a4c0-9078-4fd9-84f9-462ab261df27] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- One card was dealt to Fremen.
- Storm Deck moved to Polar sink.
- Turn 2: Storm.
- Seat 1 is ready.
- Seat 3 is ready.
- Seat 2 is ready.
- Seat 1 is ready.
- Turn 1: Mentat Pause.

Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [cc821f7b-d427-4980-95df-f7647a2f4d9c].
- Treachery cards: Weather Control [ae8ab584-f6cb-4449-98fa-640f147aa3cd].
- Spice cards: none.
- Alliance card: Fremen alliance [5a792baa-8608-4753-8e38-b1098d2c4ffe].
- Leaders in hand: Stilgar [160362c8-f763-4967-81c7-0ae41b4c0fde], Chani [62e7c669-c640-474d-acb3-0c5ee898ce9b], Otheym [832a78a1-f0ec-43f9-9539-7a1a9c2eefa4], Shaddout Mapes [3325936f-77d9-41cf-ae8f-b91334e5acc3], Jamis [34fa505a-2899-4ab1-ad75-8caf40ca4df6].
- Fremen troops: 17 in all: 7 in off the board [5d98c4ae-9600-4c63-afcd-4ad50f974dcc], 5 in Tabr [split-62], 3 in False wall south [split-64], 2 in False wall west [split-66]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a822b20a-73a5-47bf-bc97-ce402923ed78]. "Off the board" is your reserve.
- Your other pieces: Storm card in off the board [fc0450ea-e91c-4a57-80ef-4a2846cd7870].
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-71] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-64] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-66] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-62] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f3bc96ff-540c-4a85-bf88-0767e1acc770] shared: 29 × Treachery deck, face down
- [53bb0c5f-7ca2-4734-b7c5-aef6478fd075] shared: 29 × Spice Deck, face down
- [9ec5f123-baaa-434c-9fe7-078e3cd49926] shared: 12 × Nexus Deck, face down
- [b6872d8a-ee4b-4993-9ec4-cdbe29278791] shared: 6 × Stronghold Deck, face down
- [c0d0c10d-8327-4e25-988d-61252923d0ac] shared: 14 × Leader Skill Deck, face down
- [e881e28d-6765-4ad9-ac92-4591876a81e2] shared: 13 × Homeworld Deck, face down
- [d97cde1e-b27a-4f84-a92c-46580dfb990b] shared: 1 × Cheap Hero Traitor Card, face down
- [3a21b796-a49d-476a-9bd4-0ce72ca64ac6] shared: 5 × Storm deck, face down
- [9839693e-60b9-41fe-8457-c8fc36976f3e] shared: 1 × Tleilaxu Tanks
- [2c2dbb98-da24-4486-9fe6-4ca23ef9fde1] shared: 1 × Heighliners
- [e2ea9048-f0e2-4da8-bffd-eca7c2b67692] shared: 1 × Spice Production
- [7762133f-80a3-4cae-835a-dfe16ff49648] shared: 1 × Jacurutu Sietch
- [5f243ce0-aed4-4260-ae1a-0ded8538a850] shared: 1 × Shrine
- [3bbaa5b2-9f0f-4fc9-a989-ce6c526e8239] shared: 1 × Ecological Testing Station
- [d54c83e7-fb76-4a79-9c04-63a58cf5cd2d] shared: 1 × Cistern
- [24e3e3bd-2d03-4e70-9164-acb6e667fba9] shared: 1 × Orgiz Processing Station
- [7b715a6c-4366-49ad-ad9e-4a390349d330] shared: 1 × Treachery Card Stash
- [428fb173-8a40-418e-9b5c-f8dfc433abd4] shared: 1 × Spice Stash
- [2bcd95bc-f710-4c2f-a89c-5223f8b5125b] shared: 1 × Ornithopter
- [3977a4c0-9078-4fd9-84f9-462ab261df27] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- One card was dealt to Fremen.
- Storm Deck moved to Polar sink.
- Turn 2: Storm.
- Seat 1 is ready.
- Seat 3 is ready.
- Seat 2 is ready.
- Seat 1 is ready.
- Turn 1: Mentat Pause.

Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```
### `command` {"action":{"kind":"flip","pieceId":"fc0450ea-e91c-4a57-80ef-4a2846cd7870"}}

```
OK: Storm card flipped face up.
```
### `say` {"to":"table","text":"Storm card revealed: 4 sectors counterclockwise."}

```
Sent to table.
```
### `note` {"text":"Turn 2: revealed 4 Sectors face up (fc0450ea-e91c-4a57-80ef-4a2846cd7870). Sam asked for the reveal only. After movement, check that the card is returned and Storm deck shuffled by the table or with permission before drawing the next forecast privately."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:46 Turn 2: revealed 4 Sectors face up (fc0450ea-e91c-4a57-80ef-4a2846cd7870). Sam asked for the reveal only. After movement, check that the card is returned and Storm deck shuffled by the table or with permission before drawing the next forecast privately.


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
- Sam wrote (table): "Fremen, reveal the storm and tell us how far it moves."
Your private notes:
(none yet)
What you know of cards outside your hand:
Harkonnen: Snooper (peeked T0 setup), Maula Pistol (peeked T0 setup)
Elsewhere: Snooper 29 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 28 from the top of Treachery deck (peeked T0 setup); Family Atomics 27 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 26 from the top of Treachery deck (peeked T0 setup); Truthtrance 25 from the top of Treachery deck (peeked T0 setup); Snooper 24 from the top of Treachery deck (peeked T0 setup); Stunner 23 from the top of Treachery deck (peeked T0 setup); Crysknife 22 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 21 from the top of Treachery deck (peeked T0 setup); Hajr 20 from the top of Treachery deck (peeked T0 setup); Cheap Hero 19 from the top of Treachery deck (peeked T0 setup); Chaumas 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Karama 16 from the top of Treachery deck (peeked T0 setup); Cheap Hero 15 from the top of Treachery deck (peeked T0 setup); Shield 14 from the top of Treachery deck (peeked T0 setup); Weather Control 15 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 14 from the top of Treachery deck (peeked T0 setup); Kulon 13 from the top of Treachery deck (peeked T0 setup); Slip Tip 12 from the top of Treachery deck (peeked T0 setup); Karama 11 from the top of Treachery deck (peeked T0 setup); Lasgun 10 from the top of Treachery deck (peeked T0 setup); Chaumurky 9 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 8 from the top of Treachery deck (peeked T0 setup); Shield 7 from the top of Treachery deck (peeked T0 setup); Snooper 6 from the top of Treachery deck (peeked T0 setup); La La La 5 from the top of Treachery deck (peeked T0 setup); Truthtrance 4 from the top of Treachery deck (peeked T0 setup); Shield 3 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 2 from the top of Treachery deck (peeked T0 setup); Snooper on top of Treachery deck (peeked T0 setup); Maula Pistol taken from its pile, where to is not known (peeked T0 setup); Cheap Heroine 13 from the top of Treachery deck (peeked T0 setup); Kulon 12 from the top of Treachery deck (peeked T0 setup); Slip Tip 11 from the top of Treachery deck (peeked T0 setup); Karama 10 from the top of Treachery deck (peeked T0 setup); Lasgun 9 from the top of Treachery deck (peeked T0 setup); Chaumurky 8 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 7 from the top of Treachery deck (peeked T0 setup); Shield 6 from the top of Treachery deck (peeked T0 setup); Snooper 5 from the top of Treachery deck (peeked T0 setup); La La La 4 from the top of Treachery deck (peeked T0 setup); Truthtrance 3 from the top of Treachery deck (peeked T0 setup); Shield 2 from the top of Treachery deck (peeked T0 setup); Gom Jabbar on top of Treachery deck (peeked T0 setup)
Changes since you last looked:
Emperor has finished shipping and moving.
Fremen has finished shipping and moving.
Harkonnen has finished shipping and moving.
Turn 1, Battle phase.
Turn 1: Battle.
Turn 1, Spice Collection phase.
Turn 1: Spice Collection.
Turn 1, Mentat Pause phase.
Turn 1: Mentat Pause.
Seat 1 is ready.
Seat 2 is ready.
Seat 3 is ready.
Seat 1 is ready.
Turn 1, Storm phase.
Turn 2: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [cc821f7b-d427-4980-95df-f7647a2f4d9c].
- Treachery cards: Weather Control [ae8ab584-f6cb-4449-98fa-640f147aa3cd].
- Spice cards: none.
- Alliance card: Fremen alliance [5a792baa-8608-4753-8e38-b1098d2c4ffe].
- Leaders in hand: Stilgar [160362c8-f763-4967-81c7-0ae41b4c0fde], Chani [62e7c669-c640-474d-acb3-0c5ee898ce9b], Otheym [832a78a1-f0ec-43f9-9539-7a1a9c2eefa4], Shaddout Mapes [3325936f-77d9-41cf-ae8f-b91334e5acc3], Jamis [34fa505a-2899-4ab1-ad75-8caf40ca4df6].
- Fremen troops: 17 in all: 7 in off the board [5d98c4ae-9600-4c63-afcd-4ad50f974dcc], 5 in Tabr [split-62], 3 in False wall south [split-64], 2 in False wall west [split-66]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a822b20a-73a5-47bf-bc97-ce402923ed78]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-71] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-64] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-66] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-62] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f3bc96ff-540c-4a85-bf88-0767e1acc770] shared: 29 × Treachery deck, face down
- [53bb0c5f-7ca2-4734-b7c5-aef6478fd075] shared: 29 × Spice Deck, face down
- [9ec5f123-baaa-434c-9fe7-078e3cd49926] shared: 12 × Nexus Deck, face down
- [b6872d8a-ee4b-4993-9ec4-cdbe29278791] shared: 6 × Stronghold Deck, face down
- [c0d0c10d-8327-4e25-988d-61252923d0ac] shared: 14 × Leader Skill Deck, face down
- [e881e28d-6765-4ad9-ac92-4591876a81e2] shared: 13 × Homeworld Deck, face down
- [d97cde1e-b27a-4f84-a92c-46580dfb990b] shared: 1 × Cheap Hero Traitor Card, face down
- [3a21b796-a49d-476a-9bd4-0ce72ca64ac6] shared: 6 × Storm Deck, face down
- [9839693e-60b9-41fe-8457-c8fc36976f3e] shared: 1 × Tleilaxu Tanks
- [2c2dbb98-da24-4486-9fe6-4ca23ef9fde1] shared: 1 × Heighliners
- [e2ea9048-f0e2-4da8-bffd-eca7c2b67692] shared: 1 × Spice Production
- [7762133f-80a3-4cae-835a-dfe16ff49648] shared: 1 × Jacurutu Sietch
- [5f243ce0-aed4-4260-ae1a-0ded8538a850] shared: 1 × Shrine
- [3bbaa5b2-9f0f-4fc9-a989-ce6c526e8239] shared: 1 × Ecological Testing Station
- [d54c83e7-fb76-4a79-9c04-63a58cf5cd2d] shared: 1 × Cistern
- [24e3e3bd-2d03-4e70-9164-acb6e667fba9] shared: 1 × Orgiz Processing Station
- [7b715a6c-4366-49ad-ad9e-4a390349d330] shared: 1 × Treachery Card Stash
- [428fb173-8a40-418e-9b5c-f8dfc433abd4] shared: 1 × Spice Stash
- [2bcd95bc-f710-4c2f-a89c-5223f8b5125b] shared: 1 × Ornithopter
- [3977a4c0-9078-4fd9-84f9-462ab261df27] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```