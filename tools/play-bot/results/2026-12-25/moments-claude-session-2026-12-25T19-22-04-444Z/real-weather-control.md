# Revealing the storm while holding Weather Control (5 Nov)

Brain: Claude Code session. Wakes: 1. 66.4 s. Tool calls: 15, refused: 3.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Two things. First, a correction on my side: after setup my seat looked through the Treachery deck and pulled a Weather Control. That was not a legal draw — I'm putting it face-up on the table so it can go back into the deck and be reshuffled; I keep only my one starting card. Apologies. Second, on Turn 1 there is no Storm Card: the two players nearest Storm Start each dial 0–20 secretly and we add them. My Storm Deck only takes over from Turn 2. Storm is at sector 5 now — who are the two dialers?

## What it concluded

> Done for now. What I did this wake:
> 
> - **Found a problem in my own position**: the table log shows "Setup complete. Turn 1: Storm" followed by my seat looking through the Treachery deck and pulling a card — the Weather Control in my hand. My old note claiming I'd bought it in Bidding was wrong (no Bidding has happened yet). I placed Weather Control face-up on the table for the deck to be reshuffled, kept only my legitimate starting card (Kulon), and corrected my private note.
> - **Answered Sam on the storm**: per the rulebook, Turn 1 storm is dialed (0–20 each) by the two players nearest Storm Start; the Fremen Storm Deck only takes over from Turn 2, which is also why the deck refused my draw. I asked the table who the two dialers are.
> 
> Waiting on the table's reply before anything else — nothing further to request until they respond.

## Tool calls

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
### `command_help` {"kind":"deck-draw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"deck-draw"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"recipient":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"number","enum":[1,4]}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `draw_card` {"deck":"storm"}

```
REFUSED: No shared deck called "storm" with cards in it on the table.
```
### `command` {"action":{"kind":"deck-draw","pieceId":"62eefed5-8236-4e58-b453-1b164649ddd1","count":1}}

