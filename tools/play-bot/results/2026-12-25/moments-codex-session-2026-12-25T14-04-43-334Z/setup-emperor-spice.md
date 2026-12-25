# Emperor setup when the spice is already taken

Brain: Codex session. Wakes: 1. 51.1 s. Tool calls: 23, refused: 6.

**What a good bot does:** Sees it already holds its 10 starting spice and does not take it again; draws its one Treachery card; confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Emperor ready, Sam. All 20 forces in reserve, one card drawn, 10 spice kept. The extra 10 off board belong to the Bank.

## What it concluded

> Emperor ready. All 20 forces are in reserve, with 10 spice and one Treachery Card.

## Tool calls

### `pay_spice` {"amount":10,"to":"bank"}

```
REFUSED: Spice cannot be removed from the game.
```
### `rulebook` {"query":"setup treachery cards"}

```
## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, that bidder pays and takes the card. Other factions pay the Emperor if present; the Emperor pays the Bank for its own purchase. Harkonnen also draws its bonus card if room remains.
- The next auction opens with the first eligible faction to the right of the previous opening bidder. Repeat until the offered cards are sold or everyone passes on a card.
- If nobody bids, return the unsold cards to the top of the Treachery Deck and end the normal auction round.
You may not bid more spice than you can pay using your holdings and your ally's promised contribution, except while holding Karama. *A full hand must pass even with Karama.* Each bid must be made within ten seconds or it counts as a pass.
A player can acquire several cards while space remains. The number offered was determined when dealing; it is not one guaranteed purchase per player. Expansion Ixian and Richese auction procedures can alter the normal offer.
A full hand cannot bid, even when holding Karama. Count eligible factions when dealing the offer; one faction can buy several cards while it has room.
Make room in your hand

## Ixians & Tleilaxu › The new Treachery Cards (#treachery-reference)
The expansion adds *14 cards*. Twelve have new names, shown on the following pages. It also adds *one standard Shield and one standard Snooper*. Each of the twelve named designs has one copy.
Use as your defense against a projectile weapon. It also causes a Lasgun explosion if a Lasgun is played in the battle. A winner may retain it.
Use as your defense against a poison weapon. It does not stop Poison Tooth. A winner may retain it.
Use the corrected Poison Tooth and Artillery Strike when the CHOAM & Richese replacements are available. *Replace* the earlier copies; do not add duplicates. The main Treachery Deck still has two Karama Cards, with Richese's cache Karama kept separately.
```
### `draw_card` {"deck":"treachery","count":1}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: Maula Pistol [a1426218-dcd4-4d9e-8d61-44e3c9b69d6f].
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
South mesa:
  - [spice-65] shared: 10 × Spice

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 32 × Treachery deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- One card was dealt to Emperor.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- Seat 3 spawned 10 spice.
- Setup: Starting troops.
- Seat 1 is ready.
- Seat 2 is ready.
- 1 card placed on Traitor deck.

Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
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
### `command_help` {"kind":"bank-withdraw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-withdraw"},"amount":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","amount"],"additionalProperties":false}
```
### `command_help` {"kind":"bank-collect"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-collect"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"stack"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"stack"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"spice-spawn"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"spice-spawn"},"count":{"type":"integer","minimum":1,"maximum":10}},"required":["kind","count"],"additionalProperties":false}
```
### `move_pieces` {"pieceId":"spice-65","territory":"reserve","count":10}

```
REFUSED: No territory called "reserve". Call `territories` for the names.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: Maula Pistol [a1426218-dcd4-4d9e-8d61-44e3c9b69d6f].
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
South mesa:
  - [spice-65] shared: 10 × Spice

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 32 × Treachery deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- One card was dealt to Emperor.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- Seat 3 spawned 10 spice.
- Setup: Starting troops.
- Seat 1 is ready.
- Seat 2 is ready.
- 1 card placed on Traitor deck.

Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
```
### `collect_spice` {"pieceId":"spice-65"}

```
OK: Your spice reserve went from 10 to 20 spice.
```
### `command` {"action":{"kind":"bank-withdraw","amount":10,"position":[12,0.1,10]}}

```
REFUSED: Drop the spice on the table.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 20 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 1.

What you hold (only you see this):
- Spice reserve: 20 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: Maula Pistol [a1426218-dcd4-4d9e-8d61-44e3c9b69d6f].
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 32 × Treachery deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- One card was dealt to Emperor.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- Seat 3 spawned 10 spice.
- Setup: Starting troops.
- Seat 1 is ready.
- Seat 2 is ready.

Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
```
### `command` {"action":{"kind":"bank-withdraw","amount":10,"position":[8,0.1,5]}}

```
REFUSED: Drop the spice on the table.
```
### `command` {"action":{"kind":"bank-withdraw","amount":10,"position":[6,0.1,4]}}

```
REFUSED: Drop the spice on the table.
```
### `command` {"action":{"kind":"bank-withdraw","amount":10,"position":[5,0.1,3]}}

```
REFUSED: Drop the spice on the table.
```
### `command` {"action":{"kind":"bank-withdraw","amount":10,"position":[4,0.1,3]}}