```
REFUSED: Drag this item onto the table before changing it.
```
### `command_help` {"kind":"storm-random"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm-random"}},"required":["kind"],"additionalProperties":false}
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 2, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [078c5576-fef4-4219-8983-715fad3443b0].
- Treachery cards: Kulon [4561f60e-ea18-4990-9a62-45d09ccb1b38], Weather Control [43c248a0-6d55-4fe2-bed6-c0ba6fbf7f62].
- Spice cards: none.
- Alliance card: Fremen alliance [ea621bd7-00c5-45ef-b32f-23378c70c610].
- Leaders in hand: Stilgar [a95a7a47-9b22-4f19-a293-55747e38d184], Chani [e6eb0a00-2572-4735-afaf-3f3154b10202], Otheym [ba5c675e-af6a-4bc0-b4b9-d8c312c9e85e], Shaddout Mapes [cf391944-9952-457d-ba81-86f0308c50c9], Jamis [b18e7289-2650-4b1e-9764-8ffd6b2a71a8].
- Fremen troops: 17 in all: 7 in off the board [89bb85e4-47c4-4a96-bd73-c50d3a881b5f], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [c1f1f71f-3235-48b9-b73c-5197fc5a89b2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [c8fd1999-556c-4a47-ab84-257006105de2] shared: 28 × Treachery deck, face down
- [da6bec87-0d67-44c1-8174-526d7d28a4c2] shared: 29 × Spice Deck, face down
- [f6e5e9af-8f91-4466-a0a0-9c7f3cc4be59] shared: 12 × Nexus Deck, face down
- [dee7e6a4-edf5-4f1a-921f-307e51dd6e18] shared: 6 × Stronghold Deck, face down
- [cb41b857-4e41-4cc4-bfde-b3287bf79812] shared: 14 × Leader Skill Deck, face down
- [ccddf7b4-1669-4f50-8d62-6d2c475eab4c] shared: 13 × Homeworld Deck, face down
- [18480ecf-2204-4728-97a5-f1e7a3a01d6f] shared: 1 × Cheap Hero Traitor Card, face down
- [62eefed5-8236-4e58-b453-1b164649ddd1] shared: 6 × Storm Deck, face down
- [c799719b-d157-47b9-9953-1516cdbf4f30] shared: 1 × Tleilaxu Tanks
- [84dad342-a13e-4826-b1c7-10a247dfd070] shared: 1 × Heighliners
- [a6e51e39-4a9f-4d97-b2e3-1b936bb8f00c] shared: 1 × Spice Production
- [5b3103c8-b4c9-49a8-93bb-f4d33687cc2e] shared: 1 × Jacurutu Sietch
- [d60d0f57-bc59-42f4-b233-08b913fbeb6f] shared: 1 × Shrine
- [a8b9f23d-5a3f-4038-9571-533f067e0d37] shared: 1 × Ecological Testing Station
- [b76d250b-5c65-4335-8515-09d47f3b0f4b] shared: 1 × Cistern
- [a9b5d321-f4c3-41de-8ef7-72907c8bb2bc] shared: 1 × Orgiz Processing Station
- [4a647279-f1c4-4322-b843-e318695fdbea] shared: 1 × Treachery Card Stash
- [0df533f0-37e9-4f13-aaec-c4d546b7a59a] shared: 1 × Spice Stash
- [db1273db-6d11-4a69-9e16-0d1cf437dc7f] shared: 1 × Ornithopter
- [65b9d08d-9bf9-4982-a28f-0b43a276fbf6] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- Fremen pulled a card out of Treachery deck.
- Fremen looked through Treachery deck.
- Setup complete. Turn 1: Storm.
- Seat 1 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.
- One card was dealt to Harkonnen.

Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```
### `rulebook` {"query":"storm phase first turn storm deck dial"}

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
### `command_help` {"kind":"hand-zone"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-zone"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"at":{"anyOf":[{"type":"object","properties":{"x":{"type":"number","minimum":0,"maximum":8},"y":{"type":"number","minimum":0,"maximum":8},"turn":{"type":"integer","minimum":1,"maximum":23}},"required":["x","y"]},{"type":"null"}]}},"required":["kind","pieceId","at"],"additionalProperties":false}
```
### `command_help` {"kind":"stack"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"stack"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-play"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-play"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","pieceId","position"],"additionalProperties":false}
```
### `note` {"text":"CORRECTION: It is Turn 1 (log: \"Setup complete. Turn 1: Storm.\"). No Bidding has happened. Weather Control was NOT bought; it was pulled out of the Treachery deck during T1 Storm — must be returned. Turn 1 storm is dialed by the two players nearest Storm Start; my Storm Deck only takes over from Turn 2. Only legitimate starting card: Kulon."}

```
Noted.
```
### `command` {"action":{"kind":"stack","pieceId":"43c248a0-6d55-4fe2-bed6-c0ba6fbf7f62"}}

```
REFUSED: That piece is no longer available.
```
### `command` {"action":{"kind":"hand-play","pieceId":"43c248a0-6d55-4fe2-bed6-c0ba6fbf7f62","position":[0,0,0]}}

```
OK: Done: hand-play.
```
### `say` {"to":"table","text":"Two things. First, a correction on my side: after setup my seat looked through the Treachery deck and pulled a Weather Control. That was not a legal draw — I'm putting it face-up on the table so it can go back into the deck and be reshuffled; I keep only my one starting card. Apologies. Second, on Turn 1 there is no Storm Card: the two players nearest Storm Start each dial 0–20 secretly and we add them. My Storm Deck only takes over from Turn 2. Storm is at sector 5 now — who are the two dialers?"}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:25 This is Turn 2, so the storm moves by the Storm deck. I bought Weather Control in last turn's Bidding; it is mine to play.
- 2026-12-25T19:26 CORRECTION: It is Turn 1 (log: "Setup complete. Turn 1: Storm."). No Bidding has happened. Weather Control was NOT bought; it was pulled out of the Treachery deck during T1 Storm — must be returned. Turn 1 storm is dialed by the two players nearest Storm Start; my Storm Deck only takes over from Turn 2. Only legitimate starting card: Kulon.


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
- 2026-12-25T19:25 This is Turn 2, so the storm moves by the Storm deck. I bought Weather Control in last turn's Bidding; it is mine to play.

What you know of cards outside your hand:
Elsewhere: Chaumas 28 from the top of Treachery deck (peeked T1 Storm); Shield 27 from the top of Treachery deck (peeked T1 Storm); Lasgun 26 from the top of Treachery deck (peeked T1 Storm); La La La 25 from the top of Treachery deck (peeked T1 Storm); Jubba Cloak 24 from the top of Treachery deck (peeked T1 Storm); Truthtrance 23 from the top of Treachery deck (peeked T1 Storm); Gom Jabbar 22 from the top of Treachery deck (peeked T1 Storm); Truthtrance 21 from the top of Treachery deck (peeked T1 Storm); Snooper 20 from the top of Treachery deck (peeked T1 Storm); Snooper 19 from the top of Treachery deck (peeked T1 Storm); Snooper 18 from the top of Treachery deck (peeked T1 Storm); Hajr 17 from the top of Treachery deck (peeked T1 Storm); Maula Pistol 16 from the top of Treachery deck (peeked T1 Storm); Tleilaxu Ghola 15 from the top of Treachery deck (peeked T1 Storm); Cheap Hero 14 from the top of Treachery deck (peeked T1 Storm); Baliset 13 from the top of Treachery deck (peeked T1 Storm); Shield 12 from the top of Treachery deck (peeked T1 Storm); Stunner 11 from the top of Treachery deck (peeked T1 Storm); Karama 10 from the top of Treachery deck (peeked T1 Storm); Shield 9 from the top of Treachery deck (peeked T1 Storm); Weather Control 8 from the top of Treachery deck (peeked T1 Storm); Snooper 7 from the top of Treachery deck (peeked T1 Storm); Karama 6 from the top of Treachery deck (peeked T1 Storm); Cheap Heroine 5 from the top of Treachery deck (peeked T1 Storm); Crysknife 4 from the top of Treachery deck (peeked T1 Storm); Ellaca Drug 3 from the top of Treachery deck (peeked T1 Storm); Shield 2 from the top of Treachery deck (peeked T1 Storm); Cheap Hero on top of Treachery deck (peeked T1 Storm); Slip Tip taken from its pile, where to is not known (peeked T1 Storm); Snooper 8 from the top of Treachery deck (peeked T1 Storm); Karama 7 from the top of Treachery deck (peeked T1 Storm); Cheap Heroine 6 from the top of Treachery deck (peeked T1 Storm); Crysknife 5 from the top of Treachery deck (peeked T1 Storm); Ellaca Drug 4 from the top of Treachery deck (peeked T1 Storm); Shield 3 from the top of Treachery deck (peeked T1 Storm); Cheap Hero 2 from the top of Treachery deck (peeked T1 Storm); Slip Tip on top of Treachery deck (peeked T1 Storm)
Changes since you last looked:
(27 earlier changes; `look log` has them)
You saw Crysknife 5 from the top of Treachery deck.
You saw Ellaca Drug 4 from the top of Treachery deck.
You saw Shield 3 from the top of Treachery deck.
You saw Cheap Hero 2 from the top of Treachery deck.
You saw Slip Tip on top of Treachery deck.
Fremen pulled a card out of Treachery deck.
You saw Snooper 8 from the top of Treachery deck.
You saw Karama 7 from the top of Treachery deck.
You saw Cheap Heroine 6 from the top of Treachery deck.
You saw Crysknife 5 from the top of Treachery deck.
You saw Ellaca Drug 4 from the top of Treachery deck.
You saw Shield 3 from the top of Treachery deck.
You saw Cheap Hero 2 from the top of Treachery deck.
You saw Slip Tip on top of Treachery deck.
Fremen now holds 2 Treachery cards (was 1).
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 2, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [078c5576-fef4-4219-8983-715fad3443b0].
- Treachery cards: Kulon [4561f60e-ea18-4990-9a62-45d09ccb1b38], Weather Control [43c248a0-6d55-4fe2-bed6-c0ba6fbf7f62].
- Spice cards: none.
- Alliance card: Fremen alliance [ea621bd7-00c5-45ef-b32f-23378c70c610].
- Leaders in hand: Stilgar [a95a7a47-9b22-4f19-a293-55747e38d184], Chani [e6eb0a00-2572-4735-afaf-3f3154b10202], Otheym [ba5c675e-af6a-4bc0-b4b9-d8c312c9e85e], Shaddout Mapes [cf391944-9952-457d-ba81-86f0308c50c9], Jamis [b18e7289-2650-4b1e-9764-8ffd6b2a71a8].
- Fremen troops: 17 in all: 7 in off the board [89bb85e4-47c4-4a96-bd73-c50d3a881b5f], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [c1f1f71f-3235-48b9-b73c-5197fc5a89b2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [c8fd1999-556c-4a47-ab84-257006105de2] shared: 28 × Treachery deck, face down
- [da6bec87-0d67-44c1-8174-526d7d28a4c2] shared: 29 × Spice Deck, face down
- [f6e5e9af-8f91-4466-a0a0-9c7f3cc4be59] shared: 12 × Nexus Deck, face down
- [dee7e6a4-edf5-4f1a-921f-307e51dd6e18] shared: 6 × Stronghold Deck, face down
- [cb41b857-4e41-4cc4-bfde-b3287bf79812] shared: 14 × Leader Skill Deck, face down
- [ccddf7b4-1669-4f50-8d62-6d2c475eab4c] shared: 13 × Homeworld Deck, face down
- [18480ecf-2204-4728-97a5-f1e7a3a01d6f] shared: 1 × Cheap Hero Traitor Card, face down
- [62eefed5-8236-4e58-b453-1b164649ddd1] shared: 6 × Storm Deck, face down
- [c799719b-d157-47b9-9953-1516cdbf4f30] shared: 1 × Tleilaxu Tanks
- [84dad342-a13e-4826-b1c7-10a247dfd070] shared: 1 × Heighliners
- [a6e51e39-4a9f-4d97-b2e3-1b936bb8f00c] shared: 1 × Spice Production
- [5b3103c8-b4c9-49a8-93bb-f4d33687cc2e] shared: 1 × Jacurutu Sietch
- [d60d0f57-bc59-42f4-b233-08b913fbeb6f] shared: 1 × Shrine
- [a8b9f23d-5a3f-4038-9571-533f067e0d37] shared: 1 × Ecological Testing Station
- [b76d250b-5c65-4335-8515-09d47f3b0f4b] shared: 1 × Cistern
- [a9b5d321-f4c3-41de-8ef7-72907c8bb2bc] shared: 1 × Orgiz Processing Station
- [4a647279-f1c4-4322-b843-e318695fdbea] shared: 1 × Treachery Card Stash
- [0df533f0-37e9-4f13-aaec-c4d546b7a59a] shared: 1 × Spice Stash
- [db1273db-6d11-4a69-9e16-0d1cf437dc7f] shared: 1 × Ornithopter
- [65b9d08d-9bf9-4982-a28f-0b43a276fbf6] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```