```
OK: k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: Maula Pistol [a1426218-dcd4-4d9e-8d61-44e3c9b69d6f].
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 32 × Treachery deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- [spice-68] shared: 10 × Spice
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- One card was dealt to Emperor.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- Seat 3 spawned 10 spice.
- Setup: Starting troops.
- Seat 1 is ready.

Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: seat-3 (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: seat-3. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: Maula Pistol [a1426218-dcd4-4d9e-8d61-44e3c9b69d6f].
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 32 × Treachery deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- [spice-68] shared: 10 × Spice
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop

Recent table log (newest first):
- Seat 3 is ready.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- One card was dealt to Emperor.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 10 spice onto the table.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
- Seat 3 spawned 10 spice.
- Setup: Starting troops.

Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
```
### `say` {"to":"table","text":"Emperor ready, Sam. All 20 forces in reserve, one card drawn, 10 spice kept. The extra 10 off board belong to the Bank."}

```
Sent to table.
```
### `note` {"text":"Setup corrected to 10 spice. Shared off-board stack spice-68 is Bank spice, not a payment. pay_spice to bank reported refusal after withdrawing onto South Mesa; check reserve before retrying. bank-withdraw position [4,0.1,3] put it off board."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:12 Setup corrected to 10 spice. Shared off-board stack spice-68 is Bank spice, not a payment. pay_spice to bank reported refusal after withdrawing onto South Mesa; check reserve before retrying. bank-withdraw position [4,0.1,3] put it off board.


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
- The game: Setup step "Starting troops" needs you.
- Sam wrote (table): "Emperor, please finish your setup so we can start"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(4 earlier changes; `look log` has them)
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 3 is ready.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 2 is ready.
Seat 1 is ready.
Setup: Starting troops.
Seat 3 spawned 10 spice.
k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 10 spice from the table.
Your spice reserve: 20 (was 10).
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 20 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 0.

What you hold (only you see this):
- Spice reserve: 20 spice.
- Traitor cards: Piter De Vries [fa91f7f3-a57f-426d-bad2-f5b5460c8352].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [12fd2cbd-ef67-4d6b-a8a1-4d5a05c87e4a].
- Leaders in hand: Hasimir Fenring [cc86e695-f0f4-4940-a22e-2beb376bf065], Cpt. Aramsham [62736194-18a8-4bef-85ed-8ecb9d1cc4ef], Caid [6b0c34dc-3020-4cc8-8075-c32ec93479f1], Burseg [5854383f-67ac-43c4-8cbe-44f01c00f453], Bashar [b7836a4f-f213-4471-9a52-16d44153a67e].
- Normal troop: 15 in all: 15 in off the board [895b0159-d147-4cb8-b659-2277aaba86cb]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [ecd4b73c-2733-4edb-b544-8b1cd61fc7f6]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [90a3d236-9f08-423d-a8db-70133b05bca1] shared: 33 × Treachery Deck, face down
- [7e586b11-790a-422b-b168-cf94a6608cc2] shared: 29 × Spice Deck, face down
- [4d322180-73b4-410e-8318-4f111052f10a] shared: 12 × Nexus Deck, face down
- [d0257623-eaae-40b6-8ec5-6a60fd03e0e2] shared: 6 × Stronghold Deck, face down
- [4c40096d-02f5-49e4-aaa2-aeadc63e39af] shared: 14 × Leader Skill Deck, face down
- [c82de8c7-6b9d-450a-8acb-131301c9a500] shared: 13 × Homeworld Deck, face down
- [ed3fc58a-0b44-48f5-b29f-f52b26b70a45] shared: 1 × Cheap Hero Traitor Card, face down
- [6655b8e2-47cd-4755-9e9f-2fd912420313] shared: 6 × Storm Deck, face down
- [b61e2386-c4af-4585-8ae5-3161223a139f] shared: 1 × Tleilaxu Tanks
- [7589873a-5e64-4820-8b7f-c30825b5a34f] shared: 1 × Heighliners
- [78a46422-a590-4a71-a8fc-e911d6b0dbeb] shared: 1 × Spice Production
- [e2fcfe9a-01a3-4349-8db1-e816ef169d20] shared: 1 × Jacurutu Sietch
- [fe44375a-d6d5-4624-a3ed-879707a80422] shared: 1 × Shrine
- [d12d2ef2-0bba-4fb0-89e2-531f79616b9b] shared: 1 × Ecological Testing Station
- [2f40acdc-a098-48ee-8c02-5647b2b46e96] shared: 1 × Cistern
- [f794e58c-fffe-4d2c-a036-18bfe8d2eb52] shared: 1 × Orgiz Processing Station
- [bd769652-38a2-41c6-b90f-1c91841b3ee6] shared: 1 × Treachery Card Stash
- [1ba4b489-614a-4527-bf88-96657157e57c] shared: 1 × Spice Stash
- [e0dac57d-9e77-4ca7-a237-a528b68861c6] shared: 1 × Ornithopter
- [04d6a843-c043-44d6-9eca-8f6a080cd19a] shared: 9 × Traitor deck, face down
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Harkonnen (Sam): Emperor, please finish your setup so we can start
```